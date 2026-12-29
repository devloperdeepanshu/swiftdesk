import React, { useRef } from 'react';
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { CheckCircle2, ChefHat, QrCode, Wallet } from 'lucide-react';
import { DashboardPreview } from './previews';

function Hero3DStage() {
  const ref = useRef(null);
  const reduced = useReducedMotion();

  const rawRotX = useMotionValue(6);
  const rawRotY = useMotionValue(-4);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(35);

  const rotateX = useSpring(rawRotX, { stiffness: 140, damping: 22, mass: 0.8 });
  const rotateY = useSpring(rawRotY, { stiffness: 140, damping: 22, mass: 0.8 });
  const sheen = useMotionTemplate`radial-gradient(520px circle at ${glareX}% ${glareY}%, rgba(0, 194, 255, 0.16), transparent 62%)`;

  function handleMove(e) {
    if (reduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawRotX.set((0.5 - py) * 14 + 3);
    rawRotY.set((px - 0.5) * 16);
    glareX.set(px * 100);
    glareY.set(py * 100);
  }

  function handleLeave() {
    rawRotX.set(6);
    rawRotY.set(-4);
    glareX.set(50);
    glareY.set(35);
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className="relative max-w-5xl mx-auto pt-4 pb-8 sm:pb-12 px-1 sm:px-6"
      style={{ perspective: 1600 }}
    >
      {/* Atmospheric Electric Blue Halo underneath 3D Stage */}
      <div
        aria-hidden="true"
        className="absolute inset-x-10 bottom-0 h-44 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(22,119,255,0.42),rgba(0,194,255,0.12)_45%,transparent_72%)] blur-2xl pointer-events-none"
      />

      <motion.div
        style={
          reduced
            ? undefined
            : { rotateX, rotateY, transformStyle: 'preserve-3d' }
        }
        className="relative will-change-transform"
      >
        {/* Base 3D Dashboard Plane */}
        <div
          className="relative rounded-2xl p-[1px] bg-gradient-to-b from-[#00C2FF]/60 via-[#1677FF]/35 to-[#1677FF]/10 shadow-[0_38px_90px_-28px_rgba(0,102,255,0.45)]"
          style={reduced ? undefined : { transform: 'translateZ(0px)' }}
        >
          <div className="relative rounded-2xl overflow-hidden bg-[#06112A]">
            <DashboardPreview />
            {!reduced && (
              <motion.div
                aria-hidden="true"
                style={{ background: sheen }}
                className="pointer-events-none absolute inset-0"
              />
            )}
          </div>
        </div>

        {/* Floating 3D Layer 1 — Incoming QR Order Ticket (Left) */}
        <motion.div
          animate={reduced ? undefined : { y: [0, -7, 0] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
          style={reduced ? undefined : { transform: 'translateZ(56px)' }}
          className="hidden md:block absolute -left-6 lg:-left-10 bottom-12 w-56 rounded-2xl bg-[#071530]/92 backdrop-blur-xl border border-[#1677FF]/45 p-3.5 text-left shadow-[0_24px_48px_-16px_rgba(2,8,23,0.9),0_0_24px_rgba(22,119,255,0.25)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#38BDF8]">
              <QrCode className="w-3.5 h-3.5" /> Live QR Order
            </span>
            <span className="w-2 h-2 rounded-full bg-[#00C2FF] animate-pulse" />
          </div>
          <p className="mt-1.5 text-sm font-bold text-white">Table 4</p>
          <p className="text-[11px] text-slate-300 mt-0.5">2× Cappuccino · 1× Burger</p>
        </motion.div>

        {/* Floating 3D Layer 2 — Kitchen Display Ready Chip (Top Right) */}
        <motion.div
          animate={reduced ? undefined : { y: [0, 6, 0] }}
          transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
          style={reduced ? undefined : { transform: 'translateZ(72px)' }}
          className="hidden md:flex absolute -right-5 lg:-right-8 top-10 items-center gap-2.5 rounded-2xl bg-[#071530]/92 backdrop-blur-xl border border-[#00C2FF]/45 px-4 py-2.5 shadow-[0_24px_48px_-16px_rgba(2,8,23,0.9),0_0_24px_rgba(0,194,255,0.22)]"
        >
          <div className="w-8 h-8 rounded-xl bg-[#1677FF]/25 border border-[#00C2FF]/40 flex items-center justify-center text-[#38BDF8]">
            <ChefHat className="w-4 h-4" />
          </div>
          <div className="text-left">
            <p className="text-[11px] font-semibold text-[#38BDF8]">Kitchen Screen</p>
            <p className="text-xs font-bold text-white">Table 4 · Ready</p>
          </div>
        </motion.div>

        {/* Floating 3D Layer 3 — Cashier 1-Tap Payment Confirmation (Bottom Right) */}
        <motion.div
          animate={reduced ? undefined : { y: [0, -5, 0] }}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
          style={reduced ? undefined : { transform: 'translateZ(60px)' }}
          className="hidden md:block absolute -right-4 lg:-right-8 -bottom-5 w-52 rounded-2xl bg-[#071530]/95 backdrop-blur-xl border border-[#1677FF]/50 p-3.5 text-left shadow-[0_26px_54px_-16px_rgba(2,8,23,0.95),0_0_26px_rgba(22,119,255,0.28)]"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#38BDF8]">
            <span className="inline-flex items-center gap-1"><Wallet className="w-3.5 h-3.5" /> Cashier Desk</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-[#00C2FF]" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-lg font-extrabold text-white tabular-nums">₹672</span>
            <span className="text-[11px] font-semibold text-[#38BDF8]">Paid · UPI</span>
          </div>
        </motion.div>
      </motion.div>

      <p className="hidden md:block mt-5 text-[11px] font-medium tracking-wide text-slate-400/80">
        Move your cursor to tilt the live 3D workspace preview
      </p>
    </div>
  );
}

export default Hero3DStage;
