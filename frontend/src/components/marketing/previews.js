// Illustrative recreations of real SwiftDesk screens, drawn with sample data.
import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';

export function Frame({ title, children }) {
  return (
    <figure className="rounded-xl border border-slate-200 bg-white shadow-[0_20px_50px_-20px_rgba(16,24,40,0.18)] overflow-hidden text-left">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 bg-slate-50">
        <span className="text-xs font-semibold text-slate-600">{title}</span>
        <span className="text-[11px] text-slate-400">Sample data</span>
      </div>
      <div className="p-3 sm:p-4 bg-[#f7f7f5]">{children}</div>
    </figure>
  );
}

const box = 'rounded-lg border border-slate-200 bg-white';
const pill = (tone) => `inline-block px-1.5 py-0.5 rounded-full border text-[10px] font-semibold ${tone}`;
const AMBER = 'bg-amber-50 text-amber-700 border-amber-200';
const BLUE = 'bg-blue-50 text-blue-700 border-blue-200';
const GREEN = 'bg-emerald-50 text-emerald-700 border-emerald-200';

export function DashboardPreview() {
  return (
    <Frame title="Overview">
      <div className="flex gap-3">
        <div className={`${box} hidden md:block w-40 shrink-0 p-2 space-y-1 text-xs text-slate-600`}>
          {['Overview', 'Orders', 'POS / Billing', 'Kitchen Display', 'Tables & QR Ordering', 'Menu', 'Reports', 'Settings'].map((l, i) => (
            <p key={l} className={`px-2 py-1.5 rounded-md ${i === 0 ? 'bg-blue-50 text-blue-700 font-semibold' : ''}`}>{l}</p>
          ))}
        </div>
        <div className="flex-1 min-w-0 space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {[["Today's revenue", '₹18,420'], ['Total orders', '46'], ['Pending', '5'], ['Completed', '40']].map(([l, v]) => (
              <div key={l} className={`${box} p-2.5`}>
                <p className="text-[11px] text-slate-500">{l}</p>
                <p className="text-lg font-semibold text-slate-900">{v}</p>
              </div>
            ))}
          </div>
          <div className={`${box} p-3`}>
            <p className="text-[11px] font-semibold text-slate-700 mb-2">Sales overview · last 7 days</p>
            <div className="h-24 flex items-end gap-3">
              {[48, 62, 55, 70, 88, 96, 78].map((h, i) => (
                <div key={i} className={`flex-1 rounded-t ${i === 6 ? 'bg-[#2f5597]' : 'bg-blue-200'}`} style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
          <div className={`${box} divide-y divide-slate-100 text-xs`}>
            {[['Table 4', '₹640', 'Preparing', BLUE], ['Takeaway', '₹280', 'Completed', GREEN], ['Table 2', '₹1,150', 'Pending', AMBER]].map(([a, b, c, t]) => (
              <div key={a} className="flex items-center justify-between gap-2 px-3 py-2">
                <span className="font-semibold text-slate-800 flex-1">{a}</span>
                <span className={pill(t)}>{c}</span>
                <span className="w-14 text-right text-slate-700">{b}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Frame>
  );
}

const MENU = [['Cappuccino', 180], ['Cold Coffee', 220], ['Masala Fries', 190], ['Veg Burger', 280]];
const GST = 0.05;

// Interactive: mirrors tap-to-add, quantity and payment steps of the real POS.
export function PosDemo() {
  const [qty, setQty] = useState({ Cappuccino: 2, 'Veg Burger': 1 });
  const [method, setMethod] = useState('UPI');
  const [billed, setBilled] = useState(false);
  const change = (name, d) => {
    setBilled(false);
    setQty((q) => ({ ...q, [name]: Math.max(0, (q[name] || 0) + d) }));
  };
  const lines = MENU.filter(([n]) => qty[n]);
  const subtotal = lines.reduce((s, [n, p]) => s + p * qty[n], 0);
  const total = Math.round(subtotal * (1 + GST));

  return (
    <Frame title="POS / Billing — try it">
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="grid grid-cols-2 gap-2 content-start">
          {MENU.map(([name, price]) => (
            <button key={name} type="button" onClick={() => change(name, 1)} className={`${box} p-2.5 text-left hover:border-blue-400 ${qty[name] ? '!border-blue-500' : ''}`}>
              <p className="text-xs font-semibold text-slate-900">{name}</p>
              <p className="text-xs text-slate-500 mt-1">₹{price}{qty[name] ? ` · ×${qty[name]}` : ''}</p>
            </button>
          ))}
        </div>
        <div className={`${box} p-3 text-xs flex flex-col gap-2`}>
          {lines.length === 0 && <p className="text-slate-500 py-4 text-center">Tap a dish to add it.</p>}
          {lines.map(([name, price]) => (
            <div key={name} className="flex items-center gap-2">
              <span className="flex-1 text-slate-800">{name}</span>
              <button type="button" aria-label={`Remove one ${name}`} onClick={() => change(name, -1)} className="w-6 h-6 rounded-md bg-slate-100">−</button>
              <span className="w-4 text-center font-semibold">{qty[name]}</span>
              <button type="button" aria-label={`Add one ${name}`} onClick={() => change(name, 1)} className="w-6 h-6 rounded-md bg-slate-100">+</button>
              <span className="w-12 text-right">₹{price * qty[name]}</span>
            </div>
          ))}
          <div className="mt-auto border-t border-slate-200 pt-2 flex justify-between text-sm font-semibold text-slate-900">
            <span>Total incl. 5% GST</span><span>₹{total}</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {['Cash', 'UPI', 'Card'].map((m) => (
              <button key={m} type="button" onClick={() => setMethod(m)} className={`py-1.5 rounded-md border font-semibold ${method === m ? GREEN : 'border-slate-200 text-slate-500'}`}>{m}</button>
            ))}
          </div>
          <button type="button" disabled={!lines.length} onClick={() => setBilled(true)} className="py-2 rounded-md bg-[#2f5597] text-white font-semibold disabled:opacity-50">
            {billed ? `Bill generated · paid by ${method}` : 'Make bill'}
          </button>
        </div>
      </div>
    </Frame>
  );
}

export function OrdersPreview() {
  return (
    <Frame title="Orders">
      <div className={`${box} divide-y divide-slate-100 text-xs`}>
        {[
          ['#0046', 'Table 4', '2× Cappuccino, 1× Veg Burger', '₹672', 'Unpaid', 'Preparing', BLUE],
          ['#0045', 'Takeaway', '1× Cold Coffee', '₹231', 'Paid', 'Ready', GREEN],
          ['#0044', 'Table 2', '2× Masala Fries', '₹399', 'Unpaid', 'Pending', AMBER],
        ].map(([id, where, items, total, pay, status, tone]) => (
          <div key={id} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 px-3 py-2.5">
            <p className="font-semibold text-slate-900">{id} · {where}</p>
            <p className="font-semibold text-right">{total}</p>
            <p className="text-slate-500">{items}</p>
            <p className="text-right space-x-1"><span className={pill(pay === 'Paid' ? GREEN : AMBER)}>{pay}</span><span className={pill(tone)}>{status}</span></p>
          </div>
        ))}
      </div>
    </Frame>
  );
}

export function TablesPreview() {
  const tables = [['1', 'Available'], ['2', 'Occupied'], ['3', 'Available'], ['4', 'Occupied'], ['5', 'Reserved'], ['6', 'Available']];
  const tones = { Available: GREEN, Occupied: AMBER, Reserved: 'bg-purple-50 text-purple-700 border-purple-200' };
  return (
    <Frame title="Tables & QR Ordering">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {tables.map(([n, s]) => (
          <div key={n} className={`${box} p-3 space-y-2`}>
            <p className="text-sm font-semibold text-slate-900">Table {n}</p>
            <span className={pill(tones[s])}>{s}</span>
            <p className="text-[11px] text-slate-500">{s === 'Occupied' ? 'Active order · Close' : 'QR code · New order'}</p>
          </div>
        ))}
      </div>
    </Frame>
  );
}

const STAGES = ['New Orders', 'Preparing', 'Ready'];

export function KdsDemo() {
  const still = useReducedMotion();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (still) return undefined;
    const id = setInterval(() => setTick((t) => t + 1), 2800);
    return () => clearInterval(id);
  }, [still]);
  const tickets = [
    ['Table 4', '2× Cappuccino', 0],
    ['Takeaway', '1× Veg Burger', 1],
    ['Table 2', '2× Masala Fries', 2],
  ];
  return (
    <Frame title="Kitchen Display">
      <div className="grid grid-cols-3 gap-2">
        {STAGES.map((stage, col) => (
          <div key={stage} className="rounded-lg bg-slate-100 border border-slate-200 p-1.5 min-h-[9rem]">
            <p className="text-[11px] font-semibold text-slate-700 mb-1.5">{stage}</p>
            {tickets.filter((t) => (t[2] + tick) % 3 === col).map(([who, what]) => (
              <motion.div key={who} layoutId={`demo-${who}`} transition={{ duration: 0.5 }} className={`${box} p-2 mb-1.5`}>
                <p className="text-xs sm:text-sm font-semibold text-slate-900">{who}</p>
                <p className="text-[11px] text-slate-600">{what}</p>
              </motion.div>
            ))}
          </div>
        ))}
      </div>
    </Frame>
  );
}

export function QrPreview() {
  return (
    <Frame title="QR Ordering — guest's phone">
      <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
        <div className={`${box} p-4 text-center`}>
          <QRCodeSVG value="Sample SwiftDesk table QR" size={112} />
          <p className="text-xs font-semibold text-slate-700 mt-2">Table 4</p>
        </div>
        <div className="w-56 rounded-2xl border-4 border-slate-800 bg-white p-3 text-xs space-y-2">
          <p className="font-semibold text-slate-900">Menu · Table 4</p>
          {MENU.slice(0, 3).map(([n, p]) => (
            <div key={n} className="flex justify-between border-b border-slate-100 pb-1.5">
              <span>{n}<span className="block text-slate-500">₹{p}</span></span>
              <span className="self-center px-2 py-0.5 rounded-md border border-slate-200 text-[#2f5597] font-semibold">Add</span>
            </div>
          ))}
          <p className="py-2 rounded-md bg-[#2f5597] text-white text-center font-semibold">Place order</p>
        </div>
      </div>
    </Frame>
  );
}
