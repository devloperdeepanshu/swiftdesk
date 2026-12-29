import React, { useRef } from 'react';
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';

function Tilt3DCard({
  children,
  className = '',
  maxTilt = 7,
  glare = true,
  perspective = 1100,
}) {
  const ref = useRef(null);
  const reduced = useReducedMotion();

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const spotX = useMotionValue(50);
  const spotY = useMotionValue(50);
  const spotOpacity = useMotionValue(0);

  const rotateX = useSpring(rawX, { stiffness: 220, damping: 26, mass: 0.6 });
  const rotateY = useSpring(rawY, { stiffness: 220, damping: 26, mass: 0.6 });
  const glow = useMotionTemplate`radial-gradient(360px circle at ${spotX}% ${spotY}%, rgba(0, 194, 255, 0.14), rgba(22, 119, 255, 0.06) 45%, transparent 72%)`;

  function handleMove(e) {
    if (reduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawX.set((0.5 - py) * maxTilt * 2);
    rawY.set((px - 0.5) * maxTilt * 2);
    spotX.set(px * 100);
    spotY.set(py * 100);
    spotOpacity.set(1);
  }

  function handleLeave() {
    rawX.set(0);
    rawY.set(0);
    spotOpacity.set(0);
  }

  return (
    <div style={{ perspective }} className="w-full">
      <motion.div
        ref={ref}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        style={reduced ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className={`relative will-change-transform ${className}`}
      >
        {children}
        {glare && !reduced && (
          <motion.div
            aria-hidden="true"
            style={{ background: glow, opacity: spotOpacity }}
            transition={{ duration: 0.25 }}
            className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
          />
        )}
      </motion.div>
    </div>
  );
}

export default Tilt3DCard;
