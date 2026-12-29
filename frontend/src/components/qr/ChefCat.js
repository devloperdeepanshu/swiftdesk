import React from 'react';

const CAPTIONS = {
  accepted: 'Billu chef got your order!',
  preparing: 'Billu chef is cooking your food…',
  ready: 'Hot & ready — coming to your table!',
  completed: 'Enjoy your meal!',
};

/** SwiftDesk's own kitchen mascot; stays hidden until the kitchen accepts. */
function ChefCat({ status }) {
  if (!CAPTIONS[status]) return null;
  const cooking = status === 'accepted' || status === 'preparing';
  return (
    <div className="qrm-card rounded-3xl p-4 text-center">
      <svg viewBox="0 0 220 170" className="w-52 mx-auto" role="img" aria-label={CAPTIONS[status]}>
        <g className="chef-bob">
          <path d="M55 165 Q55 105 95 105 Q135 105 135 165 Z" fill="#f59e0b" />
          <path d="M74 120 h42 v45 h-42 z" fill="#fff" stroke="#e2e8f0" />
          <path d="M63 62 L60 34 L82 50 Z M127 62 L130 34 L108 50 Z" fill="#f59e0b" />
          <circle cx="95" cy="78" r="35" fill="#fbbf24" />
          <path d="M72 50 Q62 22 85 26 Q95 8 108 26 Q130 22 118 50 Z" fill="#fff" stroke="#cbd5e1" strokeWidth="2" />
          {status === 'completed' ? (
            <path d="M76 74 q6 -8 12 0 M102 74 q6 -8 12 0" stroke="#3f2a14" strokeWidth="3" fill="none" strokeLinecap="round" />
          ) : (
            <>
              <circle cx="82" cy="74" r="4" fill="#3f2a14" />
              <circle cx="108" cy="74" r="4" fill="#3f2a14" />
            </>
          )}
          <path d="M91 85 h8 l-4 5 z" fill="#f43f5e" />
          <path d="M85 94 q5 6 10 0 q5 6 10 0" stroke="#3f2a14" strokeWidth="2" fill="none" />
          <path d="M70 86 h-20 M70 93 l-18 6 M120 86 h20 M120 93 l18 6" stroke="#b45309" strokeWidth="1.5" />
        </g>
        {cooking && (
          <>
            <path className="chef-stir" d="M128 92 L156 128" stroke="#92400e" strokeWidth="7" strokeLinecap="round" />
            <path d="M132 122 h56 l-6 34 q-22 10 -44 0 z" fill="#475569" />
            <rect x="127" y="117" width="66" height="8" rx="4" fill="#334155" />
            {[145, 162, 178].map((x, i) => (
              <path
                key={x}
                className="chef-steam"
                style={{ animationDelay: `${i * 0.4}s` }}
                d={`M${x} 112 q-7 -9 0 -18 q7 -9 0 -18`}
                stroke="#cbd5e1"
                strokeWidth="4"
                fill="none"
                strokeLinecap="round"
              />
            ))}
          </>
        )}
        {status === 'ready' && (
          <g className="chef-bob">
            <ellipse cx="160" cy="125" rx="36" ry="8" fill="#94a3b8" />
            <path d="M132 122 q28 -48 56 0 z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" />
            <circle cx="160" cy="95" r="5" fill="#94a3b8" />
          </g>
        )}
        {status === 'completed' &&
          [40, 160, 185].map((x, i) => (
            <text key={x} x={x} y="70" fontSize="22" className="chef-heart" style={{ animationDelay: `${i * 0.5}s` }}>
              ❤️
            </text>
          ))}
      </svg>
      <p className="text-sm font-extrabold mt-1" style={{ color: 'var(--qrm-ink)' }}>
        {CAPTIONS[status]}
      </p>
    </div>
  );
}

export default ChefCat;
