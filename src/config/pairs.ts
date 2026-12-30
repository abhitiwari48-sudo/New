export type MarketSection = 'forex' | 'crypto';
export type PairCategory = 'Metal' | 'Forex' | 'Energy' | 'Crypto';
export type ForexSubGroup = 'all' | 'Metal' | 'Forex' | 'Energy' | 'Crypto';

export type PairSymbol =
  | 'XAUUSD'
  | 'XAGUSD'
  | 'XPTUSD'
  | 'COPPER'
  | 'EURUSD'
  | 'GBPUSD'
  | 'USDJPY'
  | 'USDCHF'
  | 'AUDUSD'
  | 'USDCAD'
  | 'WTIUSD'
  | 'BRENTUSD'
  | 'NATGAS'
  | 'BTCUSD'
  | 'ETHUSD'
  | 'BNBUSD'
  | 'SOLUSD'
  | 'XRPUSD'
  | 'DOGEUSD'
  | 'ADAUSD'
  | 'TRXUSD'
  | 'AVAXUSD'
  | 'LINKUSD';

export interface PairSpec {
  id: PairSymbol;
  label: string;
  shortName: string;
  marketSection: MarketSection;
  category: PairCategory;
  decimals: number;
  minMove: number;
  /** Minimum ATR floor appropriate for asset price scale (prevents tiny-price clamp bugs) */
  minAtrFloor: number;
  /** Minimum candle range floor for body/wick ratios */
  minRangeFloor: number;
  /** Minimum stop-loss distance floor in price units */
  minRiskFloor: number;
  /** Minimum Camarilla block range floor */
  camarillaMinRange: number;
  /** Quick nudge step for Price Alerts drawer */
  alertStep: number;
  /** Multiplier to display readable distance/P&L (1 for pts, 100 for JPY pips, 10000 for 5-dec FX pips) */
  unitMultiplier: number;
  unitLabel: 'pts' | 'pips';
  /** True when USD is the base currency (USD/JPY, USD/CHF, USD/CAD) */
  usdBaseCurrency?: boolean;
  /** Contract size per 1.00 Standard Lot for Position Size Calculator */
  standardLotUnits: number;
  lotUnitName: string;
  defaultAnchorPrice: number;
  defaultSpread: number;
  swissquotePair?: string;
  binanceSymbol?: string;
  okxInstId?: string;
}

export const PAIR_SPECS: Record<PairSymbol, PairSpec> = {
  // ======================= METALS =======================
  XAUUSD: {
    id: 'XAUUSD',
    label: 'XAU/USD',
    shortName: 'Gold Spot',
    marketSection: 'forex',
    category: 'Metal',
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 0.15,
    minRangeFloor: 0.05,
    minRiskFloor: 0.35,
    camarillaMinRange: 1.5,
    alertStep: 5,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 100,
    lotUnitName: '100 oz ($100 / 1.00 pt)',
    defaultAnchorPrice: 3675.0,
    defaultSpread: 0.28,
    swissquotePair: 'XAU/USD',
  },
  XAGUSD: {
    id: 'XAGUSD',
    label: 'XAG/USD',
    shortName: 'Silver Spot',
    marketSection: 'forex',
    category: 'Metal',
    decimals: 3,
    minMove: 0.001,
    minAtrFloor: 0.008,
    minRangeFloor: 0.002,
    minRiskFloor: 0.025,
    camarillaMinRange: 0.08,
    alertStep: 0.25,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 5000,
    lotUnitName: '5,000 oz ($50 / 0.01 pt)',
    defaultAnchorPrice: 43.1,
    defaultSpread: 0.035,
    swissquotePair: 'XAG/USD',
  },
  XPTUSD: {
    id: 'XPTUSD',
    label: 'XPT/USD',
    shortName: 'Platinum',
    marketSection: 'forex',
    category: 'Metal',
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 0.2,
    minRangeFloor: 0.05,
    minRiskFloor: 0.5,
    camarillaMinRange: 1.8,
    alertStep: 5,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 50,
    lotUnitName: '50 oz ($50 / 1.00 pt)',
    defaultAnchorPrice: 1315.0,
    defaultSpread: 0.85,
  },
  COPPER: {
    id: 'COPPER',
    label: 'COPPER',
    shortName: 'Copper',
    marketSection: 'forex',
    category: 'Metal',
    decimals: 4,
    minMove: 0.0001,
    minAtrFloor: 0.0015,
    minRangeFloor: 0.0004,
    minRiskFloor: 0.004,
    camarillaMinRange: 0.015,
    alertStep: 0.05,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 2500,
    lotUnitName: '2,500 lbs ($25 / 0.01 pt)',
    defaultAnchorPrice: 5.47,
    defaultSpread: 0.003,
  },

  // ======================= MAJOR CURRENCIES (FOREX) =======================
  EURUSD: {
    id: 'EURUSD',
    label: 'EUR/USD',
    shortName: 'Euro / USD',
    marketSection: 'forex',
    category: 'Forex',
    decimals: 5,
    minMove: 0.00001,
    minAtrFloor: 0.00012,
    minRangeFloor: 0.00004,
    minRiskFloor: 0.00035,
    camarillaMinRange: 0.0012,
    alertStep: 0.002,
    unitMultiplier: 10000,
    unitLabel: 'pips',
    standardLotUnits: 100000,
    lotUnitName: '100k EUR ($10 / pip)',
    defaultAnchorPrice: 1.07,
    defaultSpread: 0.00012,
    swissquotePair: 'EUR/USD',
  },
  GBPUSD: {
    id: 'GBPUSD',
    label: 'GBP/USD',
    shortName: 'Pound / USD',
    marketSection: 'forex',
    category: 'Forex',
    decimals: 5,
    minMove: 0.00001,
    minAtrFloor: 0.00014,
    minRangeFloor: 0.00004,
    minRiskFloor: 0.0004,
    camarillaMinRange: 0.0015,
    alertStep: 0.0025,
    unitMultiplier: 10000,
    unitLabel: 'pips',
    standardLotUnits: 100000,
    lotUnitName: '100k GBP ($10 / pip)',
    defaultAnchorPrice: 1.277,
    defaultSpread: 0.00015,
    swissquotePair: 'GBP/USD',
  },
  USDJPY: {
    id: 'USDJPY',
    label: 'USD/JPY',
    shortName: 'USD / Yen',
    marketSection: 'forex',
    category: 'Forex',
    decimals: 3,
    minMove: 0.001,
    minAtrFloor: 0.014,
    minRangeFloor: 0.004,
    minRiskFloor: 0.04,
    camarillaMinRange: 0.15,
    alertStep: 0.25,
    unitMultiplier: 100,
    unitLabel: 'pips',
    usdBaseCurrency: true,
    standardLotUnits: 100000,
    lotUnitName: '100k USD (~$6.2 / pip)',
    defaultAnchorPrice: 161.64,
    defaultSpread: 0.016,
    swissquotePair: 'USD/JPY',
  },
  USDCHF: {
    id: 'USDCHF',
    label: 'USD/CHF',
    shortName: 'USD / Swissy',
    marketSection: 'forex',
    category: 'Forex',
    decimals: 5,
    minMove: 0.00001,
    minAtrFloor: 0.00012,
    minRangeFloor: 0.00004,
    minRiskFloor: 0.00035,
    camarillaMinRange: 0.0012,
    alertStep: 0.002,
    unitMultiplier: 10000,
    unitLabel: 'pips',
    usdBaseCurrency: true,
    standardLotUnits: 100000,
    lotUnitName: '100k USD (~$11.5 / pip)',
    defaultAnchorPrice: 0.87,
    defaultSpread: 0.00014,
    swissquotePair: 'USD/CHF',
  },
  AUDUSD: {
    id: 'AUDUSD',
    label: 'AUD/USD',
    shortName: 'Aussie / USD',
    marketSection: 'forex',
    category: 'Forex',
    decimals: 5,
    minMove: 0.00001,
    minAtrFloor: 0.0001,
    minRangeFloor: 0.00003,
    minRiskFloor: 0.0003,
    camarillaMinRange: 0.001,
    alertStep: 0.0015,
    unitMultiplier: 10000,
    unitLabel: 'pips',
    standardLotUnits: 100000,
    lotUnitName: '100k AUD ($10 / pip)',
    defaultAnchorPrice: 0.6435,
    defaultSpread: 0.00014,
    swissquotePair: 'AUD/USD',
  },
  USDCAD: {
    id: 'USDCAD',
    label: 'USD/CAD',
    shortName: 'USD / Loonie',
    marketSection: 'forex',
    category: 'Forex',
    decimals: 5,
    minMove: 0.00001,
    minAtrFloor: 0.00012,
    minRangeFloor: 0.00004,
    minRiskFloor: 0.00035,
    camarillaMinRange: 0.0012,
    alertStep: 0.002,
    unitMultiplier: 10000,
    unitLabel: 'pips',
    usdBaseCurrency: true,
    standardLotUnits: 100000,
    lotUnitName: '100k USD (~$6.9 / pip)',
    defaultAnchorPrice: 1.4445,
    defaultSpread: 0.00016,
    swissquotePair: 'USD/CAD',
  },

  // ======================= OIL & GAS (ENERGY) =======================
  WTIUSD: {
    id: 'WTIUSD',
    label: 'WTI/USD',
    shortName: 'WTI Crude Oil',
    marketSection: 'forex',
    category: 'Energy',
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 0.02,
    minRangeFloor: 0.01,
    minRiskFloor: 0.06,
    camarillaMinRange: 0.25,
    alertStep: 0.5,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 100,
    lotUnitName: '100 bbl ($100 / $1 move)',
    defaultAnchorPrice: 80.75,
    defaultSpread: 0.04,
  },
  BRENTUSD: {
    id: 'BRENTUSD',
    label: 'BRENT',
    shortName: 'Brent Crude',
    marketSection: 'forex',
    category: 'Energy',
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 0.02,
    minRangeFloor: 0.01,
    minRiskFloor: 0.06,
    camarillaMinRange: 0.25,
    alertStep: 0.5,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 100,
    lotUnitName: '100 bbl ($100 / $1 move)',
    defaultAnchorPrice: 87.1,
    defaultSpread: 0.05,
  },
  NATGAS: {
    id: 'NATGAS',
    label: 'NATGAS',
    shortName: 'Natural Gas',
    marketSection: 'forex',
    category: 'Energy',
    decimals: 3,
    minMove: 0.001,
    minAtrFloor: 0.004,
    minRangeFloor: 0.001,
    minRiskFloor: 0.012,
    camarillaMinRange: 0.04,
    alertStep: 0.05,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 1000,
    lotUnitName: '1,000 MMBtu ($10 / 0.01 pt)',
    defaultAnchorPrice: 3.598,
    defaultSpread: 0.005,
  },

  // ======================= CRYPTO (TOP 10) =======================
  BTCUSD: {
    id: 'BTCUSD',
    label: 'BTC/USD',
    shortName: 'Bitcoin',
    marketSection: 'crypto',
    category: 'Crypto',
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 15,
    minRangeFloor: 5,
    minRiskFloor: 45,
    camarillaMinRange: 180,
    alertStep: 250,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 1,
    lotUnitName: '1 BTC ($1 / $1 move)',
    defaultAnchorPrice: 47006.0,
    defaultSpread: 5.0,
    binanceSymbol: 'BTCUSDT',
    okxInstId: 'BTC-USDT',
  },
  ETHUSD: {
    id: 'ETHUSD',
    label: 'ETH/USD',
    shortName: 'Ethereum',
    marketSection: 'crypto',
    category: 'Crypto',
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 1.0,
    minRangeFloor: 0.3,
    minRiskFloor: 2.5,
    camarillaMinRange: 10,
    alertStep: 15,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 20,
    lotUnitName: '20 ETH ($2 / $0.10 move)',
    defaultAnchorPrice: 1565.5,
    defaultSpread: 0.4,
    binanceSymbol: 'ETHUSDT',
    okxInstId: 'ETH-USDT',
  },
  BNBUSD: {
    id: 'BNBUSD',
    label: 'BNB/USD',
    shortName: 'BNB',
    marketSection: 'crypto',
    category: 'Crypto',
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 0.25,
    minRangeFloor: 0.08,
    minRiskFloor: 0.75,
    camarillaMinRange: 3.0,
    alertStep: 5,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 100,
    lotUnitName: '100 BNB ($100 / $1 move)',
    defaultAnchorPrice: 452.8,
    defaultSpread: 0.15,
    binanceSymbol: 'BNBUSDT',
    okxInstId: 'BNB-USDT',
  },
  SOLUSD: {
    id: 'SOLUSD',
    label: 'SOL/USD',
    shortName: 'Solana',
    marketSection: 'crypto',
    category: 'Crypto',
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 0.06,
    minRangeFloor: 0.02,
    minRiskFloor: 0.18,
    camarillaMinRange: 0.7,
    alertStep: 1,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 500,
    lotUnitName: '500 SOL ($5 / $0.01 move)',
    defaultAnchorPrice: 59.51,
    defaultSpread: 0.04,
    binanceSymbol: 'SOLUSDT',
    okxInstId: 'SOL-USDT',
  },
  XRPUSD: {
    id: 'XRPUSD',
    label: 'XRP/USD',
    shortName: 'XRP',
    marketSection: 'crypto',
    category: 'Crypto',
    decimals: 4,
    minMove: 0.0001,
    minAtrFloor: 0.0007,
    minRangeFloor: 0.0002,
    minRiskFloor: 0.0018,
    camarillaMinRange: 0.008,
    alertStep: 0.01,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 50000,
    lotUnitName: '50k XRP ($5 / $0.0001 move)',
    defaultAnchorPrice: 0.7903,
    defaultSpread: 0.0005,
    binanceSymbol: 'XRPUSDT',
    okxInstId: 'XRP-USDT',
  },
  DOGEUSD: {
    id: 'DOGEUSD',
    label: 'DOGE/USD',
    shortName: 'Dogecoin',
    marketSection: 'crypto',
    category: 'Crypto',
    decimals: 5,
    minMove: 0.00001,
    minAtrFloor: 0.00006,
    minRangeFloor: 0.00002,
    minRiskFloor: 0.00018,
    camarillaMinRange: 0.0007,
    alertStep: 0.001,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 500000,
    lotUnitName: '500k DOGE ($5 / $0.00001 move)',
    defaultAnchorPrice: 0.04976,
    defaultSpread: 0.00004,
    binanceSymbol: 'DOGEUSDT',
    okxInstId: 'DOGE-USDT',
  },
  ADAUSD: {
    id: 'ADAUSD',
    label: 'ADA/USD',
    shortName: 'Cardano',
    marketSection: 'crypto',
    category: 'Crypto',
    decimals: 4,
    minMove: 0.0001,
    minAtrFloor: 0.00018,
    minRangeFloor: 0.00005,
    minRiskFloor: 0.00045,
    camarillaMinRange: 0.002,
    alertStep: 0.005,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 250000,
    lotUnitName: '250k ADA ($2.50 / $0.00001 move)',
    defaultAnchorPrice: 0.1344,
    defaultSpread: 0.0002,
    binanceSymbol: 'ADAUSDT',
    okxInstId: 'ADA-USDT',
  },
  TRXUSD: {
    id: 'TRXUSD',
    label: 'TRX/USD',
    shortName: 'TRON',
    marketSection: 'crypto',
    category: 'Crypto',
    decimals: 4,
    minMove: 0.0001,
    minAtrFloor: 0.00022,
    minRangeFloor: 0.00006,
    minRiskFloor: 0.00055,
    camarillaMinRange: 0.0025,
    alertStep: 0.005,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 150000,
    lotUnitName: '150k TRX ($1.50 / $0.00001 move)',
    defaultAnchorPrice: 0.2814,
    defaultSpread: 0.0002,
    binanceSymbol: 'TRXUSDT',
    okxInstId: 'TRX-USDT',
  },
  AVAXUSD: {
    id: 'AVAXUSD',
    label: 'AVAX/USD',
    shortName: 'Avalanche',
    marketSection: 'crypto',
    category: 'Crypto',
    decimals: 3,
    minMove: 0.001,
    minAtrFloor: 0.008,
    minRangeFloor: 0.002,
    minRiskFloor: 0.02,
    camarillaMinRange: 0.08,
    alertStep: 0.1,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 5000,
    lotUnitName: '5,000 AVAX ($50 / $0.01 move)',
    defaultAnchorPrice: 6.162,
    defaultSpread: 0.008,
    binanceSymbol: 'AVAXUSDT',
    okxInstId: 'AVAX-USDT',
  },
  LINKUSD: {
    id: 'LINKUSD',
    label: 'LINK/USD',
    shortName: 'Chainlink',
    marketSection: 'crypto',
    category: 'Crypto',
    decimals: 3,
    minMove: 0.001,
    minAtrFloor: 0.01,
    minRangeFloor: 0.003,
    minRiskFloor: 0.025,
    camarillaMinRange: 0.1,
    alertStep: 0.1,
    unitMultiplier: 1,
    unitLabel: 'pts',
    standardLotUnits: 5000,
    lotUnitName: '5,000 LINK ($50 / $0.01 move)',
    defaultAnchorPrice: 8.074,
    defaultSpread: 0.008,
    binanceSymbol: 'LINKUSDT',
    okxInstId: 'LINK-USDT',
  },
};

export const FOREX_METAL_ORDER: PairSymbol[] = ['XAUUSD', 'XAGUSD', 'XPTUSD', 'COPPER'];
export const FOREX_CURRENCY_ORDER: PairSymbol[] = [
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'USDCHF',
  'AUDUSD',
  'USDCAD',
];
export const FOREX_ENERGY_ORDER: PairSymbol[] = ['WTIUSD', 'BRENTUSD', 'NATGAS'];
export const CRYPTO_PAIR_ORDER: PairSymbol[] = [
  'BTCUSD',
  'ETHUSD',
  'BNBUSD',
  'SOLUSD',
  'XRPUSD',
  'DOGEUSD',
  'ADAUSD',
  'TRXUSD',
  'AVAXUSD',
  'LINKUSD',
];

export const FOREX_PAIR_ORDER: PairSymbol[] = [
  ...FOREX_METAL_ORDER,
  ...FOREX_CURRENCY_ORDER,
  ...FOREX_ENERGY_ORDER,
];

export const PAIR_ORDER: PairSymbol[] = [...FOREX_PAIR_ORDER, ...CRYPTO_PAIR_ORDER];

export function getPairsForSection(
  section: MarketSection = 'forex',
  subGroup: ForexSubGroup = 'all'
): PairSymbol[] {
  if (section === 'crypto' || subGroup === 'Crypto') return CRYPTO_PAIR_ORDER;
  if (subGroup === 'Metal') return FOREX_METAL_ORDER;
  if (subGroup === 'Forex') return FOREX_CURRENCY_ORDER;
  if (subGroup === 'Energy') return FOREX_ENERGY_ORDER;
  return PAIR_ORDER;
}

export function getPairSpec(pair?: PairSymbol | string | null): PairSpec {
  if (pair && pair in PAIR_SPECS) {
    return PAIR_SPECS[pair as PairSymbol];
  }
  return PAIR_SPECS.XAUUSD;
}

export function inferPairSpecFromPrice(
  price: number | null | undefined,
  explicitPair?: PairSymbol
): PairSpec {
  if (explicitPair) return getPairSpec(explicitPair);
  if (!Number.isFinite(price) || !price || price <= 0) return PAIR_SPECS.XAUUSD;
  if (price >= 15000) return PAIR_SPECS.BTCUSD;
  if (price >= 2200) return PAIR_SPECS.XAUUSD;
  if (price >= 900) return PAIR_SPECS.XPTUSD;
  if (price >= 120) return PAIR_SPECS.USDJPY;
  if (price >= 65) return PAIR_SPECS.WTIUSD;
  if (price >= 25) return PAIR_SPECS.XAGUSD;
  if (price >= 2) return PAIR_SPECS.NATGAS;
  if (price >= 0.96) return PAIR_SPECS.EURUSD;
  if (price >= 0.72) return PAIR_SPECS.USDCHF;
  return PAIR_SPECS.AUDUSD;
}

export function roundForPair(value: number, pair?: PairSymbol | PairSpec): number {
  const spec = typeof pair === 'object' && pair ? pair : getPairSpec(pair);
  return Number(value.toFixed(spec.decimals));
}

export function formatPairPrice(
  value: number | null | undefined,
  pair?: PairSymbol | PairSpec
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const spec = typeof pair === 'object' && pair ? pair : getPairSpec(pair);
  return value.toFixed(spec.decimals);
}

export function formatPairMove(
  deltaPrice: number,
  pair?: PairSymbol | PairSpec,
  includeSign = true
): string {
  const spec = typeof pair === 'object' && pair ? pair : getPairSpec(pair);
  const scaled = deltaPrice * spec.unitMultiplier;
  const moveDecimals = spec.unitLabel === 'pips' ? 1 : spec.decimals;
  const sign = includeSign ? (scaled >= 0 ? '+' : '') : '';
  return `${sign}${scaled.toFixed(moveDecimals)} ${spec.unitLabel}`;
}

export const DEFAULT_LOT_SIZE = 0.01;
export const LOT_PRESETS = [0.01, 0.02, 0.05, 0.1, 0.5, 1.0] as const;

export function sanitizeLotSize(lotSize: number | null | undefined): number {
  if (typeof lotSize !== 'number' || !Number.isFinite(lotSize) || lotSize <= 0) {
    return DEFAULT_LOT_SIZE;
  }
  return Math.min(100, Math.max(0.001, Math.round(lotSize * 1000) / 1000));
}

export function formatLotSizeLabel(lotSize: number = DEFAULT_LOT_SIZE): string {
  const safe = sanitizeLotSize(lotSize);
  return safe.toFixed(safe * 100 === Math.round(safe * 100) ? 2 : 3);
}

/**
 * USD profit/loss per 1.00 price unit change at `lotSize` (default 0.01 lot).
 * Example on XAU/USD (100 oz/lot): at 0.01 lot, $1 move = $1.00.
 */
export function calculateUsdPerPriceMove(
  lotSize: number = DEFAULT_LOT_SIZE,
  pair?: PairSymbol | PairSpec | null,
  spotPrice?: number | null
): number {
  const spec = typeof pair === 'object' && pair ? pair : getPairSpec(pair);
  const lots = sanitizeLotSize(lotSize);
  const grossUnits = lots * spec.standardLotUnits;
  if (spec.usdBaseCurrency) {
    const refPrice =
      typeof spotPrice === 'number' && Number.isFinite(spotPrice) && spotPrice > 0.1
        ? spotPrice
        : spec.defaultAnchorPrice;
    return grossUnits / Math.max(0.1, refPrice);
  }
  return grossUnits;
}

export function calculateUsdPnl(
  deltaPrice: number,
  lotSize: number = DEFAULT_LOT_SIZE,
  pair?: PairSymbol | PairSpec | null,
  spotPrice?: number | null
): number {
  if (!Number.isFinite(deltaPrice)) return 0;
  return deltaPrice * calculateUsdPerPriceMove(lotSize, pair, spotPrice);
}

export function formatUsdPnl(usd: number, includeSign = true): string {
  if (!Number.isFinite(usd) || Math.abs(usd) < 0.0005) {
    return '$0.00';
  }
  const abs = Math.abs(usd);
  const decimals = abs > 0 && abs < 0.05 ? 3 : 2;
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (usd < 0) return `-$${formatted}`;
  return includeSign ? `+$${formatted}` : `$${formatted}`;
}

export function formatPairDollarMove(
  deltaPrice: number,
  lotSize: number = DEFAULT_LOT_SIZE,
  pair?: PairSymbol | PairSpec | null,
  spotPrice?: number | null,
  includeSign = true
): string {
  return formatUsdPnl(calculateUsdPnl(deltaPrice, lotSize, pair, spotPrice), includeSign);
}

export function formatLotMoveReference(
  lotSize: number = DEFAULT_LOT_SIZE,
  pair?: PairSymbol | PairSpec | null,
  spotPrice?: number | null
): string {
  const spec = typeof pair === 'object' && pair ? pair : getPairSpec(pair);
  if (spec.unitLabel === 'pips') {
    const pipDelta = 1 / spec.unitMultiplier;
    const perTenPips = calculateUsdPnl(pipDelta * 10, lotSize, spec, spotPrice);
    return `10 pips = ${formatUsdPnl(perTenPips, false)}`;
  }
  if (spec.defaultAnchorPrice < 2) {
    const step = spec.defaultAnchorPrice < 0.2 ? 0.001 : 0.01;
    const perStep = calculateUsdPnl(step, lotSize, spec, spotPrice);
    return `$${step} move = ${formatUsdPnl(perStep, false)}`;
  }
  const perDollar = calculateUsdPerPriceMove(lotSize, spec, spotPrice);
  return `$1 move = ${formatUsdPnl(perDollar, false)}`;
}

export const DEFAULT_MANUAL_RISK_CONFIG = {
  enabled: false,
  slUsd: 4,
  tp1Usd: 7,
  fullTpUsd: 10,
} as const;

export function sanitizeManualRiskConfig(
  raw?: Partial<{ enabled: boolean; slUsd: number; tp1Usd: number; fullTpUsd: number }> | null
): { enabled: boolean; slUsd: number; tp1Usd: number; fullTpUsd: number } {
  const enabled = typeof raw?.enabled === 'boolean' ? raw.enabled : true;
  const slUsd =
    typeof raw?.slUsd === 'number' && Number.isFinite(raw.slUsd) && raw.slUsd > 0
      ? Math.min(10000, Math.max(0.1, Math.round(raw.slUsd * 100) / 100))
      : DEFAULT_MANUAL_RISK_CONFIG.slUsd;
  const tp1Usd =
    typeof raw?.tp1Usd === 'number' && Number.isFinite(raw.tp1Usd) && raw.tp1Usd > 0
      ? Math.min(50000, Math.max(0.1, Math.round(raw.tp1Usd * 100) / 100))
      : DEFAULT_MANUAL_RISK_CONFIG.tp1Usd;
  const fullTpUsd =
    typeof raw?.fullTpUsd === 'number' && Number.isFinite(raw.fullTpUsd) && raw.fullTpUsd > 0
      ? Math.min(100000, Math.max(tp1Usd, Math.round(raw.fullTpUsd * 100) / 100))
      : Math.max(tp1Usd, DEFAULT_MANUAL_RISK_CONFIG.fullTpUsd);
  return { enabled, slUsd, tp1Usd, fullTpUsd };
}

export function usdTargetToPriceDistance(
  usdAmount: number,
  pair?: PairSymbol | PairSpec | null,
  spotPrice?: number | null,
  baseLotSize: number = DEFAULT_LOT_SIZE
): number {
  const spec = typeof pair === 'object' && pair ? pair : getPairSpec(pair);
  const perPriceMove = calculateUsdPerPriceMove(baseLotSize, spec, spotPrice);
  const safeUsd = Number.isFinite(usdAmount) && usdAmount > 0 ? usdAmount : 1;
  const rawDistance = perPriceMove > 0 ? safeUsd / perPriceMove : spec.minRiskFloor;
  return roundForPair(Math.max(spec.minMove, rawDistance), spec);
}


