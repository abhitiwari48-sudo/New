export type SkinId =
  | 'fin_dashboard'
  | 'data_dense'
  | 'realtime_monitor'
  | 'bitcoin_defi'
  | 'boku_editorial'
  | 'ivory_atelier'
  | 'pearl_mist'
  | 'fintech_oled'
  | 'royal_gold'
  | 'desi_brutal';

export type FontId = 'fintech_clean' | 'bricolage' | 'adventure' | 'terminal' | 'classic';

export interface FontDefinition {
  id: FontId;
  name: string;
  vibe: string;
  previewFamily: string;
}

export const FONTS: Record<FontId, FontDefinition> = {
  fintech_clean: {
    id: 'fintech_clean',
    name: 'FinTech Sans',
    vibe: 'Pro Max',
    previewFamily: '"Manrope", "Plus Jakarta Sans", sans-serif',
  },
  bricolage: {
    id: 'bricolage',
    name: 'Poster Bold',
    vibe: 'Street Neo',
    previewFamily: '"Bricolage Grotesque", sans-serif',
  },
  adventure: {
    id: 'adventure',
    name: 'Arcade Quest',
    vibe: 'Adventure',
    previewFamily: '"Chakra Petch", sans-serif',
  },
  terminal: {
    id: 'terminal',
    name: 'Pro Desk',
    vibe: 'Quant Clean',
    previewFamily: '"Space Grotesk", sans-serif',
  },
  classic: {
    id: 'classic',
    name: 'Gold Ledger',
    vibe: 'Editorial',
    previewFamily: '"Fraunces", serif',
  },
};

export const FONT_LIST: FontDefinition[] = [
  FONTS.fintech_clean,
  FONTS.bricolage,
  FONTS.adventure,
  FONTS.terminal,
  FONTS.classic,
];

export interface SkinDefinition {
  id: SkinId;
  name: string;
  badge: string;
  vibe?: string;
  isLight: boolean;
  swatchPrimary: string;
  swatchPop: string;
  swatchBg: string;
  chart: {
    bg: string;
    paneBg: string;
    grid: string;
    gridVert: string;
    axisText: string;
    axisBorder: string;
    bullBody: string;
    bullWick: string;
    bearBody: string;
    bearWick: string;
    accent: string;
    pop: string;
    cyan: string;
    emaFast: string;
    emaMid: string;
    emaSlow: string;
    vwap: string;
    crosshair: string;
    hoverBoxBg: string;
    hoverBoxText: string;
  };
}

export const SKINS: Record<SkinId, SkinDefinition> = {
  fin_dashboard: {
    id: 'fin_dashboard',
    name: 'Financial Dashboard',
    badge: 'Pro Max Light',
    vibe: 'Light · Navy & Profit',
    isLight: true,
    swatchPrimary: '#003366',
    swatchPop: '#22C55E',
    swatchBg: '#F3F4F6',
    chart: {
      bg: '#FFFFFF',
      paneBg: '#F3F4F6',
      grid: 'rgba(0, 51, 102, 0.065)',
      gridVert: 'rgba(0, 51, 102, 0.038)',
      axisText: '#374151',
      axisBorder: '#D1D5DB',
      bullBody: '#22C55E',
      bullWick: '#16A34A',
      bearBody: '#EF4444',
      bearWick: '#DC2626',
      accent: '#003366',
      pop: '#16A34A',
      cyan: '#0284C7',
      emaFast: '#F59E0B',
      emaMid: '#003366',
      emaSlow: '#64748B',
      vwap: '#EF4444',
      crosshair: 'rgba(0, 51, 102, 0.4)',
      hoverBoxBg: '#003366',
      hoverBoxText: '#FFFFFF',
    },
  },
  data_dense: {
    id: 'data_dense',
    name: 'Data-Dense',
    badge: 'Pro Max Light',
    vibe: 'Light · Compact Grid',
    isLight: true,
    swatchPrimary: '#333333',
    swatchPop: '#2563EB',
    swatchBg: '#F5F5F5',
    chart: {
      bg: '#FFFFFF',
      paneBg: '#F5F5F5',
      grid: 'rgba(51, 51, 51, 0.08)',
      gridVert: 'rgba(51, 51, 51, 0.05)',
      axisText: '#404040',
      axisBorder: '#D4D4D4',
      bullBody: '#22C55E',
      bullWick: '#15803D',
      bearBody: '#EF4444',
      bearWick: '#B91C1C',
      accent: '#2563EB',
      pop: '#F59E0B',
      cyan: '#0EA5E9',
      emaFast: '#F59E0B',
      emaMid: '#2563EB',
      emaSlow: '#525252',
      vwap: '#EF4444',
      crosshair: 'rgba(37, 99, 235, 0.42)',
      hoverBoxBg: '#262626',
      hoverBoxText: '#FAFAFA',
    },
  },
  realtime_monitor: {
    id: 'realtime_monitor',
    name: 'Real-Time Monitor',
    badge: 'Pro Max',
    vibe: 'Dark · Live Pulse',
    isLight: false,
    swatchPrimary: '#22C55E',
    swatchPop: '#FFA500',
    swatchBg: '#090F18',
    chart: {
      bg: '#090F18',
      paneBg: '#0D1522',
      grid: 'rgba(56, 189, 248, 0.08)',
      gridVert: 'rgba(34, 197, 94, 0.045)',
      axisText: '#93A8C1',
      axisBorder: '#1E2D42',
      bullBody: '#22C55E',
      bullWick: '#4ADE80',
      bearBody: '#DC2626',
      bearWick: '#F87171',
      accent: '#22C55E',
      pop: '#FFA500',
      cyan: '#38BDF8',
      emaFast: '#FFA500',
      emaMid: '#38BDF8',
      emaSlow: '#A78BFA',
      vwap: '#EF4444',
      crosshair: 'rgba(34, 197, 94, 0.5)',
      hoverBoxBg: '#132133',
      hoverBoxText: '#F0F9FF',
    },
  },
  bitcoin_defi: {
    id: 'bitcoin_defi',
    name: 'Bitcoin DeFi',
    badge: 'Pro Max',
    vibe: 'Dark · BTC Orange',
    isLight: false,
    swatchPrimary: '#F7931A',
    swatchPop: '#FFD600',
    swatchBg: '#030304',
    chart: {
      bg: '#030304',
      paneBg: '#0F1115',
      grid: 'rgba(247, 147, 26, 0.075)',
      gridVert: 'rgba(255, 214, 0, 0.04)',
      axisText: '#94A3B8',
      axisBorder: '#262B36',
      bullBody: '#16C784',
      bullWick: '#34D399',
      bearBody: '#EA580C',
      bearWick: '#FB923C',
      accent: '#F7931A',
      pop: '#FFD600',
      cyan: '#38BDF8',
      emaFast: '#FFD600',
      emaMid: '#F7931A',
      emaSlow: '#EA580C',
      vwap: '#F43F5E',
      crosshair: 'rgba(247, 147, 26, 0.5)',
      hoverBoxBg: '#171A21',
      hoverBoxText: '#FFD600',
    },
  },
  boku_editorial: {
    id: 'boku_editorial',
    name: 'Boku Signal',
    badge: 'Pro Max Light',
    vibe: 'Light · Signal Orange',
    isLight: true,
    swatchPrimary: '#111110',
    swatchPop: '#F04405',
    swatchBg: '#F2F3F0',
    chart: {
      bg: '#FFFFFF',
      paneBg: '#F7F8F6',
      grid: 'rgba(17, 17, 16, 0.055)',
      gridVert: 'rgba(17, 17, 16, 0.032)',
      axisText: '#5E5B56',
      axisBorder: '#E3E2DD',
      bullBody: '#0D9468',
      bullWick: '#087A54',
      bearBody: '#D92D20',
      bearWick: '#B42318',
      accent: '#111110',
      pop: '#F04405',
      cyan: '#507282',
      emaFast: '#F04405',
      emaMid: '#507282',
      emaSlow: '#111110',
      vwap: '#C4320A',
      crosshair: 'rgba(240, 68, 5, 0.45)',
      hoverBoxBg: '#111110',
      hoverBoxText: '#F8F9F7',
    },
  },
  ivory_atelier: {
    id: 'ivory_atelier',
    name: 'Ivory Atelier',
    badge: 'Pro Max Light',
    vibe: 'Light · Wealth Bronze',
    isLight: true,
    swatchPrimary: '#9A6B2F',
    swatchPop: '#0F766E',
    swatchBg: '#F5F2EB',
    chart: {
      bg: '#FFFEFC',
      paneBg: '#F9F6F0',
      grid: 'rgba(28, 25, 23, 0.065)',
      gridVert: 'rgba(154, 107, 47, 0.045)',
      axisText: '#5C544B',
      axisBorder: '#D9D0C3',
      bullBody: '#0F766E',
      bullWick: '#115E59',
      bearBody: '#B42318',
      bearWick: '#912018',
      accent: '#9A6B2F',
      pop: '#0F766E',
      cyan: '#1E5B7A',
      emaFast: '#B45309',
      emaMid: '#1E5B7A',
      emaSlow: '#6D4C8A',
      vwap: '#B42318',
      crosshair: 'rgba(154, 107, 47, 0.42)',
      hoverBoxBg: '#1C1917',
      hoverBoxText: '#FAF7F2',
    },
  },
  pearl_mist: {
    id: 'pearl_mist',
    name: 'Pearl Mist',
    badge: 'Pro Max Light',
    vibe: 'Light · Minimal',
    isLight: true,
    swatchPrimary: '#334155',
    swatchPop: '#0284C7',
    swatchBg: '#F2F4F8',
    chart: {
      bg: '#FFFFFF',
      paneBg: '#F6F8FB',
      grid: 'rgba(15, 23, 42, 0.055)',
      gridVert: 'rgba(15, 23, 42, 0.035)',
      axisText: '#475569',
      axisBorder: '#D5DCE6',
      bullBody: '#059669',
      bullWick: '#047857',
      bearBody: '#DC2626',
      bearWick: '#B91C1C',
      accent: '#334155',
      pop: '#0284C7',
      cyan: '#0284C7',
      emaFast: '#D97706',
      emaMid: '#0284C7',
      emaSlow: '#4F46E5',
      vwap: '#E11D48',
      crosshair: 'rgba(51, 65, 85, 0.38)',
      hoverBoxBg: '#0F172A',
      hoverBoxText: '#F8FAFC',
    },
  },
  fintech_oled: {
    id: 'fintech_oled',
    name: 'FinTech OLED',
    badge: 'Pro Max',
    vibe: 'Dark · Deep OLED',
    isLight: false,
    swatchPrimary: '#22C55E',
    swatchPop: '#38BDF8',
    swatchBg: '#020617',
    chart: {
      bg: '#020617',
      paneBg: '#060C1C',
      grid: 'rgba(148, 163, 184, 0.08)',
      gridVert: 'rgba(148, 163, 184, 0.045)',
      axisText: '#94A3B8',
      axisBorder: '#1E293B',
      bullBody: '#22C55E',
      bullWick: '#4ADE80',
      bearBody: '#EF4444',
      bearWick: '#F87171',
      accent: '#22C55E',
      pop: '#38BDF8',
      cyan: '#38BDF8',
      emaFast: '#F59E0B',
      emaMid: '#38BDF8',
      emaSlow: '#A78BFA',
      vwap: '#F472B6',
      crosshair: 'rgba(56, 189, 248, 0.45)',
      hoverBoxBg: '#1E293B',
      hoverBoxText: '#F8FAFC',
    },
  },
  royal_gold: {
    id: 'royal_gold',
    name: 'Royal Gold',
    badge: 'Bullion',
    isLight: false,
    swatchPrimary: '#E5C158',
    swatchPop: '#D4AF37',
    swatchBg: '#090C10',
    chart: {
      bg: '#080B10',
      paneBg: '#0A0E14',
      grid: 'rgba(148, 163, 184, 0.065)',
      gridVert: 'rgba(148, 163, 184, 0.045)',
      axisText: '#8B98A8',
      axisBorder: '#1F2833',
      bullBody: '#16C784',
      bullWick: '#22C55E',
      bearBody: '#EA3943',
      bearWick: '#EF4444',
      accent: '#E5C158',
      pop: '#D4AF37',
      cyan: '#0EA5E9',
      emaFast: '#F59E0B',
      emaMid: '#0EA5E9',
      emaSlow: '#A78BFA',
      vwap: '#EC4899',
      crosshair: 'rgba(229, 193, 88, 0.45)',
      hoverBoxBg: '#1E293B',
      hoverBoxText: '#F8FAFC',
    },
  },
  desi_brutal: {
    id: 'desi_brutal',
    name: 'Desi Street',
    badge: 'Poster',
    isLight: true,
    swatchPrimary: '#C8141E',
    swatchPop: '#E5B03B',
    swatchBg: '#FAF1DC',
    chart: {
      bg: '#FFFDF7',
      paneBg: '#FAF3E3',
      grid: 'rgba(45, 18, 11, 0.09)',
      gridVert: 'rgba(45, 18, 11, 0.055)',
      axisText: '#2D120B',
      axisBorder: '#2D120B',
      bullBody: '#0F8A4B',
      bullWick: '#0B6E3B',
      bearBody: '#C8141E',
      bearWick: '#9E0E17',
      accent: '#C8141E',
      pop: '#E5B03B',
      cyan: '#1D5FD6',
      emaFast: '#D98A00',
      emaMid: '#1D5FD6',
      emaSlow: '#7C2AE8',
      vwap: '#C8141E',
      crosshair: 'rgba(45, 18, 11, 0.45)',
      hoverBoxBg: '#2D120B',
      hoverBoxText: '#FFFBF2',
    },
  },
};

export const SKIN_LIST: SkinDefinition[] = [
  SKINS.fin_dashboard,
  SKINS.data_dense,
  SKINS.realtime_monitor,
  SKINS.bitcoin_defi,
  SKINS.boku_editorial,
  SKINS.ivory_atelier,
  SKINS.pearl_mist,
  SKINS.fintech_oled,
  SKINS.royal_gold,
  SKINS.desi_brutal,
];
