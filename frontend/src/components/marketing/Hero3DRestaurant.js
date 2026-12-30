import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChefHat, Coffee, Flame, QrCode, Utensils, Wallet } from 'lucide-react';
import { createRestaurantScene } from './restaurantScene';

const DISHES = [
  { id: 'coffee', icon: Coffee, name: 'Cold Coffee', price: 180 },
  { id: 'burger', icon: Utensils, name: 'Veg Burger', price: 280 },
  { id: 'pizza', icon: Flame, name: 'Pizza', price: 320 },
];

const LEGS = [
  { ms: 1550, from: 'table', to: 'kitchen', kind: 'ticket' },
  { ms: 2100, cooking: true },
  { ms: 1550, from: 'kitchen', to: 'table', kind: 'plate' },
  { ms: 750 },
  { ms: 1450, from: 'table', to: 'cashier', kind: 'bill' },
];
const STEPS = ['Ordered', 'Cooking', 'Served', 'Paid'];
const STEP_OF_LEG = [0, 1, 2, 2, 2];

const STAGE_LABELS = [
  ['table', '01', 'Table 4 · QR', QrCode],
  ['kitchen', '02', 'Kitchen (KDS)', ChefHat],
  ['cashier', '03', 'Cashier · Paid', Wallet],
];

function Hero3DRestaurant() {
  const canvasRef = useRef(null);
  const labels = useRef({});
  const run = useRef(null);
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
    `Table 4 ordered ${dish.name} — ticket sent to Kitchen`,
    `Kitchen is cooking the ${dish.name}`,
    `${dish.name} served to Table 4`,
    `Bill paid · ₹${dish.price}. Table ready for next guest!`,
  ][step] || 'Tap any dish to watch the order travel live';

  return (
    <section className="sd-stage" aria-labelledby="hero-title">
      <canvas ref={canvasRef} className="sd-stage-canvas" aria-hidden="true" />
      <div className="sd-stage-shade" aria-hidden="true" />

      {!noWebgl && (
        <div aria-hidden="true">
          {STAGE_LABELS.map(([key, num, text, Icon]) => (
            <span key={key} ref={(el) => { labels.current[key] = el; }} className="sd-stage-label">
              <span className="sd-stage-num">{num}</span>
              <Icon className="w-3.5 h-3.5 text-[#1a44c2]" />
              <span>{text}</span>
            </span>
          ))}
        </div>
      )}

      <div className="sd-stage-content">
        <div className="sd-stage-copy">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 border border-slate-200 text-xs font-bold text-[#1a44c2] shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-600" aria-hidden="true" />
            For restaurants, cafés &amp; bakeries
          </span>

          <h1 id="hero-title" className="sd-stage-title">
            One Platform.<br /><span>Every Order.</span>
          </h1>

          <p className="mt-4 text-base sm:text-lg text-slate-700 max-w-[36ch] leading-relaxed">
            Your guest scans, the kitchen cooks, the cashier collects. All synced live across every screen you already own.
          </p>

          <div className="sd-stage-demo">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#1a44c2]">
              Try it · You are at Table 4
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {DISHES.map((d) => {
                const Icon = d.icon;
                const active = dish.id === d.id && step >= 0;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => send(d)}
                    className={`sd-dish ${active ? 'sd-dish-on' : ''}`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{d.name}</span>
                    <em>₹{d.price}</em>
                  </button>
                );
              })}
            </div>
            <ol className="mt-3 grid grid-cols-4 gap-1.5">
              {STEPS.map((label, i) => (
                <li
                  key={label}
                  className={`sd-step ${i <= step ? (i === 3 ? 'sd-step-paid' : 'sd-step-on') : ''}`}
                >
                  {label}
                </li>
              ))}
            </ol>
            <p className="mt-2.5 text-sm font-semibold text-slate-900" role="status">
              {status}
            </p>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row gap-3">
            <Link to="/register" className="sd-stage-cta">
              Start 14-Day Free Trial <ArrowRight className="w-4 h-4" />
            </Link>
            <a href="#product" className="sd-stage-ghost">See the product</a>
          </div>
          <p className="mt-3 text-xs font-medium text-slate-600">
            No card required · Zero auto-debit · Setup in 5 minutes
          </p>
        </div>
      </div>
    </section>
  );
}

export default Hero3DRestaurant;
