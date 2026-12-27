import { useRef, useState } from 'react';
import { useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion';

export const clamp = (n) => Math.min(1, Math.max(0, n));

// Progress (0 to 1) of a tall section while its pinned content stays on screen.
export default function useStoryScroll() {
  const ref = useRef(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const [progress, setProgress] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', setProgress);
  return { ref, progress, still: Boolean(still) };
}
