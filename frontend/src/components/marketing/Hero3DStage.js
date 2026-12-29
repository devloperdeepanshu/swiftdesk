import React, { useRef } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { CheckCircle2, ChefHat, Wallet } from 'lucide-react';
import { QrPreview } from './previews';

function Hero3DStage() {
  const ref = useRef(null);
  const reduced = useReducedMotion();

  const rawRotX = useMotionValue(2);
  const rawRotY = useMotionValue(-2);
  const rotateX = useSpring(rawRotX, { stiffness: 120, damping: 24, mass: 0.9 });
  const rotateY = useSpring(rawRotY, { stiffness: 120, damping: 24, mass: 0.9 });

  function handleMove(e) {
    if (reduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawRotX.set((0.5 - py) * 7);
    rawRotY.set((px - 0.5) * 9);
  }

  function handleLeave() {
    rawRotX.set(2);
    rawRotY.set(-2);
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className="relative max-w-4xl mx-auto pt-4 pb-6 px-2 sm:px-6"
      style={{ perspective: 1500 }}
    >
      <motion.div
        style={reduced ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative will-change-transform"
      >
        <div style={reduced ? undefined : { transform: 'translateZ(0px)' }}>
          <QrPreview />
        </div>

        {/* Calm Floating Companion Card — Kitchen */}
        <motion.div
          animate={reduced ? undefined : { y: [0, -5, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
          style={reduced ? undefined : { transform: 'translateZ(40px)' }}
          className="hidden md:flex absolute -left-6 top-10 items-center gap-2.5 rounded-2xl bg-white border border-slate-200 px-3.5 py-2.5 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.16)]"
        >
          <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <ChefHat className="w-4 h-4" />
          </span>
          <div className="text-left">
            <p className="text-[11px] font-medium text-slate-500">Kitchen Screen</p>
            <p className="text-xs font-bold text-slate-900">Table 4 · Preparing</p>
          </div>
        </motion.div>

        {/* Calm Floating Companion Card — Cashier */}
        <motion.div
          animate={reduced ? undefined : { y: [0, 5, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
          style={reduced ? undefined : { transform: 'translateZ(48px)' }}
          className="hidden md:flex absolute -right-5 bottom-8 items-center gap-2.5 rounded-2xl bg-white border border-slate-200 px-3.5 py-2.5 shadow-[0_14px_34px_-14px_rgba(15,23,42,0.16)]"
        >
          <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" />
          </span>
          <div className="text-left">
            <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
              Cashier <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            </p>
            <p className="text-xs font-bold text-slate-900 tabular-nums">₹672 · Paid UPI</p>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default Hero3DStage;
