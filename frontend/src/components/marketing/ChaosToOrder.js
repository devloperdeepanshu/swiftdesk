import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

const SLIPS = [
  { table: 'Table 4', item: '2× Cappuccino', from: [5, 10, -10], lane: 0, row: 0, accent: 'border-l-amber-500' },
  { table: 'Table 2', item: '2× Masala Fries', from: [58, 6, 9], lane: 1, row: 0, accent: 'border-l-blue-600' },
  { table: 'Takeaway', item: '1× Veg Burger', from: [32, 34, -6], lane: 2, row: 0, accent: 'border-l-emerald-600' },
  { table: 'Table 7', item: '1× Margherita', from: [65, 48, -12], lane: 0, row: 1, accent: 'border-l-amber-500' },
  { table: 'Table 1', item: '3× Cold Coffee', from: [4, 56, 8], lane: 1, row: 1, accent: 'border-l-blue-600' },
  { table: 'Table 5', item: '1× Brownie', from: [40, 66, 11], lane: 2, row: 1, accent: 'border-l-emerald-600' },
];

const LANES = [
  { label: 'New Orders', color: '#f59e0b', bg: 'bg-amber-50/70 border-amber-200/80' },
  { label: 'Preparing', color: '#2563eb', bg: 'bg-blue-50/70 border-blue-200/80' },
  { label: 'Ready', color: '#059669', bg: 'bg-emerald-50/70 border-emerald-200/80' },
];

function ChaosToOrder() {
  const [sorted, setSorted] = useState(true);

  return (
    <section
      id="story"
      className="relative px-4 sm:px-6 py-16 sm:py-20 bg-gradient-to-b from-white via-[#f8fafc] to-white border-y border-slate-200"
    >
      <div className="max-w-4xl mx-auto text-center">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-xs font-semibold text-orange-800">
          Friday Rush, Solved
        </span>
        <h2 className="mt-3 text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
          From paper-slip chaos to a calm kitchen
        </h2>
        <p className="mt-2.5 text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
          Toggle below to see how one busy shift looks with scattered handwritten slips versus live SwiftDesk lanes.
        </p>

        <div className="mt-6 inline-flex p-1.5 rounded-2xl bg-slate-100 border border-slate-200 shadow-inner">
          <button
            type="button"
            onClick={() => setSorted(false)}
            className={`relative inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition active:scale-[0.97] ${
              !sorted ? 'text-rose-800' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {!sorted && (
              <motion.span
                layoutId="chaosTogglePill"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-white shadow-sm border border-rose-200"
              />
            )}
            <AlertCircle className="w-3.5 h-3.5 relative z-10" />
            <span className="relative z-10">Without SwiftDesk</span>
          </button>

          <button
            type="button"
            onClick={() => setSorted(true)}
            className={`relative inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition active:scale-[0.97] ${
              sorted ? 'text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {sorted && (
              <motion.span
                layoutId="chaosTogglePill"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 shadow-md"
              />
            )}
            <CheckCircle2 className="w-3.5 h-3.5 relative z-10" />
            <span className="relative z-10">With SwiftDesk</span>
          </button>
        </div>

        <div
          className={`relative w-full h-72 sm:h-80 mt-7 rounded-2xl border-2 p-3 overflow-hidden transition-colors duration-300 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.18)] ${
            sorted
              ? 'bg-gradient-to-br from-slate-50 via-blue-50/30 to-emerald-50/30 border-blue-200/80'
              : 'bg-gradient-to-br from-[#fbf3e8] to-[#f8e7dc] border-amber-300/80'
          }`}
        >
          {LANES.map((lane, i) => (
            <motion.div
              key={lane.label}
              animate={{ opacity: sorted ? 1 : 0, scale: sorted ? 1 : 0.97 }}
              transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
              className={`absolute inset-y-3 rounded-xl border pointer-events-none ${lane.bg}`}
              style={{ left: `${2 + i * 32.6}%`, width: '30.6%' }}
            >
              <p
                className="px-2.5 py-2 text-xs sm:text-sm font-bold text-slate-800 border-t-4 rounded-t-xl text-left"
                style={{ borderColor: lane.color }}
              >
                {lane.label}
              </p>
            </motion.div>
          ))}

          {SLIPS.map((s) => (
            <motion.div
              key={s.table}
              animate={{
                left: sorted ? `${3.5 + s.lane * 32.6}%` : `${s.from[0]}%`,
                top: sorted ? `${22 + s.row * 34}%` : `${s.from[1]}%`,
                rotate: sorted ? 0 : s.from[2],
              }}
              transition={{ type: 'spring', stiffness: 200, damping: 24 }}
              className={`absolute w-[27.5%] rounded-xl border border-slate-200 border-l-4 ${
                sorted ? s.accent : 'border-l-amber-400'
              } bg-white p-2 sm:p-3 shadow-md text-left`}
            >
              <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{s.table}</p>
              <p className="text-[11px] sm:text-xs text-slate-600 truncate">{s.item}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default ChaosToOrder;
