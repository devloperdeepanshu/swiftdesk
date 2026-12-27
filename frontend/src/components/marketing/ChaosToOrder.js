import React from 'react';
import useStoryScroll, { clamp } from './useStoryScroll';

// Each slip: where it lies in the mess [x, y, tilt], then its lane and row once sorted.
const SLIPS = [
  { table: 'Table 4', item: '2× Cappuccino', from: [6, 12, -14], lane: 0, row: 0 },
  { table: 'Table 2', item: '2× Masala Fries', from: [58, 4, 11], lane: 1, row: 0 },
  { table: 'Takeaway', item: '1× Veg Burger', from: [33, 38, -6], lane: 2, row: 0 },
  { table: 'Table 7', item: '1× Margherita', from: [68, 48, -17], lane: 0, row: 1 },
  { table: 'Table 1', item: '3× Cold Coffee', from: [2, 60, 9], lane: 1, row: 1 },
  { table: 'Table 5', item: '1× Brownie', from: [42, 70, 16], lane: 2, row: 1 },
  { table: 'Table 3', item: '2× Veg Burger', from: [20, 22, 19], lane: 0, row: 2 },
  { table: 'Table 6', item: '1× Cold Coffee', from: [52, 26, -9], lane: 1, row: 2 },
];
const LANES = ['New Orders', 'Preparing', 'Ready'];
const EDGE = ['#d97706', '#2f5597', '#047857'];
const mix = (a, b, t) => a + (b - a) * t;

function ChaosToOrder() {
  const { ref, progress, still } = useStoryScroll();
  const t = still ? 1 : clamp((progress - 0.12) / 0.6);
  const eased = t * t * (3 - 2 * t);
  const sorted = t > 0.6;

  return (
    <section ref={ref} id="story" aria-label="From scattered order slips to an organised kitchen" className={still ? '' : 'h-[260vh]'}>
      <div className={`${still ? 'py-16' : 'sticky top-16 h-[calc(100vh-4rem)]'} flex flex-col items-center justify-center px-4 overflow-hidden transition-colors duration-500 ${sorted ? 'bg-white' : 'bg-[#f3eee6]'}`}>
        <p className="text-sm font-semibold text-blue-600">{sorted ? 'With SwiftDesk' : 'Friday, 8 PM'}</p>
        <h2 className="mt-1 text-2xl sm:text-4xl font-bold tracking-tight text-center text-slate-900">
          {sorted ? 'Same rush. Now in order.' : 'Every table wants something. Now.'}
        </h2>
        <p className="mt-2 text-sm text-slate-600 text-center">
          {sorted ? 'Each order sits where the kitchen can see it.' : 'Paper slips pile up. Keep scrolling to sort them.'}
        </p>

        <div className="relative w-full max-w-3xl h-[22rem] sm:h-96 mt-6">
          {LANES.map((lane, i) => (
            <div key={lane} className="absolute inset-y-0 rounded-xl border border-slate-200 bg-slate-100" style={{ left: `${i * 34}%`, width: '32%', opacity: eased }}>
              <p className="px-2 py-2 text-xs sm:text-sm font-semibold text-slate-700 border-t-4 rounded-t-xl" style={{ borderColor: EDGE[i] }}>{lane}</p>
            </div>
          ))}
          {SLIPS.map((s) => (
            <div
              key={s.table}
              className="absolute w-[29%] sm:w-[28%] rounded-lg border border-slate-200 bg-white p-2 sm:p-3 shadow-md"
              style={{
                left: `${mix(s.from[0], s.lane * 34 + 1.5, eased)}%`,
                top: `${mix(s.from[1], 14 + s.row * 27, eased)}%`,
                transform: `rotate(${mix(s.from[2], 0, eased)}deg)`,
              }}
            >
              <p className="text-xs sm:text-sm font-bold text-slate-900">{s.table}</p>
              <p className="text-[11px] sm:text-xs text-slate-600">{s.item}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default ChaosToOrder;
