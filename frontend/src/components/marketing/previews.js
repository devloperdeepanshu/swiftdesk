// Clean, calm white-theme recreations of real SwiftDesk screens with sample data.
import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';

export function Frame({ title, children }) {
  return (
    <figure className="rounded-2xl border border-slate-200 bg-white shadow-[0_18px_45px_-24px_rgba(15,23,42,0.14)] overflow-hidden text-left">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 bg-slate-50/80">
        <span className="text-xs font-semibold text-slate-700">{title}</span>
        <span className="text-[11px] font-medium text-slate-400">Sample preview</span>
      </div>
      <div className="p-3 sm:p-4 bg-[#f8fafc]">{children}</div>
    </figure>
  );
}

const box = 'rounded-xl border border-slate-200 bg-white';
const pill = (tone) => `inline-block px-2 py-0.5 rounded-full border text-[10px] font-semibold ${tone}`;
const AMBER = 'bg-amber-50 text-amber-800 border-amber-200';
const BLUE = 'bg-blue-50 text-blue-700 border-blue-200';
const GREEN = 'bg-emerald-50 text-emerald-700 border-emerald-200';

const WEEK = [['Mon', 9.2], ['Tue', 11.6], ['Wed', 10.4], ['Thu', 13.8], ['Fri', 19.1], ['Sat', 21.4], ['Sun', 18.4]];
const TICKS = [24, 18, 12, 6, 0];
const px = (i) => ((i + 0.5) / WEEK.length) * 100;
const py = (v) => 100 - (v / TICKS[0]) * 100;

function SalesChart() {
  const line = WEEK.map(([, v], i) => `${i ? 'L' : 'M'}${px(i)},${py(v)}`).join(' ');
  return (
    <div className={`${box} p-3`}>
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold text-slate-700">Sales overview · last 7 days</p>
        <p className="text-[11px] font-semibold text-slate-600 tabular-nums">₹1,03,900</p>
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
              {TICKS.map((t) => (
                <line key={t} x1="0" x2="100" y1={py(t)} y2={py(t)} stroke="#e2e8f0" vectorEffect="non-scaling-stroke" />
              ))}
              <path d={`${line} L${px(WEEK.length - 1)},100 L${px(0)},100 Z`} fill="#2563eb" fillOpacity="0.08" />
              <path d={line} fill="none" stroke="#2563eb" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {WEEK.map(([day, v], i) => (
              <span
                key={day}
                className={`absolute w-2 h-2 -ml-1 -mt-1 rounded-full border-2 border-blue-600 ${i === WEEK.length - 1 ? 'bg-blue-600' : 'bg-white'}`}
                style={{ left: `${px(i)}%`, top: `${py(v)}%` }}
              />
            ))}
          </div>
          <div className="grid grid-cols-7 mt-1.5 text-center text-[10px] text-slate-500">
            {WEEK.map(([day]) => <span key={day}>{day}</span>)}
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardPreview() {
  return (
    <Frame title="Overview Dashboard">
      <div className="flex gap-3">
        <div className={`${box} hidden md:block w-44 shrink-0 p-2 space-y-1 text-xs text-slate-600`}>
          {['Overview', 'Live Orders', 'Cashier / To Pay', 'POS / Billing', 'Kitchen Display', 'Tables & QR', 'Menu', 'Reports'].map((l, i) => (
            <p key={l} className={`px-2.5 py-1.5 rounded-lg ${i === 0 ? 'bg-blue-50 text-blue-700 font-semibold' : ''}`}>{l}</p>
          ))}
        </div>
        <div className="flex-1 min-w-0 space-y-3">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {[["Today's revenue", '₹18,420'], ['Total orders', '46'], ['To collect', '₹1,420'], ['Completed', '40']].map(([l, v]) => (
              <div key={l} className={`${box} p-2.5`}>
                <p className="text-[11px] text-slate-500">{l}</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums">{v}</p>
              </div>
            ))}
          </div>
          <SalesChart />
          <div className={`${box} text-xs`}>
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100">
              <p className="text-[11px] font-semibold text-slate-700">Recent orders</p>
              <p className="text-[11px] text-slate-400">Today</p>
            </div>
            <div className="divide-y divide-slate-100">
              {[
                ['Table 4', '#0046 · 2 items · 8:14 PM', '₹672', 'Ready to Pay', GREEN],
                ['Takeaway', '#0045 · 1 item · 8:06 PM', '₹231', 'Completed', GREEN],
                ['Table 2', '#0044 · 4 items · 7:58 PM', '₹1,150', 'Preparing', BLUE],
              ].map(([where, meta, total, status, tone]) => (
                <div key={where} className="flex items-center gap-2 px-3 py-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-800">{where}</p>
                    <p className="text-[11px] text-slate-500 truncate">{meta}</p>
                  </div>
                  <span className={pill(tone)}>{status}</span>
                  <span className="w-16 text-right font-semibold text-slate-800 tabular-nums">{total}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Frame>
  );
}

const MENU = [
  ['Cappuccino', 180, 'veg', 'Double espresso with silky steamed milk'],
  ['Cold Coffee', 220, 'beverage', 'Chilled espresso blend, lightly sweetened'],
  ['Veg Burger', 280, 'veg', 'Crispy herb patty, cheddar & house sauce'],
  ['Masala Fries', 190, 'veg', 'Hand-cut fries tossed in cafe spice'],
];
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
    <Frame title="POS / Billing — tap to try">
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="grid grid-cols-2 gap-2 content-start">
          {MENU.map(([name, price]) => (
            <button
              key={name}
              type="button"
              onClick={() => change(name, 1)}
              className={`${box} p-3 text-left transition hover:border-blue-400 active:scale-[0.98] ${qty[name] ? '!border-blue-600 bg-blue-50/30' : ''}`}
            >
              <p className="text-xs sm:text-sm font-semibold text-slate-900">{name}</p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                ₹{price}{qty[name] ? ` · ×${qty[name]}` : ''}
              </p>
            </button>
          ))}
        </div>
        <div className={`${box} p-3 text-xs flex flex-col gap-2`}>
          {lines.length === 0 && <p className="text-slate-500 py-5 text-center">Tap a dish on the left to start a bill.</p>}
          {lines.map(([name, price]) => (
            <div key={name} className="flex items-center gap-2">
              <span className="flex-1 font-medium text-slate-800">{name}</span>
              <button type="button" aria-label={`Remove one ${name}`} onClick={() => change(name, -1)} className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 font-bold">−</button>
              <span className="w-4 text-center font-semibold tabular-nums">{qty[name]}</span>
              <button type="button" aria-label={`Add one ${name}`} onClick={() => change(name, 1)} className="w-6 h-6 rounded-md bg-blue-600 text-white hover:bg-blue-700 font-bold">+</button>
              <span className="w-12 text-right font-semibold tabular-nums">₹{price * qty[name]}</span>
            </div>
          ))}
          <div className="mt-auto border-t border-slate-200 pt-2 flex justify-between text-sm font-bold text-slate-900">
            <span>Total incl. 5% GST</span><span className="tabular-nums">₹{total}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {['Cash', 'UPI', 'Card'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMethod(m); setBilled(false); }}
                className={`py-1.5 rounded-md border font-semibold transition ${method === m ? GREEN : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={!lines.length}
            onClick={() => setBilled(true)}
            className={`py-2.5 rounded-lg text-white font-semibold transition disabled:opacity-50 ${billed ? 'bg-emerald-600' : 'bg-blue-600 hover:bg-blue-700'}`}
          >
            {billed ? `✓ Paid ₹${total} by ${method}` : `Make Bill · ₹${total}`}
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
    <Frame title="Orders & Cashier Desk — try it">
      <div className="space-y-3">
        <div className="inline-flex p-1 rounded-lg bg-slate-200/70 text-[11px] font-semibold">
          {[
            ['live', 'Live Orders (1)'],
            ['cashier', `To Pay (${paidMethod ? 0 : 1})`],
            ['paid', `Paid Bills (${paidMethod ? 2 : 1})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-2.5 py-1 rounded-md transition ${tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'cashier' && (
          paidMethod ? (
            <div className={`${box} p-5 text-center space-y-2`}>
              <p className="text-sm font-bold text-emerald-700">✓ Table 4 settled via {paidMethod}</p>
              <p className="text-xs text-slate-500">Moved to Paid Bills and table is now free.</p>
              <button type="button" onClick={() => setPaidMethod(null)} className="text-xs font-semibold text-blue-600 hover:underline">
                Reset demo
              </button>
            </div>
          ) : (
            <div className={`${box} border-t-2 border-t-emerald-500 p-3.5 space-y-3`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-lg font-bold text-slate-900">Table 4</p>
                  <span className={pill(GREEN)}>Served · Collect Bill</span>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold uppercase text-slate-400">To Pay</p>
                  <p className="text-lg font-extrabold text-emerald-700 tabular-nums">₹672</p>
                </div>
              </div>
              <p className="text-xs text-slate-600">2× Cappuccino · 1× Veg Burger</p>
              <div className="grid grid-cols-3 gap-1.5 text-xs font-bold">
                {['Cash', 'UPI', 'Card'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaidMethod(m)}
                    className="py-2 rounded-lg border border-slate-300 bg-slate-50 text-slate-800 hover:bg-blue-600 hover:text-white hover:border-blue-600 transition"
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )
        )}

        {tab === 'live' && (
          <div className={`${box} border-t-2 border-t-blue-500 p-3.5 space-y-2`}>
            <div className="flex justify-between items-center">
              <p className="text-base font-bold text-slate-900">Table 2</p>
              <span className={pill(AMBER)}>New QR Order</span>
            </div>
            <p className="text-xs text-slate-600">2× Masala Fries · ₹399</p>
            <p className="text-[11px] font-semibold text-blue-700 bg-blue-50 rounded-md py-1.5 text-center">
              Enters &ldquo;To Pay&rdquo; only after served
            </p>
          </div>
        )}

        {tab === 'paid' && (
          <div className={`${box} divide-y divide-slate-100 text-xs`}>
            {paidMethod && (
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="font-semibold text-slate-900">Table 4 · {paidMethod}</span>
                <span className={pill(GREEN)}>Paid ₹672</span>
              </div>
            )}
            <div className="flex items-center justify-between px-3 py-2.5">
              <span className="font-semibold text-slate-900">Takeaway · UPI</span>
              <span className={pill(GREEN)}>Paid ₹231</span>
            </div>
          </div>
        )}
      </div>
    </Frame>
  );
}

export function TablesPreview() {
  const tables = [['1', 'Available'], ['2', 'Occupied'], ['3', 'Available'], ['4', 'To Pay'], ['5', 'Reserved'], ['6', 'Available']];
  const tones = { Available: GREEN, Occupied: AMBER, 'To Pay': BLUE, Reserved: 'bg-slate-100 text-slate-700 border-slate-200' };
  return (
    <Frame title="Tables & QR Ordering">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {tables.map(([n, s]) => (
          <div key={n} className={`${box} p-3 space-y-2`}>
            <p className="text-sm font-semibold text-slate-900">Table {n}</p>
            <span className={pill(tones[s])}>{s}</span>
            <p className="text-[11px] text-slate-500">
              {s === 'To Pay' ? 'Served · Collect bill' : s === 'Occupied' ? 'Active kitchen order' : 'Printable QR code'}
            </p>
          </div>
        ))}
      </div>
    </Frame>
  );
}

const STAGES = [
  ['New Orders', 'border-t-slate-400'],
  ['Preparing', 'border-t-blue-600'],
  ['Ready', 'border-t-emerald-600'],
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
          <div key={stage} className={`rounded-xl bg-slate-100 border border-slate-200 border-t-2 ${topCls} p-1.5 min-h-[9rem]`}>
            <p className="text-[11px] font-semibold text-slate-700 mb-1.5 px-0.5">{stage}</p>
            {tickets.filter((t) => (t[2] + tick) % 3 === col).map(([who, what]) => (
              <motion.div key={who} layoutId={`demo-${who}`} transition={{ duration: 0.45 }} className={`${box} p-2 mb-1.5 shadow-sm`}>
                <p className="text-xs sm:text-sm font-bold text-slate-900">{who}</p>
                <p className="text-[11px] text-slate-600">{what}</p>
              </motion.div>
            ))}
          </div>
        ))}
      </div>
    </Frame>
  );
}

// Interactive boutique QR Menu showcase — lets owners experience what their guests scan!
export function QrPreview() {
  const [filter, setFilter] = useState('all');
  const [cart, setCart] = useState({ Cappuccino: 1 });
  const visible = MENU.filter(([, , type]) => filter === 'all' || type === filter);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const total = visible.reduce((s, [n, p]) => s + (cart[n] || 0) * p, 0) +
    MENU.filter(([, , type]) => filter !== 'all' && type !== filter).reduce((s, [n, p]) => s + (cart[n] || 0) * p, 0);

  function bump(name, delta) {
    setCart((prev) => ({ ...prev, [name]: Math.max(0, (prev[name] || 0) + delta) }));
  }

  return (
    <Frame title="Customer QR Menu — try tapping">
      <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-1">
        <div className={`${box} p-4 text-center shrink-0`}>
          <QRCodeSVG value="Sample SwiftDesk table QR" size={110} title="Sample Table 4 QR code" aria-label="Sample Table 4 QR code" />
          <p className="text-xs font-bold text-slate-900 mt-2">Table 4</p>
          <p className="text-[11px] text-slate-600 mt-0.5">Scan with phone camera</p>
        </div>

        {/* Clean Phone Mockup */}
        <div className="w-full max-w-[290px] rounded-[26px] border-[5px] border-slate-900 bg-[#f8f8f6] overflow-hidden shadow-lg">
          <div className="bg-white px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-900">Blue Flame Café</p>
              <p className="text-[11px] text-slate-600">Table 4 · Dine-In</p>
            </div>
            <div className="flex gap-1">
              {[['all', 'All'], ['veg', 'Veg'], ['beverage', 'Drinks']].map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`px-2 py-0.5 rounded-full text-[9px] font-semibold border transition ${
                    filter === id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="p-2.5 space-y-2 max-h-56 overflow-y-auto">
            {visible.map(([name, price, type, desc]) => {
              const q = cart[name] || 0;
              return (
                <div key={name} className="rounded-xl bg-white border border-slate-200 p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0 text-left">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2.5 h-2.5 rounded-[3px] border flex items-center justify-center shrink-0 ${type === 'beverage' ? 'border-sky-500' : 'border-emerald-600'}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${type === 'beverage' ? 'bg-sky-500' : 'bg-emerald-600'}`} />
                      </span>
                      <p className="text-[11px] font-bold text-slate-900 truncate">{name}</p>
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-1 mt-0.5">{desc}</p>
                    <p className="text-[11px] font-bold text-slate-900 mt-0.5 tabular-nums">₹{price}</p>
                  </div>
                  {q > 0 ? (
                    <div className="inline-flex items-center gap-1.5 bg-emerald-600 text-white rounded-lg px-2 py-1 text-[10px] font-bold shrink-0">
                      <button type="button" onClick={() => bump(name, -1)} aria-label={`Remove ${name}`}>−</button>
                      <span className="w-3 text-center tabular-nums">{q}</span>
                      <button type="button" onClick={() => bump(name, 1)} aria-label={`Add ${name}`}>+</button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => bump(name, 1)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-emerald-700 text-[10px] font-bold hover:bg-emerald-50 shrink-0"
                    >
                      + ADD
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="p-2.5 bg-white border-t border-slate-200">
            <div className="rounded-xl bg-emerald-600 text-white px-3 py-2 flex items-center justify-between text-[11px] font-bold">
              <span>{count} item{count === 1 ? '' : 's'} · ₹{total}</span>
              <span>View Order →</span>
            </div>
          </div>
        </div>
      </div>
    </Frame>
  );
}
