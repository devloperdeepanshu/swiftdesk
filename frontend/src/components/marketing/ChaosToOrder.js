import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

const SLIPS = [
  { table: 'Table 4', item: '2× Cappuccino', from: [5, 12, -12], lane: 0, row: 0, rim: 'border-l-[#38BDF8]' },
  { table: 'Table 2', item: '2× Masala Fries', from: [58, 6, 10], lane: 1, row: 0, rim: 'border-l-[#1677FF]' },
  { table: 'Takeaway', item: '1× Veg Burger', from: [32, 34, -7], lane: 2, row: 0, rim: 'border-l-[#00C2FF]' },
  { table: 'Table 7', item: '1× Margherita', from: [65, 50, -14], lane: 0, row: 1, rim: 'border-l-[#38BDF8]' },
  { table: 'Table 1', item: '3× Cold Coffee', from: [4, 58, 9], lane: 1, row: 1, rim: 'border-l-[#1677FF]' },
  { table: 'Table 5', item: '1× Brownie', from: [40, 68, 12], lane: 2, row: 1, rim: 'border-l-[#00C2FF]' },
];

const LANES = [
  { label: 'New Orders', color: '#38BDF8' },
  { label: 'Preparing', color: '#1677FF' },
  { label: 'Ready', color: '#00C2FF' },
];

function ChaosToOrder() {
  const [sorted, setSorted] = useState(true);

  return (
    <section
      id="story"
      className="relative px-4 sm:px-6 py-16 sm:py-24 border-y border-[#1677FF]/15"
      style={{
        background:
          'radial-gradient(ellipse 60% 50% at 50% 0%, rgba(22,119,255,0.14), transparent 70%), #040B1C',
      }}
    >
      <div className="max-w-4xl mx-auto text-center">
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#1677FF]/15 border border-[#00C2FF]/30 text-xs font-semibold text-[#38BDF8]">
          Shift Transformation
        </span>
        <h2 className="mt-3 text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
          From paper-slip chaos to structured lanes
        </h2>
        <p className="mt-2.5 text-sm sm:text-base text-slate-400 max-w-xl mx-auto leading-relaxed">
          Switch to compare scattered counter slips against real-time SwiftDesk Kitchen Display lanes.
        </p>

        <div className="mt-6 inline-flex p-1.5 rounded-2xl bg-[#071530] border border-[#1677FF]/25">
          <button
            type="button"
            onClick={() => setSorted(false)}
            className={`relative inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition active:scale-[0.97] ${
              !sorted ? 'text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {!sorted && (
              <motion.span
                layoutId="chaosTogglePill"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-slate-700/80 border border-slate-500/50"
              />
            )}
            <AlertCircle className="w-3.5 h-3.5 relative z-10" />
            <span className="relative z-10">Without SwiftDesk</span>
          </button>

          <button
            type="button"
            onClick={() => setSorted(true)}
            className={`relative inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition active:scale-[0.97] ${
              sorted ? 'text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {sorted && (
              <motion.span
                layoutId="chaosTogglePill"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                className="absolute inset-0 rounded-xl sd-brand-btn"
              />
            )}
            <CheckCircle2 className="w-3.5 h-3.5 relative z-10" />
            <span className="relative z-10">With SwiftDesk</span>
          </button>
        </div>

        <div style={{ perspective: 1200 }} className="mt-8">
          <motion.div
            animate={{ rotateX: sorted ? 8 : 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 24 }}
            style={{ transformStyle: 'preserve-3d' }}
            className={`relative w-full h-72 sm:h-80 rounded-2xl border p-3 overflow-hidden transition-colors duration-300 shadow-[0_32px_70px_-24px_rgba(0,102,255,0.35)] ${
              sorted
                ? 'bg-[#06122B] border-[#1677FF]/40'
                : 'bg-[#0A1324] border-slate-700/70'
            }`}
          >
            {LANES.map((lane, i) => (
              <motion.div
                key={lane.label}
                animate={{ opacity: sorted ? 1 : 0, scale: sorted ? 1 : 0.96 }}
                transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                className="absolute inset-y-3 rounded-xl border border-[#1677FF]/20 bg-[#0B1B3D]/60 pointer-events-none"
                style={{ left: `${2 + i * 32.6}%`, width: '30.6%' }}
              >
                <p
                  className="px-2.5 py-2 text-xs sm:text-sm font-bold text-slate-100 border-t-2 rounded-t-xl text-left"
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
                transition={{ type: 'spring', stiffness: 190, damping: 23 }}
                className={`absolute w-[27.5%] rounded-xl border border-[#1677FF]/30 border-l-4 ${
                  sorted ? s.rim : 'border-l-slate-500'
                } bg-[#0D214A]/95 p-2 sm:p-3 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.65)] text-left`}
              >
                <p className="text-xs sm:text-sm font-bold text-white truncate">{s.table}</p>
                <p className="text-[11px] sm:text-xs text-slate-300 truncate">{s.item}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}

export default ChaosToOrder;
