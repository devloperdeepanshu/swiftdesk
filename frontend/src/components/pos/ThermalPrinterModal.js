import React, { useEffect, useState } from 'react';
import { Bluetooth, Usb, Printer, CheckCircle2, AlertCircle, Unplug } from 'lucide-react';
import Modal from '../common/Modal';
import {
  connectBluetoothPrinter,
  connectSerialPrinter,
  disconnectPrinter,
  getPrinterStatus,
  printThermalTest,
  savePrinterPrefs,
  subscribePrinterStatus,
} from '../../utils/thermalPrinter';
import { useToast } from '../../context/ToastContext';

const MODES = [
  {
    id: 'serial',
    title: 'COM / USB Port',
    subtitle: 'Windows paired Bluetooth COM port or USB thermal printer',
    icon: Usb,
  },
  {
    id: 'bluetooth',
    title: 'Bluetooth (BLE)',
    subtitle: 'Direct wireless 58mm/80mm printer (Android / Chrome)',
    icon: Bluetooth,
  },
  {
    id: 'browser',
    title: 'Browser Print',
    subtitle: 'Standard print dialog (Wi-Fi / Safari / Firefox)',
    icon: Printer,
  },
];

function ThermalPrinterModal({ open, onClose, restaurant }) {
  const toast = useToast();
  const [status, setStatus] = useState(getPrinterStatus);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    setStatus(getPrinterStatus());
    return subscribePrinterStatus(setStatus);
  }, [open]);

  const { prefs, connected, connectedName, connectedMode, serialSupported, bluetoothSupported } = status;

  async function handleConnect() {
    setBusy('connect');
    try {
      if (prefs.mode === 'serial') {
        await connectSerialPrinter(prefs.baudRate);
        toast.success('COM / Serial thermal printer connected!');
      } else if (prefs.mode === 'bluetooth') {
        await connectBluetoothPrinter();
        toast.success('Bluetooth thermal printer connected!');
      }
    } catch (err) {
      if (err?.name === 'NotFoundError') return; // user closed browser picker
      toast.error(err?.message || 'Could not connect to printer.');
    } finally {
      setBusy('');
    }
  }

  async function handleDisconnect() {
    setBusy('disconnect');
    try {
      await disconnectPrinter();
      toast.success('Printer disconnected.');
    } finally {
      setBusy('');
    }
  }

  async function handleTestPrint() {
    setBusy('test');
    try {
      const res = await printThermalTest(restaurant, prefs);
      if (res.printedDirect) toast.success('Test slip printed!');
    } catch (err) {
      toast.error(err?.message || 'Test print failed.');
    } finally {
      setBusy('');
    }
  }

  const modeUnsupported =
    (prefs.mode === 'serial' && !serialSupported) || (prefs.mode === 'bluetooth' && !bluetoothSupported);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Thermal Printer Setup"
      subtitle="Connect once for 1-tap cashier bill printing"
      size="md"
    >
      <div className="space-y-4">
        {/* Live Connection Banner */}
        <div
          className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border ${
            connected
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {connected ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-slate-400 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">
                {connected ? `Connected · ${connectedName}` : 'No direct printer connected'}
              </p>
              <p className="text-xs opacity-75">
                {connected
                  ? `Ready on ${connectedMode === 'serial' ? 'COM / Serial' : 'Bluetooth'} (${prefs.paperWidth}mm)`
                  : prefs.mode === 'browser'
                  ? 'Using system Browser Print dialog'
                  : 'Tap Connect Printer below to pair once'}
              </p>
            </div>
          </div>
          {connected && (
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={handleDisconnect}
              className="sd-btn-secondary !py-1.5 !px-2.5 !text-xs shrink-0"
            >
              <Unplug className="w-3.5 h-3.5" /> Disconnect
            </button>
          )}
        </div>

        {/* Mode Cards */}
        <div className="space-y-2">
          <p className="sd-label">Connection Method</p>
          <div className="grid grid-cols-1 gap-2">
            {MODES.map((m) => {
              const Icon = m.icon;
              const active = prefs.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => savePrinterPrefs({ mode: m.id })}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border-2 text-left transition ${
                    active
                      ? 'bg-blue-50 border-blue-600 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      active ? 'bg-blue-600 text-white sd-keep-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold">{m.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{m.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {modeUnsupported && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs font-medium text-amber-900">
            This browser does not support direct {prefs.mode === 'serial' ? 'COM / Serial' : 'Bluetooth'} printing.
            Please open SwiftDesk in <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong>, or use{' '}
            <strong>Browser Print</strong>.
          </div>
        )}

        {/* Paper Size & Baud Rate */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="sd-label">Paper Width</label>
            <div className="grid grid-cols-2 gap-1.5">
              {['58', '80'].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => savePrinterPrefs({ paperWidth: w })}
                  className={`py-2 rounded-lg text-xs font-bold border-2 transition ${
                    prefs.paperWidth === w
                      ? 'bg-slate-900 border-slate-900 text-white sd-keep-white'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {w}mm
                </button>
              ))}
            </div>
          </div>

          {prefs.mode === 'serial' && (
            <div>
              <label className="sd-label">Baud Rate (COM)</label>
              <select
                className="sd-input !py-2 !text-xs font-bold"
                value={prefs.baudRate}
                onChange={(e) => savePrinterPrefs({ baudRate: Number(e.target.value) })}
              >
                {[9600, 19200, 38400, 115200].map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Toggles */}
        <div className="space-y-2.5 pt-1">
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={prefs.autoCut !== false}
              onChange={(e) => savePrinterPrefs({ autoCut: e.target.checked })}
            />
            Auto-cut paper after bill (80mm / cutter printers)
          </label>
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(prefs.autoPrint)}
              onChange={(e) => savePrinterPrefs({ autoPrint: e.target.checked })}
            />
            Auto-print receipt immediately when bill opens
          </label>
        </div>

        {/* Helpful Windows COM hint */}
        {prefs.mode === 'serial' && (
          <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
            <strong>Windows Bluetooth Printer tip:</strong> First pair your printer in Windows Settings → Bluetooth. It
            will appear as a <strong>COM port</strong> (e.g., COM3 / COM4) inside the browser picker below.
          </p>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          {prefs.mode !== 'browser' && (
            <button
              type="button"
              disabled={Boolean(busy) || modeUnsupported}
              onClick={handleConnect}
              className="sd-btn-primary flex-1"
            >
              {prefs.mode === 'serial' ? <Usb className="w-4 h-4" /> : <Bluetooth className="w-4 h-4" />}
              {busy === 'connect' ? 'Connecting...' : connected ? 'Reconnect / Change' : 'Connect Printer'}
            </button>
          )}
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={handleTestPrint}
            className={`${prefs.mode === 'browser' ? 'sd-btn-primary flex-1' : 'sd-btn-secondary'}`}
          >
            <Printer className="w-4 h-4" />
            {busy === 'test' ? 'Printing...' : 'Test Print'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default ThermalPrinterModal;
