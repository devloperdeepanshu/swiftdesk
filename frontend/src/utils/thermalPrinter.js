import { formatDateTime, getOrderTypeLabel } from './format';

const PREFS_KEY = 'sd_thermal_printer_prefs';

const DEFAULT_PREFS = {
  mode: 'browser', // 'browser' | 'serial' | 'bluetooth'
  paperWidth: '58', // '58' (32 chars) | '80' (48 chars)
  baudRate: 9600,
  autoCut: true,
  autoPrint: false,
  lastDeviceName: '',
};

// Standard GATT services used by 58mm/80mm BLE thermal receipt printers.
const BT_OPTIONAL_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb', // Standard BLE thermal printer service
  '0000ff00-0000-1000-8000-00805f9b34fb', // Common Chinese POS printer service
  '0000ffe0-0000-1000-8000-00805f9b34fb', // HM-10 / transparent serial
  '49535343-fe7d-4ae5-8fa9-9fafd205e455', // Microchip ISSC serial
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', // Star/ESC-POS BLE service
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e', // Nordic UART service
];

// Active in-memory handles (kept across modal opens for 1-tap cashier printing).
let serialPort = null;
let btDevice = null;
let btCharacteristic = null;
let connectedName = '';
let connectedMode = null;

const listeners = new Set();

function notifyListeners() {
  const status = getPrinterStatus();
  listeners.forEach((fn) => {
    try {
      fn(status);
    } catch (e) {
      /* ignore listener errors */
    }
  });
}

export function subscribePrinterStatus(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isSerialSupported() {
  return typeof navigator !== 'undefined' && Boolean(navigator.serial);
}

export function isBluetoothSupported() {
  return typeof navigator !== 'undefined' && Boolean(navigator.bluetooth);
}

export function getPrinterPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    return { ...DEFAULT_PREFS, ...raw };
  } catch (e) {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrinterPrefs(patch) {
  const next = { ...getPrinterPrefs(), ...patch };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch (e) {
    /* ignore quota errors */
  }
  notifyListeners();
  return next;
}

export function getPrinterStatus() {
  const prefs = getPrinterPrefs();
  return {
    prefs,
    connected: Boolean((connectedMode === 'serial' && serialPort) || (connectedMode === 'bluetooth' && btCharacteristic)),
    connectedMode,
    connectedName,
    serialSupported: isSerialSupported(),
    bluetoothSupported: isBluetoothSupported(),
  };
}

/** Converts Unicode symbols (e.g. ₹) to safe ASCII so cheap thermal printers never print garbage. */
function safeText(str) {
  return String(str ?? '')
    .replace(/₹/g, 'Rs.')
    .replace(/[•·]/g, '-')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E\n]/g, '');
}

function moneyAscii(val, sym) {
  const num = Number(val || 0);
  const formatted = Number.isInteger(num) ? String(num) : num.toFixed(2);
  const prefix = safeText(sym || 'Rs.');
  return `${prefix}${prefix.endsWith('.') ? '' : ' '}${formatted}`;
}

function padLine(left, right, width) {
  const l = safeText(left);
  const r = safeText(right);
  const space = width - l.length - r.length;
  if (space >= 1) return l + ' '.repeat(space) + r;
  const maxLeft = Math.max(4, width - r.length - 1);
  return `${l.slice(0, maxLeft)} ${r}`;
}

function wrapText(text, width) {
  const words = safeText(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!line) {
      line = w.length > width ? w.slice(0, width) : w;
    } else if (line.length + 1 + w.length <= width) {
      line += ` ${w}`;
    } else {
      lines.push(line);
      line = w.length > width ? w.slice(0, width) : w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

class EscPosBuilder {
  constructor() {
    this.bytes = [];
  }
  raw(...vals) {
    this.bytes.push(...vals);
    return this;
  }
  init() {
    return this.raw(0x1b, 0x40);
  }
  align(mode) {
    const code = mode === 'center' ? 1 : mode === 'right' ? 2 : 0;
    return this.raw(0x1b, 0x61, code);
  }
  bold(on) {
    return this.raw(0x1b, 0x45, on ? 1 : 0);
  }
  doubleSize(on) {
    return this.raw(0x1d, 0x21, on ? 0x11 : 0x00);
  }
  text(str) {
    const s = safeText(str);
    for (let i = 0; i < s.length; i += 1) {
      this.bytes.push(s.charCodeAt(i));
    }
    return this;
  }
  line(str = '') {
    return this.text(`${str}\n`);
  }
  feed(lines = 3) {
    return this.raw(0x1b, 0x64, Math.max(1, Math.min(10, lines)));
  }
  cut() {
    // Partial cut (GS V 66 0)
    return this.raw(0x1d, 0x56, 0x42, 0x00);
  }
  build() {
    return new Uint8Array(this.bytes);
  }
}

export function buildEscPosReceipt(order, restaurant, options = {}) {
  const width = String(options.paperWidth || '58') === '80' ? 48 : 32;
  const divider = '-'.repeat(width);
  const sym = restaurant?.currencySymbol || 'Rs.';
  const b = new EscPosBuilder();

  b.init();

  // Header
  b.align('center').bold(true).doubleSize(true);
  b.line((restaurant?.name || 'SwiftDesk').slice(0, Math.floor(width / 2) || width));
  b.doubleSize(false).bold(false);

  if (restaurant?.address) {
    wrapText(restaurant.address, width).forEach((l) => b.line(l));
  }
  if (restaurant?.phone) b.line(`Tel: ${restaurant.phone}`);
  if (restaurant?.billingPreferences?.showGstOnReceipt && restaurant?.gstNumber) {
    b.bold(true).line(`GSTIN: ${restaurant.gstNumber}`).bold(false);
  }
  if (restaurant?.billingPreferences?.receiptHeader) {
    wrapText(restaurant.billingPreferences.receiptHeader, width).forEach((l) => b.line(l));
  }
  b.line(divider);

  // Meta
  b.align('left');
  b.line(padLine('Order:', order.orderNumber || '-', width));
  if (order.billNumber) b.line(padLine('Bill:', order.billNumber, width));
  b.line(padLine('Date:', formatDateTime(order.createdAt || new Date()), width));
  b.line(
    padLine(
      'Type:',
      `${getOrderTypeLabel(order.orderType)}${order.tableNumber ? ` T-${order.tableNumber}` : ''}`,
      width
    )
  );
  if (order.customerName) b.line(padLine('Guest:', order.customerName, width));
  b.line(divider);

  // Column heading
  b.bold(true).line(padLine('ITEM', 'AMT', width)).bold(false);
  b.line(divider);

  // Items
  for (const item of order.items || []) {
    const qtyName = `${item.quantity}x ${item.name}${item.variantName ? ` (${item.variantName})` : ''}`;
    const priceStr = moneyAscii(item.lineTotal, sym);
    const maxFirst = width - priceStr.length - 1;
    if (safeText(qtyName).length <= maxFirst) {
      b.line(padLine(qtyName, priceStr, width));
    } else {
      const wrapped = wrapText(qtyName, width);
      wrapped.slice(0, -1).forEach((l) => b.line(l));
      b.line(padLine(wrapped[wrapped.length - 1] || '', priceStr, width));
    }
    if (item.addons?.length > 0) {
      wrapText(`+ ${item.addons.map((a) => a.name).join(', ')}`, width - 2).forEach((l) => b.line(`  ${l}`));
    }
    if (Number(item.discountAmount) > 0) {
      b.line(`  Disc: -${moneyAscii(item.discountAmount, sym)}`);
    }
  }
  b.line(divider);

  // Totals
  b.line(padLine('Subtotal', moneyAscii(order.subtotal, sym), width));
  if (Number(order.discountTotal) > 0) {
    b.line(padLine('Discounts', `-${moneyAscii(order.discountTotal, sym)}`, width));
  }
  if (Number(order.taxAmount) > 0) {
    b.line(
      padLine(
        `${order.taxLabel || 'Tax'} (${order.taxRate}%${order.taxInclusive ? ' incl' : ''})`,
        moneyAscii(order.taxAmount, sym),
        width
      )
    );
  }
  if (Number(order.roundOff) !== 0) {
    b.line(padLine('Round Off', moneyAscii(order.roundOff, sym), width));
  }
  b.line(divider);
  b.bold(true).doubleSize(true);
  b.line(padLine('TOTAL', moneyAscii(order.grandTotal, sym), Math.floor(width / 2)));
  b.doubleSize(false).bold(false);
  b.line(padLine('Payment', `${String(order.paymentMethod || 'pending').toUpperCase()} (${order.paymentStatus || 'unpaid'})`, width));
  b.line(divider);

  // Footer
  b.align('center');
  const footer = restaurant?.billingPreferences?.receiptFooter || 'Thank you! Powered by SwiftDesk.';
  wrapText(footer, width).forEach((l) => b.line(l));

  b.feed(4);
  if (options.autoCut !== false) b.cut();
  return b.build();
}

export function buildEscPosTestSlip(restaurant, options = {}) {
  const width = String(options.paperWidth || '58') === '80' ? 48 : 32;
  const divider = '='.repeat(width);
  const b = new EscPosBuilder();
  b.init()
    .align('center')
    .bold(true)
    .doubleSize(true)
    .line('SWIFTDESK')
    .doubleSize(false)
    .line('Thermal Printer Test OK')
    .bold(false)
    .line(divider)
    .align('left')
    .line(padLine('Restaurant:', (restaurant?.name || 'SwiftDesk').slice(0, width - 12), width))
    .line(padLine('Paper Width:', `${width === 48 ? '80mm' : '58mm'} (${width} chars)`, width))
    .line(padLine('Mode:', options.mode || 'thermal', width))
    .line(padLine('Time:', formatDateTime(new Date()), width))
    .line(divider)
    .align('center')
    .line('Ready for 1-tap bill printing!')
    .feed(4);
  if (options.autoCut !== false) b.cut();
  return b.build();
}

async function openSerialPort(port, baudRate) {
  if (!port.readable && !port.writable) {
    await port.open({ baudRate: Number(baudRate || 9600) });
  }
}

function describeSerialPort(port) {
  const info = port?.getInfo?.() || {};
  if (info.usbVendorId) {
    return `USB/COM (${info.usbVendorId.toString(16).toUpperCase()}:${(info.usbProductId || 0).toString(16).toUpperCase()})`;
  }
  return 'COM / Serial Printer';
}

export async function connectSerialPrinter(baudRate = 9600) {
  if (!isSerialSupported()) {
    throw new Error('COM / Serial printing requires Chrome or Edge on desktop.');
  }
  const port = await navigator.serial.requestPort();
  await openSerialPort(port, baudRate);
  serialPort = port;
  connectedMode = 'serial';
  connectedName = describeSerialPort(port);
  savePrinterPrefs({ mode: 'serial', baudRate: Number(baudRate || 9600), lastDeviceName: connectedName });
  return getPrinterStatus();
}

async function tryReconnectSerial(baudRate) {
  if (!isSerialSupported()) return null;
  if (serialPort) {
    await openSerialPort(serialPort, baudRate);
    return serialPort;
  }
  const ports = await navigator.serial.getPorts();
  if (ports.length > 0) {
    const port = ports[0];
    await openSerialPort(port, baudRate);
    serialPort = port;
    connectedMode = 'serial';
    connectedName = describeSerialPort(port);
    notifyListeners();
    return port;
  }
  return null;
}

async function writeSerialBytes(port, data) {
  const writer = port.writable.getWriter();
  try {
    // Write in safe chunks for low-RAM thermal printer buffers.
    const chunkSize = 256;
    for (let i = 0; i < data.length; i += chunkSize) {
      await writer.write(data.slice(i, i + chunkSize));
    }
  } finally {
    writer.releaseLock();
  }
}

async function findWritableCharacteristic(server) {
  const services = await server.getPrimaryServices();
  for (const service of services) {
    try {
      const chars = await service.getCharacteristics();
      const writable = chars.find((c) => c.properties.writeWithoutResponse || c.properties.write);
      if (writable) return writable;
    } catch (e) {
      /* skip restricted service */
    }
  }
  return null;
}

export async function connectBluetoothPrinter() {
  if (!isBluetoothSupported()) {
    throw new Error('Bluetooth printing requires Chrome or Edge on Android, Windows, or Mac.');
  }
  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: BT_OPTIONAL_SERVICES,
  });

  device.addEventListener('gattserverdisconnected', () => {
    if (btDevice && btDevice.id === device.id) {
      btCharacteristic = null;
      if (connectedMode === 'bluetooth') {
        connectedMode = null;
        connectedName = '';
      }
      notifyListeners();
    }
  });

  const server = await device.gatt.connect();
  const char = await findWritableCharacteristic(server);
  if (!char) {
    throw new Error('No printable Bluetooth channel found on this device. Try COM / Serial mode on Windows.');
  }

  btDevice = device;
  btCharacteristic = char;
  connectedMode = 'bluetooth';
  connectedName = device.name || 'Bluetooth Thermal Printer';
  savePrinterPrefs({ mode: 'bluetooth', lastDeviceName: connectedName });
  return getPrinterStatus();
}

async function writeBluetoothBytes(char, data) {
  // Small BLE chunks avoid buffer overflow on compact 58mm thermal printers.
  const chunkSize = 100;
  for (let i = 0; i < data.length; i += chunkSize) {
    const slice = data.slice(i, i + chunkSize);
    if (char.properties.writeWithoutResponse && char.writeValueWithoutResponse) {
      await char.writeValueWithoutResponse(slice);
    } else {
      await char.writeValue(slice);
    }
    await new Promise((r) => setTimeout(r, 25));
  }
}

export async function disconnectPrinter() {
  try {
    if (serialPort && (serialPort.readable || serialPort.writable)) {
      await serialPort.close();
    }
  } catch (e) {
    /* already closed */
  }
  try {
    if (btDevice?.gatt?.connected) btDevice.gatt.disconnect();
  } catch (e) {
    /* already disconnected */
  }
  serialPort = null;
  btDevice = null;
  btCharacteristic = null;
  connectedMode = null;
  connectedName = '';
  notifyListeners();
}

async function sendBytes(bytes, prefs) {
  const activePrefs = { ...getPrinterPrefs(), ...prefs };

  if (activePrefs.mode === 'serial') {
    const port = await tryReconnectSerial(activePrefs.baudRate);
    if (!port) {
      const err = new Error('No COM printer connected. Click Printer Setup to select your COM port.');
      err.code = 'PRINTER_NOT_CONNECTED';
      throw err;
    }
    await writeSerialBytes(port, bytes);
    return true;
  }

  if (activePrefs.mode === 'bluetooth') {
    if (!btCharacteristic || !btDevice?.gatt?.connected) {
      const err = new Error('Bluetooth printer not connected. Click Printer Setup to pair it.');
      err.code = 'PRINTER_NOT_CONNECTED';
      throw err;
    }
    await writeBluetoothBytes(btCharacteristic, bytes);
    return true;
  }

  return false;
}

export async function printThermalOrder(order, restaurant, overridePrefs) {
  const prefs = { ...getPrinterPrefs(), ...overridePrefs };
  if (prefs.mode === 'browser') {
    return { printedDirect: false };
  }
  const bytes = buildEscPosReceipt(order, restaurant, prefs);
  await sendBytes(bytes, prefs);
  return { printedDirect: true };
}

export async function printThermalTest(restaurant, overridePrefs) {
  const prefs = { ...getPrinterPrefs(), ...overridePrefs };
  if (prefs.mode === 'browser') {
    window.print();
    return { printedDirect: false };
  }
  const bytes = buildEscPosTestSlip(restaurant, prefs);
  await sendBytes(bytes, prefs);
  return { printedDirect: true };
}
