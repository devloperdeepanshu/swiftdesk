import React, { useEffect, useRef, useState } from 'react';

// The SwiftDesk crew: their eyes follow you, they look away from passwords,
// and each one introduces a feature as they come on board.
export const CREW = [
  { id: 'qr', name: 'Tenty', role: 'QR Ordering', line: 'Guests scan the table QR and order from their own phone. No app to install.' },
  { id: 'chef', name: 'Billu Chef', role: 'Kitchen Display', line: 'Every order lands on my kitchen screen the moment it is placed.' },
  { id: 'bill', name: 'Rasid', role: 'POS Billing', line: 'I make the bill at the counter and take cash, UPI or card.' },
  { id: 'coin', name: 'Sikka', role: 'Sales Reports', line: 'I show what sold today and how the money came in.' },
];

const INK = '#0b1736';

function Eye({ x, y, happy }) {
  if (happy) return <path d={`M${x - 8} ${y + 2} q8 -11 16 0`} fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />;
  return (
    <g className="sd-blink" style={{ transformOrigin: `${x}px ${y}px` }}>
      <circle cx={x} cy={y} r="9.5" fill="#fff" stroke={INK} strokeWidth="1.5" />
      <g className="sd-pupil">
        <circle cx={x} cy={y} r="5" fill={INK} />
        <circle cx={x + 1.8} cy={y - 1.8} r="1.6" fill="#fff" />
      </g>
    </g>
  );
}

// Body art and face positions for each character, in a 100 x 120 box.
const BODIES = {
  qr: {
    eyes: [[36, 50], [64, 50]], mouth: 70, paw: '#38bdf8',
    art: (
      <>
        <path d="M18 108 26 26q1-8 9-8h30q8 0 9 8l8 82z" fill="#38bdf8" />
        <path d="M12 108h76v7H12z" fill="#0b1736" />
        <g fill="#fff"><path d="M36 82h11v11H36zm17 0h11v11H53zM36 97h11v8H36zm17 1h4v4h-4zm6 4h5v4h-5z" /></g>
      </>
    ),
  },
  chef: {
    eyes: [[37, 60], [63, 60]], mouth: 78, paw: '#f59e0b',
    art: (
      <>
        <path d="M20 118q0-36 30-36t30 36z" fill="#f59e0b" />
        <path d="M37 93h26v25H37z" fill="#fff" />
        <path d="M22 52 19 26l24 13zM78 52l3-26-24 13z" fill="#f59e0b" />
        <circle cx="50" cy="64" r="31" fill="#fbbf24" />
        <path d="M27 40q-10-22 12-22 5-15 11-10 6-5 11 10 22 0 12 22z" fill="#fff" stroke="#cbd5e1" strokeWidth="2" />
        <path d="M24 72H8m17 6-15 5M76 72h16m-17 6 15 5" stroke="#b45309" strokeWidth="1.8" />
      </>
    ),
  },
  bill: {
    eyes: [[36, 46], [64, 46]], mouth: 66, paw: '#dbe7ff',
    art: (
      <>
        <path d="M20 14h60v100l-10-7-10 7-10-7-10 7-10-7-10 7z" fill="#fff" />
        <path d="M31 82h38M31 92h24" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
        <text x="50" y="30" textAnchor="middle" fontSize="11" fontWeight="800" fill="#2563eb">₹ BILL</text>
      </>
    ),
  },
  coin: {
    eyes: [[37, 62], [63, 62]], mouth: 82, paw: '#fbbf24',
    art: (
      <>
        <circle cx="50" cy="72" r="40" fill="#fbbf24" />
        <circle cx="50" cy="72" r="33" fill="#fcd34d" stroke="#d97706" strokeWidth="2.5" />
        <text x="50" y="50" textAnchor="middle" fontSize="15" fontWeight="900" fill="#92400e">₹</text>
        <path d="M34 110v9m32-9v9" stroke="#92400e" strokeWidth="6" strokeLinecap="round" />
      </>
    ),
  },
};

function Character({ id, mood }) {
  const { eyes, mouth, paw, art } = BODIES[id];
  return (
    <svg viewBox="0 0 100 120" className="w-full h-auto overflow-visible" aria-hidden="true">
      {art}
      {eyes.map(([x, y]) => <Eye key={x} x={x} y={y} happy={mood === 'happy'} />)}
      <path
        d={mood === 'sad' ? `M41 ${mouth + 4} q9 -8 18 0` : mood === 'shy' ? `M45 ${mouth + 2} h10` : `M41 ${mouth} q9 9 18 0`}
        fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round"
      />
      {eyes.map(([x, y], i) => (
        <circle
          key={x} cx={x} cy={y} r="11.5" fill={paw} stroke={INK} strokeWidth="1.5" className="sd-paw"
          // Hands wait below the face; up for passwords, one stays low to peek.
          style={{ transform: mood === 'shy' || (mood === 'peek' && i === 0) ? 'none' : 'translateY(34px)', opacity: mood === 'shy' || mood === 'peek' ? 1 : 0 }}
        />
      ))}
    </svg>
  );
}

function CrewStage({ mode, restaurantName = '', hired, mood }) {
  const stage = useRef(null);
  const [picked, setPicked] = useState(null);
  const onBoard = CREW.filter((c) => hired.includes(c.id));
  const latest = hired[hired.length - 1];

  useEffect(() => setPicked(null), [latest]);

  useEffect(() => {
    let frame = 0;
    const look = (x, y) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = stage.current?.getBoundingClientRect();
        if (!box) return;
        const dx = x - (box.left + box.width / 2);
        const dy = y - (box.top + box.height / 2);
        const reach = Math.min(1, Math.hypot(dx, dy) / 220) * 4;
        const angle = Math.atan2(dy, dx);
        stage.current.style.setProperty('--lx', `${Math.cos(angle) * reach}px`);
        stage.current.style.setProperty('--ly', `${Math.sin(angle) * reach}px`);
      });
    };
    const pointer = (e) => look(e.clientX, e.clientY);
    // Typing or tabbing: watch the field being filled in.
    const field = (e) => {
      if (!e.target.matches?.('input, select')) return;
      const r = e.target.getBoundingClientRect();
      look(r.left + Math.min(r.width, 40 + (e.target.value?.length || 0) * 8), r.top + r.height / 2);
    };
    window.addEventListener('pointermove', pointer, { passive: true });
    document.addEventListener('focusin', field);
    document.addEventListener('input', field);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', pointer);
      document.removeEventListener('focusin', field);
      document.removeEventListener('input', field);
    };
  }, []);

  const speaker = CREW.find((c) => c.id === (picked || latest));
  let say = speaker ? speaker.line : 'Type your restaurant name and I will open the shutters.';
  if (mood === 'shy') say = 'Password time. We are not looking!';
  if (mood === 'peek') say = 'Only one tiny peek…';
  if (mood === 'sad') say = 'Something is not right. Check the message on the form.';
  if (mood === 'happy') say = 'Welcome aboard! Opening your workspace.';
  const who = mood === 'idle' && speaker ? `${speaker.name} · ${speaker.role}` : 'SwiftDesk crew';

  return (
    <aside ref={stage} className="sd-crew" aria-label="SwiftDesk features">
      <div className="sd-awning" aria-hidden="true" />
      <div className="sd-signboard">
        <span>{mode === 'register' ? 'Opening soon' : 'Welcome back to'}</span>
        <strong>{restaurantName.trim() || (mode === 'register' ? 'Your Restaurant' : 'your restaurant')}</strong>
      </div>

      <div className="sd-bubble" role="status">
        <b>{who}</b>
        <p>{say}</p>
      </div>

      <div className="sd-crew-row">
        {CREW.map((c) => {
          const here = hired.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              className={`sd-member ${here ? 'sd-member-on' : ''}`}
              onClick={() => setPicked(c.id)}
              disabled={!here}
              aria-label={here ? `${c.name}: ${c.role}` : 'Crew member not on board yet'}
            >
              <Character id={c.id} mood={here ? mood : 'idle'} />
              <span>{here ? c.role : '?'}</span>
            </button>
          );
        })}
      </div>
      <div className="sd-counter" aria-hidden="true" />

      <p className="sd-crew-note">
        {mode === 'register'
          ? `${onBoard.length} of ${CREW.length} crew on board${onBoard.length === CREW.length ? '. Ready to open!' : ''}`
          : 'Tap a crew member to hear what they do.'}
      </p>
    </aside>
  );
}

export default CrewStage;
