import React, { useState } from 'react';
import { motion } from 'framer-motion';

const SLIPS = [
  { table: 'Table 4', item: '2× Cappuccino', from: [5, 12, -8], lane: 0, row: 0 },
  { table: 'Table 2', item: '2× Masala Fries', from: [58, 8, 7], lane: 1, row: 0 },
  { table: 'Takeaway', item: '1× Veg Burger', from: [32, 34, -5], lane: 2, row: 0 },
  { table: 'Table 7', item: '1× Margherita', from: [65, 50, -9], lane: 0, row: 1 },
  { table: 'Table 1', item: '3× Cold Coffee', from: [4, 58, 6], lane: 1, row: 1 },
  { table: 'Table 5', item: '1× Brownie', from: [40, 68, 8], lane: 2, row: 1 },
];

const LANES = [
  { label: 'New Orders', color: '#94a3b8' },
  { label: 'Preparing', color: '#2563eb' },
  { label: 'Ready', color: '#059669' },
];

function ChaosToOrder() {
  const [sorted, setSorted] = useState(true);

  return (
    <section id="story" className="px-4 sm:px-6 py-16 sm:py-20 bg-[#f8fafc] border-y border-slate-200">
      <div className="max-w-4xl mx-auto text-center">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          From paper slips to a calm kitchen
        </h2>
        <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
          Switch below to compare handwritten slips with live SwiftDesk order lanes.
        </p>

        <div className="mt-6 inline-flex p-1 rounded-xl bg-white border border-slate-200 shadow-sm">
          <button
            type="button"
            onClick={() => setSorted(false)}
            className={`relative px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
              !sorted ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {!sorted && (
              <motion.span
                layoutId="chaosTogglePill"
                transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-slate-100 border border-slate-200"
              />
            )}
            <span className="relative z-10">Without SwiftDesk</span>
          </button>

          <button
            type="button"
            onClick={() => setSorted(true)}
            className={`relative px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
              sorted ? 'text-white' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {sorted && (
              <motion.span
                layoutId="chaosTogglePill"
                transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-blue-600 shadow-sm"
              />
            )}
            <span className="relative z-10">With SwiftDesk</span>
          </button>
        </div>

        <div
          className={`relative w-full h-72 sm:h-80 mt-7 rounded-2xl border p-3 overflow-hidden transition-colors duration-300 ${
            sorted ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#f4f1ec] border-slate-300/80'
          }`}
        >
          {LANES.map((lane, i) => (
            <motion.div
              key={lane.label}
              animate={{ opacity: sorted ? 1 : 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-y-3 rounded-xl border border-slate-200 bg-slate-50 pointer-events-none"
              style={{ left: `${2 + i * 32.6}%`, width: '30.6%' }}
            >
              <p
                className="px-2.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 border-t-2 rounded-t-xl text-left"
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
              transition={{ type: 'spring', stiffness: 180, damping: 24 }}
              className="absolute w-[27.5%] rounded-xl border border-slate-200 bg-white p-2 sm:p-3 shadow-sm text-left"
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
