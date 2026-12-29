// Logo-matched dark-navy glass recreations of real SwiftDesk screens with sample data.
import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';

export function Frame({ title, children }) {
  return (
    <figure className="rounded-2xl border border-[#1677FF]/30 bg-[#051026] overflow-hidden text-left shadow-[0_24px_60px_-24px_rgba(0,102,255,0.35)]">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#1677FF]/20 bg-[#081736]">
        <div className="flex items-center gap-2">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-600/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#1677FF]/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#00C2FF]/80" />
          </span>
          <span className="text-xs font-semibold text-slate-200 ml-1">{title}</span>
        </div>
        <span className="text-[11px] font-medium text-slate-400">Sample preview</span>
      </div>
      <div className="p-3 sm:p-4 bg-[#040C1E]">{children}</div>
    </figure>
  );
}

const box = 'rounded-xl border border-[#1677FF]/22 bg-[#091938]/90';
const pill = (tone) => `inline-block px-2 py-0.5 rounded-full border text-[10px] font-semibold ${tone}`;
const CYAN = 'bg-[#00C2FF]/12 text-[#38BDF8] border-[#00C2FF]/35';
const BLUE = 'bg-[#1677FF]/18 text-[#60A5FA] border-[#1677FF]/40';
const MUTED = 'bg-slate-700/40 text-slate-300 border-slate-600/50';

const WEEK = [['Mon', 9.2], ['Tue', 11.6], ['Wed', 10.4], ['Thu', 13.8], ['Fri', 19.1], ['Sat', 21.4], ['Sun', 18.4]];
const TICKS = [24, 18, 12, 6, 0];
const px = (i) => ((i + 0.5) / WEEK.length) * 100;
const py = (v) => 100 - (v / TICKS[0]) * 100;

function SalesChart() {
  const line = WEEK.map(([, v], i) => `${i ? 'L' : 'M'}${px(i)},${py(v)}`).join(' ');
  return (
    <div className={`${box} p-3`}>
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold text-slate-200">Sales overview · last 7 days</p>
        <p className="text-[11px] font-semibold text-[#38BDF8] tabular-nums">₹1,03,900</p>
      </div>
      <div className="mt-3 flex gap-2" role="img" aria-label="Sample line chart of daily sales, Monday to Sunday">
        <div className="relative h-32 w-7 text-[10px] text-slate-400">
          {TICKS.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${py(t)}%` }}>
              {t ? `₹${t}k` : '0'}
            </span>
          ))}
        </div>
        <div className="flex-1 min-w-0">
          <div className="relative h-32">
            <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
              <defs>
                <linearGradient id="sdAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00C2FF" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#1677FF" stopOpacity="0" />
                </linearGradient>
              </defs>
              {TICKS.map((t) => (
                <line key={t} x1="0" x2="100" y1={py(t)} y2={py(t)} stroke="rgba(56,189,248,0.12)" vectorEffect="non-scaling-stroke" />
              ))}
              <path d={`${line} L${px(WEEK.length - 1)},100 L${px(0)},100 Z`} fill="url(#sdAreaGrad)" />
              <path d={line} fill="none" stroke="#00C2FF" strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {WEEK.map(([day, v], i) => (
              <span
                key={day}
                className={`absolute w-2.5 h-2.5 -ml-[5px] -mt-[5px] rounded-full border-2 border-[#00C2FF] ${
                  i === WEEK.length - 1 ? 'bg-[#00C2FF] shadow-[0_0_10px_rgba(0,194,255,0.9)]' : 'bg-[#051026]'
                }`}
                style={{ left: `${px(i)}%`, top: `${py(v)}%` }}
              />
            ))}
          </div>
          <div className="grid grid-cols-7 mt-1.5 text-center text-[10px] text-slate-400">
            {WEEK.map(([day]) => <span key={day}>{day}</span>)}
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardPreview() {
  return (
    <Frame title="SwiftDesk Overview">
      <div className="flex gap-3">
        <div className={`${box} hidden md:block w-44 shrink-0 p-2 space-y-1 text-xs text-slate-400`}>
          {['Overview', 'Live Orders', 'Cashier / To Pay', 'POS / Billing', 'Kitchen Display', 'Tables & QR', 'Menu', 'Reports'].map((l, i) => (
            <p
              key={l}
              className={`px-2.5 py-1.5 rounded-lg ${
                i === 0 ? 'bg-[#1677FF]/20 text-white font-semibold border border-[#00C2FF]/30' : ''
              }`}
            >
              {l}
            </p>
          ))}
        </div>
        <div className="flex-1 min-w-0 space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {[["Today's revenue", '₹18,420'], ['Total orders', '46'], ['To collect', '₹1,420'], ['Completed', '40']].map(([l, v]) => (
              <div key={l} className={`${box} p-2.5`}>
                <p className="text-[11px] text-slate-400">{l}</p>
                <p className="text-lg font-bold text-white tabular-nums">{v}</p>
              </div>
            ))}
          </div>
          <SalesChart />
          <div className={`${box} text-xs`}>
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#1677FF]/15">
              <p className="text-[11px] font-semibold text-slate-200">Recent orders</p>
              <p className="text-[11px] text-[#38BDF8]">Live sync</p>
            </div>
            <div className="divide-y divide-[#1677FF]/12">
              {[
                ['Table 4', '#0046 · 2 items · 8:14 PM', '₹672', 'Ready to Pay', CYAN],
                ['Takeaway', '#0045 · 1 item · 8:06 PM', '₹231', 'Completed', BLUE],
                ['Table 2', '#0044 · 4 items · 7:58 PM', '₹1,150', 'Preparing', MUTED],
              ].map(([where, meta, total, status, tone]) => (
                <div key={where} className="flex items-center gap-2 px-3 py-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white">{where}</p>
                    <p className="text-[11px] text-slate-400 truncate">{meta}</p>
                  </div>
                  <span className={pill(tone)}>{status}</span>
                  <span className="w-16 text-right font-semibold text-white tabular-nums">{total}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Frame>
  );
}

const MENU = [['Cappuccino', 180], ['Cold Coffee', 220], ['Masala Fries', 190], ['Veg Burger', 280]];
const GST = 0.05;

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
    <Frame title="POS / Billing — interactive">
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="grid grid-cols-2 gap-2 content-start">
          {MENU.map(([name, price]) => (
            <button
              key={name}
              type="button"
              onClick={() => change(name, 1)}
              className={`${box} p-3 text-left transition hover:border-[#00C2FF]/60 active:scale-[0.97] ${
                qty[name] ? '!border-[#00C2FF]/70 bg-[#1677FF]/18' : ''
              }`}
            >
              <p className="text-xs sm:text-sm font-semibold text-white">{name}</p>
              <p className="text-xs text-[#38BDF8] mt-1 tabular-nums">
                ₹{price}{qty[name] ? ` · ×${qty[name]}` : ''}
              </p>
            </button>
          ))}
        </div>
        <div className={`${box} p-3 text-xs flex flex-col gap-2`}>
          {lines.length === 0 && <p className="text-slate-400 py-5 text-center">Tap a dish on the left to start a bill.</p>}
          {lines.map(([name, price]) => (
            <div key={name} className="flex items-center gap-2 text-slate-200">
              <span className="flex-1 font-medium truncate">{name}</span>
              <button type="button" aria-label={`Remove one ${name}`} onClick={() => change(name, -1)} className="w-6 h-6 rounded-md bg-slate-800 hover:bg-slate-700 text-white font-bold">−</button>
              <span className="w-4 text-center font-semibold tabular-nums text-white">{qty[name]}</span>
              <button type="button" aria-label={`Add one ${name}`} onClick={() => change(name, 1)} className="w-6 h-6 rounded-md bg-[#1677FF] hover:bg-[#00B4FF] text-white font-bold">+</button>
              <span className="w-12 text-right font-semibold tabular-nums text-white">₹{price * qty[name]}</span>
            </div>
          ))}
          <div className="mt-auto border-t border-[#1677FF]/20 pt-2 flex justify-between text-sm font-bold text-white">
            <span>Total incl. 5% GST</span><span className="tabular-nums text-[#38BDF8]">₹{total}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {['Cash', 'UPI', 'Card'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMethod(m); setBilled(false); }}
                className={`py-1.5 rounded-lg border font-semibold transition ${
                  method === m ? CYAN : 'border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={!lines.length}
            onClick={() => setBilled(true)}
            className="py-2.5 rounded-xl font-semibold sd-brand-btn disabled:opacity-40"
          >
            {billed ? `✓ Paid ₹${total} via ${method}` : `Generate Bill · ₹${total}`}
          </button>
        </div>
      </div>
    </Frame>
  );
}

export function OrdersPreview() {
  const [tab, setTab] = useState('cashier');
  const [paidMethod, setPaidMethod] = useState(null);

  return (
    <Frame title="Orders & Cashier Desk — interactive">
      <div className="space-y-3">
        <div className="inline-flex p-1 rounded-lg bg-[#081736] border border-[#1677FF]/20 text-[11px] font-semibold">
          {[
            ['live', 'Live Orders (1)'],
            ['cashier', `To Pay (${paidMethod ? 0 : 1})`],
            ['paid', `Paid Bills (${paidMethod ? 2 : 1})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-2.5 py-1 rounded-md transition ${
                tab === id ? 'bg-[#1677FF] text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'cashier' && (
          paidMethod ? (
            <div className={`${box} p-5 text-center space-y-2`}>
              <p className="text-sm font-bold text-[#38BDF8]">✓ Table 4 settled via {paidMethod}</p>
              <p className="text-xs text-slate-400">Moved to Paid Bills and table released.</p>
              <button type="button" onClick={() => setPaidMethod(null)} className="text-xs font-semibold text-[#38BDF8] hover:underline">
                Reset demo
              </button>
            </div>
          ) : (
            <div className={`${box} border-t-2 border-t-[#00C2FF] p-3.5 space-y-3`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-lg font-bold text-white">Table 4</p>
                  <span className={pill(CYAN)}>Served · Collect Bill</span>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold uppercase text-slate-400">To Pay</p>
                  <p className="text-lg font-extrabold text-[#38BDF8] tabular-nums">₹672</p>
                </div>
              </div>
              <p className="text-xs text-slate-300">2× Cappuccino · 1× Veg Burger</p>
              <div className="grid grid-cols-3 gap-1.5 text-xs font-bold">
                {['Cash', 'UPI', 'Card'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaidMethod(m)}
                    className="py-2 rounded-lg border border-[#1677FF]/45 bg-[#1677FF]/15 text-white hover:bg-[#1677FF] hover:border-[#00C2FF] transition active:scale-[0.97]"
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )
        )}

        {tab === 'live' && (
          <div className={`${box} border-t-2 border-t-[#38BDF8] p-3.5 space-y-2`}>
            <div className="flex justify-between items-center">
              <p className="text-base font-bold text-white">Table 2</p>
              <span className={pill(BLUE)}>New QR Order</span>
            </div>
            <p className="text-xs text-slate-300">2× Masala Fries · ₹399</p>
            <p className="text-[11px] font-semibold text-[#38BDF8] bg-[#1677FF]/15 border border-[#1677FF]/30 rounded-md py-1.5 text-center">
              Enters &ldquo;To Pay&rdquo; only after served
            </p>
          </div>
        )}

        {tab === 'paid' && (
          <div className={`${box} divide-y divide-[#1677FF]/15 text-xs`}>
            {paidMethod && (
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="font-semibold text-white">Table 4 · {paidMethod}</span>
                <span className={pill(CYAN)}>Paid ₹672</span>
              </div>
            )}
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="font-semibold text-white">Takeaway · UPI</span>
              <span className={pill(CYAN)}>Paid ₹231</span>
            </div>
          </div>
        )}
      </div>
    </Frame>
  );
}

export function TablesPreview() {
  const tables = [['1', 'Available'], ['2', 'Occupied'], ['3', 'Available'], ['4', 'To Pay'], ['5', 'Reserved'], ['6', 'Available']];
  const tones = { Available: MUTED, Occupied: BLUE, 'To Pay': CYAN, Reserved: MUTED };
  return (
    <Frame title="Tables & QR Ordering">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {tables.map(([n, s]) => (
          <div key={n} className={`${box} p-3 space-y-2`}>
            <p className="text-sm font-semibold text-white">Table {n}</p>
            <span className={pill(tones[s])}>{s}</span>
            <p className="text-[11px] text-slate-400">
              {s === 'To Pay' ? 'Served · Collect bill' : s === 'Occupied' ? 'Active kitchen order' : 'Unique QR code'}
            </p>
          </div>
        ))}
      </div>
    </Frame>
  );
}

const STAGES = [
  ['New Orders', 'border-t-[#38BDF8]'],
  ['Preparing', 'border-t-[#1677FF]'],
  ['Ready', 'border-t-[#00C2FF]'],
];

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
    <Frame title="Kitchen Display System (KDS)">
      <div className="grid grid-cols-3 gap-2">
        {STAGES.map(([stage, topCls], col) => (
          <div key={stage} className={`rounded-xl bg-[#071530] border border-[#1677FF]/20 border-t-2 ${topCls} p-1.5 min-h-[9rem]`}>
            <p className="text-[11px] font-semibold text-slate-300 mb-1.5 px-0.5">{stage}</p>
            {tickets.filter((t) => (t[2] + tick) % 3 === col).map(([who, what]) => (
              <motion.div key={who} layoutId={`demo-${who}`} transition={{ duration: 0.45 }} className={`${box} p-2 mb-1.5`}>
                <p className="text-xs sm:text-sm font-bold text-white">{who}</p>
                <p className="text-[11px] text-slate-300">{what}</p>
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
        <div className="rounded-xl bg-white p-3.5 text-center shadow-[0_0_28px_rgba(0,194,255,0.2)]">
          <QRCodeSVG value="Sample SwiftDesk table QR" size={112} />
          <p className="text-xs font-bold text-slate-900 mt-2">Table 4</p>
        </div>
        <div className="w-56 rounded-2xl border-2 border-[#1677FF]/60 bg-[#081736] p-3 text-xs space-y-2 shadow-[0_0_32px_rgba(22,119,255,0.28)]">
          <p className="font-semibold text-white">Menu · Table 4</p>
          {MENU.slice(0, 3).map(([n, p]) => (
            <div key={n} className="flex justify-between border-b border-[#1677FF]/15 pb-1.5 text-slate-200">
              <span>{n}<span className="block text-[#38BDF8]">₹{p}</span></span>
              <span className="self-center px-2 py-0.5 rounded-md border border-[#00C2FF]/40 bg-[#1677FF]/20 text-[#38BDF8] font-semibold">Add</span>
            </div>
          ))}
          <p className="py-2 rounded-lg sd-brand-btn text-center font-semibold">Place order</p>
        </div>
      </div>
    </Frame>
  );
}
