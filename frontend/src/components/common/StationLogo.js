import React from 'react';

// SwiftDesk's own station logos: flat two-tone drawings on a rich tile.
const W = '#ffffff';
const Y = '#ffd166';

const LOGOS = {
  overview: ['#2563eb', '#1e3a8a', <><path d="M6 15 16 7l10 8v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z" fill={W} /><rect x="13" y="18" width="6" height="8" rx="1" fill={Y} /></>],
  orders: ['#7c3aed', '#4c1d95', <><path d="M8 11h16l-1.5 15h-13z" fill={W} /><path d="M12 13v-3a4 4 0 0 1 8 0v3" fill="none" stroke={Y} strokeWidth="2.4" strokeLinecap="round" /></>],
  cashier: ['#059669', '#064e3b', <><rect x="6" y="9" width="20" height="16" rx="3" fill={W} /><circle cx="21" cy="17" r="5" fill={Y} /><path d="M19 15h4m-4 2h4m-3.5-2c3 0 3 4 0 4l2.5 2" fill="none" stroke="#064e3b" strokeWidth="1.1" /></>],
  pos: ['#0891b2', '#155e75', <><rect x="7" y="6" width="18" height="13" rx="2" fill={W} /><rect x="10" y="9" width="12" height="7" rx="1" fill="#155e75" /><path d="M14 19h4v4h-4z" fill={W} /><rect x="8" y="23" width="16" height="3.5" rx="1.5" fill={Y} /></>],
  kitchen: ['#ea580c', '#9a3412', <><path d="M7 15h18v7a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4z" fill={W} /><rect x="5" y="14" width="22" height="3" rx="1.5" fill={Y} /><path d="M12 11c-2-2 2-3 0-6m4 6c-2-2 2-3 0-6m4 6c-2-2 2-3 0-6" fill="none" stroke={W} strokeWidth="1.8" strokeLinecap="round" /></>],
  tables: ['#0d9488', '#134e4a', <><rect x="9" y="13" width="14" height="3.5" rx="1.5" fill={W} /><path d="M16 16v9m-4 0h8" stroke={W} strokeWidth="2.4" strokeLinecap="round" /><path d="M5 10v15m0-7h4v7m18-15v15m0-7h-4v7" fill="none" stroke={Y} strokeWidth="2" strokeLinecap="round" /></>],
  menu: ['#e11d48', '#881337', <><circle cx="17" cy="16" r="8.5" fill={W} /><circle cx="17" cy="16" r="4.5" fill={Y} /><path d="M6 6v7a2 2 0 0 0 4 0V6M8 6v20" fill="none" stroke={W} strokeWidth="1.8" strokeLinecap="round" /></>],
  reports: ['#4f46e5', '#312e81', <><rect x="7" y="17" width="5" height="9" rx="1" fill={W} /><rect x="14" y="12" width="5" height="14" rx="1" fill={W} /><rect x="21" y="7" width="5" height="19" rx="1" fill={Y} /></>],
  staff: ['#0284c7', '#0c4a6e', <><circle cx="12" cy="11" r="4.5" fill={W} /><path d="M4 26a8 8 0 0 1 16 0z" fill={W} /><circle cx="22" cy="13" r="3.5" fill={Y} /><path d="M18.5 26c0-7 9.5-8.5 9.500 0z" fill={Y} /></>],
  activity: ['#475569', '#1e293b', <><circle cx="16" cy="16" r="10" fill={W} /><path d="M16 10v6l4 3" fill="none" stroke="#ea580c" strokeWidth="2.4" strokeLinecap="round" /></>],
  alerts: ['#db2777', '#831843', <><path d="M9 21v-7a7 7 0 0 1 14 0v7l2 2H7z" fill={W} /><circle cx="16" cy="25.500" r="2.5" fill={Y} /><circle cx="23" cy="9" r="3.5" fill={Y} /></>],
  app: ['#2563eb', '#5b21b6', <><rect x="10" y="5" width="12" height="22" rx="3" fill={W} /><path d="M16 11v8m-3.500-3 3.500 3.500 3.500-3.500" fill="none" stroke="#5b21b6" strokeWidth="2" strokeLinecap="round" /></>],
  plan: ['#d97706', '#92400e', <><path d="m6 10 5 5 5-8 5 8 5-5-2 13H8z" fill={W} /><rect x="8" y="24" width="16" height="3" rx="1.5" fill={Y} /></>],
  settings: ['#64748b', '#334155', <><path d="M7 10h18M7 16h18M7 22h18" stroke={W} strokeWidth="2.400" strokeLinecap="round" /><circle cx="12" cy="10" r="3" fill={Y} /><circle cx="21" cy="16" r="3" fill={Y} /><circle cx="14" cy="22" r="3" fill={Y} /></>],
};

function StationLogo({ name, size = 32, className = '' }) {
  const [from, to, art] = LOGOS[name] || LOGOS.overview;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={`sd-logo shrink-0 ${className}`}
      style={{ borderRadius: size * 0.3, background: `linear-gradient(140deg, ${from}, ${to})` }}
    >
      {art}
    </svg>
  );
}

export default StationLogo;
