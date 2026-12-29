import React, { useRef } from 'react';
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';

function Tilt3DCard({
  children,
  className = '',
  maxTilt = 3.5,
  glare = true,
  perspective = 1200,
}) {
  const ref = useRef(null);
  const reduced = useReducedMotion();

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const spotX = useMotionValue(50);
  const spotY = useMotionValue(50);
  const spotOpacity = useMotionValue(0);

  const rotateX = useSpring(rawX, { stiffness: 180, damping: 28, mass: 0.7 });
  const rotateY = useSpring(rawY, { stiffness: 180, damping: 28, mass: 0.7 });
  const glow = useMotionTemplate`radial-gradient(380px circle at ${spotX}% ${spotY}%, rgba(37, 99, 235, 0.06), transparent 68%)`;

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
            className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
          />
        )}
      </motion.div>
    </div>
  );
}

export default Tilt3DCard;
