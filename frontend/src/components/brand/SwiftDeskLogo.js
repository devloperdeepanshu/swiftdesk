import React from 'react';

function SwiftDeskLogo({
  size = 'md',
  showTagline = false,
  stacked = false,
  iconOnly = false,
  theme = 'dark',
  className = '',
}) {
  const sizes = {
    xs: { img: 'h-7 w-auto', text: 'text-base', tag: 'text-[9px]' },
    sm: { img: 'h-8 w-auto', text: 'text-lg', tag: 'text-[10px]' },
    md: { img: 'h-10 w-auto', text: 'text-xl', tag: 'text-[10px]' },
    lg: { img: 'h-12 w-auto', text: 'text-2xl', tag: 'text-xs' },
    xl: { img: 'h-16 w-auto', text: 'text-4xl', tag: 'text-xs' },
  };
  const s = sizes[size] || sizes.md;
  const isLight = theme === 'light';

  if (iconOnly) {
    return (
      <img
        src="/brand/swiftdesk-mark.png"
        alt="SwiftDesk"
        width={148}
        height={128}
        className={`${s.img} object-contain select-none ${
          isLight ? 'rounded-xl bg-navy-950 p-1 shadow-sm' : ''
        } ${className}`}
      />
    );
  }

  return (
    <div
      className={`inline-flex ${
        stacked ? 'flex-col items-center text-center gap-2' : 'items-center gap-2.5'
      } select-none ${className}`}
    >
      <img
        src="/brand/swiftdesk-mark.png"
        alt="SwiftDesk Logo"
        width={148}
        height={128}
        className={`${s.img} object-contain ${
          isLight
            ? 'rounded-xl bg-navy-950 p-1.5 shadow-sm'
            : 'drop-shadow-[0_0_14px_rgba(29,138,255,0.45)]'
        }`}
      />
      {!stacked && (
        <span className={`h-6 w-px ${isLight ? 'bg-slate-200' : 'bg-brand-blue/35'} hidden sm:inline-block`} />
      )}
      <div className="flex flex-col leading-none">
        <span className={`${s.text} font-extrabold tracking-tight leading-none`}>
          <span className={isLight ? 'text-slate-900' : 'text-white'}>Swift</span>
          <span className={isLight ? 'text-blue-600' : 'text-brand-electric'}>Desk</span>
          <sup className={`text-[0.42em] font-semibold ${isLight ? 'text-blue-500' : 'text-brand-cyan/90'} ml-0.5 align-super`}>
            ™
          </sup>
        </span>
        {showTagline && (
          <span className={`${s.tag} ${isLight ? 'text-slate-500' : 'text-slate-300/90'} font-medium tracking-[0.06em] mt-1`}>
            One Platform. Every Order.
          </span>
        )}
      </div>
    </div>
  );
}

export default SwiftDeskLogo;
