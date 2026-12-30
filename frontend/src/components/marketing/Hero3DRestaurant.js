import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { createRestaurantScene } from './restaurantScene';

const DISHES = [
  { id: 'coffee', emoji: '☕', name: 'Cold Coffee', price: 180 },
  { id: 'burger', emoji: '🍔', name: 'Veg Burger', price: 280 },
  { id: 'pizza', emoji: '🍕', name: 'Pizza', price: 320 },
];

// Each leg of the demo order: how long it lasts and what flies across the room.
const LEGS = [
  { ms: 1600, from: 'table', to: 'kitchen', kind: 'ticket' },
  { ms: 2200, cooking: true },
  { ms: 1600, from: 'kitchen', to: 'table', kind: 'plate' },
  { ms: 800 },
  { ms: 1500, from: 'table', to: 'cashier', kind: 'bill' },
];
const STEPS = ['Ordered', 'Cooking', 'Served', 'Paid'];
const STEP_OF_LEG = [0, 1, 2, 2, 2];

function Hero3DRestaurant() {
  const canvasRef = useRef(null);
  const labels = useRef({});
  const run = useRef(null); // { start } of the order in flight
  const wake = useRef(() => {});
  const [dish, setDish] = useState(DISHES[1]);
  const [step, setStep] = useState(-1);
  const [noWebgl, setNoWebgl] = useState(false);

  const send = useCallback((next) => {
    setDish(next);
    setStep(0);
    run.current = { start: performance.now() };
    wake.current();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const scene = createRestaurantScene(canvas);
    if (!scene) setNoWebgl(true);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const pointer = [0, 0];
    const eased = [0, 0];
    let frame = 0;
    let visible = true;
    let shownStep = -1;

    const tick = (now) => {
      frame = 0;
      eased[0] += (pointer[0] - eased[0]) * 0.06;
      eased[1] += (pointer[1] - eased[1]) * 0.06;

      let order = null;
      let cooking = false;
      if (run.current) {
        let elapsed = now - run.current.start;
        let i = 0;
        while (i < LEGS.length && elapsed > LEGS[i].ms) { elapsed -= LEGS[i].ms; i += 1; }
        const leg = LEGS[i];
        const nextStep = leg ? STEP_OF_LEG[i] : 3;
        if (nextStep !== shownStep) { shownStep = nextStep; setStep(nextStep); }
        if (!leg) { run.current = null; shownStep = -1; }
        else {
          cooking = Boolean(leg.cooking);
          if (leg.from) order = { ...leg, t: Math.max(0, elapsed) / leg.ms };
        }
      }

      const spots = scene?.render({ time: reduced ? 0 : now / 1000, pointer: eased, order, cooking });
      if (spots) {
        Object.entries(spots).forEach(([key, [x, y]]) => {
          const el = labels.current[key];
          if (el) el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
        });
      }
      // Keep drawing only while it can be seen; reduced motion draws on demand.
      if (visible && !document.hidden && (!reduced || run.current)) frame = requestAnimationFrame(tick);
    };

    wake.current = () => { if (!frame) frame = requestAnimationFrame(tick); };
    const move = (e) => {
      if (reduced) return;
      pointer[0] = (e.clientX / window.innerWidth) * 2 - 1;
      pointer[1] = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const observer = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake.current(); })
      : null;
    observer?.observe(canvas);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('resize', wake.current);
    document.addEventListener('visibilitychange', wake.current);
    wake.current();
    // Play one order on arrival so the room is doing something straight away.
    const auto = reduced ? 0 : window.setTimeout(() => send(DISHES[1]), 900);
    const resize = wake.current;

    return () => {
      window.clearTimeout(auto);
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', resize);
      scene?.dispose();
    };
  }, [send]);

  const status = [
    `Table 4 ordered ${dish.name}`,
    `Kitchen is cooking the ${dish.name}`,
    `${dish.name} is on its way to Table 4`,
    `Bill paid · ₹${dish.price}. Table done!`,
  ][step] || 'Pick a dish and watch it travel';

  return (
    <section className="sd-stage" aria-labelledby="hero-title">
      <canvas ref={canvasRef} className="sd-stage-canvas" aria-hidden="true" />
      <div className="sd-stage-shade" aria-hidden="true" />

      {!noWebgl && (
        <div aria-hidden="true">
          {[['table', '🪑', 'Table 4'], ['kitchen', '👨‍🍳', 'Kitchen'], ['cashier', '🧾', 'Cashier']].map(([key, emoji, text]) => (
            <span key={key} ref={(el) => { labels.current[key] = el; }} className="sd-stage-label">
              <b>{emoji}</b> {text}
            </span>
          ))}
        </div>
      )}

      <div className="sd-stage-content">
        <div className="sd-stage-copy">
          <p className="text-sm font-semibold text-[#f6c177]">For restaurants, cafés &amp; bakeries</p>
          <h1 id="hero-title" className="sd-stage-title">One Platform.<br />Every Order.</h1>
          <p className="mt-4 text-base sm:text-lg text-[#eaded3] max-w-[34ch] leading-relaxed">
            Your guest scans, the kitchen cooks, the cashier collects. All live, on the screens you already have.
          </p>

          <div className="sd-stage-demo">
            <p className="text-xs font-bold uppercase tracking-wider text-[#f6c177]">Try it: you are at Table 4</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {DISHES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => send(d)}
                  className={`sd-dish ${dish.id === d.id && step >= 0 ? 'sd-dish-on' : ''}`}
                >
                  <span aria-hidden="true">{d.emoji}</span> {d.name} <em>₹{d.price}</em>
                </button>
              ))}
            </div>
            <ol className="mt-3 grid grid-cols-4 gap-1.5">
              {STEPS.map((label, i) => (
                <li key={label} className={`sd-step ${i <= step ? 'sd-step-on' : ''}`}>{label}</li>
              ))}
            </ol>
            <p className="mt-2 text-sm font-semibold text-[#fdf6ee]" role="status">{status}</p>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row gap-3">
            <Link to="/register" className="sd-stage-cta">
              Start 14-Day Free Trial <ArrowRight className="w-4 h-4" />
            </Link>
            <a href="#product" className="sd-stage-ghost">See the product</a>
          </div>
          <p className="mt-3 text-xs text-[#bfae9f]">No card required · Setup in 5 minutes</p>
        </div>
      </div>
    </section>
  );
}

export default Hero3DRestaurant;
