import React, { useState } from 'react';
import { motion } from 'framer-motion';

const SLIPS = [
  { table: 'Table 4', item: '2× Cappuccino', from: [5, 10, -10], lane: 0, row: 0 },
  { table: 'Table 2', item: '2× Masala Fries', from: [58, 6, 9], lane: 1, row: 0 },
  { table: 'Takeaway', item: '1× Veg Burger', from: [32, 34, -6], lane: 2, row: 0 },
  { table: 'Table 7', item: '1× Margherita', from: [65, 48, -12], lane: 0, row: 1 },
  { table: 'Table 1', item: '3× Cold Coffee', from: [4, 56, 8], lane: 1, row: 1 },
  { table: 'Table 5', item: '1× Brownie', from: [40, 66, 11], lane: 2, row: 1 },
];

const LANES = ['New Orders', 'Preparing', 'Ready'];
const EDGE = ['#d97706', '#2563eb', '#059669'];

function ChaosToOrder() {
  const [sorted, setSorted] = useState(true);

  return (
    <section id="story" className="px-4 sm:px-6 py-14 sm:py-16 bg-white border-y border-slate-200">
      <div className="max-w-4xl mx-auto text-center">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          From paper-slip chaos to a calm kitchen
        </h2>
        <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
          Switch to see how SwiftDesk organizes a busy Friday rush in real time.
        </p>

        <div className="mt-5 inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => setSorted(false)}
            className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
              !sorted ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Without SwiftDesk
          </button>
          <button
            type="button"
            onClick={() => setSorted(true)}
            className={`px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
              sorted ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            With SwiftDesk
          </button>
        </div>

        <div
          className={`relative w-full h-72 sm:h-80 mt-6 rounded-2xl border p-3 overflow-hidden transition-colors duration-300 ${
            sorted ? 'bg-slate-50 border-slate-200' : 'bg-[#f6efe6] border-amber-200/70'
          }`}
        >
          {LANES.map((lane, i) => (
            <motion.div
              key={lane}
              animate={{ opacity: sorted ? 1 : 0 }}
              transition={{ duration: 0.25 }}
              className="absolute inset-y-3 rounded-xl border border-slate-200 bg-white/80 pointer-events-none"
              style={{ left: `${2 + i * 32.6}%`, width: '30.6%' }}
            >
              <p
                className="px-2 py-2 text-xs sm:text-sm font-semibold text-slate-700 border-t-4 rounded-t-xl text-left"
                style={{ borderColor: EDGE[i] }}
              >
                {lane}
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
              transition={{ type: 'spring', stiffness: 180, damping: 22 }}
              className="absolute w-[27.5%] rounded-lg border border-slate-200 bg-white p-2 sm:p-3 shadow-sm text-left"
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
