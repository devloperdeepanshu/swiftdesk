import { useEffect, useRef, useState } from 'react';

// Animates from the last shown number to the new one. Always ends on the exact value.
function CountUp({ value, format = (n) => Math.round(n), duration = 700 }) {
  const target = Number(value) || 0;
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [shown, setShown] = useState(reduced ? target : 0);
  const from = useRef(reduced ? target : 0);

  useEffect(() => {
    const start = from.current;
    if (reduced || start === target) {
      from.current = target;
      setShown(target);
      return undefined;
    }
    let frame;
    let began;
    const step = (now) => {
      began = began || now;
      const p = Math.min(1, (now - began) / duration);
      const next = p === 1 ? target : start + (target - start) * (1 - (1 - p) ** 3);
      from.current = next;
      setShown(next);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, reduced]);

  return format(shown);
}

export default CountUp;
