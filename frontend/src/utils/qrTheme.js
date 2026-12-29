/** Theme tokens & WCAG contrast helpers for customer-facing QR menus and order tracking. */

function parseHex(hex) {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function toHex({ r, g, b }) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

function mixRgb(a, b, t) {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

function channelLum(c) {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return 0;
  return 0.2126 * channelLum(rgb.r) + 0.7152 * channelLum(rgb.g) + 0.0722 * channelLum(rgb.b);
}

export function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Picks crisp white or deep ink for guaranteed readability on any custom button background. */
export function getContrastText(bgHex) {
  const whiteRatio = contrastRatio(bgHex, '#FFFFFF');
  const darkRatio = contrastRatio(bgHex, '#141210');
  return whiteRatio >= darkRatio ? '#FFFFFF' : '#141210';
}

/** Adjusts a restaurant's custom accent color so text/prices stay >= 4.5:1 against the card surface. */
function ensureReadableAccentText(accentHex, surfaceHex, isDarkSurface) {
  const rgb = parseHex(accentHex);
  if (!rgb) return isDarkSurface ? '#F0D594' : '#0B6B4F';
  if (contrastRatio(accentHex, surfaceHex) >= 4.5) return toHex(rgb);

  const target = isDarkSurface ? { r: 248, g: 244, b: 234 } : { r: 20, g: 18, b: 16 };
  for (let i = 1; i <= 10; i += 1) {
    const candidate = toHex(mixRgb(rgb, target, i * 0.09));
    if (contrastRatio(candidate, surfaceHex) >= 4.5) return candidate;
  }
  return toHex(target);
}

function makeSoftTint(accentHex, surfaceHex, isDarkSurface) {
  const a = parseHex(accentHex);
  const s = parseHex(surfaceHex);
  if (!a || !s) return isDarkSurface ? '#2A2319' : '#EEF5F1';
  return toHex(mixRgb(s, a, isDarkSurface ? 0.18 : 0.11));
}

export const QR_THEMES = {
  classic: {
    name: 'classic',
    isDark: false,
    bg: '#F6F4EF',
    surface: '#FFFFFF',
    surfaceSoft: '#EFECE5',
    surfaceElevated: '#FFFFFF',
    ink: '#1A1816',
    inkSecondary: '#4A453F',
    muted: '#665F57',
    border: '#E4DFD5',
    borderStrong: '#CFC8BA',
    accent: '#0B6B4F',
    accentHover: '#08573F',
    accentText: '#08573F',
    accentSoft: '#E6F4EE',
    accentBorder: '#9AD0BC',
    ctaBg: '#1A1816',
    ctaInk: '#FFFFFF',
    chipActiveBg: '#1A1816',
    chipActiveInk: '#FFFFFF',
    offerBg: '#FFFBEB',
    offerBorder: '#F2D08B',
    offerInk: '#78350F',
    offerMuted: '#92400E',
    veg: '#0F7A3D',
    nonVeg: '#C81E3A',
    beverage: '#0369A1',
    bannerBg: '#1C1917',
    bannerInk: '#FAF8F5',
    bannerSub: '#D6D1C7',
    bannerPillBg: '#FAF8F5',
    bannerPillInk: '#1C1917',
    headingFont: "'Plus Jakarta Sans', system-ui, sans-serif",
  },
  funky: {
    name: 'funky',
    isDark: false,
    bg: '#FFF8F0',
    surface: '#FFFFFF',
    surfaceSoft: '#FBEEDC',
    surfaceElevated: '#FFFFFF',
    ink: '#26180F',
    inkSecondary: '#543C2E',
    muted: '#735847',
    border: '#F0DEC7',
    borderStrong: '#DFC3A1',
    accent: '#C2410C',
    accentHover: '#9A3412',
    accentText: '#9A3412',
    accentSoft: '#FFEDD5',
    accentBorder: '#FDBA74',
    ctaBg: '#26180F',
    ctaInk: '#FFFFFF',
    chipActiveBg: '#26180F',
    chipActiveInk: '#FFF8F0',
    offerBg: '#FEF3C7',
    offerBorder: '#F5C451',
    offerInk: '#78350F',
    offerMuted: '#92400E',
    veg: '#15803D',
    nonVeg: '#BE123C',
    beverage: '#0369A1',
    bannerBg: '#26180F',
    bannerInk: '#FFF8F0',
    bannerSub: '#E7D5C3',
    bannerPillBg: '#FDE68A',
    bannerPillInk: '#26180F',
    headingFont: "'Plus Jakarta Sans', system-ui, sans-serif",
  },
  luxury: {
    name: 'luxury',
    isDark: true,
    bg: '#100E0B',
    surface: '#1A1611',
    surfaceSoft: '#252018',
    surfaceElevated: '#211C15',
    ink: '#F7EFE0',
    inkSecondary: '#DED2B8',
    muted: '#B8AA8E',
    border: '#383024',
    borderStrong: '#544732',
    accent: '#D4AF61',
    accentHover: '#E2C27A',
    accentText: '#E8CA82',
    accentSoft: '#2B2418',
    accentBorder: '#756139',
    ctaBg: '#D4AF61',
    ctaInk: '#141008',
    chipActiveBg: '#D4AF61',
    chipActiveInk: '#141008',
    offerBg: '#241E14',
    offerBorder: '#6F5B33',
    offerInk: '#F5E4BC',
    offerMuted: '#CFC09C',
    veg: '#34D399',
    nonVeg: '#FB7185',
    beverage: '#38BDF8',
    bannerBg: '#231D14',
    bannerInk: '#F7EFE0',
    bannerSub: '#D6C8A8',
    bannerPillBg: '#D4AF61',
    bannerPillInk: '#141008',
    headingFont: "Georgia, 'Times New Roman', serif",
  },
};

export function resolveQrTheme(restaurant) {
  const style = restaurant?.menuTheme?.style;
  if (style && style !== 'auto' && QR_THEMES[style]) return style;
  if (['Fine Dining', 'Bar & Kitchen'].includes(restaurant?.businessType)) return 'luxury';
  if (['Cafe', 'Bakery', 'Food Truck', 'QSR'].includes(restaurant?.businessType)) return 'funky';
  return 'classic';
}

export function buildQrThemeVars(restaurant, themeName) {
  const base = QR_THEMES[themeName] || QR_THEMES.classic;
  const rawCustom = restaurant?.menuTheme?.accentColor;
  const hasCustom = Boolean(parseHex(rawCustom));
  const accent = hasCustom ? toHex(parseHex(rawCustom)) : base.accent;
  const accentInk = getContrastText(accent);
  const accentText = hasCustom ? ensureReadableAccentText(accent, base.surface, base.isDark) : base.accentText;
  const accentSoft = hasCustom ? makeSoftTint(accent, base.surface, base.isDark) : base.accentSoft;
  const accentBorder = hasCustom
    ? toHex(mixRgb(parseHex(base.surface), parseHex(accent), base.isDark ? 0.45 : 0.38))
    : base.accentBorder;

  return {
    '--qrm-bg': base.bg,
    '--qrm-surface': base.surface,
    '--qrm-surface-soft': base.surfaceSoft,
    '--qrm-surface-elevated': base.surfaceElevated,
    '--qrm-ink': base.ink,
    '--qrm-ink-secondary': base.inkSecondary,
    '--qrm-muted': base.muted,
    '--qrm-border': base.border,
    '--qrm-border-strong': base.borderStrong,
    '--qrm-accent': accent,
    '--qrm-accent-ink': accentInk,
    '--qrm-accent-hover': hasCustom ? accent : base.accentHover,
    '--qrm-accent-text': accentText,
    '--qrm-accent-soft': accentSoft,
    '--qrm-accent-border': accentBorder,
    '--qrm-cta-bg': hasCustom ? accent : base.ctaBg,
    '--qrm-cta-ink': hasCustom ? accentInk : base.ctaInk,
    '--qrm-chip-active-bg': base.chipActiveBg,
    '--qrm-chip-active-ink': base.chipActiveInk,
    '--qrm-offer-bg': base.offerBg,
    '--qrm-offer-border': base.offerBorder,
    '--qrm-offer-ink': base.offerInk,
    '--qrm-offer-muted': base.offerMuted,
    '--qrm-veg': base.veg,
    '--qrm-non-veg': base.nonVeg,
    '--qrm-beverage': base.beverage,
    '--qrm-banner-bg': base.bannerBg,
    '--qrm-banner-ink': base.bannerInk,
    '--qrm-banner-sub': base.bannerSub,
    '--qrm-banner-pill-bg': base.bannerPillBg,
    '--qrm-banner-pill-ink': base.bannerPillInk,
    '--qrm-heading-font': base.headingFont,
  };
}
