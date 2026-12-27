import React from 'react';
import { Banknote, CheckCircle2, ChefHat, Monitor, Smartphone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import useStoryScroll, { clamp } from './useStoryScroll';

const Box = ({ children }) => <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl">{children}</div>;

const STOPS = [
  {
    time: '8:02 PM', status: 'Scanned', title: 'The guest scans the table QR', text: 'The menu opens on their phone. No app, no sign-up.',
    art: <Box><div className="flex justify-center"><QRCodeSVG value="SwiftDesk sample table QR" size={120} /></div><p className="mt-3 text-center text-sm font-semibold">Table 4</p></Box>,
  },
  {
    time: '8:03 PM', status: 'Ordered', title: 'They order in their own time', text: 'No waving for a waiter. The order carries the table number with it.',
    art: <Box><p className="flex items-center gap-2 text-sm font-semibold"><Smartphone className="w-4 h-4" /> Menu · Table 4</p><p className="mt-3 flex justify-between text-sm"><span>2× Cappuccino</span><span>₹360</span></p><p className="flex justify-between text-sm"><span>1× Veg Burger</span><span>₹280</span></p><p className="mt-4 rounded-lg bg-[#2f5597] py-2 text-center text-sm font-semibold text-white">Place order</p></Box>,
  },
  {
    time: '8:03 PM', status: 'Cooking', title: 'The kitchen already has it', text: 'The ticket appears on the Kitchen Display. One tap starts preparing.',
    art: <Box><p className="flex items-center gap-2 text-sm text-slate-500"><ChefHat className="w-4 h-4" /> Kitchen Display</p><p className="mt-2 text-2xl font-bold">Table 4</p><p className="text-base font-semibold">2× Cappuccino<br />1× Veg Burger</p><p className="mt-4 rounded-lg bg-[#2f5597] py-2 text-center text-sm font-semibold text-white">Start preparing</p></Box>,
  },
  {
    time: '8:14 PM', status: 'Ready', title: 'Ready, and everyone knows', text: 'The cook marks it ready and the counter sees the change live.',
    art: <Box><CheckCircle2 className="mx-auto w-14 h-14 text-emerald-600" /><p className="mt-3 text-center text-xl font-bold">Table 4 is ready</p><p className="text-center text-sm text-slate-500">Serve it while it is hot</p></Box>,
  },
  {
    time: '8:41 PM', status: 'Paid', title: 'The bill takes one screen', text: 'The cashier records the payment on the computer and prints the receipt.',
    art: <Box><p className="flex items-center gap-2 text-sm text-slate-500"><Monitor className="w-4 h-4" /> Counter</p><p className="mt-3 flex justify-between text-sm"><span>Items</span><span>₹640</span></p><p className="flex justify-between text-sm"><span>GST 5%</span><span>₹32</span></p><p className="mt-1 flex justify-between border-t border-slate-200 pt-1 text-lg font-bold"><span>Total</span><span>₹672</span></p><p className="mt-4 flex items-center justify-center gap-2 rounded-lg bg-emerald-50 py-2 text-sm font-semibold text-emerald-700"><Banknote className="w-4 h-4" /> Paid by UPI</p></Box>,
  },
];

const Caption = ({ stop, className = '' }) => (
  <div className={className}>
    <p className="text-sm font-semibold text-[#7dd3fc]">{stop.time}</p>
    <h3 className="mt-1 text-2xl sm:text-4xl font-bold tracking-tight !text-white">{stop.title}</h3>
    <p className="mt-3 text-sm sm:text-lg text-[#cbd5e1]">{stop.text}</p>
  </div>
);

function OrderJourney() {
  const { ref, progress, still } = useStoryScroll();

  if (still) {
    return (
      <section className="bg-slate-900 px-4 py-16 space-y-14">
        {STOPS.map((s) => (
          <div key={s.status} className="max-w-3xl mx-auto grid sm:grid-cols-2 gap-6 items-center">
            <Caption stop={s} />
            {s.art}
          </div>
        ))}
      </section>
    );
  }

  // Hold on each stop, then glide to the next.
  const raw = progress * (STOPS.length - 1);
  const base = Math.floor(raw);
  const position = Math.min(STOPS.length - 1, base + clamp((raw - base - 0.25) / 0.5));
  const active = Math.round(position);

  return (
    <section ref={ref} aria-label="Follow one order from table to bill" className="h-[500vh] bg-slate-900">
      <div className="sticky top-16 h-[calc(100vh-4rem)] overflow-hidden flex flex-col">
        <p className="pt-5 text-center text-xs font-semibold uppercase tracking-[0.2em] text-[#94a3b8]">Follow one order · Table 4</p>
        <div className="flex-1 flex min-h-0" style={{ width: `${STOPS.length * 100}%`, transform: `translate3d(-${(position * 100) / STOPS.length}%, 0, 0)` }}>
          {STOPS.map((s, i) => (
            <div key={s.status} className="h-full flex items-center justify-center px-6" style={{ width: `${100 / STOPS.length}%` }}>
              <div className="w-full max-w-4xl grid md:grid-cols-2 gap-5 md:gap-12 items-center justify-items-center" style={{ opacity: clamp(1 - Math.abs(position - i) * 1.3) }}>
                <Caption stop={s} className="text-center md:text-left" />
                {s.art}
              </div>
            </div>
          ))}
        </div>

        <div className="max-w-3xl w-full mx-auto px-6 pb-6">
          <div className="h-1 rounded-full bg-white/15">
            <div className="h-full rounded-full bg-sky-400" style={{ width: `${(position / (STOPS.length - 1)) * 100}%` }} />
          </div>
          <ol className="mt-2 flex justify-between text-xs">
            {STOPS.map((s, i) => (
              <li key={s.status} className={i <= active ? 'font-semibold text-white' : 'text-[#94a3b8]'}>{s.status}</li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

export default OrderJourney;
