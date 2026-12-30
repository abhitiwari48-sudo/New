// src/config/pairs.ts
var PAIR_SPECS = {
  // ======================= METALS =======================
  XAUUSD: {
    id: "XAUUSD",
    label: "XAU/USD",
    shortName: "Gold Spot",
    marketSection: "forex",
    category: "Metal",
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 0.15,
    minRangeFloor: 0.05,
    minRiskFloor: 0.35,
    camarillaMinRange: 1.5,
    alertStep: 5,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 100,
    lotUnitName: "100 oz ($100 / 1.00 pt)",
    defaultAnchorPrice: 3675,
    defaultSpread: 0.28,
    swissquotePair: "XAU/USD"
  },
  XAGUSD: {
    id: "XAGUSD",
    label: "XAG/USD",
    shortName: "Silver Spot",
    marketSection: "forex",
    category: "Metal",
    decimals: 3,
    minMove: 1e-3,
    minAtrFloor: 8e-3,
    minRangeFloor: 2e-3,
    minRiskFloor: 0.025,
    camarillaMinRange: 0.08,
    alertStep: 0.25,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 5e3,
    lotUnitName: "5,000 oz ($50 / 0.01 pt)",
    defaultAnchorPrice: 43.1,
    defaultSpread: 0.035,
    swissquotePair: "XAG/USD"
  },
  XPTUSD: {
    id: "XPTUSD",
    label: "XPT/USD",
    shortName: "Platinum",
    marketSection: "forex",
    category: "Metal",
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 0.2,
    minRangeFloor: 0.05,
    minRiskFloor: 0.5,
    camarillaMinRange: 1.8,
    alertStep: 5,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 50,
    lotUnitName: "50 oz ($50 / 1.00 pt)",
    defaultAnchorPrice: 1315,
    defaultSpread: 0.85
  },
  COPPER: {
    id: "COPPER",
    label: "COPPER",
    shortName: "Copper",
    marketSection: "forex",
    category: "Metal",
    decimals: 4,
    minMove: 1e-4,
    minAtrFloor: 15e-4,
    minRangeFloor: 4e-4,
    minRiskFloor: 4e-3,
    camarillaMinRange: 0.015,
    alertStep: 0.05,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 2500,
    lotUnitName: "2,500 lbs ($25 / 0.01 pt)",
    defaultAnchorPrice: 5.47,
    defaultSpread: 3e-3
  },
  // ======================= MAJOR CURRENCIES (FOREX) =======================
  EURUSD: {
    id: "EURUSD",
    label: "EUR/USD",
    shortName: "Euro / USD",
    marketSection: "forex",
    category: "Forex",
    decimals: 5,
    minMove: 1e-5,
    minAtrFloor: 12e-5,
    minRangeFloor: 4e-5,
    minRiskFloor: 35e-5,
    camarillaMinRange: 12e-4,
    alertStep: 2e-3,
    unitMultiplier: 1e4,
    unitLabel: "pips",
    standardLotUnits: 1e5,
    lotUnitName: "100k EUR ($10 / pip)",
    defaultAnchorPrice: 1.07,
    defaultSpread: 12e-5,
    swissquotePair: "EUR/USD"
  },
  GBPUSD: {
    id: "GBPUSD",
    label: "GBP/USD",
    shortName: "Pound / USD",
    marketSection: "forex",
    category: "Forex",
    decimals: 5,
    minMove: 1e-5,
    minAtrFloor: 14e-5,
    minRangeFloor: 4e-5,
    minRiskFloor: 4e-4,
    camarillaMinRange: 15e-4,
    alertStep: 25e-4,
    unitMultiplier: 1e4,
    unitLabel: "pips",
    standardLotUnits: 1e5,
    lotUnitName: "100k GBP ($10 / pip)",
    defaultAnchorPrice: 1.277,
    defaultSpread: 15e-5,
    swissquotePair: "GBP/USD"
  },
  USDJPY: {
    id: "USDJPY",
    label: "USD/JPY",
    shortName: "USD / Yen",
    marketSection: "forex",
    category: "Forex",
    decimals: 3,
    minMove: 1e-3,
    minAtrFloor: 0.014,
    minRangeFloor: 4e-3,
    minRiskFloor: 0.04,
    camarillaMinRange: 0.15,
    alertStep: 0.25,
    unitMultiplier: 100,
    unitLabel: "pips",
    usdBaseCurrency: true,
    standardLotUnits: 1e5,
    lotUnitName: "100k USD (~$6.2 / pip)",
    defaultAnchorPrice: 161.64,
    defaultSpread: 0.016,
    swissquotePair: "USD/JPY"
  },
  USDCHF: {
    id: "USDCHF",
    label: "USD/CHF",
    shortName: "USD / Swissy",
    marketSection: "forex",
    category: "Forex",
    decimals: 5,
    minMove: 1e-5,
    minAtrFloor: 12e-5,
    minRangeFloor: 4e-5,
    minRiskFloor: 35e-5,
    camarillaMinRange: 12e-4,
    alertStep: 2e-3,
    unitMultiplier: 1e4,
    unitLabel: "pips",
    usdBaseCurrency: true,
    standardLotUnits: 1e5,
    lotUnitName: "100k USD (~$11.5 / pip)",
    defaultAnchorPrice: 0.87,
    defaultSpread: 14e-5,
    swissquotePair: "USD/CHF"
  },
  AUDUSD: {
    id: "AUDUSD",
    label: "AUD/USD",
    shortName: "Aussie / USD",
    marketSection: "forex",
    category: "Forex",
    decimals: 5,
    minMove: 1e-5,
    minAtrFloor: 1e-4,
    minRangeFloor: 3e-5,
    minRiskFloor: 3e-4,
    camarillaMinRange: 1e-3,
    alertStep: 15e-4,
    unitMultiplier: 1e4,
    unitLabel: "pips",
    standardLotUnits: 1e5,
    lotUnitName: "100k AUD ($10 / pip)",
    defaultAnchorPrice: 0.6435,
    defaultSpread: 14e-5,
    swissquotePair: "AUD/USD"
  },
  USDCAD: {
    id: "USDCAD",
    label: "USD/CAD",
    shortName: "USD / Loonie",
    marketSection: "forex",
    category: "Forex",
    decimals: 5,
    minMove: 1e-5,
    minAtrFloor: 12e-5,
    minRangeFloor: 4e-5,
    minRiskFloor: 35e-5,
    camarillaMinRange: 12e-4,
    alertStep: 2e-3,
    unitMultiplier: 1e4,
    unitLabel: "pips",
    usdBaseCurrency: true,
    standardLotUnits: 1e5,
    lotUnitName: "100k USD (~$6.9 / pip)",
    defaultAnchorPrice: 1.4445,
    defaultSpread: 16e-5,
    swissquotePair: "USD/CAD"
  },
  // ======================= OIL & GAS (ENERGY) =======================
  WTIUSD: {
    id: "WTIUSD",
    label: "WTI/USD",
    shortName: "WTI Crude Oil",
    marketSection: "forex",
    category: "Energy",
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 0.02,
    minRangeFloor: 0.01,
    minRiskFloor: 0.06,
    camarillaMinRange: 0.25,
    alertStep: 0.5,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 100,
    lotUnitName: "100 bbl ($100 / $1 move)",
    defaultAnchorPrice: 80.75,
    defaultSpread: 0.04
  },
  BRENTUSD: {
    id: "BRENTUSD",
    label: "BRENT",
    shortName: "Brent Crude",
    marketSection: "forex",
    category: "Energy",
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 0.02,
    minRangeFloor: 0.01,
    minRiskFloor: 0.06,
    camarillaMinRange: 0.25,
    alertStep: 0.5,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 100,
    lotUnitName: "100 bbl ($100 / $1 move)",
    defaultAnchorPrice: 87.1,
    defaultSpread: 0.05
  },
  NATGAS: {
    id: "NATGAS",
    label: "NATGAS",
    shortName: "Natural Gas",
    marketSection: "forex",
    category: "Energy",
    decimals: 3,
    minMove: 1e-3,
    minAtrFloor: 4e-3,
    minRangeFloor: 1e-3,
    minRiskFloor: 0.012,
    camarillaMinRange: 0.04,
    alertStep: 0.05,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 1e3,
    lotUnitName: "1,000 MMBtu ($10 / 0.01 pt)",
    defaultAnchorPrice: 3.598,
    defaultSpread: 5e-3
  },
  // ======================= CRYPTO (TOP 10) =======================
  BTCUSD: {
    id: "BTCUSD",
    label: "BTC/USD",
    shortName: "Bitcoin",
    marketSection: "crypto",
    category: "Crypto",
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 15,
    minRangeFloor: 5,
    minRiskFloor: 45,
    camarillaMinRange: 180,
    alertStep: 250,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 1,
    lotUnitName: "1 BTC ($1 / $1 move)",
    defaultAnchorPrice: 47006,
    defaultSpread: 5,
    binanceSymbol: "BTCUSDT",
    okxInstId: "BTC-USDT"
  },
  ETHUSD: {
    id: "ETHUSD",
    label: "ETH/USD",
    shortName: "Ethereum",
    marketSection: "crypto",
    category: "Crypto",
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 1,
    minRangeFloor: 0.3,
    minRiskFloor: 2.5,
    camarillaMinRange: 10,
    alertStep: 15,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 20,
    lotUnitName: "20 ETH ($2 / $0.10 move)",
    defaultAnchorPrice: 1565.5,
    defaultSpread: 0.4,
    binanceSymbol: "ETHUSDT",
    okxInstId: "ETH-USDT"
  },
  BNBUSD: {
    id: "BNBUSD",
    label: "BNB/USD",
    shortName: "BNB",
    marketSection: "crypto",
    category: "Crypto",
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 0.25,
    minRangeFloor: 0.08,
    minRiskFloor: 0.75,
    camarillaMinRange: 3,
    alertStep: 5,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 100,
    lotUnitName: "100 BNB ($100 / $1 move)",
    defaultAnchorPrice: 452.8,
    defaultSpread: 0.15,
    binanceSymbol: "BNBUSDT",
    okxInstId: "BNB-USDT"
  },
  SOLUSD: {
    id: "SOLUSD",
    label: "SOL/USD",
    shortName: "Solana",
    marketSection: "crypto",
    category: "Crypto",
    decimals: 2,
    minMove: 0.01,
    minAtrFloor: 0.06,
    minRangeFloor: 0.02,
    minRiskFloor: 0.18,
    camarillaMinRange: 0.7,
    alertStep: 1,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 500,
    lotUnitName: "500 SOL ($5 / $0.01 move)",
    defaultAnchorPrice: 59.51,
    defaultSpread: 0.04,
    binanceSymbol: "SOLUSDT",
    okxInstId: "SOL-USDT"
  },
  XRPUSD: {
    id: "XRPUSD",
    label: "XRP/USD",
    shortName: "XRP",
    marketSection: "crypto",
    category: "Crypto",
    decimals: 4,
    minMove: 1e-4,
    minAtrFloor: 7e-4,
    minRangeFloor: 2e-4,
    minRiskFloor: 18e-4,
    camarillaMinRange: 8e-3,
    alertStep: 0.01,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 5e4,
    lotUnitName: "50k XRP ($5 / $0.0001 move)",
    defaultAnchorPrice: 0.7903,
    defaultSpread: 5e-4,
    binanceSymbol: "XRPUSDT",
    okxInstId: "XRP-USDT"
  },
  DOGEUSD: {
    id: "DOGEUSD",
    label: "DOGE/USD",
    shortName: "Dogecoin",
    marketSection: "crypto",
    category: "Crypto",
    decimals: 5,
    minMove: 1e-5,
    minAtrFloor: 6e-5,
    minRangeFloor: 2e-5,
    minRiskFloor: 18e-5,
    camarillaMinRange: 7e-4,
    alertStep: 1e-3,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 5e5,
    lotUnitName: "500k DOGE ($5 / $0.00001 move)",
    defaultAnchorPrice: 0.04976,
    defaultSpread: 4e-5,
    binanceSymbol: "DOGEUSDT",
    okxInstId: "DOGE-USDT"
  },
  ADAUSD: {
    id: "ADAUSD",
    label: "ADA/USD",
    shortName: "Cardano",
    marketSection: "crypto",
    category: "Crypto",
    decimals: 4,
    minMove: 1e-4,
    minAtrFloor: 18e-5,
    minRangeFloor: 5e-5,
    minRiskFloor: 45e-5,
    camarillaMinRange: 2e-3,
    alertStep: 5e-3,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 25e4,
    lotUnitName: "250k ADA ($2.50 / $0.00001 move)",
    defaultAnchorPrice: 0.1344,
    defaultSpread: 2e-4,
    binanceSymbol: "ADAUSDT",
    okxInstId: "ADA-USDT"
  },
  TRXUSD: {
    id: "TRXUSD",
    label: "TRX/USD",
    shortName: "TRON",
    marketSection: "crypto",
    category: "Crypto",
    decimals: 4,
    minMove: 1e-4,
    minAtrFloor: 22e-5,
    minRangeFloor: 6e-5,
    minRiskFloor: 55e-5,
    camarillaMinRange: 25e-4,
    alertStep: 5e-3,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 15e4,
    lotUnitName: "150k TRX ($1.50 / $0.00001 move)",
    defaultAnchorPrice: 0.2814,
    defaultSpread: 2e-4,
    binanceSymbol: "TRXUSDT",
    okxInstId: "TRX-USDT"
  },
  AVAXUSD: {
    id: "AVAXUSD",
    label: "AVAX/USD",
    shortName: "Avalanche",
    marketSection: "crypto",
    category: "Crypto",
    decimals: 3,
    minMove: 1e-3,
    minAtrFloor: 8e-3,
    minRangeFloor: 2e-3,
    minRiskFloor: 0.02,
    camarillaMinRange: 0.08,
    alertStep: 0.1,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 5e3,
    lotUnitName: "5,000 AVAX ($50 / $0.01 move)",
    defaultAnchorPrice: 6.162,
    defaultSpread: 8e-3,
    binanceSymbol: "AVAXUSDT",
    okxInstId: "AVAX-USDT"
  },
  LINKUSD: {
    id: "LINKUSD",
    label: "LINK/USD",
    shortName: "Chainlink",
    marketSection: "crypto",
    category: "Crypto",
    decimals: 3,
    minMove: 1e-3,
    minAtrFloor: 0.01,
    minRangeFloor: 3e-3,
    minRiskFloor: 0.025,
    camarillaMinRange: 0.1,
    alertStep: 0.1,
    unitMultiplier: 1,
    unitLabel: "pts",
    standardLotUnits: 5e3,
    lotUnitName: "5,000 LINK ($50 / $0.01 move)",
    defaultAnchorPrice: 8.074,
    defaultSpread: 8e-3,
    binanceSymbol: "LINKUSDT",
    okxInstId: "LINK-USDT"
  }
};
var FOREX_METAL_ORDER = ["XAUUSD", "XAGUSD", "XPTUSD", "COPPER"];
var FOREX_CURRENCY_ORDER = [
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "USDCHF",
  "AUDUSD",
  "USDCAD"
];
var FOREX_ENERGY_ORDER = ["WTIUSD", "BRENTUSD", "NATGAS"];
var CRYPTO_PAIR_ORDER = [
  "BTCUSD",
  "ETHUSD",
  "BNBUSD",
  "SOLUSD",
  "XRPUSD",
  "DOGEUSD",
  "ADAUSD",
  "TRXUSD",
  "AVAXUSD",
  "LINKUSD"
];
var FOREX_PAIR_ORDER = [
  ...FOREX_METAL_ORDER,
  ...FOREX_CURRENCY_ORDER,
  ...FOREX_ENERGY_ORDER
];
var PAIR_ORDER = [...FOREX_PAIR_ORDER, ...CRYPTO_PAIR_ORDER];
function getPairSpec(pair) {
  if (pair && pair in PAIR_SPECS) {
    return PAIR_SPECS[pair];
  }
  return PAIR_SPECS.XAUUSD;
}
function inferPairSpecFromPrice(price, explicitPair) {
  if (explicitPair) return getPairSpec(explicitPair);
  if (!Number.isFinite(price) || !price || price <= 0) return PAIR_SPECS.XAUUSD;
  if (price >= 15e3) return PAIR_SPECS.BTCUSD;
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
function roundForPair(value, pair) {
  const spec = typeof pair === "object" && pair ? pair : getPairSpec(pair);
  return Number(value.toFixed(spec.decimals));
}
function formatPairMove(deltaPrice, pair, includeSign = true) {
  const spec = typeof pair === "object" && pair ? pair : getPairSpec(pair);
  const scaled = deltaPrice * spec.unitMultiplier;
  const moveDecimals = spec.unitLabel === "pips" ? 1 : spec.decimals;
  const sign = includeSign ? scaled >= 0 ? "+" : "" : "";
  return `${sign}${scaled.toFixed(moveDecimals)} ${spec.unitLabel}`;
}
var DEFAULT_LOT_SIZE = 0.01;
function sanitizeLotSize(lotSize) {
  if (typeof lotSize !== "number" || !Number.isFinite(lotSize) || lotSize <= 0) {
    return DEFAULT_LOT_SIZE;
  }
  return Math.min(100, Math.max(1e-3, Math.round(lotSize * 1e3) / 1e3));
}
function calculateUsdPerPriceMove(lotSize = DEFAULT_LOT_SIZE, pair, spotPrice) {
  const spec = typeof pair === "object" && pair ? pair : getPairSpec(pair);
  const lots = sanitizeLotSize(lotSize);
  const grossUnits = lots * spec.standardLotUnits;
  if (spec.usdBaseCurrency) {
    const refPrice = typeof spotPrice === "number" && Number.isFinite(spotPrice) && spotPrice > 0.1 ? spotPrice : spec.defaultAnchorPrice;
    return grossUnits / Math.max(0.1, refPrice);
  }
  return grossUnits;
}
var DEFAULT_MANUAL_RISK_CONFIG = {
  enabled: false,
  slUsd: 4,
  tp1Usd: 7,
  fullTpUsd: 10
};
function sanitizeManualRiskConfig(raw) {
  const enabled = typeof raw?.enabled === "boolean" ? raw.enabled : true;
  const slUsd = typeof raw?.slUsd === "number" && Number.isFinite(raw.slUsd) && raw.slUsd > 0 ? Math.min(1e4, Math.max(0.1, Math.round(raw.slUsd * 100) / 100)) : DEFAULT_MANUAL_RISK_CONFIG.slUsd;
  const tp1Usd = typeof raw?.tp1Usd === "number" && Number.isFinite(raw.tp1Usd) && raw.tp1Usd > 0 ? Math.min(5e4, Math.max(0.1, Math.round(raw.tp1Usd * 100) / 100)) : DEFAULT_MANUAL_RISK_CONFIG.tp1Usd;
  const fullTpUsd = typeof raw?.fullTpUsd === "number" && Number.isFinite(raw.fullTpUsd) && raw.fullTpUsd > 0 ? Math.min(1e5, Math.max(tp1Usd, Math.round(raw.fullTpUsd * 100) / 100)) : Math.max(tp1Usd, DEFAULT_MANUAL_RISK_CONFIG.fullTpUsd);
  return { enabled, slUsd, tp1Usd, fullTpUsd };
}
function usdTargetToPriceDistance(usdAmount, pair, spotPrice, baseLotSize = DEFAULT_LOT_SIZE) {
  const spec = typeof pair === "object" && pair ? pair : getPairSpec(pair);
  const perPriceMove = calculateUsdPerPriceMove(baseLotSize, spec, spotPrice);
  const safeUsd = Number.isFinite(usdAmount) && usdAmount > 0 ? usdAmount : 1;
  const rawDistance = perPriceMove > 0 ? safeUsd / perPriceMove : spec.minRiskFloor;
  return roundForPair(Math.max(spec.minMove, rawDistance), spec);
}

// src/engine/presets.ts
function getBestTimeframeProfile(timeframe) {
  if (timeframe === "1m") {
    return {
      id: "scalp_1m",
      badge: "1m SCALP BEST",
      label: "MACD 8/17/6 \xB7 ADX\u226518 \xB7 ER\u22650.24 \xB7 4B SL Cool",
      macdFast: 8,
      macdSlow: 17,
      macdSig: 6,
      ambMacdFast: 8,
      ambMacdSlow: 21,
      ambMacdSig: 5,
      adxFloor: 18,
      erThreshold: 0.24,
      boxRangeAtrFloor: 4.5,
      strictEma55Trend: false,
      minVolRatio: 0.78,
      slCooldownBars: 4,
      samePriceGuardBars: 14,
      samePriceGuardAtr: 0.95,
      emaExitGapAtr: 0.05,
      slAtrMult: 2.05,
      tp1RR: 1.25,
      tp2RR: 2.15,
      ambSlBufferAtr: 0.55
    };
  }
  if (timeframe === "5m") {
    return {
      id: "trend_5m",
      badge: "5m TREND BEST",
      label: "MACD 12/26/9 \xB7 EMA55 Strict \xB7 ADX\u226519 \xB7 ER\u22650.22",
      macdFast: 12,
      macdSlow: 26,
      macdSig: 9,
      ambMacdFast: 12,
      ambMacdSlow: 26,
      ambMacdSig: 9,
      adxFloor: 19,
      erThreshold: 0.22,
      boxRangeAtrFloor: 4.2,
      strictEma55Trend: true,
      minVolRatio: 0.72,
      slCooldownBars: 3,
      samePriceGuardBars: 12,
      samePriceGuardAtr: 0.9,
      emaExitGapAtr: 0.04,
      slAtrMult: 2.3,
      tp1RR: 1.25,
      tp2RR: 2.25,
      ambSlBufferAtr: 0.5
    };
  }
  return {
    id: "swing_htf",
    badge: "HTF SWING BEST",
    label: "MACD 12/26/9 \xB7 EMA55 Strict \xB7 ADX\u226520",
    macdFast: 12,
    macdSlow: 26,
    macdSig: 9,
    ambMacdFast: 12,
    ambMacdSlow: 26,
    ambMacdSig: 9,
    adxFloor: 20,
    erThreshold: 0.2,
    boxRangeAtrFloor: 4,
    strictEma55Trend: true,
    minVolRatio: 0.7,
    slCooldownBars: 3,
    samePriceGuardBars: 10,
    samePriceGuardAtr: 0.85,
    emaExitGapAtr: 0.04,
    slAtrMult: 2.5,
    tp1RR: 1.25,
    tp2RR: 2.25,
    ambSlBufferAtr: 0.45
  };
}
var CORE_PRESETS = {
  gold_sniper: {
    name: "EMA 9/21/55 + Fast MACD + StochRSI (Best)",
    subtitle: "All-direction convergence: EMA 9/21/55 + Session VWAP + Fast MACD (8,17,6) + RSI/StochRSI + Ark Algo",
    config: {
      presetId: "gold_sniper",
      showEmaRibbon: false,
      emaFast: 9,
      emaMid: 21,
      emaSlow: 55,
      showSupertrend: false,
      supertrendPeriod: 10,
      supertrendMultiplier: 3,
      showVwap: false,
      showUtBot: false,
      utBotKeyValue: 2,
      utBotAtrPeriod: 10,
      rsiPeriod: 14,
      adxPeriod: 14,
      adxMinThreshold: 16,
      minConfluenceScore: 6,
      slAtrMultiplier: 2.25,
      tp1RR: 1.33,
      tp2RR: 2.33,
      tp3RR: 2.33,
      requireLuxConfirmation: false,
      fakeTradeFilterEnabled: true,
      preTradeVerifyMs: 1500
    }
  },
  london_scalp: {
    name: "London / NY Scalp",
    subtitle: "Faster EMA 13/34/100 momentum pullbacks with quick TP1 profit-lock trail for 1m\u201315m setups",
    config: {
      presetId: "london_scalp",
      showEmaRibbon: true,
      emaFast: 13,
      emaMid: 34,
      emaSlow: 100,
      showSupertrend: true,
      supertrendPeriod: 9,
      supertrendMultiplier: 2.6,
      showVwap: true,
      showUtBot: true,
      utBotKeyValue: 1.8,
      utBotAtrPeriod: 9,
      rsiPeriod: 14,
      adxPeriod: 14,
      adxMinThreshold: 14,
      minConfluenceScore: 6,
      slAtrMultiplier: 2.05,
      tp1RR: 1.33,
      tp2RR: 2.33,
      tp3RR: 2.33,
      requireLuxConfirmation: false,
      fakeTradeFilterEnabled: true,
      preTradeVerifyMs: 1500
    }
  },
  swing_rider: {
    name: "Institutional Swing",
    subtitle: "Strict high-conviction 30m/1H/4H reversals with wide stop-hunt buffer and big runners",
    config: {
      presetId: "swing_rider",
      showEmaRibbon: true,
      emaFast: 21,
      emaMid: 55,
      emaSlow: 200,
      showSupertrend: true,
      supertrendPeriod: 14,
      supertrendMultiplier: 3.2,
      showVwap: false,
      showUtBot: true,
      utBotKeyValue: 2.5,
      utBotAtrPeriod: 14,
      rsiPeriod: 14,
      adxPeriod: 14,
      adxMinThreshold: 15,
      minConfluenceScore: 6,
      slAtrMultiplier: 2.35,
      tp1RR: 1.33,
      tp2RR: 2.33,
      tp3RR: 2.33,
      requireLuxConfirmation: false,
      fakeTradeFilterEnabled: true,
      preTradeVerifyMs: 1500
    }
  }
};
var ALL_OFF_LUX_CONFIG = {
  smcEnabled: false,
  smcStructure: false,
  smcOrderBlocks: false,
  smcFvg: false,
  smcEqualHL: false,
  smcPremiumDiscount: false,
  smcStructureLength: 5,
  signalsEnabled: false,
  confirmationSignals: false,
  smartTrail: false,
  trendCatcher: false,
  neoCloud: false,
  reversalZones: false,
  signalSensitivity: 12,
  oscillatorEnabled: false,
  hyperWave: false,
  moneyFlow: false,
  reversalDots: false,
  autoDivergences: false,
  pacEnabled: false,
  autoTrendlines: false,
  liquiditySweeps: false,
  volumetricOB: false,
  sessionKillzones: false,
  predictiveRanges: false,
  liquiditySwings: false
};
var DEFAULT_LUX_ALGO_CONFIG = {
  smcEnabled: true,
  smcStructure: true,
  smcOrderBlocks: true,
  smcFvg: true,
  smcEqualHL: true,
  smcPremiumDiscount: true,
  smcStructureLength: 5,
  signalsEnabled: true,
  confirmationSignals: true,
  smartTrail: true,
  trendCatcher: true,
  neoCloud: true,
  reversalZones: true,
  signalSensitivity: 12,
  oscillatorEnabled: true,
  hyperWave: true,
  moneyFlow: true,
  reversalDots: true,
  autoDivergences: true,
  pacEnabled: true,
  autoTrendlines: true,
  liquiditySweeps: true,
  volumetricOB: true,
  sessionKillzones: true,
  predictiveRanges: true,
  liquiditySwings: true
};
var LUX_PRESETS = {
  all_on: {
    name: "Full Ark Algo Suite",
    description: "Activates every Ark Algo module: SMC, Signals & Overlays, Oscillator Matrix, PAC & Predictive Ranges",
    config: DEFAULT_LUX_ALGO_CONFIG
  },
  clean_chart: {
    name: "Balanced Sniper",
    description: "SMC OB/BOS, Smart Trail, Liquidity Sweeps & Oscillator Matrix",
    config: {
      smcEnabled: true,
      smcStructure: true,
      smcOrderBlocks: true,
      smcFvg: false,
      smcEqualHL: false,
      smcPremiumDiscount: false,
      smcStructureLength: 5,
      signalsEnabled: true,
      confirmationSignals: false,
      smartTrail: true,
      trendCatcher: false,
      neoCloud: false,
      reversalZones: false,
      signalSensitivity: 12,
      oscillatorEnabled: true,
      hyperWave: true,
      moneyFlow: true,
      reversalDots: true,
      autoDivergences: true,
      pacEnabled: false,
      autoTrendlines: false,
      liquiditySweeps: true,
      volumetricOB: true,
      sessionKillzones: false,
      predictiveRanges: false,
      liquiditySwings: false
    }
  },
  smc_institutional: {
    name: "SMC Institutional",
    description: "Clean Smart Money Concepts: BOS/CHoCH, Order Blocks, FVGs, Liquidity Sweeps & Premium/Discount",
    config: {
      ...ALL_OFF_LUX_CONFIG,
      smcEnabled: true,
      smcStructure: true,
      smcOrderBlocks: true,
      smcFvg: true,
      smcEqualHL: true,
      smcPremiumDiscount: true,
      oscillatorEnabled: true,
      hyperWave: true,
      moneyFlow: true,
      reversalDots: true,
      autoDivergences: true,
      pacEnabled: true,
      liquiditySweeps: true,
      volumetricOB: true,
      sessionKillzones: true,
      liquiditySwings: true
    }
  },
  all_off: {
    name: "All Off (Clean)",
    description: "Turns off optional Ark Algo overlays if you only want raw candles and M1 AMB ZONA",
    config: ALL_OFF_LUX_CONFIG
  }
};

// src/engine/coreIndicators.ts
function calcEMA(values, period) {
  const n = values.length;
  const out = new Array(n).fill(NaN);
  if (n === 0) return out;
  const p = Math.max(1, Math.round(period));
  const k = 2 / (p + 1);
  let ema = values[0];
  out[0] = ema;
  for (let i = 1; i < n; i++) {
    ema = values[i] * k + ema * (1 - k);
    out[i] = ema;
  }
  return out;
}
function calcSMA(values, period) {
  const n = values.length;
  const out = new Array(n).fill(NaN);
  const p = Math.max(1, Math.round(period));
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += values[i];
    if (i >= p) sum -= values[i - p];
    out[i] = i >= p - 1 ? sum / p : sum / (i + 1);
  }
  return out;
}
function calcWMA(values, period) {
  const n = values.length;
  const out = new Array(n).fill(NaN);
  const p = Math.max(1, Math.round(period));
  for (let i = 0; i < n; i++) {
    const len = Math.min(i + 1, p);
    let weightedSum = 0;
    let weightTotal = 0;
    for (let j = 0; j < len; j++) {
      const w = len - j;
      weightedSum += values[i - j] * w;
      weightTotal += w;
    }
    out[i] = weightedSum / weightTotal;
  }
  return out;
}
function calcHMA(values, period) {
  const p = Math.max(2, Math.round(period));
  const half = Math.max(1, Math.floor(p / 2));
  const sqrtP = Math.max(1, Math.round(Math.sqrt(p)));
  const wmaHalf = calcWMA(values, half);
  const wmaFull = calcWMA(values, p);
  const diff = values.map((_, i) => 2 * wmaHalf[i] - wmaFull[i]);
  return calcWMA(diff, sqrtP);
}
function calcATR(candles, period) {
  const n = candles.length;
  const tr = new Array(n).fill(0);
  const atr = new Array(n).fill(0);
  if (n === 0) return atr;
  const p = Math.max(1, Math.round(period));
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      tr[i] = candles[i].high - candles[i].low;
    } else {
      const prevClose = candles[i - 1].close;
      tr[i] = Math.max(
        candles[i].high - candles[i].low,
        Math.abs(candles[i].high - prevClose),
        Math.abs(candles[i].low - prevClose)
      );
    }
  }
  let running = tr[0];
  atr[0] = running;
  for (let i = 1; i < n; i++) {
    if (i < p) {
      running = (running * i + tr[i]) / (i + 1);
    } else {
      running = (running * (p - 1) + tr[i]) / p;
    }
    atr[i] = running;
  }
  return atr;
}
function calcSupertrend(candles, period, multiplier) {
  const n = candles.length;
  const atr = calcATR(candles, period);
  const upperBand = new Array(n).fill(0);
  const lowerBand = new Array(n).fill(0);
  const supertrend = new Array(n).fill(0);
  const dir = new Array(n).fill(1);
  for (let i = 0; i < n; i++) {
    const hl2 = (candles[i].high + candles[i].low) / 2;
    const basicUpper = hl2 + multiplier * atr[i];
    const basicLower = hl2 - multiplier * atr[i];
    if (i === 0) {
      upperBand[i] = basicUpper;
      lowerBand[i] = basicLower;
      dir[i] = 1;
      supertrend[i] = lowerBand[i];
      continue;
    }
    upperBand[i] = basicUpper < upperBand[i - 1] || candles[i - 1].close > upperBand[i - 1] ? basicUpper : upperBand[i - 1];
    lowerBand[i] = basicLower > lowerBand[i - 1] || candles[i - 1].close < lowerBand[i - 1] ? basicLower : lowerBand[i - 1];
    if (dir[i - 1] === 1) {
      if (candles[i].close < lowerBand[i]) {
        dir[i] = -1;
        supertrend[i] = upperBand[i];
      } else {
        dir[i] = 1;
        supertrend[i] = lowerBand[i];
      }
    } else {
      if (candles[i].close > upperBand[i]) {
        dir[i] = 1;
        supertrend[i] = lowerBand[i];
      } else {
        dir[i] = -1;
        supertrend[i] = upperBand[i];
      }
    }
  }
  return { values: supertrend, dir };
}
function calcSessionVWAP(candles) {
  const n = candles.length;
  const vwap = new Array(n).fill(0);
  let cumPV = 0;
  let cumVol = 0;
  let currentDay = -1;
  for (let i = 0; i < n; i++) {
    const dayDivisor = candles[i].time > 1e11 ? 864e5 : 86400;
    const day = Math.floor(candles[i].time / dayDivisor);
    if (day !== currentDay) {
      cumPV = 0;
      cumVol = 0;
      currentDay = day;
    }
    const tp = (candles[i].high + candles[i].low + candles[i].close) / 3;
    const vol = candles[i].volume > 0 ? candles[i].volume : 1e-6;
    cumPV += tp * vol;
    cumVol += vol;
    vwap[i] = cumVol > 0 ? cumPV / cumVol : tp;
  }
  return vwap;
}
function calcUTBot(candles, keyValue, atrPeriod) {
  const n = candles.length;
  const atr = calcATR(candles, atrPeriod);
  const stop = new Array(n).fill(0);
  const dir = new Array(n).fill(1);
  for (let i = 0; i < n; i++) {
    const nLoss = keyValue * atr[i];
    const src = candles[i].close;
    if (i === 0) {
      stop[i] = src - nLoss;
      dir[i] = 1;
      continue;
    }
    const prevStop = stop[i - 1];
    const prevSrc = candles[i - 1].close;
    if (src > prevStop && prevSrc > prevStop) {
      stop[i] = Math.max(prevStop, src - nLoss);
    } else if (src < prevStop && prevSrc < prevStop) {
      stop[i] = Math.min(prevStop, src + nLoss);
    } else if (src > prevStop) {
      stop[i] = src - nLoss;
    } else {
      stop[i] = src + nLoss;
    }
    dir[i] = src > stop[i] ? 1 : -1;
  }
  return { stop, dir };
}
function calcRSI(closes, period) {
  const n = closes.length;
  const rsi = new Array(n).fill(50);
  if (n < 2) return rsi;
  const p = Math.max(2, Math.round(period));
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i < n; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    if (i <= p) {
      avgGain += gain;
      avgLoss += loss;
      if (i === p) {
        avgGain /= p;
        avgLoss /= p;
        const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
        rsi[i] = 100 - 100 / (1 + rs);
      } else {
        const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
        rsi[i] = 100 - 100 / (1 + rs);
      }
    } else {
      avgGain = (avgGain * (p - 1) + gain) / p;
      avgLoss = (avgLoss * (p - 1) + loss) / p;
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      rsi[i] = 100 - 100 / (1 + rs);
    }
  }
  return rsi;
}
function calcMACD(closes, fast = 12, slow = 26, signal = 9) {
  const emaFast = calcEMA(closes, fast);
  const emaSlow = calcEMA(closes, slow);
  const macdLine = closes.map((_, i) => emaFast[i] - emaSlow[i]);
  const macdSignal = calcEMA(macdLine, signal);
  const macdHist = macdLine.map((v, i) => v - macdSignal[i]);
  return { macdLine, macdSignal, macdHist };
}
function calcADX(candles, period) {
  const n = candles.length;
  const adx = new Array(n).fill(20);
  const plusDI = new Array(n).fill(20);
  const minusDI = new Array(n).fill(20);
  if (n < 2) return { adx, plusDI, minusDI };
  const p = Math.max(2, Math.round(period));
  let smoothTR = 0;
  let smoothPlusDM = 0;
  let smoothMinusDM = 0;
  let smoothDX = 20;
  for (let i = 1; i < n; i++) {
    const upMove = candles[i].high - candles[i - 1].high;
    const downMove = candles[i - 1].low - candles[i].low;
    const plusDM = upMove > downMove && upMove > 0 ? upMove : 0;
    const minusDM = downMove > upMove && downMove > 0 ? downMove : 0;
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close)
    );
    if (i <= p) {
      smoothTR += tr;
      smoothPlusDM += plusDM;
      smoothMinusDM += minusDM;
    } else {
      smoothTR = smoothTR - smoothTR / p + tr;
      smoothPlusDM = smoothPlusDM - smoothPlusDM / p + plusDM;
      smoothMinusDM = smoothMinusDM - smoothMinusDM / p + minusDM;
    }
    const pdi = smoothTR > 0 ? 100 * smoothPlusDM / smoothTR : 0;
    const mdi = smoothTR > 0 ? 100 * smoothMinusDM / smoothTR : 0;
    plusDI[i] = pdi;
    minusDI[i] = mdi;
    const dx = pdi + mdi > 0 ? 100 * Math.abs(pdi - mdi) / (pdi + mdi) : 0;
    smoothDX = i <= p ? dx : (smoothDX * (p - 1) + dx) / p;
    adx[i] = smoothDX;
  }
  return { adx, plusDI, minusDI };
}
function calcStochRSI(rsi, stochLen = 14, smoothK = 3, smoothD = 3) {
  const n = rsi.length;
  const raw = new Array(n).fill(50);
  const len = Math.max(2, Math.round(stochLen));
  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - len + 1);
    let minR = Infinity;
    let maxR = -Infinity;
    for (let j = start; j <= i; j++) {
      if (rsi[j] < minR) minR = rsi[j];
      if (rsi[j] > maxR) maxR = rsi[j];
    }
    const span = maxR - minR;
    raw[i] = span > 1e-4 ? (rsi[i] - minR) / span * 100 : 50;
  }
  const k = calcSMA(raw, smoothK);
  const d = calcSMA(k, smoothD);
  return { k, d };
}
function computeCoreIndicators(candles, config, timeframe) {
  const tfProfile = getBestTimeframeProfile(timeframe);
  const closes = candles.map((c) => c.close);
  const emaFast = calcEMA(closes, config.emaFast);
  const emaMid = calcEMA(closes, config.emaMid);
  const emaSlow = calcEMA(closes, config.emaSlow);
  const st = calcSupertrend(candles, config.supertrendPeriod, config.supertrendMultiplier);
  const vwap = calcSessionVWAP(candles);
  const ut = calcUTBot(candles, config.utBotKeyValue, config.utBotAtrPeriod);
  const atr = calcATR(candles, 14);
  const rsi = calcRSI(closes, config.rsiPeriod);
  const stochRsi = calcStochRSI(rsi, 14, 3, 3);
  const macd = calcMACD(closes, tfProfile.macdFast, tfProfile.macdSlow, tfProfile.macdSig);
  const adxData = calcADX(candles, config.adxPeriod);
  return {
    emaFast,
    emaMid,
    emaSlow,
    supertrend: st.values,
    supertrendDir: st.dir,
    vwap,
    utBotStop: ut.stop,
    utBotDir: ut.dir,
    atr,
    rsi,
    stochRsiK: stochRsi.k,
    stochRsiD: stochRsi.d,
    macdLine: macd.macdLine,
    macdSignal: macd.macdSignal,
    macdHist: macd.macdHist,
    adx: adxData.adx,
    plusDI: adxData.plusDI,
    minusDI: adxData.minusDI
  };
}

// src/engine/luxAlgoEngine.ts
function detectSwings(candles, length) {
  const swings = [];
  const n = candles.length;
  const L = Math.max(2, Math.min(12, Math.round(length)));
  for (let i = L; i < n - L; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = i - L; j <= i + L; j++) {
      if (j === i) continue;
      if (candles[j].high >= candles[i].high) isHigh = false;
      if (candles[j].low <= candles[i].low) isLow = false;
    }
    if (isHigh) {
      swings.push({ index: i, price: candles[i].high, type: "high", volume: candles[i].volume });
    }
    if (isLow) {
      swings.push({ index: i, price: candles[i].low, type: "low", volume: candles[i].volume });
    }
  }
  return swings;
}
function computeLuxAlgoSuite(candles, config, pair) {
  const n = candles.length;
  if (n < 20) {
    return {
      structures: [],
      orderBlocks: [],
      allOrderBlocks: [],
      fvgs: [],
      equalLevels: [],
      premiumDiscount: null,
      luxSignals: [],
      smartTrail: [],
      smartTrailDir: [],
      trendCatcher: [],
      trendCatcherDir: [],
      neoCloudUpper: [],
      neoCloudLower: [],
      reversalUpper: [],
      reversalLower: [],
      hyperWave: [],
      hyperWaveSignal: [],
      moneyFlow: [],
      reversalDots: [],
      divergences: [],
      trendlines: [],
      liquiditySweeps: [],
      liquiditySwings: [],
      predictiveRange: null,
      smcBias: "neutral"
    };
  }
  const closes = candles.map((c) => c.close);
  const atr = calcATR(candles, 14);
  const swings = detectSwings(candles, config.smcStructureLength);
  const swingHighs = swings.filter((s) => s.type === "high");
  const swingLows = swings.filter((s) => s.type === "low");
  const structures = [];
  const orderBlocks = [];
  let smcTrend = "neutral";
  let lastHighPivot = null;
  let lastLowPivot = null;
  let highBroken = false;
  let lowBroken = false;
  const highByIdx = /* @__PURE__ */ new Map();
  const lowByIdx = /* @__PURE__ */ new Map();
  for (const s of swingHighs) highByIdx.set(s.index, s);
  for (const s of swingLows) lowByIdx.set(s.index, s);
  const avgVol = candles.reduce((acc, c) => acc + c.volume, 0) / Math.max(1, candles.length);
  for (let i = config.smcStructureLength; i < n; i++) {
    const confirmIdx = i - config.smcStructureLength;
    if (highByIdx.has(confirmIdx)) {
      lastHighPivot = highByIdx.get(confirmIdx);
      highBroken = false;
    }
    if (lowByIdx.has(confirmIdx)) {
      lastLowPivot = lowByIdx.get(confirmIdx);
      lowBroken = false;
    }
    if (lastHighPivot && !highBroken && candles[i].close > lastHighPivot.price) {
      highBroken = true;
      const evType = smcTrend === "bearish" ? "CHoCH" : "BOS";
      smcTrend = "bullish";
      structures.push({
        type: evType,
        direction: "bullish",
        fromIndex: lastHighPivot.index,
        toIndex: i,
        price: lastHighPivot.price
      });
      let obIdx = -1;
      for (let k = i - 1; k >= Math.max(0, lastHighPivot.index - 2); k--) {
        if (candles[k].close < candles[k].open) {
          obIdx = k;
          break;
        }
      }
      if (obIdx === -1) obIdx = Math.max(0, i - 3);
      const obCandle = candles[obIdx];
      const volPct = Math.min(99, Math.max(35, Math.round(obCandle.volume / Math.max(1e-9, avgVol) * 62)));
      orderBlocks.push({
        id: `ob-bull-${obIdx}`,
        direction: "bullish",
        startIndex: obIdx,
        createdAtIndex: i,
        endIndex: n - 1,
        top: Math.max(obCandle.open, obCandle.close),
        bottom: obCandle.low,
        mitigated: false,
        volumeStrengthPct: volPct
      });
    }
    if (lastLowPivot && !lowBroken && candles[i].close < lastLowPivot.price) {
      lowBroken = true;
      const evType = smcTrend === "bullish" ? "CHoCH" : "BOS";
      smcTrend = "bearish";
      structures.push({
        type: evType,
        direction: "bearish",
        fromIndex: lastLowPivot.index,
        toIndex: i,
        price: lastLowPivot.price
      });
      let obIdx = -1;
      for (let k = i - 1; k >= Math.max(0, lastLowPivot.index - 2); k--) {
        if (candles[k].close > candles[k].open) {
          obIdx = k;
          break;
        }
      }
      if (obIdx === -1) obIdx = Math.max(0, i - 3);
      const obCandle = candles[obIdx];
      const volPct = Math.min(99, Math.max(35, Math.round(obCandle.volume / Math.max(1e-9, avgVol) * 62)));
      orderBlocks.push({
        id: `ob-bear-${obIdx}`,
        direction: "bearish",
        startIndex: obIdx,
        createdAtIndex: i,
        endIndex: n - 1,
        top: obCandle.high,
        bottom: Math.min(obCandle.open, obCandle.close),
        mitigated: false,
        volumeStrengthPct: volPct
      });
    }
  }
  for (const ob of orderBlocks) {
    for (let j = ob.startIndex + 2; j < n; j++) {
      if (ob.direction === "bullish" && candles[j].close < ob.bottom) {
        ob.mitigated = true;
        ob.endIndex = j;
        break;
      }
      if (ob.direction === "bearish" && candles[j].close > ob.top) {
        ob.mitigated = true;
        ob.endIndex = j;
        break;
      }
    }
  }
  const activeOBs = orderBlocks.filter((o) => !o.mitigated).slice(-6);
  const recentMitigatedOBs = orderBlocks.filter((o) => o.mitigated).slice(-3);
  const trimmedOrderBlocks = [...recentMitigatedOBs, ...activeOBs];
  const fvgs = [];
  for (let i = 2; i < n; i++) {
    const cPrev = candles[i - 2];
    const cNext = candles[i];
    const minGap = atr[i] * 0.25;
    if (cNext.low - cPrev.high > minGap) {
      let filled = false;
      let endIdx = n - 1;
      for (let j = i + 1; j < n; j++) {
        if (candles[j].low <= cPrev.high) {
          filled = true;
          endIdx = j;
          break;
        }
      }
      fvgs.push({
        id: `fvg-bull-${i}`,
        direction: "bullish",
        startIndex: i - 1,
        endIndex: endIdx,
        top: cNext.low,
        bottom: cPrev.high,
        filled
      });
    }
    if (cPrev.low - cNext.high > minGap) {
      let filled = false;
      let endIdx = n - 1;
      for (let j = i + 1; j < n; j++) {
        if (candles[j].high >= cPrev.low) {
          filled = true;
          endIdx = j;
          break;
        }
      }
      fvgs.push({
        id: `fvg-bear-${i}`,
        direction: "bearish",
        startIndex: i - 1,
        endIndex: endIdx,
        top: cPrev.low,
        bottom: cNext.high,
        filled
      });
    }
  }
  const activeFvgs = fvgs.filter((f) => !f.filled).slice(-8);
  const recentFilledFvgs = fvgs.filter((f) => f.filled).slice(-4);
  const trimmedFvgs = [...recentFilledFvgs, ...activeFvgs];
  const equalLevels = [];
  for (let i = 1; i < swingHighs.length; i++) {
    const prev = swingHighs[i - 1];
    const curr = swingHighs[i];
    const tol = atr[curr.index] * 0.28;
    if (Math.abs(curr.price - prev.price) <= tol && curr.index - prev.index >= 4) {
      equalLevels.push({
        type: "EQH",
        fromIndex: prev.index,
        toIndex: curr.index,
        price: (prev.price + curr.price) / 2
      });
    }
  }
  for (let i = 1; i < swingLows.length; i++) {
    const prev = swingLows[i - 1];
    const curr = swingLows[i];
    const tol = atr[curr.index] * 0.28;
    if (Math.abs(curr.price - prev.price) <= tol && curr.index - prev.index >= 4) {
      equalLevels.push({
        type: "EQL",
        fromIndex: prev.index,
        toIndex: curr.index,
        price: (prev.price + curr.price) / 2
      });
    }
  }
  const rangeStart = Math.max(0, n - 85);
  let rangeHigh = -Infinity;
  let rangeLow = Infinity;
  for (let i = rangeStart; i < n; i++) {
    if (candles[i].high > rangeHigh) rangeHigh = candles[i].high;
    if (candles[i].low < rangeLow) rangeLow = candles[i].low;
  }
  const rangeSpan = rangeHigh - rangeLow;
  const premiumDiscount = rangeSpan > 0 ? {
    high: rangeHigh,
    low: rangeLow,
    equilibrium: rangeLow + rangeSpan * 0.5,
    premiumStart: rangeLow + rangeSpan * 0.705,
    discountEnd: rangeLow + rangeSpan * 0.295
  } : null;
  const sens = Math.max(4, Math.min(26, config.signalSensitivity));
  const smartTrail = new Array(n).fill(closes[0]);
  const smartTrailDir = new Array(n).fill(1);
  const trailMult = 1.6 + sens * 0.1;
  for (let i = 0; i < n; i++) {
    const mid = (candles[i].high + candles[i].low) / 2;
    const up = mid - trailMult * atr[i];
    const dn = mid + trailMult * atr[i];
    if (i === 0) {
      smartTrail[i] = up;
      smartTrailDir[i] = 1;
      continue;
    }
    if (smartTrailDir[i - 1] === 1) {
      const next = Math.max(up, smartTrail[i - 1]);
      if (candles[i].close < next) {
        smartTrailDir[i] = -1;
        smartTrail[i] = dn;
      } else {
        smartTrailDir[i] = 1;
        smartTrail[i] = next;
      }
    } else {
      const next = Math.min(dn, smartTrail[i - 1]);
      if (candles[i].close > next) {
        smartTrailDir[i] = 1;
        smartTrail[i] = up;
      } else {
        smartTrailDir[i] = -1;
        smartTrail[i] = next;
      }
    }
  }
  const trendCatcher = calcHMA(closes, Math.max(8, Math.round(sens * 1.4)));
  const trendCatcherDir = trendCatcher.map(
    (v, i) => i === 0 ? 1 : v >= trendCatcher[i - 1] ? 1 : -1
  );
  const neoFast = calcHMA(closes, Math.max(10, Math.round(sens * 1.6)));
  const neoSlow = calcEMA(closes, Math.max(24, Math.round(sens * 3.4)));
  const neoCloudUpper = neoFast;
  const neoCloudLower = neoSlow;
  const revBase = calcEMA(closes, 34);
  const reversalUpper = revBase.map((v, i) => v + atr[i] * 2.65);
  const reversalLower = revBase.map((v, i) => v - atr[i] * 2.65);
  const luxSignals = [];
  let lastLuxSide = null;
  for (let i = 15; i < n; i++) {
    const trailFlipBull = smartTrailDir[i] === 1 && smartTrailDir[i - 1] === -1;
    const trailFlipBear = smartTrailDir[i] === -1 && smartTrailDir[i - 1] === 1;
    const catcherFlipBull = trendCatcherDir[i] === 1 && trendCatcherDir[i - 1] === -1 && candles[i].close > neoCloudLower[i];
    const catcherFlipBear = trendCatcherDir[i] === -1 && trendCatcherDir[i - 1] === 1 && candles[i].close < neoCloudLower[i];
    if ((trailFlipBull || catcherFlipBull) && lastLuxSide !== "BUY") {
      const strong = smartTrailDir[i] === 1 && neoCloudUpper[i] >= neoCloudLower[i] && candles[i].close > candles[i].open;
      luxSignals.push({ index: i, side: "BUY", strong, price: candles[i].low });
      lastLuxSide = "BUY";
    } else if ((trailFlipBear || catcherFlipBear) && lastLuxSide !== "SELL") {
      const strong = smartTrailDir[i] === -1 && neoCloudUpper[i] <= neoCloudLower[i] && candles[i].close < candles[i].open;
      luxSignals.push({ index: i, side: "SELL", strong, price: candles[i].high });
      lastLuxSide = "SELL";
    }
  }
  const rsiRaw = calcRSI(closes, 14);
  const centeredRsi = rsiRaw.map((r) => (r - 50) * 1.8);
  const hyperWave = calcEMA(centeredRsi, 5);
  const hyperWaveSignal = calcEMA(hyperWave, 9);
  const rawMf = candles.map((c, idx) => {
    const minBarRange = Math.max(2e-5, Math.abs(c.close) * 3e-5);
    const range = Math.max(minBarRange, c.high - c.low);
    const bodyRatio = (c.close - c.open) / range;
    const vStart = Math.max(0, idx - 20);
    let vSum = 0;
    let vCnt = 0;
    for (let k = vStart; k < idx; k++) {
      if (candles[k].volume > 0) {
        vSum += candles[k].volume;
        vCnt++;
      }
    }
    const localAvgVol = vCnt > 0 ? Math.max(1e-9, vSum / vCnt) : Math.max(1e-9, c.volume);
    const volScale = c.volume > 0 ? Math.min(4, c.volume / localAvgVol) : 1;
    return bodyRatio * volScale * 45;
  });
  const moneyFlow = calcEMA(rawMf, 7).map((v) => Math.max(-90, Math.min(90, v)));
  const reversalDots = [];
  for (let i = 2; i < n; i++) {
    if (hyperWave[i - 1] < -36 && hyperWave[i] > hyperWave[i - 1] && hyperWave[i - 1] <= hyperWave[i - 2]) {
      reversalDots.push({ index: i, direction: "bullish", value: hyperWave[i] });
    }
    if (hyperWave[i - 1] > 36 && hyperWave[i] < hyperWave[i - 1] && hyperWave[i - 1] >= hyperWave[i - 2]) {
      reversalDots.push({ index: i, direction: "bearish", value: hyperWave[i] });
    }
  }
  const divergences = [];
  for (let i = 1; i < swingLows.length; i++) {
    const a = swingLows[i - 1];
    const b = swingLows[i];
    if (b.index - a.index >= 6 && b.index - a.index <= 48) {
      if (b.price < a.price && hyperWave[b.index] > hyperWave[a.index] + 5 && hyperWave[a.index] < -10) {
        divergences.push({
          type: "bullish",
          fromIndex: a.index,
          toIndex: b.index,
          fromOsc: hyperWave[a.index],
          toOsc: hyperWave[b.index]
        });
      }
    }
  }
  for (let i = 1; i < swingHighs.length; i++) {
    const a = swingHighs[i - 1];
    const b = swingHighs[i];
    if (b.index - a.index >= 6 && b.index - a.index <= 48) {
      if (b.price > a.price && hyperWave[b.index] < hyperWave[a.index] - 5 && hyperWave[a.index] > 10) {
        divergences.push({
          type: "bearish",
          fromIndex: a.index,
          toIndex: b.index,
          fromOsc: hyperWave[a.index],
          toOsc: hyperWave[b.index]
        });
      }
    }
  }
  const trendlines = [];
  if (swingHighs.length >= 2) {
    const recentHighs = swingHighs.slice(-6);
    for (let i = recentHighs.length - 1; i >= 1; i--) {
      if (recentHighs[i].price < recentHighs[i - 1].price) {
        const p1 = recentHighs[i - 1];
        const p2 = recentHighs[i];
        const slope = (p2.price - p1.price) / Math.max(1, p2.index - p1.index);
        const endIndex = Math.min(n - 1, p2.index + 24);
        trendlines.push({
          type: "resistance",
          startIndex: p1.index,
          startPrice: p1.price,
          endIndex,
          endPrice: p2.price + slope * (endIndex - p2.index)
        });
        break;
      }
    }
  }
  if (swingLows.length >= 2) {
    const recentLows = swingLows.slice(-6);
    for (let i = recentLows.length - 1; i >= 1; i--) {
      if (recentLows[i].price > recentLows[i - 1].price) {
        const p1 = recentLows[i - 1];
        const p2 = recentLows[i];
        const slope = (p2.price - p1.price) / Math.max(1, p2.index - p1.index);
        const endIndex = Math.min(n - 1, p2.index + 24);
        trendlines.push({
          type: "support",
          startIndex: p1.index,
          startPrice: p1.price,
          endIndex,
          endPrice: p2.price + slope * (endIndex - p2.index)
        });
        break;
      }
    }
  }
  const liquiditySweeps = [];
  for (let i = 15; i < n; i++) {
    let recentHigh = -Infinity;
    let recentLow = Infinity;
    for (let j = i - 14; j < i; j++) {
      if (candles[j].high > recentHigh) recentHigh = candles[j].high;
      if (candles[j].low < recentLow) recentLow = candles[j].low;
    }
    const c = candles[i];
    if (c.low < recentLow && c.close > recentLow && c.close > c.open) {
      liquiditySweeps.push({
        index: i,
        direction: "bullish",
        price: c.low,
        sweptLevel: recentLow
      });
    } else if (c.high > recentHigh && c.close < recentHigh && c.close < c.open) {
      liquiditySweeps.push({
        index: i,
        direction: "bearish",
        price: c.high,
        sweptLevel: recentHigh
      });
    }
  }
  const liquiditySwings = swings.filter((s) => s.volume >= avgVol * 1.15).slice(-10);
  const lastClose = closes[n - 1];
  const lastAtr = atr[n - 1];
  const rangeAnchor = (calcEMA(closes, 20)[n - 1] + lastClose) / 2;
  const spec = inferPairSpecFromPrice(lastClose, pair);
  const dec = spec.decimals;
  const predictiveRange = {
    upper2: Number((rangeAnchor + lastAtr * 3).toFixed(dec)),
    upper1: Number((rangeAnchor + lastAtr * 1.5).toFixed(dec)),
    mid: Number(rangeAnchor.toFixed(dec)),
    lower1: Number((rangeAnchor - lastAtr * 1.5).toFixed(dec)),
    lower2: Number((rangeAnchor - lastAtr * 3).toFixed(dec))
  };
  return {
    structures: structures.slice(-14),
    orderBlocks: trimmedOrderBlocks,
    allOrderBlocks: orderBlocks,
    fvgs: trimmedFvgs,
    equalLevels: equalLevels.slice(-6),
    premiumDiscount,
    luxSignals,
    smartTrail,
    smartTrailDir,
    trendCatcher,
    trendCatcherDir,
    neoCloudUpper,
    neoCloudLower,
    reversalUpper,
    reversalLower,
    hyperWave,
    hyperWaveSignal,
    moneyFlow,
    reversalDots: reversalDots.slice(-18),
    divergences: divergences.slice(-8),
    trendlines,
    liquiditySweeps: liquiditySweeps.slice(-10),
    liquiditySwings,
    predictiveRange,
    smcBias: smcTrend
  };
}

// src/engine/sessions.ts
function getTzMinutes(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  let year = date.getUTCFullYear();
  let month = date.getUTCMonth() + 1;
  let day = date.getUTCDate();
  let weekday = "Mon";
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const p of parts) {
    if (p.type === "year") year = Number(p.value);
    else if (p.type === "month") month = Number(p.value);
    else if (p.type === "day") day = Number(p.value);
    else if (p.type === "weekday") weekday = p.value;
    else if (p.type === "hour") hour = Number(p.value) % 24;
    else if (p.type === "minute") minute = Number(p.value);
    else if (p.type === "second") second = Number(p.value);
  }
  return { year, month, day, weekday, hour, minute, second, minutes: hour * 60 + minute };
}
function classifyCandleSession(timestamp) {
  const d = new Date(timestamp);
  const ny = getTzMinutes(d, "America/New_York");
  if (ny.minutes >= 9 * 60 && ny.minutes < 17 * 60) return "New York";
  const london = getTzMinutes(d, "Europe/London");
  if (london.minutes >= 8 * 60 && london.minutes < 17 * 60) return "London";
  const tokyo = getTzMinutes(d, "Asia/Tokyo");
  if (tokyo.minutes >= 9 * 60 && tokyo.minutes < 18 * 60) return "Asian";
  return "Off-Hours";
}

// src/engine/smartTrail.ts
var THREE_STAGE_BE_DEFAULTS = {
  stage1TriggerUsd: 1.5,
  stage1TrailUsd: 1.25,
  stage1MinLockUsd: 0.35,
  stage2TriggerUsd: 3,
  stage2LockPct: 0.55,
  stage3TriggerUsd: 5.5,
  stage3LockPct: 0.75
};
function evaluateThreeStageBe(params) {
  const {
    side,
    entry,
    initialSl,
    currentSl,
    currentStage,
    currentLabel,
    bestPrice,
    spec,
    triggerUsd = THREE_STAGE_BE_DEFAULTS.stage1TriggerUsd,
    trailUsd = THREE_STAGE_BE_DEFAULTS.stage1TrailUsd,
    lotSize = DEFAULT_LOT_SIZE
  } = params;
  const isBuy = side === "BUY";
  const peakFav = Math.max(0, isBuy ? bestPrice - entry : entry - bestPrice);
  const s1TriggerUsd = Math.max(0.1, Number.isFinite(triggerUsd) ? triggerUsd : THREE_STAGE_BE_DEFAULTS.stage1TriggerUsd);
  const s1TrailUsd = Math.max(0.1, Number.isFinite(trailUsd) ? trailUsd : THREE_STAGE_BE_DEFAULTS.stage1TrailUsd);
  const s1MinLockUsd = Math.min(s1TriggerUsd * 0.55, THREE_STAGE_BE_DEFAULTS.stage1MinLockUsd);
  const s2TriggerUsd = Math.max(s1TriggerUsd * 2, THREE_STAGE_BE_DEFAULTS.stage2TriggerUsd);
  const s3TriggerUsd = Math.max(s2TriggerUsd + 2.5, THREE_STAGE_BE_DEFAULTS.stage3TriggerUsd);
  const toDist = (usd) => usdTargetToPriceDistance(usd, spec, entry, lotSize);
  const s1TriggerDist = toDist(s1TriggerUsd);
  const s1TrailDist = toDist(s1TrailUsd);
  const s1MinLockDist = toDist(s1MinLockUsd);
  const s2TriggerDist = toDist(s2TriggerUsd);
  const s2MinLockDist = toDist(s2TriggerUsd * THREE_STAGE_BE_DEFAULTS.stage2LockPct);
  const s3TriggerDist = toDist(s3TriggerUsd);
  let nextStop = currentSl;
  let stage = currentStage;
  let label = currentLabel;
  const applyCandidate = (rawCandidate, nextStage, nextLabel) => {
    const candidate = roundForPair(rawCandidate, spec);
    if (!Number.isFinite(candidate) || candidate <= 0) return;
    const validVsInitial = isBuy ? candidate >= initialSl : candidate <= initialSl;
    if (!validVsInitial) return;
    const strictlyTighter = isBuy ? candidate > nextStop : candidate < nextStop;
    if (strictlyTighter) {
      nextStop = candidate;
      if (nextStage >= stage) {
        stage = nextStage;
        label = nextLabel;
      }
    } else if (nextStage > stage && (isBuy ? candidate >= nextStop : candidate <= nextStop)) {
      stage = nextStage;
      label = nextLabel;
    }
  };
  if (peakFav >= s3TriggerDist) {
    const lockDist3 = peakFav * THREE_STAGE_BE_DEFAULTS.stage3LockPct;
    applyCandidate(
      isBuy ? entry + lockDist3 : entry - lockDist3,
      3,
      "BE+ S3 (75%)"
    );
  } else if (peakFav >= s2TriggerDist) {
    const lockDist2 = Math.max(s2MinLockDist, peakFav * THREE_STAGE_BE_DEFAULTS.stage2LockPct);
    applyCandidate(
      isBuy ? entry + lockDist2 : entry - lockDist2,
      2,
      "BE+ S2 (55%)"
    );
  } else if (peakFav >= s1TriggerDist) {
    const lockDist1 = Math.max(s1MinLockDist, peakFav - s1TrailDist);
    applyCandidate(
      isBuy ? entry + lockDist1 : entry - lockDist1,
      1,
      `BE+ S1 (+$${s1MinLockUsd.toFixed(2)})`
    );
  }
  const improved = isBuy ? nextStop > currentSl : nextStop < currentSl;
  return { nextStop, stage, label, improved };
}
function evaluateSmartTrail(params) {
  const {
    side,
    entry,
    stopLoss,
    tp1,
    tp2,
    currentTrailStop,
    currentStage,
    currentLabel,
    favorablePrice,
    tp1Reached,
    spec,
    isCrypto = false,
    feeBufferDist = 0
  } = params;
  const isBuy = side === "BUY";
  const riskDist = Math.abs(entry - stopLoss);
  const tp1Dist = Math.abs(tp1 - entry);
  const tp2Dist = Math.abs(tp2 - entry);
  const peakFav = Math.max(0, isBuy ? favorablePrice - entry : entry - favorablePrice);
  let nextStop = currentTrailStop;
  let stage = currentStage;
  let label = currentLabel;
  const applyCandidate = (rawCandidate, nextStage, nextLabel) => {
    const candidate = roundForPair(rawCandidate, spec);
    if (!Number.isFinite(candidate) || candidate <= 0) return;
    const validVsInitial = isBuy ? candidate >= stopLoss : candidate <= stopLoss;
    if (!validVsInitial) return;
    const strictlyTighter = isBuy ? candidate > nextStop : candidate < nextStop;
    if (strictlyTighter) {
      nextStop = candidate;
      if (nextStage >= stage) {
        stage = nextStage;
        label = nextLabel;
      }
    }
  };
  if (tp1Dist > 0) {
    if (isCrypto) {
      if (peakFav >= tp1Dist * 0.5 && riskDist > 0) {
        const reducedRisk = riskDist * 0.4;
        applyCandidate(isBuy ? entry - reducedRisk : entry + reducedRisk, 1, "Risk Cut -60%");
      }
      if (peakFav >= tp1Dist * 0.78) {
        const feeTarget = feeBufferDist > 0 ? feeBufferDist * 3.5 : 0;
        const lockDist = Math.min(tp1Dist * 0.68, Math.max(tp1Dist * 0.22, feeTarget));
        applyCandidate(isBuy ? entry + lockDist : entry - lockDist, 2, "Fee+ Lock");
      }
      if (tp1Reached || peakFav >= tp1Dist) {
        applyCandidate(isBuy ? entry + tp1Dist * 0.6 : entry - tp1Dist * 0.6, 3, "TP1 Profit +60%");
      }
      const legSpan = tp2Dist - tp1Dist;
      if ((tp1Reached || peakFav >= tp1Dist) && legSpan > 0) {
        const progressBeyondTp1 = (peakFav - tp1Dist) / legSpan;
        if (progressBeyondTp1 >= 0.78) {
          applyCandidate(isBuy ? entry + peakFav * 0.92 : entry - peakFav * 0.92, 6, "Trail +92%");
        } else if (progressBeyondTp1 >= 0.55) {
          applyCandidate(isBuy ? entry + peakFav * 0.8 : entry - peakFav * 0.8, 5, "Trail +80%");
        } else if (progressBeyondTp1 >= 0.3) {
          applyCandidate(isBuy ? entry + peakFav * 0.68 : entry - peakFav * 0.68, 4, "Trail +68%");
        }
      }
    } else if (spec.id === "XAUUSD") {
      const beRes = evaluateThreeStageBe({
        side,
        entry,
        initialSl: stopLoss,
        currentSl: nextStop,
        currentStage: stage,
        currentLabel: label,
        bestPrice: favorablePrice,
        spec
      });
      nextStop = beRes.nextStop;
      stage = beRes.stage;
      label = beRes.label;
      if (tp1Reached || peakFav >= tp1Dist) {
        applyCandidate(isBuy ? entry + tp1Dist * 0.55 : entry - tp1Dist * 0.55, 3, "TP1 Profit Lock");
      }
    } else {
      if (peakFav >= tp1Dist * 0.58) {
        const beOffset = tp1Dist * 0.08;
        applyCandidate(isBuy ? entry + beOffset : entry - beOffset, 1, "BE+ Lock");
      }
      if (tp1Reached || peakFav >= tp1Dist) {
        applyCandidate(isBuy ? entry + tp1Dist * 0.55 : entry - tp1Dist * 0.55, 2, "TP1 Profit Lock");
      }
      const legSpan = tp2Dist - tp1Dist;
      if ((tp1Reached || peakFav >= tp1Dist) && legSpan > 0) {
        const progressBeyondTp1 = (peakFav - tp1Dist) / legSpan;
        if (progressBeyondTp1 >= 0.82) {
          applyCandidate(isBuy ? entry + peakFav * 0.9 : entry - peakFav * 0.9, 5, "Trail +90%");
        } else if (progressBeyondTp1 >= 0.6) {
          applyCandidate(isBuy ? entry + peakFav * 0.78 : entry - peakFav * 0.78, 4, "Trail +78%");
        } else if (progressBeyondTp1 >= 0.35) {
          applyCandidate(isBuy ? entry + peakFav * 0.65 : entry - peakFav * 0.65, 3, "Trail +65%");
        }
      }
    }
  }
  const improved = isBuy ? nextStop > currentTrailStop : nextStop < currentTrailStop;
  return { nextStop, stage, label, improved };
}

// src/engine/candlestickPatterns.ts
function detectCandlestickPsychologyAt(candles, i, atr, pair) {
  const c = candles[i];
  const spec = inferPairSpecFromPrice(c.close, pair);
  const dec = spec.decimals;
  const safeAtr = Math.max(spec.minAtrFloor, atr);
  const range = Math.max(spec.minRangeFloor, c.high - c.low);
  const body = Math.abs(c.close - c.open);
  const bodyRatio = body / range;
  const upperWick = c.high - Math.max(c.open, c.close);
  const lowerWick = Math.min(c.open, c.close) - c.low;
  const upperWickRatio = upperWick / range;
  const lowerWickRatio = lowerWick / range;
  const bullCandidates = [];
  const bearCandidates = [];
  const prev = i >= 1 ? candles[i - 1] : null;
  const prev2 = i >= 2 ? candles[i - 2] : null;
  if (range >= safeAtr * 0.8 && bodyRatio >= 0.8) {
    if (c.close > c.open && lowerWickRatio <= 0.1 && upperWickRatio <= 0.14) {
      bullCandidates.push({
        id: "bull_marubozu",
        name: "Bullish Marubozu",
        shortLabel: "Marubozu",
        category: "Momentum Continuation",
        direction: "bullish",
        strength: 3,
        detail: `Full-bodied buyer control (${Math.round(bodyRatio * 100)}% body)`
      });
    } else if (c.close < c.open && upperWickRatio <= 0.1 && lowerWickRatio <= 0.14) {
      bearCandidates.push({
        id: "bear_marubozu",
        name: "Bearish Marubozu",
        shortLabel: "Marubozu",
        category: "Momentum Continuation",
        direction: "bearish",
        strength: 3,
        detail: `Full-bodied seller control (${Math.round(bodyRatio * 100)}% body)`
      });
    }
  }
  if (prev) {
    const prevRange = Math.max(spec.minRangeFloor, prev.high - prev.low);
    const prevBody = Math.abs(prev.close - prev.open);
    const prevBodyRatio = prevBody / prevRange;
    const prevUpperWickRatio = (prev.high - Math.max(prev.open, prev.close)) / prevRange;
    const prevLowerWickRatio = (Math.min(prev.open, prev.close) - prev.low) / prevRange;
    const tol = safeAtr * 0.06;
    if (prevBody >= prevRange * 0.18 && body > prevBody * 1.05 && bodyRatio >= 0.45) {
      if (prev.close < prev.open && c.close > c.open && c.open <= prev.close + tol && c.close >= prev.open && upperWickRatio <= 0.34) {
        bullCandidates.push({
          id: "bull_engulfing",
          name: "Bullish Engulfing",
          shortLabel: "Engulfing",
          category: "Reversal",
          direction: "bullish",
          strength: 3,
          detail: `Engulfed prior red bar (${c.close.toFixed(dec)} > ${prev.open.toFixed(dec)})`
        });
      } else if (prev.close > prev.open && c.close < c.open && c.open >= prev.close - tol && c.close <= prev.open && lowerWickRatio <= 0.34) {
        bearCandidates.push({
          id: "bear_engulfing",
          name: "Bearish Engulfing",
          shortLabel: "Engulfing",
          category: "Reversal",
          direction: "bearish",
          strength: 3,
          detail: `Engulfed prior green bar (${c.close.toFixed(dec)} < ${prev.open.toFixed(dec)})`
        });
      }
    }
    if (range >= safeAtr * 0.58 && bodyRatio >= 0.08 && bodyRatio <= 0.36) {
      const recentLowAnchor = prev2 ? Math.min(prev.low, prev2.low) : prev.low;
      const recentHighAnchor = prev2 ? Math.max(prev.high, prev2.high) : prev.high;
      if (lowerWick >= Math.max(body * 2, range * 0.55) && upperWickRatio <= 0.2 && c.close >= c.low + range * 0.65 && c.low <= recentLowAnchor + safeAtr * 0.25) {
        bullCandidates.push({
          id: "hammer",
          name: "Hammer Pin Bar",
          shortLabel: "Hammer",
          category: "Rejection / Pin Bar",
          direction: "bullish",
          strength: 2,
          detail: `Long lower rejection wick (${Math.round(lowerWickRatio * 100)}%) swept lows`
        });
      } else if (upperWick >= Math.max(body * 2, range * 0.55) && lowerWickRatio <= 0.2 && c.close <= c.high - range * 0.65 && c.high >= recentHighAnchor - safeAtr * 0.25) {
        bearCandidates.push({
          id: "shooting_star",
          name: "Shooting Star",
          shortLabel: "Shooting Star",
          category: "Rejection / Pin Bar",
          direction: "bearish",
          strength: 2,
          detail: `Long upper rejection wick (${Math.round(upperWickRatio * 100)}%) swept highs`
        });
      }
    }
    if (range >= safeAtr * 0.4 && bodyRatio <= 0.16) {
      if (lowerWickRatio >= 0.56 && upperWickRatio <= 0.16 && c.close >= c.low + range * 0.72) {
        bullCandidates.push({
          id: "dragonfly_doji",
          name: "Dragonfly Doji",
          shortLabel: "Dragonfly",
          category: "Indecision / Breakout",
          direction: "bullish",
          strength: 2,
          detail: `Dragonfly rejection off ${c.low.toFixed(dec)} closing near high`
        });
      } else if (upperWickRatio >= 0.56 && lowerWickRatio <= 0.16 && c.close <= c.high - range * 0.72) {
        bearCandidates.push({
          id: "gravestone_doji",
          name: "Gravestone Doji",
          shortLabel: "Gravestone",
          category: "Indecision / Breakout",
          direction: "bearish",
          strength: 2,
          detail: `Gravestone rejection off ${c.high.toFixed(dec)} closing near low`
        });
      }
    }
    if (prevRange >= safeAtr * 0.25 && prevBodyRatio <= 0.16 && bodyRatio >= 0.42) {
      if (c.close > c.open && c.close > prev.high && upperWickRatio <= 0.34) {
        bullCandidates.push({
          id: "doji_bull_confirm",
          name: "Doji Breakout BUY",
          shortLabel: "Doji Confirm",
          category: "Indecision / Breakout",
          direction: "bullish",
          strength: 2,
          detail: `Confirmed breakout above prior Doji high (${prev.high.toFixed(dec)})`
        });
      } else if (c.close < c.open && c.close < prev.low && lowerWickRatio <= 0.34) {
        bearCandidates.push({
          id: "doji_bear_confirm",
          name: "Doji Breakdown SELL",
          shortLabel: "Doji Confirm",
          category: "Indecision / Breakout",
          direction: "bearish",
          strength: 2,
          detail: `Confirmed breakdown below prior Doji low (${prev.low.toFixed(dec)})`
        });
      }
    }
    const tweezerTol = Math.max(spec.minAtrFloor * 0.9, safeAtr * 0.14);
    let localLow4 = prev.low;
    let localHigh4 = prev.high;
    for (let k = Math.max(0, i - 4); k < i; k++) {
      if (candles[k].low < localLow4) localLow4 = candles[k].low;
      if (candles[k].high > localHigh4) localHigh4 = candles[k].high;
    }
    if (range >= safeAtr * 0.65 && Math.abs(c.low - prev.low) <= tweezerTol && Math.min(c.low, prev.low) <= localLow4 + safeAtr * 0.08 && c.close > c.open && (prev.close <= prev.open || prevLowerWickRatio >= 0.42) && c.close >= c.low + range * 0.58 && bodyRatio >= 0.38) {
      bullCandidates.push({
        id: "tweezer_bottom",
        name: "Tweezer Bottom",
        shortLabel: "Tweezer Btm",
        category: "Double Rejection",
        direction: "bullish",
        strength: 2,
        detail: `Double rejection swing floor near ${Math.min(c.low, prev.low).toFixed(dec)}`
      });
    }
    if (range >= safeAtr * 0.65 && Math.abs(c.high - prev.high) <= tweezerTol && Math.max(c.high, prev.high) >= localHigh4 - safeAtr * 0.08 && c.close < c.open && (prev.close >= prev.open || prevUpperWickRatio >= 0.42) && c.close <= c.high - range * 0.58 && bodyRatio >= 0.38) {
      bearCandidates.push({
        id: "tweezer_top",
        name: "Tweezer Top",
        shortLabel: "Tweezer Top",
        category: "Double Rejection",
        direction: "bearish",
        strength: 2,
        detail: `Double rejection swing ceiling near ${Math.max(c.high, prev.high).toFixed(dec)}`
      });
    }
  }
  if (prev && prev2) {
    const p1Body = Math.abs(prev.close - prev.open);
    const p2Range = Math.max(spec.minRangeFloor, prev2.high - prev2.low);
    const p2Body = Math.abs(prev2.close - prev2.open);
    const p2Mid = (prev2.open + prev2.close) / 2;
    if (p2Body >= Math.max(safeAtr * 0.42, p2Range * 0.45) && p1Body <= p2Body * 0.48 && bodyRatio >= 0.44) {
      if (prev2.close < prev2.open && c.close > c.open && c.close >= p2Mid && upperWickRatio <= 0.34) {
        bullCandidates.push({
          id: "morning_star",
          name: "Morning Star",
          shortLabel: "Morning Star",
          category: "Multi-Candle Reversal",
          direction: "bullish",
          strength: 3,
          detail: `3-bar bullish Morning Star close above midpoint ${p2Mid.toFixed(dec)}`
        });
      } else if (prev2.close > prev2.open && c.close < c.open && c.close <= p2Mid && lowerWickRatio <= 0.34) {
        bearCandidates.push({
          id: "evening_star",
          name: "Evening Star",
          shortLabel: "Evening Star",
          category: "Multi-Candle Reversal",
          direction: "bearish",
          strength: 3,
          detail: `3-bar bearish Evening Star close below midpoint ${p2Mid.toFixed(dec)}`
        });
      }
    }
    const p1Range = Math.max(spec.minRangeFloor, prev.high - prev.low);
    const p2BodyHigh = Math.max(prev2.open, prev2.close);
    const p2BodyLow = Math.min(prev2.open, prev2.close);
    const p1BodyHigh = Math.max(prev.open, prev.close);
    const p1BodyLow = Math.min(prev.open, prev.close);
    const isInsideHarami = p2Body >= safeAtr * 0.45 && p1BodyHigh <= p2BodyHigh + safeAtr * 0.04 && p1BodyLow >= p2BodyLow - safeAtr * 0.04 && p1Body <= p2Body * 0.65 && p1Range <= p2Range * 0.85;
    if (isInsideHarami && bodyRatio >= 0.4) {
      if (c.close > c.open && c.close > prev2.high && upperWickRatio <= 0.35) {
        bullCandidates.push({
          id: "bull_harami",
          name: "Harami Breakout BUY",
          shortLabel: "Harami Break",
          category: "Inside Bar Breakout",
          direction: "bullish",
          strength: 2,
          detail: `Inside bar volatility squeeze broke mother high (${prev2.high.toFixed(dec)})`
        });
      } else if (c.close < c.open && c.close < prev2.low && lowerWickRatio <= 0.35) {
        bearCandidates.push({
          id: "bear_harami",
          name: "Harami Breakdown SELL",
          shortLabel: "Harami Break",
          category: "Inside Bar Breakout",
          direction: "bearish",
          strength: 2,
          detail: `Inside bar volatility squeeze broke mother low (${prev2.low.toFixed(dec)})`
        });
      }
    }
  }
  bullCandidates.sort((a, b) => b.strength - a.strength);
  bearCandidates.sort((a, b) => b.strength - a.strength);
  const bullish = bullCandidates[0] ?? null;
  const bearish = bearCandidates[0] ?? null;
  const best = bullish && bearish ? bullish.strength >= bearish.strength ? bullish : bearish : bullish ?? bearish;
  const rejectionIds = /* @__PURE__ */ new Set([
    "hammer",
    "shooting_star",
    "dragonfly_doji",
    "gravestone_doji",
    "tweezer_bottom",
    "tweezer_top"
  ]);
  const isRejectionPinOrDoji = Boolean(
    bullish && rejectionIds.has(bullish.id) || bearish && rejectionIds.has(bearish.id)
  );
  return { bullish, bearish, best, isRejectionPinOrDoji };
}

// src/engine/signalAnalyzer.ts
function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h === 0 ? 2654435769 : h;
}
var MAX_ANALYSIS_CACHE = 3e3;
var analysisCache = /* @__PURE__ */ new Map();
function analyzeSignal5000(params) {
  const {
    signal,
    candles,
    core,
    pair,
    spread,
    emaExitMinBars = 3,
    manualRisk,
    iterations = 5e3
  } = params;
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const n = candles.length;
  const spec = inferPairSpecFromPrice(signal.entry, pair);
  const isGold = spec.id === "XAUUSD";
  const effectiveIterations = isGold ? Math.max(iterations, 1e4) : iterations;
  const idx = Math.max(0, Math.min(n - 1, signal.index));
  const bar = candles[idx] ?? candles[n - 1];
  const isTrailingLiveBar = idx >= n - 2;
  const cacheKey = isTrailingLiveBar ? "" : `${signal.id}|${signal.entry}|${signal.stopLoss}|${signal.tp1}|${signal.tp2}|${spec.id}|${effectiveIterations}|${emaExitMinBars}|${manualRisk?.enabled ? manualRisk.slUsd : "auto"}|${spread ?? ""}|${bar?.close ?? ""}`;
  if (cacheKey) {
    const hit = analysisCache.get(cacheKey);
    if (hit) return hit;
  }
  const isBuy = signal.side === "BUY";
  const dirSign = isBuy ? 1 : -1;
  const atrRaw = core.atr[idx] ?? 0;
  const atr = Math.max(spec.minAtrFloor, Number.isFinite(atrRaw) && atrRaw > 0 ? atrRaw : spec.minAtrFloor);
  const risk = Math.max(spec.minMove, Math.abs(signal.entry - signal.stopLoss));
  const tp1Dist = Math.max(spec.minMove, Math.abs(signal.tp1 - signal.entry));
  const tp2Dist = Math.max(spec.minMove, Math.abs(signal.tp2 - signal.entry));
  const effSpread = typeof spread === "number" && Number.isFinite(spread) && spread >= 0 ? spread : spec.defaultSpread;
  const atrRatio = risk / atr;
  const spreadDragPct = risk > 0 ? effSpread / risk * 100 : 0;
  const lookStart = Math.max(1, idx - 48);
  const lookEnd = Math.max(lookStart, idx);
  const rets = [];
  const upWicks = [];
  const dnWicks = [];
  let volList = [];
  let chopCrossCount = 0;
  for (let k = lookStart; k <= lookEnd; k++) {
    const c = candles[k];
    const p = candles[k - 1];
    if (!c || !p) continue;
    const localAtr = Math.max(spec.minAtrFloor, core.atr[k] ?? atr);
    rets.push((c.close - p.close) / localAtr);
    upWicks.push((c.high - Math.max(c.open, c.close)) / localAtr);
    dnWicks.push((Math.min(c.open, c.close) - c.low) / localAtr);
    if (c.volume > 0) volList.push(c.volume);
    if (k > lookStart && Number.isFinite(core.emaFast[k]) && Number.isFinite(core.emaMid[k])) {
      const prevDiff = core.emaFast[k - 1] - core.emaMid[k - 1];
      const currDiff = core.emaFast[k] - core.emaMid[k];
      if (prevDiff >= 0 && currDiff < 0 || prevDiff <= 0 && currDiff > 0) {
        chopCrossCount++;
      }
    }
  }
  if (rets.length < 5) {
    rets.push(-0.6, -0.25, 0.05, 0.3, 0.65);
    upWicks.push(0.25, 0.35, 0.15, 0.4, 0.2);
    dnWicks.push(0.25, 0.35, 0.15, 0.4, 0.2);
  }
  const adxAtBar = Number.isFinite(core.adx[idx]) ? core.adx[idx] : 20;
  const plusDI = Number.isFinite(core.plusDI[idx]) ? core.plusDI[idx] : 20;
  const minusDI = Number.isFinite(core.minusDI[idx]) ? core.minusDI[idx] : 20;
  const emaFast = Number.isFinite(core.emaFast[idx]) ? core.emaFast[idx] : signal.entry;
  const emaMid = Number.isFinite(core.emaMid[idx]) ? core.emaMid[idx] : signal.entry;
  const emaSlow = Number.isFinite(core.emaSlow[idx]) ? core.emaSlow[idx] : signal.entry;
  const macdHist = Number.isFinite(core.macdHist[idx]) ? core.macdHist[idx] : 0;
  const prevMacdHist = idx > 0 && Number.isFinite(core.macdHist[idx - 1]) ? core.macdHist[idx - 1] : macdHist;
  const rsi = Number.isFinite(core.rsi[idx]) ? core.rsi[idx] : 50;
  const barRange = bar ? Math.max(spec.minRangeFloor, bar.high - bar.low) : atr;
  const upperWickRatio = bar ? (bar.high - Math.max(bar.open, bar.close)) / barRange : 0;
  const lowerWickRatio = bar ? (Math.min(bar.open, bar.close) - bar.low) / barRange : 0;
  const oppWickRatio = isBuy ? upperWickRatio : lowerWickRatio;
  const rangeToAtr = barRange / atr;
  const distFromMidAtr = isBuy ? (signal.entry - emaMid) / atr : (emaMid - signal.entry) / atr;
  let volRatio = 1;
  if (bar && volList.length > 0) {
    volList.sort((a, b) => a - b);
    const medVol = Math.max(1e-9, volList[Math.floor(volList.length / 2)]);
    volRatio = bar.volume / medVol;
  }
  const scoreRatio = signal.confluenceScore / Math.max(1, signal.maxScore);
  const trendAligned = isBuy ? signal.entry >= emaSlow || emaMid >= emaSlow : signal.entry <= emaSlow || emaMid <= emaSlow;
  const diAligned = isBuy ? plusDI >= minusDI : minusDI >= plusDI;
  const macdRising = isBuy ? macdHist >= prevMacdHist : macdHist <= prevMacdHist;
  let driftAtr = (scoreRatio - 0.62) * 0.16;
  if (trendAligned) driftAtr += 0.035;
  else driftAtr -= 0.06;
  if (diAligned) driftAtr += 0.025;
  else driftAtr -= 0.04;
  if (macdRising) driftAtr += 0.02;
  if (adxAtBar < 17) driftAtr *= 0.35;
  if (distFromMidAtr > 1.35) driftAtr -= 0.045;
  if (oppWickRatio > 0.34) driftAtr -= 0.035;
  const spreadAtr = effSpread / atr;
  const tp1Atr = tp1Dist / atr + spreadAtr * 0.6;
  const tp2Atr = tp2Dist / atr + spreadAtr * 0.6;
  const slAtr = Math.max(0.15, risk / atr - spreadAtr * 0.75);
  const sampleLen = rets.length;
  const maxSteps = 28;
  const sampleArr = new Float64Array(sampleLen);
  const upWickArr = new Float64Array(sampleLen);
  const dnWickArr = new Float64Array(sampleLen);
  for (let i = 0; i < sampleLen; i++) {
    sampleArr[i] = rets[i];
    upWickArr[i] = upWicks[i];
    dnWickArr[i] = dnWicks[i];
  }
  let rng = hashSeed(`${signal.id}:${signal.time}:${signal.side}:${emaExitMinBars}`);
  let tp1Wins = 0;
  let tp2Wins = 0;
  let slLosses = 0;
  let emaWhipsaws = 0;
  let fakeSnapbacks = 0;
  const barsLooked = Math.max(10, lookEnd - lookStart + 1);
  const baseCrossRate = Math.min(0.18, chopCrossCount / barsLooked);
  const chopFactor = adxAtBar < 18 ? 0.55 : 0.9;
  const lowAdxChop = adxAtBar < 18;
  const crossProb = baseCrossRate * 0.6;
  const checkEmaExit = emaExitMinBars > 0;
  const advArr = isBuy ? dnWickArr : upWickArr;
  const favArr = isBuy ? upWickArr : dnWickArr;
  const inv28 = 1 / 268435456;
  for (let iter = 0; iter < effectiveIterations; iter++) {
    let pos = 0;
    let hitTp1 = false;
    let resolved = false;
    let activeSl = -slAtr;
    let trailEmaDiff = 0.35;
    let earlyBurst = false;
    let snappedBack = false;
    for (let step = 1; step <= maxSteps; step++) {
      rng ^= rng << 13;
      rng ^= rng >>> 17;
      rng ^= rng << 5;
      const r1 = (rng >>> 0 & 268435455) * inv28;
      const pick = r1 * sampleLen | 0;
      const rawStep = sampleArr[pick] * dirSign;
      rng ^= rng << 13;
      rng ^= rng >>> 17;
      rng ^= rng << 5;
      const r2 = (rng >>> 0 & 268435455) * inv28;
      const stepMove = rawStep * chopFactor + driftAtr + (r2 - 0.5) * 0.22;
      const advWick = advArr[pick];
      const favWick = favArr[pick];
      const barLowPos = pos + (stepMove < 0 ? stepMove : 0) - advWick * 0.55;
      const barHighPos = pos + (stepMove > 0 ? stepMove : 0) + favWick * 0.55;
      pos += stepMove;
      if (isGold) {
        if (step <= 2 && barHighPos >= 0.25) {
          earlyBurst = true;
        }
        if (earlyBurst && !hitTp1 && !snappedBack && step >= 2 && step <= 6 && (barLowPos <= -0.55 || barLowPos <= activeSl)) {
          fakeSnapbacks++;
          snappedBack = true;
        }
      }
      trailEmaDiff = trailEmaDiff * 0.68 + stepMove * 0.55;
      if (barLowPos <= activeSl) {
        if (hitTp1) {
          tp1Wins++;
        } else {
          slLosses++;
        }
        resolved = true;
        break;
      }
      if (barHighPos >= tp2Atr) {
        tp2Wins++;
        tp1Wins++;
        resolved = true;
        break;
      }
      if (!hitTp1 && barHighPos >= tp1Atr) {
        hitTp1 = true;
        activeSl = tp1Atr * 0.65;
      }
      if (checkEmaExit && step >= emaExitMinBars && !hitTp1) {
        let shouldEmaExit = trailEmaDiff < -0.18;
        if (!shouldEmaExit && lowAdxChop) {
          rng ^= rng << 13;
          rng ^= rng >>> 17;
          rng ^= rng << 5;
          const r3 = (rng >>> 0 & 268435455) * inv28;
          shouldEmaExit = r3 < crossProb;
        }
        if (shouldEmaExit) {
          emaWhipsaws++;
          if (pos >= 0.08) tp1Wins++;
          else slLosses++;
          resolved = true;
          break;
        }
      }
    }
    if (!resolved) {
      if (hitTp1 || pos >= tp1Atr * 0.5) tp1Wins++;
      else if (pos <= -slAtr * 0.55) slLosses++;
    }
  }
  const winProbPct = Number((tp1Wins / effectiveIterations * 100).toFixed(1));
  const tp2ProbPct = Number((tp2Wins / effectiveIterations * 100).toFixed(1));
  const slRiskPct = Number((slLosses / effectiveIterations * 100).toFixed(1));
  const whipsawPct = Number((emaWhipsaws / effectiveIterations * 100).toFixed(1));
  const emaExitRiskPct = whipsawPct;
  const fakeMomentumPct = isGold ? Number((fakeSnapbacks / effectiveIterations * 100).toFixed(1)) : void 0;
  const warnings = [];
  if (atrRatio < 1.3) {
    warnings.push({
      severity: "critical",
      code: "TIGHT_SL_ATR",
      title: `SL bahut tight hai (${atrRatio.toFixed(2)}x ATR)`,
      detail: manualRisk?.enabled ? `Manual $${manualRisk.slUsd} SL market volatility noise se chhota hai \u2014 wick sweep se jaldi SL lag sakta hai.` : `Stop-loss normal candle noise se chhota hai \u2014 SL >= 1.8x ATR hona chahiye.`
    });
  } else if (atrRatio < 1.65) {
    warnings.push({
      severity: "warn",
      code: "SNUG_SL_ATR",
      title: `SL thoda narrow hai (${atrRatio.toFixed(2)}x ATR)`,
      detail: "Normal pullback wick par SL touch hone ka risk moderate hai."
    });
  }
  if (spreadDragPct >= 14) {
    warnings.push({
      severity: "critical",
      code: "SPREAD_DRAG",
      title: `Spread SL ka ${spreadDragPct.toFixed(0)}% kha raha hai`,
      detail: "Itne chhote SL par broker spread + slippage se SL jaldi trigger hoga."
    });
  } else if (spreadDragPct >= 9) {
    warnings.push({
      severity: "warn",
      code: "SPREAD_ELEVATED",
      title: `Spread cost ${spreadDragPct.toFixed(0)}% of SL`,
      detail: "Scalp entry par tight spread cushion hai."
    });
  }
  if (adxAtBar < 16) {
    warnings.push({
      severity: "critical",
      code: "DEAD_CHOP_ADX",
      title: `Sideways/Chop market (ADX ${adxAtBar.toFixed(0)})`,
      detail: "Trend weak hai \u2014 aise market mein breakout fake hokar SL hit hota hai."
    });
  } else if (adxAtBar < 19) {
    warnings.push({
      severity: "warn",
      code: "LOW_ADX",
      title: `Trend momentum weak (ADX ${adxAtBar.toFixed(0)})`,
      detail: "Choppy sideways move ka risk hai; confirmation wait karein."
    });
  }
  if (!trendAligned) {
    warnings.push({
      severity: "critical",
      code: "COUNTER_TREND",
      title: "Counter-trend trade (EMA 55 ke against)",
      detail: isBuy ? "Price major trend ke neeche hai \u2014 BUY pullback trap ho sakta hai." : "Price major trend ke upar hai \u2014 SELL squeeze trap ho sakta hai."
    });
  }
  if (!diAligned) {
    warnings.push({
      severity: "warn",
      code: "DI_OPPOSE",
      title: "DI+/DI- opposite direction mein hai",
      detail: isBuy ? "Bearish pressure abhi active hai." : "Bullish pressure abhi active hai."
    });
  }
  if (distFromMidAtr > 1.35) {
    warnings.push({
      severity: "warn",
      code: "FOMO_EXTENDED",
      title: `Overextended entry (${distFromMidAtr.toFixed(1)}x ATR from EMA21)`,
      detail: "Price bahut door nikal chuka hai \u2014 pullback aate hi SL hit ho sakta hai."
    });
  }
  if (oppWickRatio > 0.34) {
    warnings.push({
      severity: "warn",
      code: "REJECTION_WICK",
      title: `Opposite rejection wick (${Math.round(oppWickRatio * 100)}%)`,
      detail: "Candle par opposite sellers/buyers ka pressure dikh raha hai."
    });
  }
  if (rangeToAtr > 1.95) {
    warnings.push({
      severity: "warn",
      code: "SPIKE_CANDLE",
      title: `Spike candle (${rangeToAtr.toFixed(1)}x ATR)`,
      detail: "Badi candle ke baad retrace aksar tight SL kaat deta hai."
    });
  }
  if (volRatio < 0.72) {
    warnings.push({
      severity: "warn",
      code: "LOW_VOLUME",
      title: `Low volume (${volRatio.toFixed(2)}x median)`,
      detail: "Volume weak hai \u2014 fake move/stop-hunt ka chance zyada hai."
    });
  }
  if (emaExitMinBars === 3 && chopCrossCount >= 5) {
    warnings.push({
      severity: "warn",
      code: "EMA_WHIPSAW",
      title: `EMA 9/21 whipsaw (${chopCrossCount} crosses recently)`,
      detail: "3-bar EMA Exit chop mein chhote loss baar-baar book kar sakta hai (5B ya OFF try karein)."
    });
  }
  if (isBuy && rsi >= 68 || !isBuy && rsi <= 32) {
    warnings.push({
      severity: "warn",
      code: "RSI_EXHAUSTION",
      title: `RSI exhaustion zone (${rsi.toFixed(0)})`,
      detail: "Momentum extreme zone mein hai \u2014 reversal pullback risk."
    });
  }
  if (isBuy && emaFast < emaMid && !warnings.some((w) => w.code === "COUNTER_TREND")) {
    warnings.push({
      severity: "warn",
      code: "EMA_FAST_LAG",
      title: "EMA 9 abhi EMA 21 ke neeche hai",
      detail: "Bullish crossover poora confirm nahi hua hai."
    });
  } else if (!isBuy && emaFast > emaMid && !warnings.some((w) => w.code === "COUNTER_TREND")) {
    warnings.push({
      severity: "warn",
      code: "EMA_FAST_LAG",
      title: "EMA 9 abhi EMA 21 ke upar hai",
      detail: "Bearish crossover poora confirm nahi hua hai."
    });
  }
  const criticalCount = warnings.filter((w) => w.severity === "critical").length;
  let verdict = "SAFE";
  let verdictLabel = "SAFE \xB7 LOW SL RISK";
  if (criticalCount >= 2 || slRiskPct >= 52 || criticalCount >= 1 && slRiskPct >= 44) {
    verdict = "DANGER";
    verdictLabel = "HIGH SL RISK \xB7 AVOID / WAIT";
  } else if (criticalCount >= 1 || warnings.length >= 2 || slRiskPct >= 38) {
    verdict = "CAUTION";
    verdictLabel = "CAUTION \xB7 MODERATE SL RISK";
  }
  let momentumVerdict;
  if (isGold) {
    const goldFakePct = fakeMomentumPct ?? 0;
    let goldSweepTrap = false;
    if (bar && idx >= 1) {
      const sweepStart = Math.max(0, idx - 12);
      let priorHigh = -Infinity;
      let priorLow = Infinity;
      for (let k = sweepStart; k < idx; k++) {
        const pc = candles[k];
        if (!pc) continue;
        if (pc.high > priorHigh) priorHigh = pc.high;
        if (pc.low < priorLow) priorLow = pc.low;
      }
      if (Number.isFinite(priorHigh) && Number.isFinite(priorLow)) {
        goldSweepTrap = isBuy ? bar.high > priorHigh && bar.close <= priorHigh && oppWickRatio >= 0.3 : bar.low < priorLow && bar.close >= priorLow && oppWickRatio >= 0.3;
      }
    }
    const goldMacdFade = !macdRising;
    const goldExhaustionBurst = rangeToAtr >= 2.15 && volRatio < 0.9;
    const goldVolumeHollow = volRatio < 0.72;
    const goldFastSnapback = goldFakePct >= 34;
    if (goldSweepTrap) {
      warnings.unshift({
        severity: "critical",
        code: "GOLD_SWEEP_TRAP",
        title: "Gold liquidity sweep trap",
        detail: "Pichhle 12-bar high/low ka wick sweep karke candle wapas andar close hui \u2014 fake breakout trap."
      });
    }
    if (goldExhaustionBurst) {
      warnings.unshift({
        severity: "critical",
        code: "GOLD_EXHAUSTION_BURST",
        title: `Gold exhaustion burst (${rangeToAtr.toFixed(1)}x ATR \xB7 low vol)`,
        detail: "Badi candle kam volume par bani hai \u2014 fake momentum snapback ka high risk."
      });
    }
    if (goldFastSnapback) {
      warnings.unshift({
        severity: "critical",
        code: "GOLD_FAST_SNAPBACK",
        title: `Gold fast snapback risk (${goldFakePct}%)`,
        detail: "10,000 runs mein early push ke baad tez reversal aur SL trap dikha."
      });
    }
    if (goldMacdFade) {
      warnings.push({
        severity: "warn",
        code: "GOLD_MACD_FADE",
        title: "Gold MACD momentum fade",
        detail: "Signal ke direction mein MACD histogram kamzor ya reverse ho raha hai."
      });
    }
    if (goldVolumeHollow) {
      const lowVolIdx = warnings.findIndex((w) => w.code === "LOW_VOLUME");
      if (lowVolIdx >= 0) {
        warnings[lowVolIdx] = {
          severity: "warn",
          code: "GOLD_VOLUME_HOLLOW",
          title: `Gold hollow volume (${volRatio.toFixed(2)}x median)`,
          detail: "Kam volume par move fake spike/stop-hunt ho sakta hai."
        };
      }
    }
    const goldTrapFlags = (goldSweepTrap ? 1 : 0) + (goldMacdFade ? 1 : 0) + (goldExhaustionBurst ? 1 : 0) + (goldVolumeHollow ? 1 : 0) + (goldFastSnapback ? 1 : 0);
    if (goldFakePct >= 38 || goldTrapFlags >= 2 || goldTrapFlags >= 1 && slRiskPct >= 44 || verdict === "DANGER") {
      momentumVerdict = "FAKE_MOMENTUM";
      verdict = "DANGER";
      verdictLabel = "FAKE MOMENTUM \xB7 BLOCKED";
    } else if (goldFakePct >= 28 || goldTrapFlags === 1 || verdict === "CAUTION") {
      momentumVerdict = "MIXED_CAUTION";
      verdictLabel = "CAUTION \xB7 MIXED MOMENTUM";
    } else {
      momentumVerdict = "REAL_TRADE";
      verdictLabel = "REAL TRADE \xB7 10K VERIFIED";
    }
  }
  const rawMs = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
  const elapsedUs = Math.max(1, Math.round(rawMs * 1e3));
  const elapsedMs = Number(Math.max(isGold ? 0.01 : 0.1, rawMs).toFixed(2));
  const result = {
    iterations: effectiveIterations,
    elapsedMs,
    ...isGold ? { elapsedUs, isGoldAudit: true, fakeMomentumPct, momentumVerdict } : {},
    winProbPct,
    tp2ProbPct,
    slRiskPct,
    whipsawPct,
    atrRatio: Number(atrRatio.toFixed(2)),
    spreadDragPct: Number(spreadDragPct.toFixed(1)),
    adxAtBar: Number(adxAtBar.toFixed(1)),
    emaExitRiskPct,
    verdict,
    verdictLabel,
    warnings: warnings.slice(0, 5)
  };
  if (cacheKey) {
    if (analysisCache.size >= MAX_ANALYSIS_CACHE) {
      const oldest = analysisCache.keys().next().value;
      if (oldest) analysisCache.delete(oldest);
    }
    analysisCache.set(cacheKey, result);
  }
  return result;
}

// src/engine/fakeTradeFilter.ts
var FAKE_TRADE_FILTER_DEFAULTS = {
  enabled: true,
  verifyWindowMs: 1500,
  minVerifyMs: 0,
  maxVerifyMs: 5e3,
  maxSlRiskPct: 52,
  maxFakeMomentumPct: 38,
  minAdx: 16,
  minVolRatio: 0.72,
  maxOppWickRatio: 0.38,
  maxSpreadDragPct: 14,
  maxAdverseSlippageRatio: 0.35,
  maxFavorableChaseRatio: 0.65,
  maxSpreadExpandMult: 1.8,
  maxLiveSpreadRiskPct: 18
};
function clampPreTradeVerifyMs(value, fallback = FAKE_TRADE_FILTER_DEFAULTS.verifyWindowMs) {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(
    FAKE_TRADE_FILTER_DEFAULTS.minVerifyMs,
    Math.min(FAKE_TRADE_FILTER_DEFAULTS.maxVerifyMs, Math.round(num))
  );
}
var MAX_FAKE_FILTER_CACHE = 3e3;
var fakeFilterCache = /* @__PURE__ */ new Map();
function evaluateFakeTradeFilter(input) {
  const {
    engineMode,
    signal,
    candles,
    core,
    pair,
    spread,
    emaExitMinBars = 3,
    manualRisk,
    iterations = 5e3,
    strictMode = false,
    allowReversalRejection = false
  } = input;
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const n = candles.length;
  const idx = Math.max(0, Math.min(n - 1, signal.index));
  const bar = candles[idx] ?? candles[n - 1];
  const spec = inferPairSpecFromPrice(signal.entry, pair);
  const isGold = spec.id === "XAUUSD";
  const effectiveRuns = isGold ? Math.max(iterations, 1e4) : Math.max(5e3, iterations);
  const isClosedHistoricalBar = idx < n - 2 && bar != null;
  const filterCacheKey = isClosedHistoricalBar ? `${engineMode}|${signal.id}|${signal.side}|${signal.entry}|${signal.stopLoss}|${signal.tp1}|${signal.tp2}|${spec.id}|${effectiveRuns}|${strictMode ? 1 : 0}|${allowReversalRejection ? 1 : 0}|${emaExitMinBars}|${manualRisk?.enabled ? manualRisk.slUsd : "a"}|${spread ?? ""}|${bar.close}|${bar.high}|${bar.low}|${bar.volume}|${(core.adx[idx] ?? 0).toFixed(2)}|${(core.atr[idx] ?? 0).toFixed(5)}` : "";
  if (filterCacheKey) {
    const cached = fakeFilterCache.get(filterCacheKey);
    if (cached) return cached;
  }
  const analysis = analyzeSignal5000({
    signal,
    candles,
    core,
    pair: spec.id,
    spread,
    emaExitMinBars,
    manualRisk,
    iterations: effectiveRuns
  });
  const blockCodes = [];
  const reasons = [];
  const isBuy = signal.side === "BUY";
  const atrRaw = core.atr[idx] ?? 0;
  const atr = Math.max(spec.minAtrFloor, Number.isFinite(atrRaw) && atrRaw > 0 ? atrRaw : spec.minAtrFloor);
  const barRange = bar ? Math.max(spec.minRangeFloor, bar.high - bar.low) : atr;
  const body = bar ? Math.abs(bar.close - bar.open) : 0;
  const bodyRatio = body / barRange;
  const upperWickRatio = bar ? (bar.high - Math.max(bar.open, bar.close)) / barRange : 0;
  const lowerWickRatio = bar ? (Math.min(bar.open, bar.close) - bar.low) / barRange : 0;
  const oppWickRatio = isBuy ? upperWickRatio : lowerWickRatio;
  const rangeToAtr = barRange / atr;
  let volRatio = 1;
  let hasRealVolume = false;
  if (bar && bar.volume > 0) {
    const priorVols = [];
    for (let v = Math.max(0, idx - 20); v < idx; v++) {
      if (candles[v] && candles[v].volume > 0) {
        priorVols.push(candles[v].volume);
      }
    }
    if (priorVols.length >= 5) {
      hasRealVolume = true;
      priorVols.sort((a, b) => a - b);
      const medVol = Math.max(1e-9, priorVols[Math.floor(priorVols.length / 2)]);
      volRatio = bar.volume / medVol;
    }
  }
  if (!allowReversalRejection && bar && idx >= 3) {
    let priorHigh = -Infinity;
    let priorLow = Infinity;
    for (let k = Math.max(0, idx - 12); k < idx; k++) {
      const pc = candles[k];
      if (!pc) continue;
      if (pc.high > priorHigh) priorHigh = pc.high;
      if (pc.low < priorLow) priorLow = pc.low;
    }
    const sweptHighAndRejected = isBuy && bar.high > priorHigh && bar.close <= priorHigh && upperWickRatio >= 0.3;
    const sweptLowAndRejected = !isBuy && bar.low < priorLow && bar.close >= priorLow && lowerWickRatio >= 0.3;
    if (sweptHighAndRejected || sweptLowAndRejected) {
      blockCodes.push("FAKE_WICK_SWEEP");
      reasons.push("Fake breakout wick sweep trap");
    }
  }
  const minVol = strictMode ? 0.85 : FAKE_TRADE_FILTER_DEFAULTS.minVolRatio;
  if (hasRealVolume && volRatio < minVol && !allowReversalRejection) {
    blockCodes.push("FAKE_LOW_VOL");
    reasons.push(`Low/fake volume (${volRatio.toFixed(2)}x med)`);
  }
  const climaxTrap = hasRealVolume && volRatio > 4.2 && rangeToAtr > 1.75 && (upperWickRatio > 0.28 || lowerWickRatio > 0.28) || hasRealVolume && rangeToAtr >= 2.25 && volRatio < 0.9 || rangeToAtr > 2.85;
  if (climaxTrap && !allowReversalRejection) {
    blockCodes.push("FAKE_EXHAUSTION_SPIKE");
    reasons.push(`Exhaustion spike trap (${rangeToAtr.toFixed(1)}x ATR)`);
  }
  const maxOppWick = strictMode ? 0.32 : FAKE_TRADE_FILTER_DEFAULTS.maxOppWickRatio;
  if (!allowReversalRejection && (oppWickRatio > maxOppWick || bodyRatio < 0.22 && rangeToAtr > 0.6)) {
    blockCodes.push("FAKE_REJECTION_WICK");
    reasons.push(`Opposite wick rejection (${Math.round(oppWickRatio * 100)}%)`);
  }
  const adx = Number.isFinite(core.adx[idx]) ? core.adx[idx] : 20;
  const minAdx = strictMode ? 18 : FAKE_TRADE_FILTER_DEFAULTS.minAdx;
  if (adx < minAdx) {
    blockCodes.push("FAKE_CHOP_ADX");
    reasons.push(`Sideways chop market (ADX ${adx.toFixed(0)})`);
  }
  if (analysis.spreadDragPct >= FAKE_TRADE_FILTER_DEFAULTS.maxSpreadDragPct) {
    blockCodes.push("SPREAD_DRAG_TRAP");
    reasons.push(`Spread drag too high (${analysis.spreadDragPct.toFixed(0)}% of SL)`);
  }
  const maxSlRisk = strictMode ? 45 : FAKE_TRADE_FILTER_DEFAULTS.maxSlRiskPct;
  const maxFakeMom = strictMode ? 32 : FAKE_TRADE_FILTER_DEFAULTS.maxFakeMomentumPct;
  if (analysis.momentumVerdict === "FAKE_MOMENTUM") {
    blockCodes.push("FAKE_MOMENTUM_AUDIT");
    reasons.push(`Fake momentum detected (${analysis.fakeMomentumPct ?? 0}%)`);
  } else if (typeof analysis.fakeMomentumPct === "number" && analysis.fakeMomentumPct >= maxFakeMom) {
    blockCodes.push("HIGH_SNAPBACK_RISK");
    reasons.push(`High snapback risk (${analysis.fakeMomentumPct}%)`);
  }
  if (analysis.verdict === "DANGER") {
    blockCodes.push("AUDIT_DANGER");
    reasons.push(`High SL risk audit (${analysis.slRiskPct}% SL risk)`);
  } else if (analysis.slRiskPct >= maxSlRisk) {
    blockCodes.push("HIGH_SL_RISK");
    reasons.push(`SL risk too high (${analysis.slRiskPct}%)`);
  }
  const hasHardBlock = blockCodes.includes("FAKE_MOMENTUM_AUDIT") || blockCodes.includes("HIGH_SNAPBACK_RISK") || blockCodes.includes("AUDIT_DANGER") || blockCodes.includes("HIGH_SL_RISK") || blockCodes.includes("FAKE_WICK_SWEEP") || blockCodes.includes("FAKE_EXHAUSTION_SPIKE") || blockCodes.includes("SPREAD_DRAG_TRAP");
  const trapCount = blockCodes.length;
  const shouldBlock = hasHardBlock || trapCount >= 2 || trapCount >= 1 && analysis.slRiskPct >= 42 || strictMode && trapCount >= 1;
  const rawMs = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
  const elapsedUs = Math.max(analysis.elapsedUs ?? 1, Math.round(rawMs * 1e3));
  const elapsedMs = Number(Math.max(0.01, analysis.elapsedMs, rawMs).toFixed(2));
  const result = {
    passed: !shouldBlock,
    engineMode,
    reason: shouldBlock ? reasons.slice(0, 2).join(" \xB7 ") : null,
    blockCodes,
    elapsedMs,
    elapsedUs,
    trapCount,
    analysis: {
      ...analysis,
      elapsedMs,
      elapsedUs
    }
  };
  if (filterCacheKey) {
    if (fakeFilterCache.size >= MAX_FAKE_FILTER_CACHE) {
      const oldest = fakeFilterCache.keys().next().value;
      if (oldest) fakeFilterCache.delete(oldest);
    }
    fakeFilterCache.set(filterCacheKey, result);
  }
  return result;
}
function evaluateLiveVerificationTick(input) {
  const {
    side,
    signalEntry,
    stopLoss,
    tp1,
    initialPrice,
    currentPrice,
    initialSpread,
    currentSpread,
    elapsedMs,
    targetVerifyMs,
    initialAnalysis
  } = input;
  const clampedTarget = clampPreTradeVerifyMs(targetVerifyMs);
  const safeElapsed = Math.max(0, Math.round(elapsedMs));
  if (initialAnalysis && (initialAnalysis.verdict === "DANGER" || initialAnalysis.momentumVerdict === "FAKE_MOMENTUM")) {
    return {
      status: "BLOCKED",
      reason: `Audit blocked (${initialAnalysis.verdictLabel})`,
      elapsedMs: safeElapsed,
      targetVerifyMs: clampedTarget,
      adverseSlippagePct: 0,
      favorableChasePct: 0
    };
  }
  const riskDist = Math.max(1e-9, Math.abs(signalEntry - stopLoss));
  const tp1Dist = Math.max(1e-9, Math.abs(tp1 - signalEntry));
  const refEntry = Number.isFinite(initialPrice) && initialPrice > 0 ? initialPrice : signalEntry;
  const livePx = Number.isFinite(currentPrice) && currentPrice > 0 ? currentPrice : refEntry;
  const dir = side === "BUY" ? 1 : -1;
  const moveFromSignal = (livePx - signalEntry) * dir;
  const moveFromStart = (livePx - refEntry) * dir;
  const worstAdverse = Math.max(0, -moveFromSignal, -moveFromStart);
  const adverseSlippagePct = Number((worstAdverse / riskDist * 100).toFixed(1));
  const favorableChasePct = Number((Math.max(0, moveFromSignal) / tp1Dist * 100).toFixed(1));
  if (worstAdverse >= riskDist * FAKE_TRADE_FILTER_DEFAULTS.maxAdverseSlippageRatio) {
    return {
      status: "BLOCKED",
      reason: `Fake reversal during verify (${adverseSlippagePct}% of SL against entry)`,
      elapsedMs: safeElapsed,
      targetVerifyMs: clampedTarget,
      adverseSlippagePct,
      favorableChasePct
    };
  }
  if (moveFromSignal >= tp1Dist * FAKE_TRADE_FILTER_DEFAULTS.maxFavorableChaseRatio) {
    return {
      status: "BLOCKED",
      reason: `Spike over-chased during verify (${favorableChasePct}% to TP1)`,
      elapsedMs: safeElapsed,
      targetVerifyMs: clampedTarget,
      adverseSlippagePct,
      favorableChasePct
    };
  }
  if (typeof currentSpread === "number" && Number.isFinite(currentSpread) && currentSpread > 0) {
    const liveSpreadRiskPct = currentSpread / riskDist * 100;
    if (liveSpreadRiskPct >= FAKE_TRADE_FILTER_DEFAULTS.maxLiveSpreadRiskPct) {
      return {
        status: "BLOCKED",
        reason: `Spread spike trap (${liveSpreadRiskPct.toFixed(0)}% of SL)`,
        elapsedMs: safeElapsed,
        targetVerifyMs: clampedTarget,
        adverseSlippagePct,
        favorableChasePct
      };
    }
    if (typeof initialSpread === "number" && Number.isFinite(initialSpread) && initialSpread > 0 && currentSpread >= initialSpread * FAKE_TRADE_FILTER_DEFAULTS.maxSpreadExpandMult) {
      return {
        status: "BLOCKED",
        reason: `Spread expanded ${(currentSpread / initialSpread).toFixed(1)}x during verify`,
        elapsedMs: safeElapsed,
        targetVerifyMs: clampedTarget,
        adverseSlippagePct,
        favorableChasePct
      };
    }
  }
  if (safeElapsed < clampedTarget) {
    return {
      status: "VERIFYING",
      reason: null,
      elapsedMs: safeElapsed,
      targetVerifyMs: clampedTarget,
      adverseSlippagePct,
      favorableChasePct
    };
  }
  return {
    status: "APPROVED",
    reason: null,
    elapsedMs: safeElapsed,
    targetVerifyMs: clampedTarget,
    adverseSlippagePct,
    favorableChasePct
  };
}
function buildFakeFilterCoreAdapter(params) {
  const n = params.length;
  const zeros = new Array(n).fill(0);
  const ones = new Array(n).fill(1);
  return {
    emaFast: params.emaFast,
    emaMid: params.emaMid,
    emaSlow: params.emaSlow,
    supertrend: zeros,
    supertrendDir: ones,
    vwap: params.vwap,
    utBotStop: zeros,
    utBotDir: ones,
    atr: params.atr,
    rsi: params.rsi,
    stochRsiK: new Array(n).fill(50),
    stochRsiD: new Array(n).fill(50),
    macdLine: params.macdLine,
    macdSignal: params.macdSignal,
    macdHist: params.macdHist,
    adx: params.adx,
    plusDI: params.plusDI,
    minusDI: params.minusDI
  };
}

// src/engine/signalEngine.ts
function getTradingSession(timestamp) {
  return classifyCandleSession(timestamp);
}
function calcLinRegSlopeAt(candles, i, len = 14) {
  const start = Math.max(0, i - len + 1);
  const count = i - start + 1;
  if (count < 4) return 0;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let k = 0; k < count; k++) {
    const y = candles[start + k].close;
    sumX += k;
    sumY += y;
    sumXY += k * y;
    sumXX += k * k;
  }
  const denom = count * sumXX - sumX * sumX;
  return denom !== 0 ? (count * sumXY - sumX * sumY) / denom : 0;
}
function evaluateConfluenceAt(i, candles, core, lux, config, pair) {
  const c = candles[i];
  const spec = inferPairSpecFromPrice(c.close, pair);
  const dec = spec.decimals;
  const emaFast = core.emaFast[i];
  const prevEmaFast = i > 0 ? core.emaFast[i - 1] : emaFast;
  const emaMid = core.emaMid[i];
  const emaSlow = core.emaSlow[i];
  const vwap = core.vwap[i];
  const rsi = core.rsi[i];
  const stochK = core.stochRsiK[i] ?? 50;
  const prevStochK = i > 0 ? core.stochRsiK[i - 1] ?? stochK : stochK;
  const stochD = core.stochRsiD[i] ?? 50;
  const atr = Math.max(spec.minAtrFloor, core.atr[i]);
  const macdHist = core.macdHist[i];
  const prevMacdHist = i > 0 ? core.macdHist[i - 1] : macdHist;
  const hw = lux.hyperWave[i] ?? 0;
  const hwPrev = i > 0 ? lux.hyperWave[i - 1] ?? hw : hw;
  const hwPrev2 = i > 1 ? lux.hyperWave[i - 2] ?? hwPrev : hwPrev;
  const hwSig = lux.hyperWaveSignal[i] ?? 0;
  const hwSigPrev = i > 0 ? lux.hyperWaveSignal[i - 1] ?? hwSig : hwSig;
  const hwSigPrev2 = i > 1 ? lux.hyperWaveSignal[i - 2] ?? hwSigPrev : hwSigPrev;
  const smartDir = lux.smartTrailDir[i] ?? 1;
  const tcDir = lux.trendCatcherDir[i] ?? smartDir;
  const moneyFlow = lux.moneyFlow[i] ?? 0;
  const plusDI = core.plusDI[i] ?? 20;
  const minusDI = core.minusDI[i] ?? 20;
  const adx = core.adx[i] ?? 20;
  const volStart = Math.max(0, i - 20);
  const priorVols = [];
  for (let v = volStart; v < i; v++) {
    if (candles[v].volume > 0) {
      priorVols.push(candles[v].volume);
    }
  }
  let avgVol20 = c.volume > 0 ? c.volume : 1;
  if (priorVols.length > 0) {
    priorVols.sort((a, b) => a - b);
    avgVol20 = Math.max(1e-9, priorVols[Math.floor(priorVols.length / 2)]);
  }
  const volRatio = avgVol20 > 0 ? c.volume / avgVol20 : 1;
  const candleRange = Math.max(spec.minRangeFloor, c.high - c.low);
  const body = Math.abs(c.close - c.open);
  const bodyRatio = body / candleRange;
  const upperWickRatio = (c.high - Math.max(c.open, c.close)) / candleRange;
  const lowerWickRatio = (Math.min(c.open, c.close) - c.low) / candleRange;
  const rangeToAtr = candleRange / atr;
  const distBullAtr = (c.close - emaMid) / atr;
  const distBearAtr = (emaMid - c.close) / atr;
  const distFastBullAtr = (c.close - emaFast) / atr;
  const distFastBearAtr = (emaFast - c.close) / atr;
  const prevEmaMid = i > 0 ? core.emaMid[i - 1] : emaMid;
  const minAdx = Math.max(0, config.adxMinThreshold);
  const ribbonBullAligned = emaFast > emaMid && emaMid > emaSlow;
  const ribbonBearAligned = emaFast < emaMid && emaMid < emaSlow;
  const distBullOk = distBullAtr <= 1.5 || ribbonBullAligned && distFastBullAtr <= 0.85 && distBullAtr <= 1.9;
  const distBearOk = distBearAtr <= 1.5 || ribbonBearAligned && distFastBearAtr <= 0.85 && distBearAtr <= 1.9;
  let priorUpStretchAtr = 0;
  let priorDownStretchAtr = 0;
  if (i >= 4) {
    const net3 = candles[i - 1].close - candles[i - 4].open;
    priorUpStretchAtr = net3 / atr;
    priorDownStretchAtr = -net3 / atr;
  }
  const bullExhausted = priorUpStretchAtr > 2 && distBullAtr > 1.15 && distFastBullAtr > 0.7;
  const bearExhausted = priorDownStretchAtr > 2 && distBearAtr > 1.15 && distFastBearAtr > 0.7;
  const isClimaxSpike = volRatio > 4 && rangeToAtr > 1.65 && (upperWickRatio > 0.28 || lowerWickRatio > 0.28);
  const diBullOk = plusDI >= minusDI * 0.94 && emaMid >= prevEmaMid - atr * 0.035;
  const diBearOk = minusDI >= plusDI * 0.94 && emaMid <= prevEmaMid + atr * 0.035;
  const candlePsych = detectCandlestickPsychologyAt(candles, i, atr, spec.id);
  const bullPattern = candlePsych.bullish;
  const bearPattern = candlePsych.bearish;
  const bullBodyOk = bodyRatio >= 0.35 || Boolean(bullPattern);
  const bearBodyOk = bodyRatio >= 0.35 || Boolean(bearPattern);
  const volActiveOk = volRatio >= 0.65 && volRatio <= 10;
  const genuineBullMomentum = !isClimaxSpike && !bullExhausted && volActiveOk && bullBodyOk && upperWickRatio <= 0.36 && rangeToAtr <= 2.4 && adx >= minAdx && moneyFlow >= 0.5 && diBullOk && distBullOk && (smartDir === 1 || tcDir === 1);
  const genuineBearMomentum = !isClimaxSpike && !bearExhausted && volActiveOk && bearBodyOk && lowerWickRatio <= 0.36 && rangeToAtr <= 2.4 && adx >= minAdx && moneyFlow <= -0.5 && diBearOk && distBearOk && (smartDir === -1 || tcDir === -1);
  const prev2MacdHist = i > 1 ? core.macdHist[i - 2] : prevMacdHist;
  const prevStochD = i > 0 ? core.stochRsiD[i - 1] ?? stochD : stochD;
  const prevClose = i > 0 ? candles[i - 1].close : c.close;
  const hwCrossRecentUp = hw > hwSig && hw < 34 && (hwPrev <= hwSigPrev || hwPrev2 <= hwSigPrev2);
  const macdFlipUp = macdHist > prevMacdHist && (prevMacdHist <= 0 || prev2MacdHist <= 0);
  const stochCrossUp = stochK > stochD && prevStochK <= prevStochD && stochK < 80;
  const emaReclaimUp = c.close > emaFast && prevClose <= prevEmaFast && (hw >= hwSig || macdHist > prevMacdHist) && (smartDir === 1 || tcDir === 1 || emaFast >= emaMid);
  const hwCrossRecentDown = hw < hwSig && hw > -34 && (hwPrev >= hwSigPrev || hwPrev2 >= hwSigPrev2);
  const macdFlipDown = macdHist < prevMacdHist && (prevMacdHist >= 0 || prev2MacdHist >= 0);
  const stochCrossDown = stochK < stochD && prevStochK >= prevStochD && stochK > 20;
  const emaRejectDown = c.close < emaFast && prevClose >= prevEmaFast && (hw <= hwSig || macdHist < prevMacdHist) && (smartDir === -1 || tcDir === -1 || emaFast <= emaMid);
  const hwCrossUp = hwCrossRecentUp || hw > hwSig && hw < 34 && (macdFlipUp || stochCrossUp || emaReclaimUp);
  const hwCrossDown = hwCrossRecentDown || hw < hwSig && hw > -34 && (macdFlipDown || stochCrossDown || emaRejectDown);
  const fastMacdBull = macdHist > prevMacdHist || macdHist > 0 && macdHist >= prevMacdHist * 0.92;
  const fastMacdBear = macdHist < prevMacdHist || macdHist < 0 && macdHist <= prevMacdHist * 0.92;
  const stochBull = (stochK > prevStochK || stochK > stochD || ribbonBullAligned && stochK >= 50) && (stochK < 85 || ribbonBullAligned);
  const stochBear = (stochK < prevStochK || stochK < stochD || ribbonBearAligned && stochK <= 50) && (stochK > 15 || ribbonBearAligned);
  const rsiBull = rsi >= 34 && rsi <= 73;
  const rsiBear = rsi >= 27 && rsi <= 66;
  const emaDirBull = c.close > c.open && c.close > emaFast && (emaFast >= prevEmaFast || c.close > emaMid);
  const emaDirBear = c.close < c.open && c.close < emaFast && (emaFast <= prevEmaFast || c.close < emaMid);
  const emaRibbonBull = emaFast > emaMid || c.close > emaMid && c.close > emaSlow;
  const emaRibbonBear = emaFast < emaMid || c.close < emaMid && c.close < emaSlow;
  const vwapLuxBull = c.close >= vwap && (plusDI >= minusDI || moneyFlow >= 0.8);
  const vwapLuxBear = c.close <= vwap && (minusDI >= plusDI || moneyFlow <= -0.8);
  let recentDipToValueBull = false;
  let recentSpikeToValueBear = false;
  for (let b = Math.max(0, i - 2); b <= i; b++) {
    const valHigh = Math.max(core.emaFast[b], core.emaMid[b]);
    const valLow = Math.min(core.emaFast[b], core.emaMid[b]);
    if (candles[b].low <= valHigh + atr * 0.45 || candles[b].low <= core.vwap[b] + atr * 0.3) {
      recentDipToValueBull = true;
    }
    if (candles[b].high >= valLow - atr * 0.45 || candles[b].high >= core.vwap[b] - atr * 0.3) {
      recentSpikeToValueBear = true;
    }
  }
  const obSource = lux.allOrderBlocks ?? lux.orderBlocks;
  const nearBullOB = obSource.some(
    (ob) => ob.direction === "bullish" && (ob.createdAtIndex ?? ob.startIndex) < i && (!ob.mitigated || ob.endIndex > i) && c.low <= ob.top + atr * 0.9
  );
  const nearBearOB = obSource.some(
    (ob) => ob.direction === "bearish" && (ob.createdAtIndex ?? ob.startIndex) < i && (!ob.mitigated || ob.endIndex > i) && c.high >= ob.bottom - atr * 0.9
  );
  const bullPullbackSetup = recentDipToValueBull && (emaFast >= emaMid || c.close > emaMid) && (c.close > emaSlow || emaFast > emaMid) && volActiveOk && distFastBullAtr <= 1.25 && (stochBull || fastMacdBull);
  const bullBreakoutSetup = (hwCrossUp || macdFlipUp || emaReclaimUp) && volActiveOk && !isClimaxSpike && distFastBullAtr <= 1.25 && (smartDir === 1 || tcDir === 1) && (c.close >= vwap || c.close > emaMid && fastMacdBull && plusDI >= minusDI);
  const bullTrendContSetup = ribbonBullAligned && adx >= 18 && plusDI >= minusDI * 1.05 && distFastBullAtr <= 0.85 && bodyRatio >= 0.38 && volActiveOk && fastMacdBull && stochBull;
  const bullObSetup = nearBullOB && c.close > emaMid && (fastMacdBull || stochBull);
  const bearPullbackSetup = recentSpikeToValueBear && (emaFast <= emaMid || c.close < emaMid) && (c.close < emaSlow || emaFast < emaMid) && volActiveOk && distFastBearAtr <= 1.15 && (stochBear || fastMacdBear);
  const bearBreakoutSetup = (hwCrossDown || macdFlipDown || emaRejectDown) && volActiveOk && !isClimaxSpike && distFastBearAtr <= 1.15 && (smartDir === -1 || tcDir === -1) && (c.close <= vwap || c.close < emaMid && fastMacdBear && minusDI >= plusDI * 1.05);
  const bearTrendContSetup = ribbonBearAligned && adx >= 18 && minusDI >= plusDI * 1.05 && distFastBearAtr <= 0.85 && bodyRatio >= 0.38 && volActiveOk && fastMacdBear && stochBear;
  const bearObSetup = nearBearOB && c.close < emaMid && (fastMacdBear || stochBear);
  const regSlopeAtr = calcLinRegSlopeAt(candles, i, 14) / atr;
  const fastSlopeAtr = calcLinRegSlopeAt(candles, i, 6) / atr;
  let swingLow12 = Infinity;
  let swingHigh12 = -Infinity;
  for (let k = Math.max(0, i - 12); k < i; k++) {
    if (candles[k].low < swingLow12) swingLow12 = candles[k].low;
    if (candles[k].high > swingHigh12) swingHigh12 = candles[k].high;
  }
  const bullSweepReady = !isClimaxSpike && volRatio >= 0.72 && volRatio <= 2.8 && (c.low < swingLow12 || i > 0 && candles[i - 1].low < swingLow12) && c.close > swingLow12 && lowerWickRatio >= 0.3 && upperWickRatio <= 0.34 && c.close > c.open && c.close > emaFast && distBullAtr <= 0.9 && (macdHist > prevMacdHist || hw > hwSig) && stochK > prevStochK && stochK < 65 && moneyFlow >= -1 && adx >= minAdx;
  const bearSweepReady = !isClimaxSpike && volRatio >= 0.72 && volRatio <= 2.8 && (c.high > swingHigh12 || i > 0 && candles[i - 1].high > swingHigh12) && c.close < swingHigh12 && upperWickRatio >= 0.3 && lowerWickRatio <= 0.34 && c.close < c.open && c.close < emaFast && distBearAtr <= 0.9 && (macdHist < prevMacdHist || hw < hwSig) && stochK < prevStochK && stochK > 35 && moneyFlow <= 1 && adx >= minAdx;
  let fakeMomentumBlockReason = null;
  if (isClimaxSpike) {
    fakeMomentumBlockReason = `Climax Spike Trap (${volRatio.toFixed(1)}x Vol)`;
  } else if (bullExhausted || bearExhausted) {
    fakeMomentumBlockReason = "3-Bar Exhaustion Chase Blocked";
  } else if (volRatio < 0.68) {
    fakeMomentumBlockReason = `Low/Fake Vol (${volRatio.toFixed(2)}x median)`;
  } else if (!bullBodyOk && !bearBodyOk) {
    fakeMomentumBlockReason = "Indecision Doji/Wick Chop";
  } else if (adx < minAdx) {
    fakeMomentumBlockReason = `Weak Chop ADX (${adx.toFixed(0)})`;
  } else if (Math.abs(moneyFlow) < 0.5) {
    fakeMomentumBlockReason = `Weak Money Flow (${moneyFlow.toFixed(1)})`;
  } else if (!distBullOk || !distBearOk) {
    fakeMomentumBlockReason = "FOMO Chase Blocked (overextended vs EMA9/21)";
  } else if (rangeToAtr > 2.4) {
    fakeMomentumBlockReason = "Exhaustion Spike Candle";
  }
  const macdDec = Math.max(2, Math.min(5, dec));
  const bullFactors = [
    {
      id: "ema_fast",
      label: `EMA ${config.emaFast} Momentum Direction`,
      passed: emaDirBull,
      direction: emaDirBull ? "bullish" : "bearish",
      detail: `EMA${config.emaFast} ${emaFast.toFixed(dec)}`
    },
    {
      id: "ema_ribbon",
      label: `EMA ${config.emaFast} / ${config.emaMid} / ${config.emaSlow} Structure`,
      passed: emaRibbonBull,
      direction: emaFast >= emaMid ? "bullish" : "bearish",
      detail: `EMA${config.emaMid} ${emaMid.toFixed(dec)}`
    },
    {
      id: "session_vwap",
      label: "Session VWAP + DI / Money Flow",
      passed: vwapLuxBull,
      direction: c.close >= vwap ? "bullish" : "bearish",
      detail: `VWAP ${vwap.toFixed(dec)} \xB7 MF ${moneyFlow.toFixed(0)}`
    },
    {
      id: "fast_macd",
      label: "Fast MACD (8, 17, 6) Direction",
      passed: fastMacdBull,
      direction: fastMacdBull ? "bullish" : "bearish",
      detail: `Hist ${macdHist >= 0 ? "+" : ""}${macdHist.toFixed(macdDec)}`
    },
    {
      id: "rsi_zone",
      label: "RSI (14) Anti-Chase Zone (36\u201368)",
      passed: rsiBull,
      direction: rsiBull ? "bullish" : "neutral",
      detail: `RSI ${rsi.toFixed(1)}`
    },
    {
      id: "stoch_rsi",
      label: "StochRSI (14,14,3,3) Direction",
      passed: stochBull,
      direction: stochBull ? "bullish" : "bearish",
      detail: `K ${stochK.toFixed(0)} / D ${stochD.toFixed(0)}`
    },
    {
      id: "lux_hyperwave",
      label: "Ark Algo Hyper Wave Pivot",
      passed: hw > hwSig && hw < 34 || hwCrossUp,
      direction: hw >= hwSig ? "bullish" : "bearish",
      detail: `HW ${hw.toFixed(1)}`
    },
    {
      id: "lux_structure",
      label: "Volume Qty + Trail/Catcher Filter",
      passed: genuineBullMomentum,
      direction: genuineBullMomentum ? "bullish" : "bearish",
      detail: `Vol ${volRatio.toFixed(1)}x \xB7 ${smartDir === 1 ? "Trail Up" : tcDir === 1 ? "Catcher Up" : "Counter"}`
    }
  ];
  const bearFactors = [
    {
      id: "ema_fast",
      label: `EMA ${config.emaFast} Momentum Direction`,
      passed: emaDirBear,
      direction: emaDirBear ? "bearish" : "bullish",
      detail: `EMA${config.emaFast} ${emaFast.toFixed(dec)}`
    },
    {
      id: "ema_ribbon",
      label: `EMA ${config.emaFast} / ${config.emaMid} / ${config.emaSlow} Structure`,
      passed: emaRibbonBear,
      direction: emaFast <= emaMid ? "bearish" : "bullish",
      detail: `EMA${config.emaMid} ${emaMid.toFixed(dec)}`
    },
    {
      id: "session_vwap",
      label: "Session VWAP + DI / Money Flow",
      passed: vwapLuxBear,
      direction: c.close <= vwap ? "bearish" : "bullish",
      detail: `VWAP ${vwap.toFixed(dec)} \xB7 MF ${moneyFlow.toFixed(0)}`
    },
    {
      id: "fast_macd",
      label: "Fast MACD (8, 17, 6) Direction",
      passed: fastMacdBear,
      direction: fastMacdBear ? "bearish" : "bullish",
      detail: `Hist ${macdHist >= 0 ? "+" : ""}${macdHist.toFixed(macdDec)}`
    },
    {
      id: "rsi_zone",
      label: "RSI (14) Anti-Chase Zone (32\u201364)",
      passed: rsiBear,
      direction: rsiBear ? "bearish" : "neutral",
      detail: `RSI ${rsi.toFixed(1)}`
    },
    {
      id: "stoch_rsi",
      label: "StochRSI (14,14,3,3) Direction",
      passed: stochBear,
      direction: stochBear ? "bearish" : "bullish",
      detail: `K ${stochK.toFixed(0)} / D ${stochD.toFixed(0)}`
    },
    {
      id: "lux_hyperwave",
      label: "Ark Algo Hyper Wave Pivot",
      passed: hw < hwSig && hw > -34 || hwCrossDown,
      direction: hw <= hwSig ? "bearish" : "bullish",
      detail: `HW ${hw.toFixed(1)}`
    },
    {
      id: "lux_structure",
      label: "Volume Qty + Trail/Catcher Filter",
      passed: genuineBearMomentum,
      direction: genuineBearMomentum ? "bearish" : "bullish",
      detail: `Vol ${volRatio.toFixed(1)}x \xB7 ${smartDir === -1 ? "Trail Dn" : tcDir === -1 ? "Catcher Dn" : "Counter"}`
    }
  ];
  const bullScore = bullFactors.filter((f) => f.passed).length;
  const bearScore = bearFactors.filter((f) => f.passed).length;
  const bullNoisyPattern = bullPattern?.id === "doji_bull_confirm" || bullPattern?.id === "tweezer_bottom";
  const bullContinuationPattern = bullPattern?.id === "bull_marubozu" || bullPattern?.id === "doji_bull_confirm" || bullPattern?.id === "bull_harami";
  const bearNoisyPattern = bearPattern?.id === "doji_bear_confirm" || bearPattern?.id === "tweezer_top";
  const bearContinuationPattern = bearPattern?.id === "bear_marubozu" || bearPattern?.id === "doji_bear_confirm" || bearPattern?.id === "bear_harami";
  const fastCandleBuyReady = Boolean(bullPattern) && !isClimaxSpike && !bullExhausted && volRatio >= 0.7 && volRatio <= 4.5 && adx >= minAdx && rangeToAtr <= 2.25 && distBullOk && (!bullContinuationPattern || distFastBullAtr <= 1.05) && (!bullNoisyPattern || smartDir === 1 && tcDir === 1 || moneyFlow >= 3.5) && rsi >= 34 && rsi <= 70 && stochK <= 82 && moneyFlow >= 0.8 && diBullOk && (c.close >= vwap || nearBullOB || ribbonBullAligned) && (c.close > emaSlow || emaMid > emaSlow) && (smartDir === 1 || tcDir === 1) && (emaFast >= emaMid || c.close > emaMid) && fastMacdBull && stochBull;
  const fastCandleSellReady = Boolean(bearPattern) && !isClimaxSpike && !bearExhausted && volRatio >= 0.7 && volRatio <= 4.5 && adx >= minAdx && rangeToAtr <= 2.25 && distBearOk && (!bearContinuationPattern || distFastBearAtr <= 1.05) && (!bearNoisyPattern || smartDir === -1 && tcDir === -1 || moneyFlow <= -3.5) && rsi >= 30 && rsi <= 66 && stochK >= 18 && moneyFlow <= -0.8 && diBearOk && (c.close <= vwap || nearBearOB || ribbonBearAligned) && (c.close < emaSlow || emaMid < emaSlow) && (smartDir === -1 || tcDir === -1) && (emaFast <= emaMid || c.close < emaMid) && fastMacdBear && stochBear;
  return {
    bullScore,
    bearScore,
    maxScore: 8,
    luxBull: bullFactors[6].passed && genuineBullMomentum,
    luxBear: bearFactors[6].passed && genuineBearMomentum,
    nearBullOB,
    nearBearOB,
    hwCrossUp,
    hwCrossDown,
    fastMacdBull,
    fastMacdBear,
    stochBull,
    stochBear,
    rsiBull,
    rsiBear,
    emaDirBull,
    emaDirBear,
    bullFactors,
    bearFactors,
    volRatio,
    genuineBullMomentum,
    genuineBearMomentum,
    bullSetupReady: bullPullbackSetup || bullBreakoutSetup || bullTrendContSetup || bullObSetup,
    bearSetupReady: bearPullbackSetup || bearBreakoutSetup || bearTrendContSetup || bearObSetup,
    bullCandlePattern: bullPattern,
    bearCandlePattern: bearPattern,
    bestCandlePattern: candlePsych.best,
    fastCandleBuyReady,
    fastCandleSellReady,
    bullSweepReady,
    bearSweepReady,
    regSlopeAtr,
    fastSlopeAtr,
    fakeMomentumBlockReason
  };
}
function buildEntryReason(side, i, candles, core, _lux, nearOB, config, volRatio, candlePattern, spec, isSweepTurn = false) {
  const dec = spec.decimals;
  const dirWord = side === "BUY" ? "bullish" : "bearish";
  const k = (core.stochRsiK[i] ?? 50).toFixed(0);
  const d = (core.stochRsiD[i] ?? 50).toFixed(0);
  const parts = [];
  if (isSweepTurn) {
    parts.push(`Early 12-Bar Liquidity Sweep Reclaim (${dirWord} stop-hunt snapback)`);
  }
  if (candlePattern) {
    parts.push(`${candlePattern.name} (${candlePattern.category}: ${candlePattern.detail})`);
  }
  parts.push(
    `Verified ${dirWord} momentum (Vol ${volRatio.toFixed(1)}x med): EMA ${config.emaFast}/${config.emaMid}/${config.emaSlow}`,
    `Fast MACD (8,17,6) ${side === "BUY" ? "UP" : "DOWN"}`,
    `StochRSI (${k}/${d}) & RSI ${core.rsi[i].toFixed(0)}`,
    `Ark Algo${nearOB ? " + OB" : ""}`
  );
  return `${parts.join(" + ")} \xB7 VWAP ${core.vwap[i].toFixed(dec)} (Entry ${candles[i].close.toFixed(dec)}).`;
}
function buildOutcomeReason(params) {
  const {
    side,
    outcome,
    entryIndex,
    exitIndex,
    entry,
    stopLoss,
    tp1,
    tp2,
    pnlPoints,
    tp1Reached = false,
    exitReasonType,
    emaExitMinBars = 3,
    liveSpotPrice,
    candles,
    core,
    lux,
    spec
  } = params;
  const dec = spec.decimals;
  const isBuy = side === "BUY";
  if (outcome === "ACTIVE") {
    const spot = liveSpotPrice ?? candles[candles.length - 1].close;
    const distToTp1 = Math.max(0, isBuy ? tp1 - spot : spot - tp1);
    const distToTp2 = Math.max(0, isBuy ? tp2 - spot : spot - tp2);
    const distToSl = Math.max(0, isBuy ? spot - stopLoss : stopLoss - spot);
    if (tp1Reached) {
      return `TP1 hit & profit lock armed (${formatPairMove(pnlPoints, spec)} live): ${formatPairMove(distToTp2, spec, false)} to Full TP (${tp2.toFixed(dec)}).`;
    }
    return `Live trade active (${formatPairMove(pnlPoints, spec)}): ${formatPairMove(distToTp1, spec, false)} to TP1 (${tp1.toFixed(dec)}), ${formatPairMove(distToSl, spec, false)} above SL.`;
  }
  const exIdx = exitIndex ?? candles.length - 1;
  const exBar = candles[exIdx];
  const barsHeld = Math.max(1, exIdx - entryIndex);
  const hadMatchingBos = lux.structures.some(
    (s) => s.toIndex > entryIndex && s.toIndex <= exIdx && (isBuy && s.direction === "bullish" || !isBuy && s.direction === "bearish")
  );
  const hadOppositeStructure = lux.structures.some(
    (s) => s.toIndex > entryIndex && s.toIndex <= exIdx && (isBuy && s.direction === "bearish" || !isBuy && s.direction === "bullish")
  );
  if (exitReasonType === "MANUAL_CLOSE") {
    return `Manual Close All (${formatPairMove(pnlPoints, spec)} in ${barsHeld} bars): Exited manually; scanner unlocked for next signal.`;
  }
  if (exitReasonType === "EMA_EXIT") {
    const crossWord = isBuy ? "EMA 9 crossed below EMA 21" : "EMA 9 crossed above EMA 21";
    return `EMA 9/21 EXIT (${formatPairMove(pnlPoints, spec)} in ${barsHeld} bars, min ${emaExitMinBars}B): ${crossWord} on close; trade exited early.`;
  }
  if (exitReasonType === "BE_EXIT") {
    return `BE EXIT (${formatPairMove(pnlPoints, spec)} in ${barsHeld} bars): Forward-only Breakeven Trail Lock protected profit after Gold reversal.`;
  }
  if (outcome === "WIN_TP2" || outcome === "WIN_TP3") {
    return `Full TP hit at ${tp2.toFixed(dec)} (${formatPairMove(pnlPoints, spec)} in ${barsHeld} bars): Fast MACD & ${hadMatchingBos ? "Ark Algo BOS impulse" : "EMA 9/21 expansion"} drove ${spec.label} through TP1 to Full TP.`;
  }
  if (outcome === "WIN_TP1") {
    return `TP1 secured at ${tp1.toFixed(dec)} (${formatPairMove(pnlPoints, spec)} in ${barsHeld} bars): Hit TP1 & locked profit above entry (${entry.toFixed(
      dec
    )}); saved capital when price retraced.`;
  }
  const slReasons = [];
  const isWickSweep = isBuy ? exBar.low <= stopLoss && exBar.close > stopLoss : exBar.high >= stopLoss && exBar.close < stopLoss;
  if (isWickSweep) {
    slReasons.push("sharp stop-hunt wick swept SL before snapping back");
  }
  if (hadOppositeStructure) {
    slReasons.push(
      isBuy ? "bearish Ark Algo CHoCH/BOS shift reversed direction" : "bullish Ark Algo CHoCH/BOS shift reversed direction"
    );
  }
  const fastMacdFlipped = isBuy ? core.macdHist[exIdx] < 0 : core.macdHist[exIdx] > 0;
  if (fastMacdFlipped) {
    slReasons.push("Fast MACD (8,17,6) histogram flipped against entry before TP1");
  }
  if (slReasons.length === 0) {
    slReasons.push(
      isBuy ? "sudden sell candle broke EMA 9/21 & SL before TP1" : "sudden buy spike broke EMA 9/21 & SL before TP1"
    );
  }
  return `SL hit at ${stopLoss.toFixed(dec)} (${formatPairMove(pnlPoints, spec)} in ${barsHeld} bars): ${slReasons.slice(0, 2).join("; ")}.`;
}
function generateSignalsAndBacktest(candles, core, lux, config, livePrice, pair, manualRisk = DEFAULT_MANUAL_RISK_CONFIG, emaExitMinBars = 3, manualClosedById, timeframe, skipAnalysis = false) {
  const n = candles.length;
  const tfProfile = getBestTimeframeProfile(timeframe);
  const spec = inferPairSpecFromPrice(livePrice ?? candles[n - 1]?.close, pair);
  const safeManualRisk = sanitizeManualRiskConfig(manualRisk);
  const dec = spec.decimals;
  const signals = [];
  const closes = candles.map((c) => c.close);
  const ema9Exit = calcEMA(closes, 9);
  const ema21Exit = calcEMA(closes, 21);
  if (n < 40) {
    return {
      signals: [],
      stats: {
        totalClosed: 0,
        activeCount: 0,
        wins: 0,
        losses: 0,
        winRate: 0,
        profitFactor: 0,
        netPoints: 0,
        maxDrawdownPoints: 0,
        avgWinPoints: 0,
        avgLossPoints: 0,
        expectancyPoints: 0,
        tp1Hits: 0,
        tp2Hits: 0,
        tp3Hits: 0,
        equityCurve: [],
        sessionBreakdown: []
      },
      liveEvaluation: {
        directCall: "WAIT",
        bias: "NEUTRAL / WAIT",
        directSummary: `Loading live ${spec.label} candles to align EMA 9/21/55, VWAP, Fast MACD & StochRSI...`,
        score: 0,
        maxScore: 8,
        factors: []
      }
    };
  }
  let cooldownUntil = 35;
  let lastLossInfo = null;
  let lastGateBlockReason = null;
  const minScore = Math.max(1, Math.min(8, config.minConfluenceScore));
  for (let i = 35; i < n - 1; i++) {
    if (i < cooldownUntil) continue;
    const c = candles[i];
    const atr = Math.max(spec.minAtrFloor, core.atr[i]);
    const adx = core.adx[i] ?? 20;
    const isGoldEntry = spec.id === "XAUUSD";
    const effAdxFloor = Math.max(0, config.adxMinThreshold);
    if (adx < effAdxFloor) continue;
    const erLook = 14;
    let erPath = 0;
    let boxHigh = -Infinity;
    let boxLow = Infinity;
    for (let k = i - erLook + 1; k <= i; k++) {
      erPath += Math.abs(candles[k].close - candles[k - 1].close);
      if (candles[k].high > boxHigh) boxHigh = candles[k].high;
      if (candles[k].low < boxLow) boxLow = candles[k].low;
    }
    const erNet = Math.abs(c.close - candles[i - erLook].close);
    const efficiencyRatio = erPath > 0 ? erNet / erPath : 0;
    const boxRangeAtr = (boxHigh - boxLow) / atr;
    if (!isGoldEntry && efficiencyRatio < tfProfile.erThreshold && boxRangeAtr < tfProfile.boxRangeAtrFloor) {
      continue;
    }
    const ev = evaluateConfluenceAt(i, candles, core, lux, config, spec.id);
    const effMinVol = isGoldEntry ? Math.min(tfProfile.minVolRatio, 0.6) : tfProfile.minVolRatio;
    if (ev.volRatio < effMinVol) continue;
    const stochKAtBar = core.stochRsiK[i] ?? 50;
    const ribbonBullAtBar = core.emaFast[i] > core.emaMid[i] && core.emaMid[i] > core.emaSlow[i];
    const ribbonBearAtBar = core.emaFast[i] < core.emaMid[i] && core.emaMid[i] < core.emaSlow[i];
    const stochBuyOk = stochKAtBar <= 83 || ribbonBullAtBar && core.macdHist[i] > 0 && adx >= tfProfile.adxFloor;
    const stochSellOk = stochKAtBar >= 17 || ribbonBearAtBar && core.macdHist[i] < 0 && adx >= tfProfile.adxFloor;
    const macroBullAligned = tfProfile.strictEma55Trend ? c.close > core.emaSlow[i] && core.emaMid[i] >= core.emaSlow[i] * 0.9998 : c.close > core.emaSlow[i] || core.emaMid[i] > core.emaSlow[i];
    const macroBearAligned = tfProfile.strictEma55Trend ? c.close < core.emaSlow[i] && core.emaMid[i] <= core.emaSlow[i] * 1.0002 : c.close < core.emaSlow[i] || core.emaMid[i] < core.emaSlow[i];
    const regBullOk = ev.regSlopeAtr >= 0 || ev.fastSlopeAtr >= 0.08 && ev.regSlopeAtr >= -0.07;
    const regBearOk = ev.regSlopeAtr <= 0 || ev.fastSlopeAtr <= -0.08 && ev.regSlopeAtr <= 0.07;
    const earlyVwapBullOk = c.close >= core.vwap[i] || ev.nearBullOB || ribbonBullAtBar && ev.fastSlopeAtr >= 0.07;
    const earlyVwapBearOk = c.close <= core.vwap[i] || ev.nearBearOB || ribbonBearAtBar && ev.fastSlopeAtr <= -0.07;
    const canBuyStandard = regBullOk && ev.genuineBullMomentum && ev.bullSetupReady && ev.emaDirBull && ev.rsiBull && stochBuyOk && macroBullAligned && earlyVwapBullOk && ev.bullScore >= minScore && (!config.requireLuxConfirmation || ev.luxBull);
    const canBuyFastCandle = regBullOk && ev.fastCandleBuyReady && stochBuyOk && macroBullAligned && ev.bullScore >= minScore && (!config.requireLuxConfirmation || ev.luxBull);
    const canBuySweep = ev.bullSweepReady && ev.bullScore >= Math.max(1, minScore - 1) && ev.regSlopeAtr >= -0.16 && (!config.requireLuxConfirmation || ev.luxBull);
    const canSellStandard = regBearOk && ev.genuineBearMomentum && ev.bearSetupReady && ev.emaDirBear && ev.rsiBear && stochSellOk && macroBearAligned && earlyVwapBearOk && ev.bearScore >= minScore && (!config.requireLuxConfirmation || ev.luxBear);
    const canSellFastCandle = regBearOk && ev.fastCandleSellReady && stochSellOk && macroBearAligned && ev.bearScore >= minScore && (!config.requireLuxConfirmation || ev.luxBear);
    const canSellSweep = ev.bearSweepReady && ev.bearScore >= Math.max(1, minScore - 1) && ev.regSlopeAtr <= 0.16 && (!config.requireLuxConfirmation || ev.luxBear);
    const macdLineBar = core.macdLine[i] ?? 0;
    const macdSigBar = core.macdSignal[i] ?? 0;
    const macdHistBar = core.macdHist[i] ?? 0;
    const prevMacdHistBar = i > 0 ? core.macdHist[i - 1] ?? macdHistBar : macdHistBar;
    const strictMacdBuy = macdLineBar > macdSigBar && macdHistBar > 0 && macdHistBar >= prevMacdHistBar;
    const strictMacdSell = macdLineBar < macdSigBar && macdHistBar < 0 && macdHistBar <= prevMacdHistBar;
    const rsiBar = core.rsi[i] ?? 50;
    const bodyRatioBar = Math.abs(c.close - c.open) / Math.max(spec.minRangeFloor, c.high - c.low);
    const rangeAtrBar = (c.high - c.low) / atr;
    const canBuyGoldPro = isGoldEntry && macroBullAligned && c.close >= core.vwap[i] && ev.emaDirBull && rsiBar >= 40 && rsiBar <= 65 && rangeAtrBar <= 2.2 && bodyRatioBar >= 0.3 && ev.bullScore >= minScore && (!config.requireLuxConfirmation || ev.luxBull);
    const canSellGoldPro = isGoldEntry && macroBearAligned && c.close <= core.vwap[i] && ev.emaDirBear && rsiBar >= 35 && rsiBar <= 60 && rangeAtrBar <= 2.2 && bodyRatioBar >= 0.3 && ev.bearScore >= minScore && (!config.requireLuxConfirmation || ev.luxBear);
    const canBuy = strictMacdBuy && (canBuyGoldPro || canBuyStandard || canBuyFastCandle || canBuySweep);
    const canSell = strictMacdSell && (canSellGoldPro || canSellStandard || canSellFastCandle || canSellSweep);
    if (!strictMacdBuy && (canBuyStandard || canBuyFastCandle || canBuySweep) && i >= n - 4) {
      lastGateBlockReason = { idx: i, reason: "MACD BUY confirmation pending" };
    } else if (!strictMacdSell && (canSellStandard || canSellFastCandle || canSellSweep) && i >= n - 4) {
      lastGateBlockReason = { idx: i, reason: "MACD SELL confirmation pending" };
    }
    if (!canBuy && !canSell || canBuy && canSell) continue;
    const side = canBuy ? "BUY" : "SELL";
    if (lastLossInfo && lastLossInfo.side === side && i - lastLossInfo.exitIdx <= tfProfile.samePriceGuardBars && Math.abs(c.close - lastLossInfo.price) <= atr * tfProfile.samePriceGuardAtr) {
      continue;
    }
    const score = side === "BUY" ? ev.bullScore : ev.bearScore;
    const factors = side === "BUY" ? ev.bullFactors : ev.bearFactors;
    const luxConfirmed = side === "BUY" ? ev.luxBull : ev.luxBear;
    const nearOB = side === "BUY" ? ev.nearBullOB : ev.nearBearOB;
    const candlePattern = side === "BUY" ? ev.bullCandlePattern : ev.bearCandlePattern;
    const entry = roundForPair(c.close, spec);
    let riskPoints;
    let tp1DistTarget;
    let fullTpDistTarget;
    let tp3DistTarget;
    if (safeManualRisk.enabled) {
      riskPoints = usdTargetToPriceDistance(safeManualRisk.slUsd, spec, entry, DEFAULT_LOT_SIZE);
      tp1DistTarget = usdTargetToPriceDistance(safeManualRisk.tp1Usd, spec, entry, DEFAULT_LOT_SIZE);
      fullTpDistTarget = usdTargetToPriceDistance(safeManualRisk.fullTpUsd, spec, entry, DEFAULT_LOT_SIZE);
      tp3DistTarget = fullTpDistTarget;
    } else {
      const effSlMult = Math.max(0.1, config.slAtrMultiplier);
      riskPoints = roundForPair(Math.max(spec.minRiskFloor, atr * effSlMult), spec);
      tp1DistTarget = riskPoints * Math.max(0.1, config.tp1RR);
      fullTpDistTarget = riskPoints * Math.max(0.1, config.tp2RR);
      tp3DistTarget = riskPoints * Math.max(0.1, config.tp3RR || config.tp2RR);
    }
    const stopLoss = roundForPair(
      side === "BUY" ? entry - riskPoints : entry + riskPoints,
      spec
    );
    const tp1 = roundForPair(
      side === "BUY" ? entry + tp1DistTarget : entry - tp1DistTarget,
      spec
    );
    const tp2 = roundForPair(
      side === "BUY" ? entry + fullTpDistTarget : entry - fullTpDistTarget,
      spec
    );
    const tp3 = roundForPair(
      side === "BUY" ? entry + tp3DistTarget : entry - tp3DistTarget,
      spec
    );
    const preSignal = {
      id: `sig-${spec.id}-${c.time}-${side}`,
      engineMode: "ark",
      index: i,
      time: c.time,
      side,
      strength: score >= 7 || (candlePattern?.strength ?? 0) >= 3 ? "STRONG" : "CONFIRMED",
      entry,
      stopLoss,
      tp1,
      tp2,
      tp3,
      riskPoints,
      rrTarget: riskPoints > 0 ? Number((Math.abs(tp2 - entry) / riskPoints).toFixed(2)) : config.tp2RR,
      confluenceScore: score,
      maxScore: 8,
      luxConfirmed,
      candlePattern,
      session: getTradingSession(c.time),
      outcome: "ACTIVE",
      exitIndex: null,
      exitTime: null,
      exitPrice: null,
      pnlPoints: 0,
      entryReason: "",
      outcomeReason: "",
      factors
    };
    const isGoldPair = spec.id === "XAUUSD";
    const fakeFilterOn = config.fakeTradeFilterEnabled !== false;
    let preAnalysis = void 0;
    if (fakeFilterOn) {
      const filterRes = evaluateFakeTradeFilter({
        engineMode: "ark",
        signal: preSignal,
        candles,
        core,
        pair: spec.id,
        spread: spec.defaultSpread,
        emaExitMinBars,
        manualRisk: safeManualRisk,
        iterations: isGoldPair ? 1e4 : 5e3
      });
      preAnalysis = filterRes.analysis;
      if (!filterRes.passed) {
        lastGateBlockReason = {
          idx: i,
          reason: `Fake Trade Filter blocked (${filterRes.elapsedMs}ms): ${filterRes.reason ?? "High trap risk"}`
        };
        continue;
      }
    } else if (!skipAnalysis) {
      preAnalysis = analyzeSignal5000({
        signal: preSignal,
        candles,
        core,
        pair: spec.id,
        spread: spec.defaultSpread,
        emaExitMinBars,
        manualRisk: safeManualRisk,
        iterations: isGoldPair ? 1e4 : 5e3
      });
    }
    const isCryptoPair = spec.category === "Crypto";
    const candleRange = Math.max(spec.minRangeFloor, c.high - c.low);
    if (isCryptoPair && (ev.volRatio < 0.8 || candleRange > atr * 2.6)) {
      lastGateBlockReason = {
        idx: i,
        reason: ev.volRatio < 0.8 ? `Crypto Shield skipped: Low volume chop (${ev.volRatio.toFixed(2)}x)` : "Crypto Shield skipped: Exhaustion spike candle"
      };
      continue;
    }
    const cryptoFeeBufferDist = isCryptoPair ? usdTargetToPriceDistance(0.2, spec, entry, DEFAULT_LOT_SIZE) : 0;
    const sigId = preSignal.id;
    const manualClose = manualClosedById?.[sigId];
    const toMsVal = (t) => t < 1e12 ? t * 1e3 : t;
    let manualCloseBarIdx = null;
    if (manualClose) {
      const targetMs = toMsVal(manualClose.exitTime);
      manualCloseBarIdx = n - 1;
      for (let k = i; k < n; k++) {
        if (toMsVal(candles[k].time) >= targetMs) {
          manualCloseBarIdx = k;
          break;
        }
      }
    }
    let outcome = "ACTIVE";
    let exitReasonType = void 0;
    let exitIndex = null;
    let exitPrice = null;
    let pnlPoints = 0;
    let tp1Reached = false;
    let activeTrailStop = stopLoss;
    let trailStage = 0;
    let trailLabel = "Initial SL";
    let peakFavorable = entry;
    const tp1Dist = Math.abs(tp1 - entry);
    for (let j = i + 1; j < n; j++) {
      const bar = candles[j];
      if (manualClose && manualCloseBarIdx !== null && j >= manualCloseBarIdx) {
        const closePx = roundForPair(manualClose.exitPrice, spec);
        exitIndex = j;
        exitPrice = closePx;
        exitReasonType = "MANUAL_CLOSE";
        if (tp1Reached) {
          outcome = "WIN_TP1";
          pnlPoints = roundForPair(
            (side === "BUY" ? tp1 - entry : entry - tp1) * 0.85 + (side === "BUY" ? closePx - entry : entry - closePx) * 0.15,
            spec
          );
        } else {
          pnlPoints = roundForPair(side === "BUY" ? closePx - entry : entry - closePx, spec);
          outcome = pnlPoints >= 0 ? "WIN_TP1" : "LOSS";
        }
        break;
      }
      if (side === "BUY") {
        const hitTp2Now = bar.high >= tp2;
        const hitTp1Now = !tp1Reached && bar.high >= tp1;
        const hitStopNow = bar.low <= activeTrailStop;
        const tp2FirstOnSameBar = hitTp2Now && (!hitStopNow || tp1Reached && (Math.abs(tp2 - bar.open) <= Math.abs(bar.open - activeTrailStop) || bar.close >= bar.open) || !tp1Reached && Math.abs(tp2 - bar.open) <= Math.abs(bar.open - activeTrailStop));
        if (tp2FirstOnSameBar) {
          outcome = "WIN_TP2";
          exitReasonType = "TP2";
          exitIndex = j;
          exitPrice = tp2;
          pnlPoints = roundForPair(tp2 - entry, spec);
          break;
        }
        const tp1FirstOnSameBar = hitTp1Now && hitStopNow && (Math.abs(tp1 - bar.open) <= Math.abs(bar.open - activeTrailStop) || bar.close < bar.open && bar.open >= entry);
        if (hitStopNow && !tp1FirstOnSameBar) {
          exitIndex = j;
          exitPrice = activeTrailStop;
          if (tp1Reached) {
            outcome = "WIN_TP1";
            exitReasonType = "TP1";
            pnlPoints = roundForPair(
              Math.max(
                activeTrailStop - entry,
                (tp1 - entry) * 0.85 + (activeTrailStop - entry) * 0.15
              ),
              spec
            );
          } else if (spec.id === "XAUUSD" && trailStage >= 1 && activeTrailStop >= entry) {
            outcome = "WIN_TP1";
            exitReasonType = "BE_EXIT";
            pnlPoints = roundForPair(activeTrailStop - entry, spec);
          } else if (activeTrailStop > entry) {
            outcome = "WIN_TP1";
            exitReasonType = "TP1";
            pnlPoints = roundForPair(activeTrailStop - entry, spec);
          } else {
            outcome = "LOSS";
            exitReasonType = "SL";
            pnlPoints = roundForPair(activeTrailStop - entry, spec);
          }
          break;
        }
        if (bar.high > peakFavorable) peakFavorable = bar.high;
        if (bar.high >= tp1) {
          tp1Reached = true;
        }
        const trailed = evaluateSmartTrail({
          side,
          entry,
          stopLoss,
          tp1,
          tp2,
          currentTrailStop: activeTrailStop,
          currentStage: trailStage,
          currentLabel: trailLabel,
          favorablePrice: peakFavorable,
          tp1Reached,
          spec,
          isCrypto: isCryptoPair,
          feeBufferDist: cryptoFeeBufferDist
        });
        activeTrailStop = trailed.nextStop;
        trailStage = trailed.stage;
        trailLabel = trailed.label;
        if (tp1Reached && !tp1FirstOnSameBar && bar.low <= activeTrailStop) {
          outcome = "WIN_TP1";
          exitReasonType = "TP1";
          exitIndex = j;
          exitPrice = activeTrailStop;
          pnlPoints = roundForPair(
            Math.max(
              activeTrailStop - entry,
              (tp1 - entry) * 0.85 + (activeTrailStop - entry) * 0.15
            ),
            spec
          );
          break;
        }
      } else {
        const hitTp2Now = bar.low <= tp2;
        const hitTp1Now = !tp1Reached && bar.low <= tp1;
        const hitStopNow = bar.high >= activeTrailStop;
        const tp2FirstOnSameBar = hitTp2Now && (!hitStopNow || tp1Reached && (Math.abs(bar.open - tp2) <= Math.abs(activeTrailStop - bar.open) || bar.close <= bar.open) || !tp1Reached && Math.abs(bar.open - tp2) <= Math.abs(activeTrailStop - bar.open));
        if (tp2FirstOnSameBar) {
          outcome = "WIN_TP2";
          exitReasonType = "TP2";
          exitIndex = j;
          exitPrice = tp2;
          pnlPoints = roundForPair(entry - tp2, spec);
          break;
        }
        const tp1FirstOnSameBar = hitTp1Now && hitStopNow && (Math.abs(bar.open - tp1) <= Math.abs(activeTrailStop - bar.open) || bar.close > bar.open && bar.open <= entry);
        if (hitStopNow && !tp1FirstOnSameBar) {
          exitIndex = j;
          exitPrice = activeTrailStop;
          if (tp1Reached) {
            outcome = "WIN_TP1";
            exitReasonType = "TP1";
            pnlPoints = roundForPair(
              Math.max(
                entry - activeTrailStop,
                (entry - tp1) * 0.85 + (entry - activeTrailStop) * 0.15
              ),
              spec
            );
          } else if (spec.id === "XAUUSD" && trailStage >= 1 && activeTrailStop <= entry) {
            outcome = "WIN_TP1";
            exitReasonType = "BE_EXIT";
            pnlPoints = roundForPair(entry - activeTrailStop, spec);
          } else if (activeTrailStop < entry) {
            outcome = "WIN_TP1";
            exitReasonType = "TP1";
            pnlPoints = roundForPair(entry - activeTrailStop, spec);
          } else {
            outcome = "LOSS";
            exitReasonType = "SL";
            pnlPoints = roundForPair(entry - activeTrailStop, spec);
          }
          break;
        }
        if (bar.low < peakFavorable) peakFavorable = bar.low;
        if (bar.low <= tp1) {
          tp1Reached = true;
        }
        const trailed = evaluateSmartTrail({
          side,
          entry,
          stopLoss,
          tp1,
          tp2,
          currentTrailStop: activeTrailStop,
          currentStage: trailStage,
          currentLabel: trailLabel,
          favorablePrice: peakFavorable,
          tp1Reached,
          spec,
          isCrypto: isCryptoPair,
          feeBufferDist: cryptoFeeBufferDist
        });
        activeTrailStop = trailed.nextStop;
        trailStage = trailed.stage;
        trailLabel = trailed.label;
        if (tp1Reached && !tp1FirstOnSameBar && bar.high >= activeTrailStop) {
          outcome = "WIN_TP1";
          exitReasonType = "TP1";
          exitIndex = j;
          exitPrice = activeTrailStop;
          pnlPoints = roundForPair(
            Math.max(
              entry - activeTrailStop,
              (entry - tp1) * 0.85 + (entry - activeTrailStop) * 0.15
            ),
            spec
          );
          break;
        }
      }
      const effectiveEmaMinBars = emaExitMinBars;
      if (effectiveEmaMinBars > 0 && j < n - 1 && j - i >= effectiveEmaMinBars && j > 0 && Number.isFinite(ema9Exit[j - 1]) && Number.isFinite(ema21Exit[j - 1])) {
        const localAtrJ = Math.max(spec.minAtrFloor, core.atr[j] ?? atr);
        const emaGap = Math.abs(ema9Exit[j] - ema21Exit[j]);
        const meaningfulCross = emaGap >= localAtrJ * tfProfile.emaExitGapAtr;
        const crossedOpposite = side === "BUY" ? ema9Exit[j - 1] >= ema21Exit[j - 1] && ema9Exit[j] < ema21Exit[j] && bar.close < ema21Exit[j] && meaningfulCross : ema9Exit[j - 1] <= ema21Exit[j - 1] && ema9Exit[j] > ema21Exit[j] && bar.close > ema21Exit[j] && meaningfulCross;
        if (crossedOpposite) {
          exitIndex = j;
          exitPrice = roundForPair(bar.close, spec);
          exitReasonType = "EMA_EXIT";
          if (tp1Reached) {
            outcome = "WIN_TP1";
            pnlPoints = roundForPair(
              (side === "BUY" ? tp1 - entry : entry - tp1) * 0.85 + (side === "BUY" ? bar.close - entry : entry - bar.close) * 0.15,
              spec
            );
          } else {
            pnlPoints = roundForPair(
              side === "BUY" ? bar.close - entry : entry - bar.close,
              spec
            );
            outcome = pnlPoints >= 0 ? "WIN_TP1" : "LOSS";
          }
          break;
        }
      }
    }
    const liveSpotPrice = livePrice ?? candles[n - 1].close;
    if (outcome === "ACTIVE" && manualClose) {
      const closePx = roundForPair(manualClose.exitPrice, spec);
      exitIndex = Math.max(i, manualCloseBarIdx ?? n - 1);
      exitPrice = closePx;
      exitReasonType = "MANUAL_CLOSE";
      pnlPoints = roundForPair(side === "BUY" ? closePx - entry : entry - closePx, spec);
      outcome = pnlPoints >= 0 ? "WIN_TP1" : "LOSS";
    }
    if (outcome === "ACTIVE") {
      if (side === "BUY" && liveSpotPrice > peakFavorable || side === "SELL" && liveSpotPrice < peakFavorable) {
        peakFavorable = liveSpotPrice;
      }
      if (side === "BUY" && liveSpotPrice >= tp1 || side === "SELL" && liveSpotPrice <= tp1) {
        tp1Reached = true;
      }
      const liveTrailed = evaluateSmartTrail({
        side,
        entry,
        stopLoss,
        tp1,
        tp2,
        currentTrailStop: activeTrailStop,
        currentStage: trailStage,
        currentLabel: trailLabel,
        favorablePrice: peakFavorable,
        tp1Reached,
        spec,
        isCrypto: isCryptoPair,
        feeBufferDist: cryptoFeeBufferDist
      });
      activeTrailStop = liveTrailed.nextStop;
      trailStage = liveTrailed.stage;
      trailLabel = liveTrailed.label;
      const rawLivePnl = side === "BUY" ? liveSpotPrice - entry : entry - liveSpotPrice;
      const lockedProfitMin = tp1Reached ? tp1Dist * 0.55 : -Infinity;
      pnlPoints = roundForPair(Math.max(lockedProfitMin, rawLivePnl), spec);
    }
    const isSweepTurn = side === "BUY" && canBuySweep && !canBuyStandard && !canBuyFastCandle || side === "SELL" && canSellSweep && !canSellStandard && !canSellFastCandle;
    const entryReason = buildEntryReason(
      side,
      i,
      candles,
      core,
      lux,
      nearOB,
      config,
      ev.volRatio,
      candlePattern,
      spec,
      isSweepTurn
    );
    const outcomeReason = buildOutcomeReason({
      side,
      outcome,
      entryIndex: i,
      exitIndex,
      entry,
      stopLoss,
      tp1,
      tp2,
      pnlPoints,
      tp1Reached,
      exitReasonType,
      emaExitMinBars,
      liveSpotPrice,
      candles,
      core,
      lux,
      spec
    });
    signals.push({
      id: sigId,
      engineMode: "ark",
      index: i,
      time: c.time,
      side,
      strength: score >= 7 || (candlePattern?.strength ?? 0) >= 3 ? "STRONG" : "CONFIRMED",
      entry,
      stopLoss,
      tp1,
      tp2,
      tp3,
      riskPoints,
      rrTarget: riskPoints > 0 ? Number((Math.abs(tp2 - entry) / riskPoints).toFixed(2)) : config.tp2RR,
      confluenceScore: score,
      maxScore: 8,
      luxConfirmed,
      candlePattern,
      session: getTradingSession(c.time),
      outcome,
      exitReasonType,
      exitIndex,
      exitTime: exitIndex !== null ? candles[exitIndex].time : null,
      exitPrice,
      trailingSl: activeTrailStop,
      trailStage,
      trailLabel,
      pnlPoints,
      entryReason,
      outcomeReason,
      factors,
      analysis: preAnalysis
    });
    const isRealLoss = outcome === "LOSS" && exitReasonType !== "MANUAL_CLOSE";
    if (isRealLoss && exitIndex !== null) {
      lastLossInfo = { side, price: entry, exitIdx: exitIndex };
    } else if (outcome.startsWith("WIN")) {
      lastLossInfo = null;
    }
    const postExitGap = isRealLoss ? tfProfile.slCooldownBars + (isCryptoPair ? 2 : 0) : 1;
    cooldownUntil = exitIndex !== null ? Math.max(i + 2, exitIndex + postExitGap) : n;
  }
  const stats = summarizeBacktestStats(signals, candles, spec);
  const rawLiveEval = evaluateConfluenceAt(n - 1, candles, core, lux, config, spec.id);
  const liveEval = rawLiveEval.volRatio < 0.25 && n >= 3 ? evaluateConfluenceAt(n - 2, candles, core, lux, config, spec.id) : rawLiveEval;
  const latestActive = [...signals].reverse().find((s) => s.outcome === "ACTIVE");
  let directCall = "WAIT";
  let bias = "NEUTRAL / WAIT";
  let activeFactors = liveEval.bullFactors;
  let activeScore = liveEval.bullScore;
  let directSummary = "Waiting for EMA 9/21/55, VWAP, Fast MACD (8,17,6), StochRSI & Ark Algo to align in one direction.";
  if (latestActive) {
    directCall = latestActive.side;
    bias = latestActive.side === "BUY" ? "STRONG BUY" : "STRONG SELL";
    activeFactors = latestActive.side === "BUY" ? liveEval.bullFactors : liveEval.bearFactors;
    activeScore = latestActive.side === "BUY" ? liveEval.bullScore : liveEval.bearScore;
    directSummary = `Running ${latestActive.side} from ${latestActive.entry.toFixed(dec)} (${formatPairMove(
      latestActive.pnlPoints,
      spec
    )} live) \xB7 SL ${latestActive.stopLoss.toFixed(dec)} \xB7 TP1 ${latestActive.tp1.toFixed(dec)}.`;
  } else {
    activeFactors = liveEval.bullScore >= liveEval.bearScore ? liveEval.bullFactors : liveEval.bearFactors;
    activeScore = Math.max(liveEval.bullScore, liveEval.bearScore);
    const gateNote = lastGateBlockReason && lastGateBlockReason.idx >= n - 6 ? ` \xB7 ${lastGateBlockReason.reason}` : "";
    const guardReason = gateNote ? gateNote : liveEval.fakeMomentumBlockReason ? ` \xB7 Guard Blocked: ${liveEval.fakeMomentumBlockReason}` : cooldownUntil > n - 2 ? " \xB7 Post-Trade Cooldown Active" : "";
    directSummary = `WAIT (${activeScore}/8 aligned${guardReason}) \u2014 waiting for strict MACD + ${spec.id === "XAUUSD" ? "10,000-run Gold REAL" : "5,000-run SAFE"} setup.`;
  }
  return {
    signals,
    stats,
    liveEvaluation: {
      directCall,
      bias,
      directSummary,
      score: activeScore,
      maxScore: 8,
      factors: activeFactors
    }
  };
}
function summarizeBacktestStats(signals, candles, pair) {
  const spec = typeof pair === "object" && pair ? pair : inferPairSpecFromPrice(signals[0]?.entry ?? candles[candles.length - 1]?.close, pair);
  const closed = signals.filter((s) => s.outcome !== "ACTIVE");
  const winsList = closed.filter((s) => s.outcome !== "LOSS");
  const lossesList = closed.filter((s) => s.outcome === "LOSS");
  const grossProfit = winsList.reduce((acc, s) => acc + Math.max(0, s.pnlPoints), 0);
  const grossLoss = lossesList.reduce((acc, s) => acc + Math.abs(s.pnlPoints), 0);
  const netPoints = roundForPair(grossProfit - grossLoss, spec);
  const winRate = closed.length > 0 ? Number((winsList.length / closed.length * 100).toFixed(1)) : 0;
  const profitFactor = grossLoss > 0 ? Number((grossProfit / grossLoss).toFixed(2)) : grossProfit > 0 ? 9.99 : 0;
  let equity = 0;
  let peak = 0;
  let maxDd = 0;
  const equityCurve = candles.length > 0 ? [{ index: 0, time: candles[0].time, equity: 0 }] : [];
  for (const s of closed) {
    equity = roundForPair(equity + s.pnlPoints, spec);
    if (equity > peak) peak = equity;
    const dd = peak - equity;
    if (dd > maxDd) maxDd = dd;
    equityCurve.push({ index: s.exitIndex ?? s.index, time: s.time, equity });
  }
  const sessions = [
    "London",
    "New York",
    "Asian",
    "Off-Hours"
  ];
  const sessionBreakdown = sessions.map((session) => {
    const subset = closed.filter((s) => s.session === session);
    const w = subset.filter((s) => s.outcome !== "LOSS").length;
    const net = roundForPair(subset.reduce((acc, s) => acc + s.pnlPoints, 0), spec);
    return {
      session,
      trades: subset.length,
      wins: w,
      winRate: subset.length > 0 ? Number((w / subset.length * 100).toFixed(1)) : 0,
      netPoints: net
    };
  });
  return {
    totalClosed: closed.length,
    activeCount: signals.length - closed.length,
    wins: winsList.length,
    losses: lossesList.length,
    winRate,
    profitFactor,
    netPoints,
    maxDrawdownPoints: roundForPair(maxDd, spec),
    avgWinPoints: winsList.length > 0 ? roundForPair(grossProfit / winsList.length, spec) : 0,
    avgLossPoints: lossesList.length > 0 ? roundForPair(grossLoss / lossesList.length, spec) : 0,
    expectancyPoints: closed.length > 0 ? roundForPair(netPoints / closed.length, spec) : 0,
    tp1Hits: closed.filter((s) => s.outcome === "WIN_TP1").length,
    tp2Hits: closed.filter((s) => s.outcome === "WIN_TP2").length,
    tp3Hits: closed.filter((s) => s.outcome === "WIN_TP3").length,
    equityCurve,
    sessionBreakdown
  };
}

// src/engine/m1AmbZonaPivot.ts
var DEFAULT_M1_AMB_ZONA_CONFIG = {
  // GENERAL
  showOb: true,
  showDashboard: true,
  // STRATEGY FILTERS (V6.4)
  useEma9Mom: true,
  useEmaStruct: true,
  useVwapDi: true,
  useFastMacd: true,
  useRsiZone: true,
  useObFilter: false,
  // Screenshot: OFF
  minScore: 4,
  rsiBuyMin: 40,
  rsiBuyMax: 60,
  // Screenshot: 60.0
  // RANGE CLIMAX FILTER (V6.4) - BUY + SELL
  useVolClimaxBuy: true,
  useVolClimaxSell: true,
  volClimaxMult: 1.3,
  // Screenshot: 1.3
  rangeClimaxMult: 1.3,
  // Screenshot: 1.3
  climaxMinScoreNm: 2,
  rejectWickPct: 35,
  // SIGNAL
  sigMode: "EASY",
  // Screenshot: EASY
  useVolumeFilter: true,
  cooldownBars: 3,
  // Screenshot: 3
  // SL / TP & TRAILING BREAKEVEN
  slTrigger: "Wick",
  slMethod: "Manual Distance",
  slManual: 3.5,
  // Screenshot: 3.5
  slAtrLen: 14,
  slAtrMult: 1.5,
  slBufferMult: 0.2,
  tpMethod: "Manual Distance",
  tpRr: 1.5,
  tpManual: 20,
  // Screenshot: 20.0
  useBe: true,
  beTriggerUsd: 1.5,
  // 3-Stage Smart BE+: Stage 1 trigger ($1.50 -> +$0.35 lock)
  beTrailUsd: 1.25,
  // Stage 1 spread-safe trail distance behind peak
  // EMA EXIT
  useEmaExit: true,
  useEma9Exit: false,
  // Screenshot: OFF
  useEma3Exit: true,
  // Screenshot: ON
  emaExitMinBars: 5,
  // PNL / DASHBOARD
  dollarPer1: 1,
  tblPosIn: "Top Right",
  // FAKE TRADE FILTER & PRE-TRADE VERIFY (0-5000 ms)
  useFakeTradeFilter: true,
  preTradeVerifyMs: 1500
};
function calcEma(values, length) {
  const n = values.length;
  const out = new Array(n).fill(NaN);
  if (n === 0 || length < 1) return out;
  const k = 2 / (length + 1);
  let prev = values[0];
  out[0] = prev;
  for (let i = 1; i < n; i++) {
    const v = Number.isFinite(values[i]) ? values[i] : prev;
    prev = v * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}
function calcSma(values, length) {
  const n = values.length;
  const out = new Array(n).fill(NaN);
  if (n === 0 || length < 1) return out;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = Number.isFinite(values[i]) ? values[i] : 0;
    sum += v;
    if (i >= length) {
      const old = Number.isFinite(values[i - length]) ? values[i - length] : 0;
      sum -= old;
    }
    if (i >= length - 1) {
      out[i] = sum / length;
    }
  }
  return out;
}
function calcRma(values, length) {
  const n = values.length;
  const out = new Array(n).fill(NaN);
  if (n === 0 || length < 1) return out;
  const alpha = 1 / length;
  let sum = 0;
  let seeded = false;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const v = Number.isFinite(values[i]) ? values[i] : 0;
    if (!seeded) {
      sum += v;
      if (i === length - 1) {
        prev = sum / length;
        out[i] = prev;
        seeded = true;
      }
    } else {
      prev = alpha * v + (1 - alpha) * prev;
      out[i] = prev;
    }
  }
  return out;
}
function calcTrueRange(candles) {
  const n = candles.length;
  const tr = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const c = candles[i];
    if (i === 0) {
      tr[i] = c.high - c.low;
    } else {
      const pc = candles[i - 1].close;
      tr[i] = Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
    }
  }
  return tr;
}
function calcRsi(closes, length) {
  const n = closes.length;
  const gains = new Array(n).fill(0);
  const losses = new Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    const diff = closes[i] - closes[i - 1];
    gains[i] = diff > 0 ? diff : 0;
    losses[i] = diff < 0 ? -diff : 0;
  }
  const avgGain = calcRma(gains, length);
  const avgLoss = calcRma(losses, length);
  const out = new Array(n).fill(50);
  for (let i = 0; i < n; i++) {
    const g = avgGain[i];
    const l = avgLoss[i];
    if (!Number.isFinite(g) || !Number.isFinite(l)) continue;
    if (l === 0) out[i] = g === 0 ? 50 : 100;
    else out[i] = 100 - 100 / (1 + g / l);
  }
  return out;
}
function calcDmi(candles, length = 14) {
  const n = candles.length;
  const tr = calcTrueRange(candles);
  const plusDM = new Array(n).fill(0);
  const minusDM = new Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    const upMove = candles[i].high - candles[i - 1].high;
    const downMove = candles[i - 1].low - candles[i].low;
    plusDM[i] = upMove > downMove && upMove > 0 ? upMove : 0;
    minusDM[i] = downMove > upMove && downMove > 0 ? downMove : 0;
  }
  const trRma = calcRma(tr, length);
  const pRma = calcRma(plusDM, length);
  const mRma = calcRma(minusDM, length);
  const plusDI = new Array(n).fill(0);
  const minusDI = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const t = trRma[i];
    if (!Number.isFinite(t) || t <= 0) continue;
    plusDI[i] = Number.isFinite(pRma[i]) ? 100 * pRma[i] / t : 0;
    minusDI[i] = Number.isFinite(mRma[i]) ? 100 * mRma[i] / t : 0;
  }
  return { plusDI, minusDI };
}
function calcMfi(candles, length = 14) {
  const n = candles.length;
  const out = new Array(n).fill(NaN);
  if (n === 0) return out;
  const ohlc4 = candles.map((c) => (c.open + c.high + c.low + c.close) * 0.25);
  const pos = new Array(n).fill(0);
  const neg = new Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    const vol = Number.isFinite(candles[i].volume) ? Math.max(0, candles[i].volume) : 0;
    const mf = ohlc4[i] * vol;
    if (ohlc4[i] > ohlc4[i - 1]) pos[i] = mf;
    else if (ohlc4[i] < ohlc4[i - 1]) neg[i] = mf;
  }
  let pSum = 0;
  let nSum = 0;
  for (let i = 0; i < n; i++) {
    pSum += pos[i];
    nSum += neg[i];
    if (i >= length) {
      pSum -= pos[i - length];
      nSum -= neg[i - length];
    }
    if (i >= length) {
      if (pSum === 0 && nSum === 0) out[i] = NaN;
      else if (nSum === 0) out[i] = 100;
      else out[i] = 100 - 100 / (1 + pSum / nSum);
    }
  }
  return out;
}
function utcDayKey(ts) {
  const ms = ts < 1e11 ? ts * 1e3 : ts;
  return new Date(ms).toISOString().slice(0, 10);
}
function calcSessionVwap(candles) {
  const n = candles.length;
  const out = new Array(n).fill(NaN);
  let cumPV = 0;
  let cumV = 0;
  let lastDay = "";
  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const day = utcDayKey(c.time);
    if (day !== lastDay) {
      cumPV = 0;
      cumV = 0;
      lastDay = day;
    }
    const hlc3 = (c.high + c.low + c.close) / 3;
    const v = Number.isFinite(c.volume) && c.volume > 0 ? c.volume : 0;
    cumPV += hlc3 * v;
    cumV += v;
    out[i] = cumV > 0 ? cumPV / cumV : hlc3;
  }
  return out;
}
function ambZonaUsdScale(dollarPer1, spec, spotPrice) {
  const mult = Number.isFinite(dollarPer1) && dollarPer1 > 0 ? dollarPer1 : 1;
  return calculateUsdPerPriceMove(DEFAULT_LOT_SIZE, spec, spotPrice) * mult;
}
function fmtUsd(movePts, dollarPer1, spec, spotPrice) {
  const usd = movePts * ambZonaUsdScale(dollarPer1, spec, spotPrice);
  return `${usd >= 0 ? "+" : "-"}$${Math.abs(usd).toFixed(2)}`;
}
function computeM1AmbZonaPivot(candles, config = DEFAULT_M1_AMB_ZONA_CONFIG, livePrice = null, pair = "XAUUSD", _manualRisk, _emaExitMinBars, manualClosedMap, _timeframe = "5m") {
  const n = candles.length;
  const spec = getPairSpec(pair);
  const dec = spec.decimals;
  const mintick = Math.pow(10, -dec);
  const emptyStats = summarizeBacktestStats([], candles, spec);
  if (n < 30) {
    return {
      ema3: [],
      ema5: [],
      ema9: [],
      ema21: [],
      ema55: [],
      sessVwap: [],
      plusDI: [],
      minusDI: [],
      mfi: [],
      rsi: [],
      macdHist: [],
      macdLine: [],
      macdSignal: [],
      obBoxes: [],
      buyScore: [],
      sellScore: [],
      colorMa: [],
      colorMaDir: [],
      trendFollower: [],
      trendFollowerDir: [],
      trendCloud: [],
      scobBoxes: [],
      srZones: [],
      chartPivotSupport: null,
      chartPivotResistance: null,
      mtfPivotLevels: [],
      whiteEngulfingIndices: [],
      signals: [],
      stats: emptyStats,
      pendingRetest: null,
      climaxBuyCount: 0,
      climaxSellCount: 0,
      rejectBuyCount: 0,
      rejectSellCount: 0,
      beExitCount: 0,
      emaExitCount: 0,
      liveEvaluation: {
        directCall: "WAIT",
        bias: "NEUTRAL / WAIT",
        directSummary: "Waiting for enough candle history for AMB-2.0.",
        score: 0,
        maxScore: 5,
        factors: []
      }
    };
  }
  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => Number.isFinite(c.volume) ? Math.max(0, c.volume) : NaN);
  const ema3 = calcEma(closes, 3);
  const ema5 = calcEma(closes, 5);
  const ema9 = calcEma(closes, 9);
  const ema21 = calcEma(closes, 21);
  const ema55 = calcEma(closes, 55);
  const sessVwap = calcSessionVwap(candles);
  const { plusDI, minusDI } = calcDmi(candles, 14);
  const mfi = calcMfi(candles, 14);
  const rsi = calcRsi(closes, 14);
  const ema12 = calcEma(closes, 12);
  const ema26 = calcEma(closes, 26);
  const macdLine = closes.map((_, i) => ema12[i] - ema26[i]);
  const macdSignal = calcEma(macdLine, 9);
  const macdHist = macdLine.map((v, i) => v - macdSignal[i]);
  const tr = calcTrueRange(candles);
  const atr14 = calcRma(tr, 14);
  const atr50 = calcRma(tr, 50);
  const slAtrSeries = calcRma(tr, Math.max(1, config.slAtrLen));
  const volAvg = calcSma(volumes, 20);
  const useFakeFilter = config.useFakeTradeFilter !== false;
  const fakeFilterCore = useFakeFilter ? buildFakeFilterCoreAdapter({
    length: n,
    emaFast: ema9,
    emaMid: ema21,
    emaSlow: ema55,
    atr: atr14,
    adx: calcADX(candles, 14).adx,
    plusDI,
    minusDI,
    rsi,
    macdLine,
    macdSignal,
    macdHist,
    vwap: sessVwap
  }) : null;
  let lastFakeBlock = null;
  const effPressure = config.sigMode === "EASY" ? 55 : config.sigMode === "NORMAL" ? 65 : 75;
  const effBody = config.sigMode === "EASY" ? 45 : config.sigMode === "NORMAL" ? 55 : 65;
  const swingLen = 8;
  let demandTop = null;
  let demandBot = null;
  let supplyTop = null;
  let supplyBot = null;
  let activeDemandBox = null;
  let activeSupplyBox = null;
  const obBoxes = [];
  const buyScoreArr = new Array(n).fill(0);
  const sellScoreArr = new Array(n).fill(0);
  let activeTrade = null;
  let lastCloseBar = -1e5;
  let climaxBuyCount = 0;
  let climaxSellCount = 0;
  let rejectBuyCount = 0;
  let rejectSellCount = 0;
  let beExitCount = 0;
  let emaExitCount = 0;
  const signals = [];
  const finalizeSignal = (t, outcome, exitReasonType, exitIndex, exitPrice, pnlPts, reason) => {
    const entryBar = candles[t.entryBar];
    const side = t.dir === 1 ? "BUY" : "SELL";
    const midTp = roundForPair(t.entry + (t.tp - t.entry) * 0.5, spec);
    signals.push({
      id: t.sigId,
      engineMode: "amb_zona",
      index: t.entryBar,
      time: entryBar.time,
      side,
      strength: t.entryKind !== "NORMAL" || t.score >= 5 ? "STRONG" : "CONFIRMED",
      entry: t.entry,
      stopLoss: t.initialSl,
      tp1: t.tp,
      tp2: t.tp,
      tp3: midTp,
      riskPoints: t.risk,
      rrTarget: t.risk > 0 ? Number((Math.abs(t.tp - t.entry) / t.risk).toFixed(2)) : config.tpRr,
      confluenceScore: t.score,
      maxScore: 5,
      luxConfirmed: true,
      candlePattern: null,
      session: classifyCandleSession(entryBar.time),
      outcome,
      exitReasonType,
      exitIndex,
      exitTime: exitIndex !== null ? candles[exitIndex].time : null,
      exitPrice,
      trailingSl: t.sl,
      trailStage: t.trailStage,
      trailLabel: t.trailLabel,
      pnlPoints: roundForPair(pnlPts, spec),
      entryReason: `AMB-2.0 ${t.entryLabel} \xB7 RSI ${Math.round(t.rsiVal)} \xB7 MFI ${Math.round(
        t.mfiVal
      )} \xB7 VOL ${t.volRatio.toFixed(1)}x \xB7 RNG ${t.rangeRatio.toFixed(1)}x`,
      outcomeReason: reason,
      factors: t.factors,
      ...t.analysis ? { analysis: t.analysis } : {}
    });
  };
  let lastFactors = [];
  let lastBias = "NEUTRAL / WAIT";
  let lastDirectCall = "WAIT";
  let lastDirectSummary = "AMB-2.0 Scanner Active";
  let lastScore = 0;
  const isConfirmedBar = (idx) => idx < n - 1 || livePrice === null;
  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const prevEma9 = i > 0 ? ema9[i - 1] : ema9[i];
    const atrVal = Number.isFinite(atr14[i]) ? atr14[i] : c.high - c.low;
    const atr50Val = Number.isFinite(atr50[i]) ? atr50[i] : atrVal;
    const slAtrVal = (Number.isFinite(slAtrSeries[i]) ? slAtrSeries[i] : atrVal) * config.slAtrMult;
    if (i >= swingLen * 2 && isConfirmedBar(i)) {
      const p = i - swingLen;
      let isPivotHigh = true;
      let isPivotLow = true;
      const pHigh = candles[p].high;
      const pLow = candles[p].low;
      for (let j = p - swingLen; j <= i; j++) {
        if (j === p) continue;
        if (candles[j].high >= pHigh) isPivotHigh = false;
        if (candles[j].low <= pLow) isPivotLow = false;
        if (!isPivotHigh && !isPivotLow) break;
      }
      if (isPivotLow || isPivotHigh) {
        let volHigh20 = 0;
        for (let j = Math.max(0, i - 19); j <= i; j++) {
          const vv = Number.isFinite(candles[j].volume) ? candles[j].volume : 0;
          if (vv > volHigh20) volHigh20 = vv;
        }
        const pVol = Number.isFinite(candles[p].volume) ? candles[p].volume : 0;
        const pct = volHigh20 > 0 ? Math.min(100, Math.round(pVol / volHigh20 * 100)) : 0;
        const rating = pct >= 80 ? "STRONG" : pct >= 55 ? "MEDIUM" : "WEAK";
        if (isPivotLow) {
          demandTop = pLow;
          demandBot = pLow - atr50Val * 0.4;
          if (activeDemandBox) activeDemandBox.endIndex = i;
          activeDemandBox = {
            id: `dem-${p}`,
            kind: "demand",
            top: demandTop,
            bottom: demandBot,
            startIndex: p,
            endIndex: n - 1,
            volPct: pct,
            rating
          };
          obBoxes.push(activeDemandBox);
        }
        if (isPivotHigh) {
          supplyBot = pHigh;
          supplyTop = pHigh + atr50Val * 0.4;
          if (activeSupplyBox) activeSupplyBox.endIndex = i;
          activeSupplyBox = {
            id: `sup-${p}`,
            kind: "supply",
            top: supplyTop,
            bottom: supplyBot,
            startIndex: p,
            endIndex: n - 1,
            volPct: pct,
            rating
          };
          obBoxes.push(activeSupplyBox);
        }
      }
    }
    const distAtr = atrVal * 1.5;
    const nearDemand = demandTop !== null && demandBot !== null && c.low <= demandTop + distAtr && c.high >= demandBot - distAtr;
    const nearSupply = supplyTop !== null && supplyBot !== null && c.high >= supplyBot - distAtr && c.low <= supplyTop + distAtr;
    const obOkL = !config.useObFilter || nearDemand;
    const obOkS = !config.useObFilter || nearSupply;
    const momUp = c.close > ema9[i] && ema9[i] > prevEma9;
    const momDown = c.close < ema9[i] && ema9[i] < prevEma9;
    const structUp = ema9[i] > ema21[i] && ema21[i] > ema55[i];
    const structDown = ema9[i] < ema21[i] && ema21[i] < ema55[i];
    const mfiVal = mfi[i];
    const mfiNa = !Number.isFinite(mfiVal);
    const vwapOkL_raw = c.close > sessVwap[i] && plusDI[i] > minusDI[i] && (mfiNa || mfiVal > 50);
    const vwapOkS_raw = c.close < sessVwap[i] && minusDI[i] > plusDI[i] && (mfiNa || mfiVal < 50);
    const macdOkL2 = macdHist[i] > 0 && macdLine[i] > macdSignal[i];
    const macdOkS2 = macdHist[i] < 0 && macdLine[i] < macdSignal[i];
    const rsiVal = rsi[i];
    const rsiOkL_raw = rsiVal >= config.rsiBuyMin && rsiVal <= config.rsiBuyMax;
    const rsiOkS_raw = rsiVal >= 100 - config.rsiBuyMax && rsiVal <= 100 - config.rsiBuyMin;
    const momOkL = !config.useEma9Mom || momUp;
    const momOkS = !config.useEma9Mom || momDown;
    const structOkL = !config.useEmaStruct || structUp;
    const structOkS = !config.useEmaStruct || structDown;
    const vwapOkL = !config.useVwapDi || vwapOkL_raw;
    const vwapOkS = !config.useVwapDi || vwapOkS_raw;
    const fastMacdOkL = !config.useFastMacd || macdOkL2;
    const fastMacdOkS = !config.useFastMacd || macdOkS2;
    const rsiOkL = !config.useRsiZone || rsiOkL_raw;
    const rsiOkS = !config.useRsiZone || rsiOkS_raw;
    const buyScore = (momOkL ? 1 : 0) + (structOkL ? 1 : 0) + (vwapOkL ? 1 : 0) + (fastMacdOkL ? 1 : 0) + (rsiOkL ? 1 : 0);
    const sellScore = (momOkS ? 1 : 0) + (structOkS ? 1 : 0) + (vwapOkS ? 1 : 0) + (fastMacdOkS ? 1 : 0) + (rsiOkS ? 1 : 0);
    buyScoreArr[i] = buyScore;
    sellScoreArr[i] = sellScore;
    const rng = Math.max(c.high - c.low, mintick);
    const closePos = (c.close - c.low) / rng;
    const bodyPct = 100 * Math.abs(c.close - c.open) / rng;
    const isGreen = c.close >= c.open;
    const buyPct = isGreen ? Math.max(50, 100 * closePos) : Math.min(50, 100 * closePos);
    const sellPct = 100 - buyPct;
    const isStrongBull = c.close > c.open && bodyPct >= effBody && c.close > (c.high + c.low) * 0.5;
    const isStrongBear = c.close < c.open && bodyPct >= effBody && c.close < (c.high + c.low) * 0.5;
    const curVol = volumes[i];
    const curVolAvg = volAvg[i];
    const volOk = !config.useVolumeFilter || !Number.isFinite(curVol) || !Number.isFinite(curVolAvg) || curVol >= curVolAvg;
    const volRatio = Number.isFinite(curVol) && Number.isFinite(curVolAvg) && curVolAvg > 0 ? curVol / curVolAvg : 0;
    const rangeRatio = atrVal > 0 ? rng / atrVal : 0;
    const isBigMoveBuy = config.useVolClimaxBuy && (volRatio >= config.volClimaxMult || rangeRatio >= config.rangeClimaxMult);
    const isBigMoveSell = config.useVolClimaxSell && (volRatio >= config.volClimaxMult || rangeRatio >= config.rangeClimaxMult);
    const buyScoreNoMacd = (momOkL ? 1 : 0) + (structOkL ? 1 : 0) + (vwapOkL ? 1 : 0) + (rsiOkL ? 1 : 0);
    const sellScoreNoMacd = (momOkS ? 1 : 0) + (structOkS ? 1 : 0) + (vwapOkS ? 1 : 0) + (rsiOkS ? 1 : 0);
    const climaxBuy = isBigMoveBuy && isStrongBull && buyPct >= effPressure && buyScoreNoMacd >= config.climaxMinScoreNm;
    const climaxSell = isBigMoveSell && isStrongBear && sellPct >= effPressure && sellScoreNoMacd >= config.climaxMinScoreNm;
    const upperWickPct = rng > 0 ? (c.high - Math.max(c.open, c.close)) / rng * 100 : 0;
    const lowerWickPct = rng > 0 ? (Math.min(c.open, c.close) - c.low) / rng * 100 : 0;
    const rejectSell = nearSupply && isBigMoveSell && upperWickPct >= config.rejectWickPct && sellScoreNoMacd >= config.climaxMinScoreNm;
    const rejectBuy = nearDemand && isBigMoveBuy && lowerWickPct >= config.rejectWickPct && buyScoreNoMacd >= config.climaxMinScoreNm;
    const normalBuy = isStrongBull && buyPct >= effPressure && volOk && buyScore >= config.minScore && obOkL;
    const normalSell = isStrongBear && sellPct >= effPressure && volOk && sellScore >= config.minScore && obOkS;
    const rawBuy = normalBuy || climaxBuy && obOkL || rejectBuy && obOkL;
    const rawSell = normalSell || climaxSell && obOkS || rejectSell && obOkS;
    const ema3CrossDown = i > 0 && ema3[i - 1] >= ema5[i - 1] && ema3[i] < ema5[i];
    const ema3CrossUp = i > 0 && ema3[i - 1] <= ema5[i - 1] && ema3[i] > ema5[i];
    const ema9CrossDown = i > 0 && ema9[i - 1] >= ema21[i - 1] && ema9[i] < ema21[i];
    const ema9CrossUp = i > 0 && ema9[i - 1] <= ema21[i - 1] && ema9[i] > ema21[i];
    let closedThisBar = false;
    if (activeTrade && !activeTrade.done && i > activeTrade.entryBar) {
      const t = activeTrade;
      const manualRec = manualClosedMap?.[t.sigId];
      if (manualRec) {
        const closePx = roundForPair(manualRec.exitPrice, spec);
        const pnlPts = t.dir === 1 ? closePx - t.entry : t.entry - closePx;
        t.done = true;
        closedThisBar = true;
        lastCloseBar = i;
        finalizeSignal(
          t,
          pnlPts >= 0 ? "WIN_TP1" : "LOSS",
          "MANUAL_CLOSE",
          i,
          closePx,
          pnlPts,
          `Manual Close (${fmtUsd(pnlPts, config.dollarPer1, spec, t.entry)}) @ ${closePx.toFixed(dec)}`
        );
        activeTrade = null;
      } else {
        const slHit = t.dir === 1 ? config.slTrigger === "Wick" ? c.low <= t.sl : c.close < t.sl : config.slTrigger === "Wick" ? c.high >= t.sl : c.close > t.sl;
        const tpHit = t.dir === 1 ? config.slTrigger === "Wick" ? c.high >= t.tp : c.close >= t.tp : config.slTrigger === "Wick" ? c.low <= t.tp : c.close <= t.tp;
        const emaExitBull = config.useEma9Exit && ema9CrossDown || config.useEma3Exit && ema3CrossDown;
        const emaExitBear = config.useEma9Exit && ema9CrossUp || config.useEma3Exit && ema3CrossUp;
        const emaCrossExit = isConfirmedBar(i) && config.useEmaExit && i - t.entryBar >= config.emaExitMinBars && (t.dir === 1 && emaExitBull || t.dir === -1 && emaExitBear);
        if (slHit) {
          t.done = true;
          closedThisBar = true;
          lastCloseBar = i;
          const move = t.dir === 1 ? t.sl - t.entry : t.entry - t.sl;
          if (t.beDone) {
            beExitCount += 1;
            finalizeSignal(
              t,
              move >= 0 ? "WIN_TP1" : "LOSS",
              "BE_EXIT",
              i,
              roundForPair(t.sl, spec),
              move,
              `${t.trailLabel || "BE+ EXIT"} (${fmtUsd(move, config.dollarPer1, spec, t.entry)}) @ ${t.sl.toFixed(dec)}`
            );
          } else {
            finalizeSignal(
              t,
              "LOSS",
              "SL",
              i,
              roundForPair(t.sl, spec),
              move,
              `SL HIT (${fmtUsd(move, config.dollarPer1, spec, t.entry)}) @ ${t.sl.toFixed(dec)}`
            );
          }
          activeTrade = null;
        } else if (tpHit) {
          t.done = true;
          closedThisBar = true;
          lastCloseBar = i;
          const move = Math.abs(t.tp - t.entry);
          finalizeSignal(
            t,
            "WIN_TP2",
            "TP2",
            i,
            roundForPair(t.tp, spec),
            move,
            `FULL TP (${fmtUsd(move, config.dollarPer1, spec, t.entry)}) @ ${t.tp.toFixed(dec)}`
          );
          activeTrade = null;
        } else if (emaCrossExit) {
          t.done = true;
          closedThisBar = true;
          lastCloseBar = i;
          const move = t.dir === 1 ? c.close - t.entry : t.entry - c.close;
          const win = move * ambZonaUsdScale(config.dollarPer1, spec, t.entry) > 0;
          emaExitCount += 1;
          finalizeSignal(
            t,
            win ? "WIN_TP1" : "LOSS",
            "EMA_EXIT",
            i,
            roundForPair(c.close, spec),
            move,
            `EMA EXIT ${win ? "\u2713" : "\u2717"} (${fmtUsd(move, config.dollarPer1, spec, t.entry)}) @ ${c.close.toFixed(
              dec
            )}`
          );
          activeTrade = null;
        } else if (config.useBe) {
          t.bestPx = t.dir === 1 ? Math.max(t.bestPx, c.high) : Math.min(t.bestPx, c.low);
          const beRes = evaluateThreeStageBe({
            side: t.dir === 1 ? "BUY" : "SELL",
            entry: t.entry,
            initialSl: t.initialSl,
            currentSl: t.sl,
            currentStage: t.trailStage,
            currentLabel: t.trailLabel,
            bestPrice: t.bestPx,
            spec,
            triggerUsd: config.beTriggerUsd,
            trailUsd: config.beTrailUsd,
            lotSize: DEFAULT_LOT_SIZE
          });
          if (beRes.improved || beRes.stage > t.trailStage) {
            t.sl = beRes.nextStop;
            t.trailStage = beRes.stage;
            t.trailLabel = beRes.label;
            if (beRes.stage >= 1) t.beDone = true;
          }
        }
      }
    }
    const buildFactors = (dir) => [
      {
        id: "ema9_mom",
        label: "EMA 9 Momentum",
        passed: dir === 1 ? momOkL : momOkS,
        direction: momUp ? "bullish" : momDown ? "bearish" : "neutral",
        detail: momUp ? "UP" : momDown ? "DOWN" : "FLAT"
      },
      {
        id: "ema_struct",
        label: "EMA 9/21/55 Struct",
        passed: dir === 1 ? structOkL : structOkS,
        direction: structUp ? "bullish" : structDown ? "bearish" : "neutral",
        detail: structUp ? "9>21>55 BULL" : structDown ? "9<21<55 BEAR" : "MIXED"
      },
      {
        id: "vwap_di_mfi",
        label: "VWAP + DI / MFI",
        passed: dir === 1 ? vwapOkL : vwapOkS,
        direction: c.close > sessVwap[i] ? "bullish" : c.close < sessVwap[i] ? "bearish" : "neutral",
        detail: `${c.close > sessVwap[i] ? "ABOVE" : "BELOW"} \xB7 DI ${Math.round(
          plusDI[i]
        )}/${Math.round(minusDI[i])} \xB7 MFI ${Math.round(mfiNa ? 50 : mfiVal)}`
      },
      {
        id: "fast_macd",
        label: "Fast MACD (12,26,9)",
        passed: dir === 1 ? fastMacdOkL : fastMacdOkS,
        direction: macdOkL2 ? "bullish" : macdOkS2 ? "bearish" : "neutral",
        detail: macdOkL2 ? "BUY" : macdOkS2 ? "SELL" : "FLAT"
      },
      {
        id: "rsi_zone",
        label: "RSI Anti-Chase",
        passed: dir === 1 ? rsiOkL : rsiOkS,
        direction: rsiOkL ? "bullish" : rsiOkS ? "bearish" : "neutral",
        detail: `RSI ${Math.round(rsiVal)} (${config.rsiBuyMin}-${config.rsiBuyMax})`
      }
    ];
    if (isConfirmedBar(i)) {
      const cooldownOk = i - lastCloseBar > config.cooldownBars;
      if (!activeTrade && !closedThisBar && cooldownOk && (rawBuy || rawSell)) {
        const dir = rawBuy ? 1 : -1;
        const entryPx = roundForPair(c.close, spec);
        const buf = atrVal * config.slBufferMult;
        let slRaw;
        if (config.slMethod === "Manual Distance") {
          const slDist = usdTargetToPriceDistance(config.slManual, spec, entryPx, DEFAULT_LOT_SIZE);
          slRaw = dir === 1 ? entryPx - slDist : entryPx + slDist;
        } else if (config.slMethod === "ATR") {
          slRaw = dir === 1 ? entryPx - slAtrVal : entryPx + slAtrVal;
        } else {
          slRaw = dir === 1 ? c.low - buf : c.high + buf;
        }
        const risk = Math.max(mintick, Math.abs(entryPx - slRaw));
        const tpDist = config.tpMethod === "Manual Distance" ? usdTargetToPriceDistance(config.tpManual, spec, entryPx, DEFAULT_LOT_SIZE) : risk * config.tpRr;
        const tpRaw = dir === 1 ? entryPx + tpDist : entryPx - tpDist;
        const slPx = roundForPair(slRaw, spec);
        const tpPx = roundForPair(tpRaw, spec);
        let entryKind = "NORMAL";
        let entryLabel = `${dir === 1 ? "BUY" : "SELL"} SCORE ${dir === 1 ? buyScore : sellScore}/5`;
        if (dir === 1) {
          if (rejectBuy && !normalBuy) {
            entryKind = "REJECT";
            entryLabel = `BUY REJECT RANGE ${rangeRatio.toFixed(1)}x`;
            rejectBuyCount += 1;
          } else if (climaxBuy && !normalBuy) {
            entryKind = "CLIMAX";
            entryLabel = `BUY CLIMAX RANGE ${rangeRatio.toFixed(1)}x`;
            climaxBuyCount += 1;
          }
        } else {
          if (rejectSell && !normalSell) {
            entryKind = "REJECT";
            entryLabel = `SELL REJECT RANGE ${rangeRatio.toFixed(1)}x`;
            rejectSellCount += 1;
          } else if (climaxSell && !normalSell) {
            entryKind = "CLIMAX";
            entryLabel = `SELL CLIMAX RANGE ${rangeRatio.toFixed(1)}x`;
            climaxSellCount += 1;
          }
        }
        const sigId = `mv64-${dir === 1 ? "b" : "s"}-${c.time}`;
        const midTpCand = roundForPair(entryPx + (tpPx - entryPx) * 0.5, spec);
        let entryAnalysis = void 0;
        let blockedByFakeFilter = false;
        if (useFakeFilter && fakeFilterCore) {
          const isReversalCandidate = entryKind === "REJECT" || entryKind === "CLIMAX";
          const candSignal = {
            id: sigId,
            engineMode: "amb_zona",
            index: i,
            time: c.time,
            side: dir === 1 ? "BUY" : "SELL",
            strength: isReversalCandidate || (dir === 1 ? buyScore : sellScore) >= 5 ? "STRONG" : "CONFIRMED",
            entry: entryPx,
            stopLoss: slPx,
            tp1: tpPx,
            tp2: tpPx,
            tp3: midTpCand,
            riskPoints: risk,
            rrTarget: risk > 0 ? Number((Math.abs(tpPx - entryPx) / risk).toFixed(2)) : config.tpRr,
            confluenceScore: dir === 1 ? buyScore : sellScore,
            maxScore: 5,
            luxConfirmed: true,
            candlePattern: null,
            session: classifyCandleSession(c.time),
            outcome: "ACTIVE",
            exitIndex: null,
            exitTime: null,
            exitPrice: null,
            pnlPoints: 0,
            entryReason: "",
            outcomeReason: "",
            factors: buildFactors(dir)
          };
          const filterRes = evaluateFakeTradeFilter({
            engineMode: "amb_zona",
            signal: candSignal,
            candles,
            core: fakeFilterCore,
            pair: spec.id,
            spread: spec.defaultSpread,
            emaExitMinBars: config.useEmaExit ? config.emaExitMinBars : 0,
            iterations: spec.id === "XAUUSD" ? 1e4 : 5e3,
            allowReversalRejection: isReversalCandidate
          });
          entryAnalysis = filterRes.analysis;
          if (!filterRes.passed) {
            blockedByFakeFilter = true;
            lastFakeBlock = {
              idx: i,
              reason: `Fake Trade Filter blocked (${filterRes.elapsedMs}ms): ${filterRes.reason ?? "High trap risk"}`
            };
          }
        }
        if (!blockedByFakeFilter) {
          activeTrade = {
            sigId,
            entryBar: i,
            dir,
            entry: entryPx,
            initialSl: slPx,
            sl: slPx,
            tp: tpPx,
            risk,
            bestPx: entryPx,
            beDone: false,
            trailStage: 0,
            trailLabel: "Initial SL",
            entryKind,
            entryLabel,
            score: dir === 1 ? buyScore : sellScore,
            rsiVal,
            mfiVal: mfiNa ? 50 : mfiVal,
            volRatio,
            rangeRatio,
            factors: buildFactors(dir),
            analysis: entryAnalysis,
            done: false
          };
        }
      }
    }
    if (i === n - 1) {
      const domDir = buyScore >= sellScore ? 1 : -1;
      lastFactors = buildFactors(domDir);
      lastScore = Math.max(buyScore, sellScore);
      if (rawBuy || activeTrade && activeTrade.dir === 1) {
        lastDirectCall = "BUY";
        lastBias = buyScore >= 5 || climaxBuy || rejectBuy ? "STRONG BUY" : "BUY";
        lastDirectSummary = `AMB-2.0 BUY ${buyScore}/5 \xB7 RSI ${Math.round(
          rsiVal
        )} \xB7 RNG ${rangeRatio.toFixed(1)}x`;
      } else if (rawSell || activeTrade && activeTrade.dir === -1) {
        lastDirectCall = "SELL";
        lastBias = sellScore >= 5 || climaxSell || rejectSell ? "STRONG SELL" : "SELL";
        lastDirectSummary = `AMB-2.0 SELL ${sellScore}/5 \xB7 RSI ${Math.round(
          rsiVal
        )} \xB7 RNG ${rangeRatio.toFixed(1)}x`;
      } else {
        lastDirectCall = "WAIT";
        lastBias = "NEUTRAL / WAIT";
        const blockNote = lastFakeBlock && lastFakeBlock.idx >= n - 6 ? ` \xB7 ${lastFakeBlock.reason}` : "";
        lastDirectSummary = `BUY ${buyScore}/5 \xB7 SELL ${sellScore}/5 \xB7 Min ${config.minScore} \xB7 RNG ${rangeRatio.toFixed(
          1
        )}x${blockNote}`;
      }
    }
  }
  if (activeTrade && !activeTrade.done) {
    const liveSpot = livePrice ?? candles[n - 1].close;
    const livePnl = activeTrade.dir === 1 ? liveSpot - activeTrade.entry : activeTrade.entry - liveSpot;
    finalizeSignal(
      activeTrade,
      "ACTIVE",
      void 0,
      null,
      null,
      livePnl,
      `AMB-2.0 LIVE (${fmtUsd(livePnl, config.dollarPer1, spec, activeTrade.entry)}) \xB7 SL ${activeTrade.sl.toFixed(
        dec
      )} \xB7 TP ${activeTrade.tp.toFixed(dec)}`
    );
  }
  return {
    ema3,
    ema5,
    ema9,
    ema21,
    ema55,
    sessVwap,
    plusDI,
    minusDI,
    mfi,
    rsi,
    macdHist,
    macdLine,
    macdSignal,
    obBoxes: obBoxes.slice(-12),
    buyScore: buyScoreArr,
    sellScore: sellScoreArr,
    colorMa: [],
    colorMaDir: [],
    trendFollower: [],
    trendFollowerDir: [],
    trendCloud: [],
    scobBoxes: [],
    srZones: [],
    chartPivotSupport: null,
    chartPivotResistance: null,
    mtfPivotLevels: [],
    whiteEngulfingIndices: [],
    signals,
    stats: summarizeBacktestStats(signals, candles, spec),
    pendingRetest: null,
    climaxBuyCount,
    climaxSellCount,
    rejectBuyCount,
    rejectSellCount,
    beExitCount,
    emaExitCount,
    liveEvaluation: {
      directCall: lastDirectCall,
      bias: lastBias,
      directSummary: lastDirectSummary,
      score: lastScore,
      maxScore: 5,
      factors: lastFactors
    }
  };
}

// src/engine/ambiEngine.ts
var DEFAULT_AMBI_CONFIG = {
  // Single Candle Order Block (Pressure) Settings
  showPressure: true,
  mitigationStyle: "Wick",
  showLast: 6,
  volatilityFilter: true,
  bullishScobColor: "#00FF00",
  bearishScobColor: "#BD10E0",
  // Performance: History Limit
  useHistLimit: true,
  histDays: 10,
  // Special EMA (Color MA)
  showColorMa: true,
  lengthx: 200,
  angleX: 3,
  srcx: "close",
  matype: "EMA",
  lookbackw: 4,
  atrPeriodx: 10,
  // Buy / Sell Signal & Trend Features
  nbuysell: true,
  nsensitivity: 3,
  longTrendAverage: true,
  trendFollower: true,
  // Session Time Filter (v2.1)
  useSession: true,
  sessionStr: "0630-2200",
  sessTz: "Asia/Kolkata (IST)",
  // Support & Resistance (MAIN OB)
  showsr: true,
  swingLength: 8,
  boxWidth: 4,
  boxExtendOption: "Right",
  resTf: "",
  demandColor: "#00BCD4",
  supplyColor: "#B22833",
  // Volume Pressure Engine (v12)
  useVPSignal: true,
  sigMode: "NORMAL",
  useVolumeFilter: true,
  useMaxVol: true,
  useCustomVol: true,
  customMinVol: 257,
  customMaxVol: 1e4,
  minPressureIn: 60,
  strongBodyIn: 55,
  volSpikeMult: 1.2,
  volLookback: 20,
  maxVolMult: 2.5,
  useTrendFilter: true,
  // Retest & Rejection & Entry Lock & Stale Filter
  useRetest: true,
  retestMaxBars: 22,
  useZoneRetest: true,
  retestZoneMaxAtr: 5,
  useRetestReject: true,
  entryLockMode: "Signal Candle",
  useStaleFilter: true,
  staleMaxPct: 80,
  // MTF S&R Retest & Latest Pivot Blue Lines
  useMtfRetest: true,
  mtfTf1: "1",
  mtfTf2: "15",
  mtfTf3: "30",
  mtfSwingLen: 5,
  mtfTouchTolAtr: 0.3,
  showPivotLines: true,
  pivotLnWidth: 2,
  // Chart TF Pivot S/R Lines
  showSrLines: true,
  showSrLbl: true,
  resColor: "#EF4444",
  supColor: "#3B82F6",
  srWidth: 2,
  // MACD Filter (v2.3)
  useMacdFilter: true,
  macdMode: "Histogram",
  macdFast: 12,
  macdSlow: 26,
  macdSig: 9,
  useMacdRetest: true,
  // TP / SL Settings (Manual)
  slMethod: "Manual Distance",
  slManual: 3,
  slAtrLen: 14,
  slAtrMult: 1,
  tpMethod: "Manual Distance",
  tpRr: 2,
  tpManual: 7.5,
  slTrigger: "Wick",
  showHitLines: true,
  // SL Buffer (v2.3)
  useSlBuffer: true,
  slBufferLen: 14,
  slBufferMult: 0.2,
  // EMA 3/5 Exit & RSI Exit
  useEmaExit: true,
  useRsiExit: true,
  rsiLen: 14,
  rsiOB: 81,
  rsiOS: 18,
  // Reversal Exit Tuning (v1.9)
  revExitConfirm: 3,
  revExitMinBars: 5,
  // 3-Stage Smart BE+ (spread-safe: $1.50 -> +$0.35 lock, $3.00 -> 55%, $5.50+ -> 75%)
  useBreakEven: true,
  beTriggerUsd: 1.5,
  beTrailUsd: 1.25,
  // Stats Settings (Daily Reset & Dollar PnL)
  useDailyReset: true,
  resetTimezone: "Exchange",
  useDollarPnl: true,
  dollarPer1: 1,
  // Compact Table Settings
  tblPosIn: "Top Left",
  tblTxtSz: "Small",
  showChecklist: true,
  // TD Sequential Overlay
  showTdSequential: true
};
function toMs(t) {
  return t < 1e12 ? t * 1e3 : t;
}
function tfStringToMinutes(tfStr, fallback) {
  const clean = tfStr.trim().toUpperCase();
  if (!clean) return fallback;
  if (clean === "D" || clean === "1D") return 1440;
  if (clean === "W" || clean === "1W") return 10080;
  if (clean.endsWith("H")) {
    const h = Number(clean.slice(0, -1));
    return Number.isFinite(h) && h > 0 ? h * 60 : fallback;
  }
  if (clean.endsWith("M")) {
    const m = Number(clean.slice(0, -1));
    return Number.isFinite(m) && m > 0 ? m : fallback;
  }
  const n = Number(clean);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
function tfShortLabel(tfStr) {
  const clean = tfStr.trim().toUpperCase();
  if (clean === "D" || clean === "1D") return "D";
  if (clean === "W" || clean === "1W") return "W";
  const mins = tfStringToMinutes(clean, 15);
  if (mins >= 60 && mins % 60 === 0) return `${mins / 60}H`;
  return `${mins}m`;
}
function getTzOffsetMinutes(tzMode) {
  if (tzMode === "Asia/Kolkata (IST)" || tzMode === "UTC+5:30 (IST)") return 330;
  if (tzMode === "UTC") return 0;
  return -(/* @__PURE__ */ new Date()).getTimezoneOffset();
}
function getDateParts(ms, tzOffsetMin) {
  const d = new Date(ms + tzOffsetMin * 6e4);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    dow: d.getUTCDay(),
    // 0 Sun, 1 Mon
    hhmm: d.getUTCHours() * 100 + d.getUTCMinutes()
  };
}
var MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function isInSessionWindow(timestamp, windowStr, tz) {
  const parts = windowStr.trim().split("-");
  if (parts.length !== 2) return true;
  const startHHMM = Number(parts[0]);
  const endHHMM = Number(parts[1]);
  if (!Number.isFinite(startHHMM) || !Number.isFinite(endHHMM)) return true;
  const { hhmm } = getDateParts(toMs(timestamp), getTzOffsetMinutes(tz));
  if (startHHMM <= endHHMM) return hhmm >= startHHMM && hhmm <= endHHMM;
  return hhmm >= startHHMM || hhmm <= endHHMM;
}
function extractSourceSeries(candles, src) {
  switch (src) {
    case "open":
      return candles.map((c) => c.open);
    case "high":
      return candles.map((c) => c.high);
    case "low":
      return candles.map((c) => c.low);
    case "hl2":
      return candles.map((c) => (c.high + c.low) / 2);
    case "hlc3":
      return candles.map((c) => (c.high + c.low + c.close) / 3);
    case "close":
    default:
      return candles.map((c) => c.close);
  }
}
function calcEma2(values, period) {
  const n = values.length;
  const out = new Array(n);
  if (n === 0) return out;
  const len = Math.max(1, Math.round(period));
  const k = 2 / (len + 1);
  let ema = values[0];
  out[0] = ema;
  for (let i = 1; i < n; i++) {
    ema = (values[i] - ema) * k + ema;
    out[i] = ema;
  }
  return out;
}
function calcSma2(values, period) {
  const n = values.length;
  const out = new Array(n);
  const len = Math.max(1, Math.round(period));
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += values[i];
    if (i >= len) sum -= values[i - len];
    out[i] = sum / Math.min(i + 1, len);
  }
  return out;
}
function calcWma(values, period) {
  const n = values.length;
  const out = new Array(n);
  const len = Math.max(1, Math.round(period));
  for (let i = 0; i < n; i++) {
    const start = Math.max(0, i - len + 1);
    const count = i - start + 1;
    let wSum = 0;
    let wDen = 0;
    for (let k = 0; k < count; k++) {
      const w = k + 1;
      wSum += values[start + k] * w;
      wDen += w;
    }
    out[i] = wDen > 0 ? wSum / wDen : values[i];
  }
  return out;
}
function calcAtr(candles, period, minAtrFloor) {
  const n = candles.length;
  const tr = new Array(n);
  for (let i = 0; i < n; i++) {
    if (i === 0) {
      tr[i] = Math.max(minAtrFloor, candles[i].high - candles[i].low);
    } else {
      const prevClose = candles[i - 1].close;
      tr[i] = Math.max(
        minAtrFloor,
        candles[i].high - candles[i].low,
        Math.abs(candles[i].high - prevClose),
        Math.abs(candles[i].low - prevClose)
      );
    }
  }
  const out = new Array(n);
  const len = Math.max(1, Math.round(period));
  let rma = tr[0] ?? minAtrFloor;
  out[0] = rma;
  for (let i = 1; i < n; i++) {
    rma = (rma * (len - 1) + tr[i]) / len;
    out[i] = Math.max(minAtrFloor, rma);
  }
  return out;
}
function calcRollingHighest(values, period) {
  const n = values.length;
  const out = new Array(n);
  const len = Math.max(1, Math.round(period));
  for (let i = 0; i < n; i++) {
    let hi = -Infinity;
    const start = Math.max(0, i - len + 1);
    for (let k = start; k <= i; k++) {
      if (values[k] > hi) hi = values[k];
    }
    out[i] = Number.isFinite(hi) ? hi : 0;
  }
  return out;
}
function computeCausalMtfPivots(candles, tfMinutes, tfLabel, swingLen, externalMtfCandles) {
  const sourceCandles = externalMtfCandles && externalMtfCandles.length >= swingLen * 2 + 1 ? externalMtfCandles : candles;
  if (sourceCandles.length === 0) return [];
  const bucketMs = Math.max(1, tfMinutes) * 6e4;
  const htfBars = [];
  for (const c of sourceCandles) {
    const tMs = toMs(c.time);
    const bStart = Math.floor(tMs / bucketMs) * bucketMs;
    const prev = htfBars[htfBars.length - 1];
    if (!prev || prev.timeMs !== bStart) {
      htfBars.push({
        timeMs: bStart,
        closeTimeMs: bStart + bucketMs - 1,
        high: c.high,
        low: c.low
      });
    } else {
      if (c.high > prev.high) prev.high = c.high;
      if (c.low < prev.low) prev.low = c.low;
    }
  }
  const events = [];
  if (htfBars.length < swingLen * 2 + 1) return events;
  for (let p = swingLen; p < htfBars.length - swingLen; p++) {
    const confirmIdx = p + swingLen;
    const confirmTimeMs = htfBars[confirmIdx].closeTimeMs;
    let isPH = true;
    let isPL = true;
    const phVal = htfBars[p].high;
    const plVal = htfBars[p].low;
    for (let k = p - swingLen; k <= p + swingLen; k++) {
      if (k === p) continue;
      if (htfBars[k].high >= phVal) isPH = false;
      if (htfBars[k].low <= plVal) isPL = false;
      if (!isPH && !isPL) break;
    }
    if (isPH) {
      events.push({ confirmTimeMs, price: phVal, kind: "resistance", tfLabel });
    }
    if (isPL) {
      events.push({ confirmTimeMs, price: plVal, kind: "support", tfLabel });
    }
  }
  return events;
}
function emptyDashboard() {
  return {
    isPending: false,
    buyPct: 50,
    sellPct: 50,
    volNow: 0,
    volMin: 0,
    volMax: 0,
    bodyPct: 0,
    bodyOk: false,
    pressOk: false,
    effPressure: 55,
    volOk: false,
    trendOk: false,
    inSession: true,
    macdOk: false,
    macdTxt: "OFF",
    macdHist: 0,
    statusTxt: "LOADING...",
    statusKind: "ready",
    waitBarsDisp: 0,
    dayLabel: "",
    dayPnl: 0,
    dayTrades: 0,
    dayWins: 0,
    dayLosses: 0,
    dayBe: 0,
    dayWinPct: 0,
    weekPnl: 0,
    weekTrades: 0,
    weekWins: 0,
    weekLosses: 0,
    weekBe: 0,
    monthPnl: 0,
    monthTrades: 0,
    monthWins: 0,
    monthLosses: 0,
    monthBe: 0,
    totAllW: 0,
    totAllL: 0,
    totAllB: 0,
    totAllN: 0,
    totAllPct: 0,
    rsiExitCount: 0,
    emaExitCount: 0,
    barsLoaded: 0,
    daysCovered: 0
  };
}
function ambiUsdScale(cfg, spec, spotPrice) {
  const mult = Number.isFinite(cfg.dollarPer1) && cfg.dollarPer1 > 0 ? cfg.dollarPer1 : 1;
  return calculateUsdPerPriceMove(DEFAULT_LOT_SIZE, spec, spotPrice) * mult;
}
function fmtUsdOrPts(pnlPts, cfg, spec, spotPrice) {
  if (cfg.useDollarPnl) {
    const usd = pnlPts * ambiUsdScale(cfg, spec, spotPrice);
    return `${usd >= 0 ? "+" : "-"}$${Math.abs(usd).toFixed(2)}`;
  }
  return `${pnlPts >= 0 ? "+" : ""}${pnlPts.toFixed(spec.decimals)} pts`;
}
function computeAmbiEngine(candles, config = DEFAULT_AMBI_CONFIG, livePrice, pair, manualClosedById, mtfCandles, skipAnalysis = false) {
  const n = candles.length;
  const spec = inferPairSpecFromPrice(livePrice ?? candles[n - 1]?.close, pair);
  const dec = spec.decimals;
  if (n < 30) {
    return {
      colorMa: [],
      colorMaDir: [],
      trendFollower: [],
      trendFollowerDir: [],
      trendCloud: [],
      scobBoxes: [],
      srZones: [],
      chartPivotSupport: null,
      chartPivotResistance: null,
      mtfPivotLevels: [],
      whiteEngulfingIndices: [],
      tdMarkers: [],
      macdHist: [],
      macdLine: [],
      macdSignal: [],
      ema3: [],
      ema5: [],
      rsi: [],
      signals: [],
      stats: summarizeBacktestStats([], candles, spec),
      pendingRetest: null,
      cancelledEvents: [],
      dashboard: emptyDashboard(),
      liveEvaluation: {
        directCall: "WAIT",
        bias: "NEUTRAL / WAIT",
        directSummary: `Loading ${spec.label} candles for AMB...`,
        score: 0,
        maxScore: 6,
        factors: []
      }
    };
  }
  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);
  const highestVol20 = calcRollingHighest(volumes, 20);
  const atr14 = calcAtr(candles, 14, spec.minAtrFloor);
  const atrFilter = calcSma2(atr14, 200);
  const atr567 = calcAtr(candles, 50, spec.minAtrFloor);
  const slAtrSeries = calcAtr(candles, config.slAtrLen, spec.minAtrFloor).map(
    (v) => v * config.slAtrMult
  );
  const slBufferAtrSeries = calcAtr(candles, config.slBufferLen, spec.minAtrFloor).map(
    (v) => v * config.slBufferMult
  );
  const angleAtr = calcAtr(candles, config.atrPeriodx, spec.minAtrFloor);
  const latestMs = toMs(candles[n - 1].time);
  const histCutoffMs = config.useHistLimit ? latestMs - Math.max(1, config.histDays) * 864e5 : -Infinity;
  const maSrc = extractSourceSeries(candles, config.srcx);
  const colorMa = config.matype === "SMA" ? calcSma2(maSrc, config.lengthx) : calcEma2(maSrc, config.lengthx);
  const colorMaDir = new Array(n).fill("neutral");
  const lb = Math.max(1, Math.round(config.lookbackw));
  for (let i = 0; i < n; i++) {
    const prevIdx = Math.max(0, i - lb);
    const den = Math.max(spec.minAtrFloor, angleAtr[i]) * lb;
    const ang = 180 * Math.atan((colorMa[i] - colorMa[prevIdx]) / den);
    if (ang > config.angleX) colorMaDir[i] = "bull";
    else if (ang < -config.angleX) colorMaDir[i] = "bear";
    else colorMaDir[i] = "neutral";
  }
  const emaFastMacd = calcEma2(closes, Math.max(1, config.macdFast));
  const emaSlowMacd = calcEma2(closes, Math.max(2, config.macdSlow));
  const macdLine = closes.map((_, i) => emaFastMacd[i] - emaSlowMacd[i]);
  const macdSignal = calcEma2(macdLine, Math.max(1, config.macdSig));
  const macdHist = macdLine.map((v, i) => v - macdSignal[i]);
  const ema3 = calcEma2(closes, 3);
  const ema5 = calcEma2(closes, 5);
  const ema200 = calcEma2(closes, 200);
  const ema9Aux = calcEma2(closes, 9);
  const ema21Aux = calcEma2(closes, 21);
  const ema55Aux = calcEma2(closes, 55);
  const rsiExitSeries = calcRSI(closes, Math.max(1, Math.round(config.rsiLen)));
  const adxData = calcADX(candles, 14);
  const ambiCoreSeries = {
    emaFast: ema9Aux,
    emaMid: ema21Aux,
    emaSlow: ema55Aux,
    supertrend: ema21Aux,
    supertrendDir: closes.map((v, idx) => v >= ema21Aux[idx] ? 1 : -1),
    vwap: closes,
    utBotStop: ema21Aux,
    utBotDir: closes.map((v, idx) => v >= ema21Aux[idx] ? 1 : -1),
    atr: atr14,
    rsi: rsiExitSeries,
    stochRsiK: rsiExitSeries,
    stochRsiD: rsiExitSeries,
    macdLine,
    macdSignal,
    macdHist,
    adx: adxData.adx,
    plusDI: adxData.plusDI,
    minusDI: adxData.minusDI
  };
  const emaDownStreak = new Array(n).fill(9999);
  const emaUpStreak = new Array(n).fill(9999);
  let lastGe = -1;
  let lastLe = -1;
  for (let i = 0; i < n; i++) {
    if (ema3[i] >= ema5[i]) lastGe = i;
    if (ema3[i] <= ema5[i]) lastLe = i;
    emaDownStreak[i] = lastGe >= 0 ? i - lastGe : 9999;
    emaUpStreak[i] = lastLe >= 0 ? i - lastLe : 9999;
  }
  const absDiff = new Array(n).fill(0);
  for (let i = 1; i < n; i++) absDiff[i] = Math.abs(closes[i] - closes[i - 1]);
  const avrng = calcEma2(absDiff, 22);
  const smrng = calcEma2(avrng, 43).map((v) => v * 6);
  const trendFollower = new Array(n);
  const trendFollowerDir = new Array(n).fill(0);
  let rf = closes[0];
  let upCnt = 0;
  let dnCnt = 0;
  for (let i = 0; i < n; i++) {
    const src = closes[i];
    const r = smrng[i];
    const prevRf = rf;
    if (src > prevRf) rf = src - r < prevRf ? prevRf : src - r;
    else rf = src + r > prevRf ? prevRf : src + r;
    trendFollower[i] = rf;
    if (rf > prevRf) {
      upCnt += 1;
      dnCnt = 0;
    } else if (rf < prevRf) {
      dnCnt += 1;
      upCnt = 0;
    }
    trendFollowerDir[i] = upCnt > 0 ? 1 : dnCnt > 0 ? -1 : 0;
  }
  const trendCloud = config.longTrendAverage ? (() => {
    const len = Math.min(600, Math.max(20, Math.floor(n * 0.75)));
    const wHalf = calcWma(closes, Math.max(2, Math.floor(len / 2)));
    const wFull = calcWma(closes, len);
    const diff = wHalf.map((v, idx) => 2 * v - wFull[idx]);
    return calcWma(diff, Math.max(2, Math.floor(Math.sqrt(len))));
  })() : [];
  const whiteEngulfingIndices = [];
  const bullScobs = [];
  const bearScobs = [];
  const supplyBoxes = [];
  const demandBoxes = [];
  const srDemandSnap = new Array(n);
  const srSupplySnap = new Array(n);
  const swingLen = Math.max(2, Math.round(config.swingLength));
  let latestChartSupport = null;
  let latestChartResistance = null;
  const chartResAt = new Array(n).fill(null);
  const chartSupAt = new Array(n).fill(null);
  const tdMarkers = [];
  let tdUpRaw = 0;
  let tdDnRaw = 0;
  let lastTdUpReset = 0;
  let lastTdDnReset = 0;
  const hasScobOverlap = (arr, top, bottom) => arr.some(
    (b) => !b.mitigated && (top < b.top && top > b.bottom || bottom > b.bottom && bottom < b.top)
  );
  const hasObOverlap = (newPoi, arr, atrVal) => {
    const threshold = atrVal * 2;
    for (const z of arr) {
      if (z.broken) continue;
      const poi = (z.top + z.bottom) / 2;
      if (newPoi >= poi - threshold && newPoi <= poi + threshold) return false;
    }
    return true;
  };
  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const histOk = !config.useHistLimit || toMs(c.time) >= histCutoffMs;
    if (i >= 1) {
      const p = candles[i - 1];
      if (p.open > p.close && c.close > c.open && c.close >= p.open && p.close >= c.open && c.close - c.open > p.open - p.close) {
        whiteEngulfingIndices.push(i);
      }
    }
    if (i >= 4) {
      const prevTdUp = tdUpRaw;
      tdUpRaw = c.close > candles[i - 4].close ? prevTdUp + 1 : 0;
      if (tdUpRaw < prevTdUp) lastTdUpReset = tdUpRaw;
      const tdUp = tdUpRaw - lastTdUpReset;
      if (tdUp === 7 || tdUp === 8 || tdUp === 9) {
        tdMarkers.push({
          index: i,
          direction: "down",
          count: tdUp,
          label: tdUp === 9 ? "\u26D4" : String(tdUp)
        });
      }
      const prevTdDn = tdDnRaw;
      tdDnRaw = c.close < candles[i - 4].close ? prevTdDn + 1 : 0;
      if (tdDnRaw < prevTdDn) lastTdDnReset = tdDnRaw;
      const tdDn = tdDnRaw - lastTdDnReset;
      if (tdDn === 7 || tdDn === 8 || tdDn === 9) {
        tdMarkers.push({
          index: i,
          direction: "up",
          count: tdDn,
          label: tdDn === 9 ? "\u2705" : String(tdDn)
        });
      }
    }
    if (i >= 2 && histOk) {
      const c1 = candles[i - 1];
      const c2 = candles[i - 2];
      const detectBull = c2.open > c2.close && c1.close > c1.open && c.close > c.open && c1.low < c2.low && c.close > c1.high;
      const detectBear = c2.open < c2.close && c1.close < c1.open && c.close < c.open && c1.high > c2.high && c.close < c1.low;
      if (detectBear && !hasScobOverlap(bearScobs, c1.high, c1.low)) {
        if (!config.volatilityFilter || atr14[i] > atrFilter[i]) {
          bearScobs.push({
            id: `ambi_scob_bear_${i - 1}`,
            direction: "bearish",
            top: c1.high,
            bottom: c1.low,
            startIndex: i - 1,
            endIndex: n - 1,
            mitigated: false
          });
          const activeCount = bearScobs.filter((b) => !b.mitigated).length;
          if (activeCount > 20) {
            const firstAct = bearScobs.findIndex((b) => !b.mitigated);
            if (firstAct >= 0) bearScobs.splice(firstAct, 1);
          }
        }
      }
      if (detectBull && !hasScobOverlap(bullScobs, c1.high, c1.low)) {
        if (!config.volatilityFilter || atr14[i] > atrFilter[i]) {
          bullScobs.push({
            id: `ambi_scob_bull_${i - 1}`,
            direction: "bullish",
            top: c1.high,
            bottom: c1.low,
            startIndex: i - 1,
            endIndex: n - 1,
            mitigated: false
          });
          const activeCount = bullScobs.filter((b) => !b.mitigated).length;
          if (activeCount > 20) {
            const firstAct = bullScobs.findIndex((b) => !b.mitigated);
            if (firstAct >= 0) bullScobs.splice(firstAct, 1);
          }
        }
      }
    }
    const bullMitVal = config.mitigationStyle === "Close" ? c.close : c.low;
    for (let k = bullScobs.length - 1; k >= 0; k--) {
      const b = bullScobs[k];
      if (!b.mitigated && b.startIndex < i && b.bottom > bullMitVal) {
        b.mitigated = true;
        b.endIndex = i;
      }
    }
    const bearMitVal = config.mitigationStyle === "Close" ? c.close : c.high;
    for (let k = bearScobs.length - 1; k >= 0; k--) {
      const b = bearScobs[k];
      if (!b.mitigated && b.startIndex < i && b.top < bearMitVal) {
        b.mitigated = true;
        b.endIndex = i;
      }
    }
    if (i >= swingLen * 2) {
      const pIdx = i - swingLen;
      let isPH = true;
      let isPL = true;
      const ph = candles[pIdx].high;
      const pl = candles[pIdx].low;
      for (let k = pIdx - swingLen; k <= pIdx + swingLen; k++) {
        if (k === pIdx) continue;
        if (candles[k].high >= ph) isPH = false;
        if (candles[k].low <= pl) isPL = false;
        if (!isPH && !isPL) break;
      }
      const atrBuffer = atr567[i] * (config.boxWidth / 10);
      const swingVol = candles[pIdx].volume;
      const hv20 = highestVol20[i];
      const volPct = hv20 > 0 ? Math.min(Math.round(swingVol / hv20 * 100), 100) : 0;
      if (isPH) {
        latestChartResistance = { tfLabel: "Chart", kind: "resistance", price: ph, fromIndex: pIdx };
        if (histOk && config.showsr) {
          const boxTop = ph;
          const boxBottom = roundForPair(ph - atrBuffer, spec);
          const poi = (boxTop + boxBottom) / 2;
          if (hasObOverlap(poi, supplyBoxes, atr567[i])) {
            supplyBoxes.push({
              id: `ambi_sup_${pIdx}`,
              kind: "supply",
              top: boxTop,
              bottom: boxBottom,
              startIndex: pIdx,
              endIndex: n - 1,
              broken: false,
              volumePct: volPct
            });
            const act = supplyBoxes.filter((z) => !z.broken);
            if (act.length > 5) {
              const firstAct = supplyBoxes.findIndex((z) => !z.broken);
              if (firstAct >= 0) supplyBoxes.splice(firstAct, 1);
            }
          }
        }
      } else if (isPL) {
        latestChartSupport = { tfLabel: "Chart", kind: "support", price: pl, fromIndex: pIdx };
        if (histOk && config.showsr) {
          const boxBottom = pl;
          const boxTop = roundForPair(pl + atrBuffer, spec);
          const poi = (boxTop + boxBottom) / 2;
          if (hasObOverlap(poi, demandBoxes, atr567[i])) {
            demandBoxes.push({
              id: `ambi_dem_${pIdx}`,
              kind: "demand",
              top: boxTop,
              bottom: boxBottom,
              startIndex: pIdx,
              endIndex: n - 1,
              broken: false,
              volumePct: volPct
            });
            const act = demandBoxes.filter((z) => !z.broken);
            if (act.length > 5) {
              const firstAct = demandBoxes.findIndex((z) => !z.broken);
              if (firstAct >= 0) demandBoxes.splice(firstAct, 1);
            }
          }
        }
      }
    }
    for (const z of supplyBoxes) {
      if (!z.broken && z.startIndex + swingLen < i && c.close >= z.top) {
        z.broken = true;
        z.endIndex = i;
      }
    }
    for (const z of demandBoxes) {
      if (!z.broken && z.startIndex + swingLen < i && c.close <= z.bottom) {
        z.broken = true;
        z.endIndex = i;
      }
    }
    chartResAt[i] = latestChartResistance?.price ?? null;
    chartSupAt[i] = latestChartSupport?.price ?? null;
    srDemandSnap[i] = demandBoxes.filter((z) => !z.broken);
    srSupplySnap[i] = supplyBoxes.filter((z) => !z.broken);
  }
  const resolveMtfBars = (tfStr) => {
    if (!mtfCandles) return void 0;
    const raw = tfStr.trim();
    if (mtfCandles[raw]) return mtfCandles[raw];
    const mins = tfStringToMinutes(raw, 0);
    const key = mins === 1 ? "1m" : mins === 5 ? "5m" : mins === 15 ? "15m" : mins === 30 ? "30m" : mins === 60 ? "1h" : mins === 240 ? "4h" : mins === 1440 ? "1d" : raw;
    return mtfCandles[key];
  };
  const mtfLen = Math.max(2, Math.round(config.mtfSwingLen));
  const tf1Min = tfStringToMinutes(config.mtfTf1, 15);
  const tf2Min = tfStringToMinutes(config.mtfTf2, 60);
  const tf3Min = tfStringToMinutes(config.mtfTf3, 240);
  const mtf1 = computeCausalMtfPivots(
    candles,
    tf1Min,
    tfShortLabel(config.mtfTf1),
    mtfLen,
    resolveMtfBars(config.mtfTf1)
  );
  const mtf2 = computeCausalMtfPivots(
    candles,
    tf2Min,
    tfShortLabel(config.mtfTf2),
    mtfLen,
    resolveMtfBars(config.mtfTf2)
  );
  const mtf3 = computeCausalMtfPivots(
    candles,
    tf3Min,
    tfShortLabel(config.mtfTf3),
    mtfLen,
    resolveMtfBars(config.mtfTf3)
  );
  const getMtfLevelsAtTime = (barTimeMs) => {
    const supports = [];
    const resistances = [];
    for (const list of [mtf1, mtf2, mtf3]) {
      let lastS = null;
      let lastR = null;
      for (const ev of list) {
        if (ev.confirmTimeMs <= barTimeMs) {
          if (ev.kind === "support") lastS = ev.price;
          else lastR = ev.price;
        } else {
          break;
        }
      }
      if (lastS !== null) supports.push(lastS);
      if (lastR !== null) resistances.push(lastR);
    }
    return { supports, resistances };
  };
  const effPressure = config.sigMode === "EASY" ? 55 : config.sigMode === "NORMAL" ? 65 : 75;
  const effBody = config.sigMode === "EASY" ? 45 : config.sigMode === "NORMAL" ? 55 : 65;
  const effSpike = config.sigMode === "EASY" ? 1.2 : config.sigMode === "NORMAL" ? 1.5 : 2;
  const volSmaSeries = calcSma2(volumes, Math.max(1, Math.round(config.volLookback)));
  const posVols = volumes.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  const p95Vol = posVols.length > 0 ? posVols[Math.floor((posVols.length - 1) * 0.95)] : 0;
  const useRelativeVolFallback = config.useCustomVol && config.customMinVol > 0 && posVols.length > 0 && p95Vol < config.customMinVol;
  const evalBar = (i) => {
    const c = candles[i];
    const rng = Math.max(c.high - c.low, spec.minRangeFloor);
    const closePos = (c.close - c.low) / rng;
    const isGreen = c.close >= c.open;
    const buyPct = isGreen ? Math.max(50, 100 * closePos) : Math.min(50, 100 * closePos);
    const sellPct = 100 - buyPct;
    const bodyPct = 100 * Math.abs(c.close - c.open) / rng;
    const isStrongBull = c.close > c.open && bodyPct >= effBody && c.close > (c.high + c.low) / 2;
    const isStrongBear = c.close < c.open && bodyPct >= effBody && c.close < (c.high + c.low) / 2;
    const volAvg = volSmaSeries[i];
    const useCustomRange = config.useCustomVol && !useRelativeVolFallback;
    const volMin = useCustomRange ? config.customMinVol : useRelativeVolFallback ? volAvg * 0.5 : volAvg * effSpike;
    const volMax = useCustomRange ? config.customMaxVol : useRelativeVolFallback ? volAvg * 5 : volAvg * config.maxVolMult;
    const volSpike = !config.useVolumeFilter || posVols.length === 0 || c.volume > volMin && (!config.useMaxVol || c.volume <= volMax);
    const trendOkL = !config.useTrendFilter || c.close > ema200[i];
    const trendOkS = !config.useTrendFilter || c.close < ema200[i];
    const ml = macdLine[i];
    const ms = macdSignal[i];
    const mh = macdHist[i];
    const macdOkL = !config.useMacdFilter || (config.macdMode === "Histogram" ? mh > 0 : config.macdMode === "Line Cross" ? ml > ms : ml > 0);
    const macdOkS = !config.useMacdFilter || (config.macdMode === "Histogram" ? mh < 0 : config.macdMode === "Line Cross" ? ml < ms : ml < 0);
    const inSession = !config.useSession || isInSessionWindow(c.time, config.sessionStr, config.sessTz);
    const histOk = !config.useHistLimit || toMs(c.time) >= histCutoffMs;
    const rawBuy = config.useVPSignal && config.nbuysell && isStrongBull && buyPct >= effPressure && volSpike && trendOkL && macdOkL && inSession && histOk;
    const rawSell = config.useVPSignal && config.nbuysell && isStrongBear && sellPct >= effPressure && volSpike && trendOkS && macdOkS && inSession && histOk;
    return {
      buyPct,
      sellPct,
      bodyPct,
      volNow: c.volume,
      volAvg,
      volMin,
      volMax,
      volSpike,
      trendOkL,
      trendOkS,
      macdOkL,
      macdOkS,
      inSession,
      histOk,
      isStrongBull,
      isStrongBear,
      rawBuy,
      rawSell
    };
  };
  const calcLevels = (i, dir) => {
    const c = candles[i];
    const buf = config.useSlBuffer ? slBufferAtrSeries[i] : 0;
    let sl;
    if (config.slMethod === "Manual Distance") {
      const slDist = usdTargetToPriceDistance(config.slManual, spec, c.close, DEFAULT_LOT_SIZE);
      sl = dir === 1 ? c.close - slDist : c.close + slDist;
    } else if (config.slMethod === "ATR") {
      sl = dir === 1 ? c.close - slAtrSeries[i] : c.close + slAtrSeries[i];
    } else {
      sl = dir === 1 ? c.low - buf : c.high + buf;
    }
    const risk = Math.max(spec.minRangeFloor, Math.abs(c.close - sl));
    const tpDist = config.tpMethod === "RR Multiple" ? risk * config.tpRr : usdTargetToPriceDistance(config.tpManual, spec, c.close, DEFAULT_LOT_SIZE);
    const tp = dir === 1 ? c.close + tpDist : c.close - tpDist;
    return [roundForPair(sl, spec), roundForPair(tp, spec)];
  };
  const touchZoneBuy = (i, barLo, barHi, entryLvl, maxDist) => {
    for (const z of srDemandSnap[i] ?? []) {
      if (z.top <= entryLvl && entryLvl - z.top <= maxDist && barLo <= z.top && barHi >= z.bottom) {
        return true;
      }
    }
    return false;
  };
  const touchZoneSell = (i, barLo, barHi, entryLvl, maxDist) => {
    for (const z of srSupplySnap[i] ?? []) {
      if (z.bottom >= entryLvl && z.bottom - entryLvl <= maxDist && barHi >= z.bottom && barLo <= z.top) {
        return true;
      }
    }
    return false;
  };
  const touchLevelBuy = (barLo, barHi, lvl, tol, entryLvl, maxDist) => lvl !== null && lvl <= entryLvl && entryLvl - lvl <= maxDist && barLo <= lvl + tol && barHi >= lvl - tol;
  const touchLevelSell = (barLo, barHi, lvl, tol, entryLvl, maxDist) => lvl !== null && lvl >= entryLvl && lvl - entryLvl <= maxDist && barHi >= lvl - tol && barLo <= lvl + tol;
  const buildFactors = (i, side) => {
    const e = evalBar(i);
    const isBuy = side === "BUY";
    return [
      {
        id: "ambi_body",
        label: "1. Body Strong",
        passed: isBuy ? e.isStrongBull : e.isStrongBear,
        direction: isBuy ? "bullish" : "bearish",
        detail: `${Math.round(e.bodyPct)}% (need \u2265${effBody}%)`
      },
      {
        id: "ambi_pressure",
        label: "2. Pressure High",
        passed: isBuy ? e.buyPct >= effPressure : e.sellPct >= effPressure,
        direction: isBuy ? "bullish" : "bearish",
        detail: `${Math.round(isBuy ? e.buyPct : e.sellPct)}% (need \u2265${effPressure}%)`
      },
      {
        id: "ambi_vol",
        label: "3. Volume Range",
        passed: e.volSpike,
        direction: e.volSpike ? isBuy ? "bullish" : "bearish" : "neutral",
        detail: config.useVolumeFilter ? posVols.length === 0 ? "N/A" : `${e.volNow.toFixed(e.volMax < 20 ? 2 : 0)} (${e.volMin.toFixed(e.volMax < 20 ? 2 : 0)}-${e.volMax.toFixed(e.volMax < 20 ? 2 : 0)}${useRelativeVolFallback ? " auto" : ""})` : "OFF"
      },
      {
        id: "ambi_trend",
        label: "4. Trend OK (EMA 200)",
        passed: isBuy ? e.trendOkL : e.trendOkS,
        direction: candles[i].close >= ema200[i] ? "bullish" : "bearish",
        detail: ema200[i].toFixed(dec)
      },
      {
        id: "ambi_session",
        label: "5. Session",
        passed: e.inSession,
        direction: e.inSession ? "bullish" : "neutral",
        detail: config.useSession ? e.inSession ? `OPEN (${config.sessionStr})` : `CLOSED` : "24H"
      },
      {
        id: "ambi_macd",
        label: `6. MACD (${config.macdFast},${config.macdSlow},${config.macdSig})`,
        passed: isBuy ? e.macdOkL : e.macdOkS,
        direction: macdHist[i] >= 0 ? "bullish" : "bearish",
        detail: !config.useMacdFilter ? "OFF" : `${config.macdMode} \xB7 Hist ${macdHist[i] >= 0 ? "+" : ""}${macdHist[i].toFixed(Math.max(2, Math.min(5, dec)))}`
      }
    ];
  };
  const trades = [];
  const emittedSignals = [];
  const cancelledEvents = [];
  let pending = null;
  let dayPnl = 0;
  let dayTrades = 0;
  let dayWins = 0;
  let dayLosses = 0;
  let dayBe = 0;
  let weekPnl = 0;
  let weekTrades = 0;
  let weekWins = 0;
  let weekLosses = 0;
  let weekBe = 0;
  let monthPnl = 0;
  let monthTrades = 0;
  let monthWins = 0;
  let monthLosses = 0;
  let monthBe = 0;
  let totWin = 0;
  let totSl = 0;
  let totEmaW = 0;
  let totEmaL = 0;
  let totRsiW = 0;
  let totRsiL = 0;
  let totBe = 0;
  let rsiExitCount = 0;
  let emaExitCount = 0;
  const resetTzOff = getTzOffsetMinutes(config.resetTimezone);
  let prevDayKey = "";
  let prevIsMonday = false;
  let prevMonthKey = "";
  const hasActiveTrade = (barIdx) => trades.some((t) => !t.done && barIdx >= t.entryBar);
  const finalizeSignal = (t, outcome, exitReasonType, exitIndex, exitPrice, pnlPts, reason) => {
    const entryBar = candles[t.entryBar];
    const side = t.dir === 1 ? "BUY" : "SELL";
    const score = t.factors.filter((f) => f.passed).length;
    const midTp = roundForPair(t.entry + (t.tp - t.entry) * 0.5, spec);
    const sig = {
      id: t.sigId,
      engineMode: "ambi",
      index: t.entryBar,
      time: entryBar.time,
      side,
      strength: score >= 6 ? "STRONG" : "CONFIRMED",
      entry: t.entry,
      stopLoss: t.initialSl,
      tp1: t.tp,
      tp2: t.tp,
      tp3: midTp,
      riskPoints: t.risk,
      rrTarget: t.risk > 0 ? Number((Math.abs(t.tp - t.entry) / t.risk).toFixed(2)) : config.tpRr,
      confluenceScore: score,
      maxScore: 6,
      luxConfirmed: true,
      candlePattern: null,
      session: classifyCandleSession(entryBar.time),
      outcome,
      exitReasonType,
      exitIndex,
      exitTime: exitIndex !== null ? candles[exitIndex].time : null,
      exitPrice,
      trailingSl: t.sl,
      trailStage: t.trailStage,
      trailLabel: t.trailLabel,
      pnlPoints: roundForPair(pnlPts, spec),
      entryReason: `AMB ${side}${t.retestTag} \xB7 VP ${Math.round(t.vp)}% \xB7 SL ${t.initialSl.toFixed(dec)} \xB7 TP ${t.tp.toFixed(dec)}`,
      outcomeReason: reason,
      factors: t.factors
    };
    const isGoldPair = spec.id === "XAUUSD";
    if (!skipAnalysis) {
      sig.analysis = analyzeSignal5000({
        signal: sig,
        candles,
        core: ambiCoreSeries,
        pair: spec.id,
        spread: spec.defaultSpread,
        emaExitMinBars: config.useEmaExit ? config.revExitMinBars : 0,
        manualRisk: DEFAULT_MANUAL_RISK_CONFIG,
        iterations: isGoldPair ? 1e4 : 5e3
      });
    }
    emittedSignals.push(sig);
  };
  let chartBarMs = 6e4;
  if (n >= 2) {
    let minDiff = Infinity;
    for (let k = Math.max(1, n - 20); k < n; k++) {
      const diff = toMs(candles[k].time) - toMs(candles[k - 1].time);
      if (diff >= 6e4 && diff < minDiff) minDiff = diff;
    }
    if (Number.isFinite(minDiff)) chartBarMs = minDiff;
  }
  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const barMs = toMs(c.time);
    const barCloseMs = barMs + chartBarMs - 1;
    const barEval = evalBar(i);
    const isConfirmedBar = i < n - 1;
    const dp = getDateParts(barMs, resetTzOff);
    const dayKey = `${dp.year}-${dp.month}-${dp.day}`;
    const isMonday = dp.dow === 1;
    const monthKey = `${dp.year}-${dp.month}`;
    if (isConfirmedBar) {
      if (prevDayKey && dayKey !== prevDayKey && config.useDailyReset) {
        dayPnl = 0;
        dayTrades = 0;
        dayWins = 0;
        dayLosses = 0;
        dayBe = 0;
      }
      if (isMonday && !prevIsMonday) {
        weekPnl = 0;
        weekTrades = 0;
        weekWins = 0;
        weekLosses = 0;
        weekBe = 0;
      }
      if (prevMonthKey && monthKey !== prevMonthKey) {
        monthPnl = 0;
        monthTrades = 0;
        monthWins = 0;
        monthLosses = 0;
        monthBe = 0;
      }
      prevDayKey = dayKey;
      prevIsMonday = isMonday;
      prevMonthKey = monthKey;
    }
    if (i >= 25 && isConfirmedBar) {
      if (pending) {
        const isInvalid = pending.dir === 1 ? c.close < pending.pendingSL : c.close > pending.pendingSL;
        const isTimeout = i - pending.sigBarIndex >= config.retestMaxBars;
        const candleTouch = pending.dir === 1 ? c.low <= pending.sigLevel : c.high >= pending.sigLevel;
        const maxDist = atr567[i] * config.retestZoneMaxAtr;
        const zoneTouch = config.useZoneRetest && (pending.dir === 1 ? touchZoneBuy(i, c.low, c.high, pending.pendingEntry, maxDist) : touchZoneSell(i, c.low, c.high, pending.pendingEntry, maxDist));
        const mtfTol = atr567[i] * config.mtfTouchTolAtr;
        let levelTouch = false;
        if (config.useMtfRetest) {
          const pEntry = pending.pendingEntry;
          const { supports, resistances } = getMtfLevelsAtTime(barCloseMs);
          if (pending.dir === 1) {
            levelTouch = touchLevelBuy(c.low, c.high, chartSupAt[i], mtfTol, pEntry, maxDist) || supports.some((lv) => touchLevelBuy(c.low, c.high, lv, mtfTol, pEntry, maxDist));
          } else {
            levelTouch = touchLevelSell(c.low, c.high, chartResAt[i], mtfTol, pEntry, maxDist) || resistances.some((lv) => touchLevelSell(c.low, c.high, lv, mtfTol, pEntry, maxDist));
          }
        }
        const rejectOk = !config.useRetestReject || (pending.dir === 1 ? c.close > c.open : c.close < c.open);
        const touched = (candleTouch || zoneTouch || levelTouch) && rejectOk;
        const macdFail = config.useMacdFilter && config.useMacdRetest && touched && (pending.dir === 1 ? !barEval.macdOkL : !barEval.macdOkS);
        if (isInvalid || isTimeout) {
          cancelledEvents.push({
            index: i,
            side: pending.side,
            reason: isInvalid ? "Invalidated beyond SL" : "Retest timeout"
          });
          pending = null;
        } else if (touched && macdFail) {
          cancelledEvents.push({
            index: i,
            side: pending.side,
            reason: "CANCELLED - MACD FAIL"
          });
          pending = null;
        } else if (touched) {
          const confDir = pending.dir;
          let L_entry = pending.pendingEntry;
          let L_sl = pending.pendingSL;
          let L_tp = pending.pendingTP;
          const L_vp = pending.pendingVP;
          if (config.entryLockMode === "Retest Candle") {
            const [rSl, rTp] = calcLevels(i, confDir);
            L_entry = roundForPair(c.close, spec);
            L_sl = rSl;
            L_tp = rTp;
          }
          const refBase = pending.pendingEntry;
          const refTpDist = Math.abs(pending.pendingTP - refBase);
          let staleHit = false;
          if (config.useStaleFilter && refTpDist > 0) {
            const stalePct = confDir === 1 ? (c.close - refBase) / refTpDist * 100 : (refBase - c.close) / refTpDist * 100;
            if (stalePct >= config.staleMaxPct) staleHit = true;
          }
          if (staleHit) {
            cancelledEvents.push({
              index: i,
              side: pending.side,
              reason: `CANCELLED - STALE (\u2265${config.staleMaxPct}%)`
            });
            pending = null;
          } else {
            const side = confDir === 1 ? "BUY" : "SELL";
            const tag = ((zoneTouch || levelTouch) && !candleTouch ? " (S/R RETEST)" : "") + (config.entryLockMode === "Retest Candle" ? " (RETEST ENTRY)" : "");
            trades.push({
              dir: confDir,
              entry: L_entry,
              sl: L_sl,
              initialSl: L_sl,
              tp: L_tp,
              risk: roundForPair(Math.abs(L_entry - L_sl), spec),
              bestPx: L_entry,
              entryBar: i,
              done: false,
              beDone: false,
              trailStage: 0,
              trailLabel: "Initial SL",
              sigId: `ambi-${spec.id}-${c.time}-${side}`,
              retestTag: tag,
              vp: L_vp,
              factors: buildFactors(i, side)
            });
            if (trades.length > 100) trades.shift();
            pending = null;
          }
        }
      }
      if (!pending && !hasActiveTrade(i)) {
        if (barEval.rawBuy) {
          const [slL, tpL] = calcLevels(i, 1);
          if (config.useRetest) {
            pending = {
              dir: 1,
              side: "BUY",
              sigBarIndex: i,
              sigTime: c.time,
              sigLevel: c.low,
              sigHigh: c.high,
              sigLow: c.low,
              expiresAtIndex: i + config.retestMaxBars,
              pendingEntry: roundForPair(c.close, spec),
              pendingSL: slL,
              pendingTP: tpL,
              pendingVP: barEval.buyPct,
              pendingBodyPct: barEval.bodyPct,
              pendingVolOk: barEval.volSpike,
              pendingTrendOk: barEval.trendOkL,
              waitBars: 1
            };
          } else {
            const entry = roundForPair(c.close, spec);
            trades.push({
              dir: 1,
              entry,
              sl: slL,
              initialSl: slL,
              tp: tpL,
              risk: roundForPair(Math.abs(entry - slL), spec),
              bestPx: entry,
              entryBar: i,
              done: false,
              beDone: false,
              trailStage: 0,
              trailLabel: "Initial SL",
              sigId: `ambi-${spec.id}-${c.time}-BUY`,
              retestTag: " (DIRECT)",
              vp: barEval.buyPct,
              factors: buildFactors(i, "BUY")
            });
            if (trades.length > 100) trades.shift();
          }
        } else if (barEval.rawSell) {
          const [slS, tpS] = calcLevels(i, -1);
          if (config.useRetest) {
            pending = {
              dir: -1,
              side: "SELL",
              sigBarIndex: i,
              sigTime: c.time,
              sigLevel: c.high,
              sigHigh: c.high,
              sigLow: c.low,
              expiresAtIndex: i + config.retestMaxBars,
              pendingEntry: roundForPair(c.close, spec),
              pendingSL: slS,
              pendingTP: tpS,
              pendingVP: barEval.sellPct,
              pendingBodyPct: barEval.bodyPct,
              pendingVolOk: barEval.volSpike,
              pendingTrendOk: barEval.trendOkS,
              waitBars: 1
            };
          } else {
            const entry = roundForPair(c.close, spec);
            trades.push({
              dir: -1,
              entry,
              sl: slS,
              initialSl: slS,
              tp: tpS,
              risk: roundForPair(Math.abs(entry - slS), spec),
              bestPx: entry,
              entryBar: i,
              done: false,
              beDone: false,
              trailStage: 0,
              trailLabel: "Initial SL",
              sigId: `ambi-${spec.id}-${c.time}-SELL`,
              retestTag: " (DIRECT)",
              vp: barEval.sellPct,
              factors: buildFactors(i, "SELL")
            });
            if (trades.length > 100) trades.shift();
          }
        }
      }
    }
    if (pending) {
      pending.waitBars = Math.min(i - pending.sigBarIndex + 1, config.retestMaxBars);
    }
    for (const t of trades) {
      if (t.done || i <= t.entryBar) continue;
      const mc = manualClosedById?.[t.sigId];
      const tradeUsdScale = ambiUsdScale(config, spec, t.entry);
      if (mc && toMs(c.time) >= toMs(mc.exitTime)) {
        const closePx = roundForPair(mc.exitPrice, spec);
        const pnlPts = t.dir === 1 ? closePx - t.entry : t.entry - closePx;
        const pnlUsd = pnlPts * tradeUsdScale;
        t.done = true;
        dayPnl += pnlUsd;
        weekPnl += pnlUsd;
        monthPnl += pnlUsd;
        dayTrades += 1;
        weekTrades += 1;
        monthTrades += 1;
        if (pnlPts >= 0) {
          dayWins += 1;
          weekWins += 1;
          monthWins += 1;
          totWin += 1;
        } else {
          dayLosses += 1;
          weekLosses += 1;
          monthLosses += 1;
          totSl += 1;
        }
        finalizeSignal(
          t,
          pnlPts >= 0 ? "WIN_TP1" : "LOSS",
          "MANUAL_CLOSE",
          i,
          closePx,
          pnlPts,
          `Manual Close (${fmtUsdOrPts(pnlPts, config, spec, t.entry)})`
        );
        continue;
      }
      const slHit = t.dir === 1 ? config.slTrigger === "Wick" ? c.low <= t.sl : c.close <= t.sl : config.slTrigger === "Wick" ? c.high >= t.sl : c.close >= t.sl;
      const tpHit = t.dir === 1 ? c.high >= t.tp : c.low <= t.tp;
      const barsInTrade = i - t.entryBar;
      const canRevExit = isConfirmedBar && barsInTrade >= config.revExitMinBars;
      const rsiExit = config.useRsiExit && canRevExit && (rsiExitSeries[i] > config.rsiOB || rsiExitSeries[i] < config.rsiOS);
      const emaExit = config.useEmaExit && canRevExit && (t.dir === 1 && emaDownStreak[i] >= config.revExitConfirm && emaDownStreak[i] <= barsInTrade || t.dir === -1 && emaUpStreak[i] >= config.revExitConfirm && emaUpStreak[i] <= barsInTrade);
      if (slHit) {
        t.done = true;
        const pnlPts = t.dir === 1 ? t.sl - t.entry : t.entry - t.sl;
        const pnlUsd = pnlPts * tradeUsdScale;
        dayPnl += pnlUsd;
        weekPnl += pnlUsd;
        monthPnl += pnlUsd;
        dayTrades += 1;
        weekTrades += 1;
        monthTrades += 1;
        if (t.beDone) {
          dayBe += 1;
          weekBe += 1;
          monthBe += 1;
          totBe += 1;
          finalizeSignal(
            t,
            pnlPts >= 0 ? "WIN_TP1" : "LOSS",
            "BE_EXIT",
            i,
            roundForPair(t.sl, spec),
            pnlPts,
            `\u{1F512} BREAKEVEN EXIT (${fmtUsdOrPts(pnlPts, config, spec, t.entry)}) @ ${t.sl.toFixed(dec)}`
          );
        } else {
          dayLosses += 1;
          weekLosses += 1;
          monthLosses += 1;
          totSl += 1;
          finalizeSignal(
            t,
            "LOSS",
            "SL",
            i,
            roundForPair(t.sl, spec),
            pnlPts,
            `SL HIT (${fmtUsdOrPts(pnlPts, config, spec, t.entry)}) @ ${t.sl.toFixed(dec)}`
          );
        }
      } else if (tpHit) {
        t.done = true;
        const pnlPts = Math.abs(t.tp - t.entry);
        const pnlUsd = pnlPts * tradeUsdScale;
        dayPnl += pnlUsd;
        weekPnl += pnlUsd;
        monthPnl += pnlUsd;
        dayTrades += 1;
        weekTrades += 1;
        monthTrades += 1;
        dayWins += 1;
        weekWins += 1;
        monthWins += 1;
        totWin += 1;
        finalizeSignal(
          t,
          "WIN_TP2",
          "TP2",
          i,
          roundForPair(t.tp, spec),
          pnlPts,
          `FULL TP \u2713 (${fmtUsdOrPts(pnlPts, config, spec, t.entry)}) @ ${t.tp.toFixed(dec)}`
        );
      } else if (rsiExit) {
        t.done = true;
        const pnlPts = t.dir === 1 ? c.close - t.entry : t.entry - c.close;
        const pnlUsd = pnlPts * tradeUsdScale;
        const win = pnlUsd > 0;
        dayPnl += pnlUsd;
        weekPnl += pnlUsd;
        monthPnl += pnlUsd;
        dayTrades += 1;
        weekTrades += 1;
        monthTrades += 1;
        if (win) {
          dayWins += 1;
          weekWins += 1;
          monthWins += 1;
          totRsiW += 1;
        } else {
          dayLosses += 1;
          weekLosses += 1;
          monthLosses += 1;
          totRsiL += 1;
        }
        rsiExitCount += 1;
        finalizeSignal(
          t,
          win ? "WIN_TP1" : "LOSS",
          "RSI_EXIT",
          i,
          roundForPair(c.close, spec),
          pnlPts,
          `RSI EXIT ${win ? "\u2713" : "\u2717"} (${fmtUsdOrPts(pnlPts, config, spec, t.entry)}) \xB7 RSI ${Math.round(rsiExitSeries[i])}`
        );
      } else if (emaExit) {
        t.done = true;
        const pnlPts = t.dir === 1 ? c.close - t.entry : t.entry - c.close;
        const pnlUsd = pnlPts * tradeUsdScale;
        const win = pnlUsd > 0;
        dayPnl += pnlUsd;
        weekPnl += pnlUsd;
        monthPnl += pnlUsd;
        dayTrades += 1;
        weekTrades += 1;
        monthTrades += 1;
        if (win) {
          dayWins += 1;
          weekWins += 1;
          monthWins += 1;
          totEmaW += 1;
        } else {
          dayLosses += 1;
          weekLosses += 1;
          monthLosses += 1;
          totEmaL += 1;
        }
        emaExitCount += 1;
        finalizeSignal(
          t,
          win ? "WIN_TP1" : "LOSS",
          "EMA_EXIT",
          i,
          roundForPair(c.close, spec),
          pnlPts,
          `EMA 3/5 EXIT ${win ? "\u2713" : "\u2717"} (${fmtUsdOrPts(pnlPts, config, spec, t.entry)}) @ ${c.close.toFixed(dec)}`
        );
      }
      if (config.useBreakEven && !t.done) {
        t.bestPx = t.dir === 1 ? Math.max(t.bestPx, c.high) : Math.min(t.bestPx, c.low);
        const beRes = evaluateThreeStageBe({
          side: t.dir === 1 ? "BUY" : "SELL",
          entry: t.entry,
          initialSl: t.initialSl,
          currentSl: t.sl,
          currentStage: t.trailStage,
          currentLabel: t.trailLabel,
          bestPrice: t.bestPx,
          spec,
          triggerUsd: config.beTriggerUsd,
          trailUsd: config.beTrailUsd,
          lotSize: DEFAULT_LOT_SIZE
        });
        if (beRes.improved || beRes.stage > t.trailStage) {
          t.sl = beRes.nextStop;
          t.trailStage = beRes.stage;
          t.trailLabel = beRes.label;
          if (beRes.stage >= 1) t.beDone = true;
        }
      }
    }
  }
  const liveSpotPrice = livePrice ?? candles[n - 1].close;
  for (const t of trades) {
    if (!t.done) {
      const livePnl = t.dir === 1 ? liveSpotPrice - t.entry : t.entry - liveSpotPrice;
      finalizeSignal(
        t,
        "ACTIVE",
        void 0,
        null,
        null,
        livePnl,
        `AMB LIVE (${fmtUsdOrPts(livePnl, config, spec, t.entry)}) \xB7 SL ${t.sl.toFixed(dec)} \xB7 TP ${t.tp.toFixed(dec)}`
      );
    }
  }
  emittedSignals.sort((a, b) => a.index - b.index);
  const lastBarTimeMs = toMs(candles[n - 1].time) + chartBarMs - 1;
  const mtfPivotLevels = [];
  for (const [label, list] of [
    [tfShortLabel(config.mtfTf1), mtf1],
    [tfShortLabel(config.mtfTf2), mtf2],
    [tfShortLabel(config.mtfTf3), mtf3]
  ]) {
    let lastS = null;
    let lastR = null;
    for (const ev of list) {
      if (ev.confirmTimeMs <= lastBarTimeMs) {
        if (ev.kind === "support") lastS = ev;
        else lastR = ev;
      }
    }
    if (lastS) {
      const fromIdx = Math.max(0, candles.findIndex((c) => toMs(c.time) >= lastS.confirmTimeMs));
      mtfPivotLevels.push({ tfLabel: label, kind: "support", price: lastS.price, fromIndex: fromIdx });
    }
    if (lastR) {
      const fromIdx = Math.max(0, candles.findIndex((c) => toMs(c.time) >= lastR.confirmTimeMs));
      mtfPivotLevels.push({ tfLabel: label, kind: "resistance", price: lastR.price, fromIndex: fromIdx });
    }
  }
  const lastEval = evalBar(n - 1);
  const activeNow = hasActiveTrade(n - 1);
  const isPending = pending !== null;
  const dispBuyPct = pending ? pending.dir === 1 ? pending.pendingVP : 100 - pending.pendingVP : lastEval.buyPct;
  const dispSellPct = 100 - dispBuyPct;
  const dispBodyPct = pending ? pending.pendingBodyPct : lastEval.bodyPct;
  const dispBodyOk = pending ? true : lastEval.isStrongBull || lastEval.isStrongBear;
  const dispPressOk = pending ? true : lastEval.buyPct >= effPressure || lastEval.sellPct >= effPressure;
  const dispVolOk = pending ? pending.pendingVolOk : lastEval.volSpike;
  const dispTrendOk = pending ? pending.pendingTrendOk : lastEval.trendOkL || lastEval.trendOkS;
  const dispSessOk = isPending ? true : lastEval.inSession;
  const dispMacdOk = isPending ? true : lastEval.macdOkL || lastEval.macdOkS;
  const macdTxt = !config.useMacdFilter ? "OFF" : lastEval.macdOkL ? "BUY \u2713" : lastEval.macdOkS ? "SELL \u2713" : "\u2717 FAIL";
  const waitBarsDisp = pending ? pending.waitBars : 0;
  let statusTxt = "READY - NEW SIGNAL";
  let statusKind = "ready";
  if (!lastEval.inSession) {
    statusTxt = "SESSION BAND HAI";
    statusKind = "closed";
  } else if (isPending) {
    statusTxt = `WAIT RETEST ${waitBarsDisp}/${config.retestMaxBars}`;
    statusKind = "wait";
  } else if (activeNow) {
    statusTxt = "TRADE CHAL RAHA HAI";
    statusKind = "active";
  }
  const totAllW = totWin + totEmaW + totRsiW;
  const totAllL = totSl + totEmaL + totRsiL;
  const totAllB = totBe;
  const totAllN = totAllW + totAllL + totAllB;
  const totAllPct = totAllN > 0 ? 100 * totAllW / totAllN : 0;
  const dayWinPct = dayTrades > 0 ? 100 * dayWins / dayTrades : 0;
  const dpNow = getDateParts(lastBarTimeMs, resetTzOff);
  const dayLabel = `(${String(dpNow.day).padStart(2, "0")} ${MONTH_ABBR[dpNow.month]})`;
  const firstMs = toMs(candles[0].time);
  const daysCovered = Math.max(0, (lastBarTimeMs - firstMs) / 864e5);
  const dashboard = {
    isPending,
    buyPct: dispBuyPct,
    sellPct: dispSellPct,
    volNow: lastEval.volNow,
    volMin: lastEval.volMin,
    volMax: lastEval.volMax,
    bodyPct: dispBodyPct,
    bodyOk: dispBodyOk,
    pressOk: dispPressOk,
    effPressure,
    volOk: dispVolOk,
    trendOk: dispTrendOk,
    inSession: dispSessOk,
    macdOk: dispMacdOk,
    macdTxt,
    macdHist: macdHist[n - 1],
    statusTxt,
    statusKind,
    waitBarsDisp,
    dayLabel,
    dayPnl,
    dayTrades,
    dayWins,
    dayLosses,
    dayBe,
    dayWinPct,
    weekPnl,
    weekTrades,
    weekWins,
    weekLosses,
    weekBe,
    monthPnl,
    monthTrades,
    monthWins,
    monthLosses,
    monthBe,
    totAllW,
    totAllL,
    totAllB,
    totAllN,
    totAllPct,
    rsiExitCount,
    emaExitCount,
    barsLoaded: n,
    daysCovered
  };
  const stats = summarizeBacktestStats(emittedSignals, candles, spec);
  const latestActive = [...emittedSignals].reverse().find((s) => s.outcome === "ACTIVE");
  const liveSideHint = latestActive?.side ?? pending?.side ?? (lastEval.buyPct >= lastEval.sellPct ? "BUY" : "SELL");
  const liveFactors = buildFactors(n - 1, liveSideHint);
  const liveScore = liveFactors.filter((f) => f.passed).length;
  let directCall = "WAIT";
  let bias = "NEUTRAL / WAIT";
  let directSummary = "";
  if (latestActive) {
    directCall = latestActive.side;
    bias = latestActive.side === "BUY" ? "STRONG BUY" : "STRONG SELL";
    directSummary = `AMB ${latestActive.side} active @ ${latestActive.entry.toFixed(dec)} (${fmtUsdOrPts(
      latestActive.pnlPoints,
      config,
      spec,
      latestActive.entry
    )}) \xB7 SL ${(latestActive.trailingSl ?? latestActive.stopLoss).toFixed(dec)} \xB7 TP ${latestActive.tp1.toFixed(dec)}.`;
  } else if (pending) {
    directSummary = `AMB WAIT \xB7 ${pending.side} Retest (${pending.waitBars}/${config.retestMaxBars}) near ${pending.sigLevel.toFixed(dec)} \xB7 MACD ${macdTxt}.`;
  } else {
    directSummary = `AMB ${statusTxt} (${liveScore}/6) \xB7 VP ${Math.round(dispBuyPct)}%/${Math.round(dispSellPct)}% \xB7 MACD ${macdTxt}.`;
  }
  return {
    colorMa,
    colorMaDir,
    trendFollower,
    trendFollowerDir,
    trendCloud,
    scobBoxes: [
      ...bullScobs.filter((b) => !b.mitigated).slice(-config.showLast),
      ...bearScobs.filter((b) => !b.mitigated).slice(-config.showLast)
    ],
    srZones: [
      ...demandBoxes.filter((z) => !z.broken),
      ...supplyBoxes.filter((z) => !z.broken)
    ],
    chartPivotSupport: latestChartSupport,
    chartPivotResistance: latestChartResistance,
    mtfPivotLevels,
    whiteEngulfingIndices,
    tdMarkers: config.showTdSequential ? tdMarkers : [],
    macdHist,
    macdLine,
    macdSignal,
    ema3,
    ema5,
    rsi: rsiExitSeries,
    signals: emittedSignals,
    stats,
    pendingRetest: pending ? {
      side: pending.side,
      sigBarIndex: pending.sigBarIndex,
      sigTime: pending.sigTime,
      sigLevel: pending.sigLevel,
      sigHigh: pending.sigHigh,
      sigLow: pending.sigLow,
      expiresAtIndex: pending.expiresAtIndex,
      pendingEntry: pending.pendingEntry,
      pendingSL: pending.pendingSL,
      pendingTP: pending.pendingTP,
      pendingVP: pending.pendingVP,
      pendingBodyPct: pending.pendingBodyPct,
      pendingVolOk: pending.pendingVolOk,
      pendingTrendOk: pending.pendingTrendOk,
      waitBars: pending.waitBars
    } : null,
    cancelledEvents,
    dashboard,
    liveEvaluation: {
      directCall,
      bias,
      directSummary,
      score: liveScore,
      maxScore: 6,
      factors: liveFactors
    }
  };
}

// src/engine/serverAutoEngine.ts
var AMB_ZONA_CONFIG_VERSION = 5;
var AMBI_CONFIG_VERSION = 5;
var DEFAULT_CORE_CONFIG = CORE_PRESETS.gold_sniper.config;
function evaluateServerAutoStreams(input) {
  const { pair, candlesByTf, config } = input;
  const m1 = candlesByTf["1m"] ?? [];
  const m5 = candlesByTf["5m"] ?? [];
  const m15 = candlesByTf["15m"] ?? [];
  const emaExitMinBars = config?.emaExitMinBars === 0 ? 0 : config?.emaExitMinBars === 5 ? 5 : 3;
  const manualRisk = config?.manualRisk && typeof config.manualRisk === "object" ? sanitizeManualRiskConfig({ ...DEFAULT_MANUAL_RISK_CONFIG, ...config.manualRisk }) : DEFAULT_MANUAL_RISK_CONFIG;
  const coreConfig = config?.coreConfig && typeof config.coreConfig === "object" ? { ...DEFAULT_CORE_CONFIG, ...config.coreConfig } : DEFAULT_CORE_CONFIG;
  const luxConfig = config?.luxConfig && typeof config.luxConfig === "object" ? { ...DEFAULT_LUX_ALGO_CONFIG, ...config.luxConfig } : DEFAULT_LUX_ALGO_CONFIG;
  const ambZonaConfig = config?.ambZonaConfig && typeof config.ambZonaConfig === "object" && config.ambZonaConfigVersion === AMB_ZONA_CONFIG_VERSION ? { ...DEFAULT_M1_AMB_ZONA_CONFIG, ...config.ambZonaConfig } : DEFAULT_M1_AMB_ZONA_CONFIG;
  const ambiConfig = config?.ambiConfig && typeof config.ambiConfig === "object" && config.ambiConfigVersion === AMBI_CONFIG_VERSION ? { ...DEFAULT_AMBI_CONFIG, ...config.ambiConfig } : DEFAULT_AMBI_CONFIG;
  const mtfCandles = {};
  if (m1.length > 0) mtfCandles["1m"] = m1;
  if (m5.length > 0) mtfCandles["5m"] = m5;
  if (m15.length > 0) mtfCandles["15m"] = m15;
  if (candlesByTf["1h"] && candlesByTf["1h"].length > 0) mtfCandles["1h"] = candlesByTf["1h"];
  if (candlesByTf["4h"] && candlesByTf["4h"].length > 0) mtfCandles["4h"] = candlesByTf["4h"];
  const results = [];
  if (m5.length >= 40) {
    const ambiSigs = computeAmbiEngine(
      m5,
      ambiConfig,
      null,
      pair,
      void 0,
      mtfCandles,
      true
    ).signals;
    results.push({
      mode: "ambi",
      tf: "5m",
      engineTag: "AMB",
      barsCount: m5.length,
      signals: ambiSigs
    });
    const core5m = computeCoreIndicators(m5, coreConfig, "5m");
    const lux5m = computeLuxAlgoSuite(m5, luxConfig, pair);
    const ark5m = generateSignalsAndBacktest(
      m5,
      core5m,
      lux5m,
      coreConfig,
      null,
      pair,
      manualRisk,
      emaExitMinBars,
      void 0,
      "5m",
      true
    ).signals;
    results.push({
      mode: "ark",
      tf: "5m",
      engineTag: "ARK",
      barsCount: m5.length,
      signals: ark5m
    });
    const macdV64_5m = computeM1AmbZonaPivot(
      m5,
      ambZonaConfig,
      null,
      pair,
      manualRisk,
      emaExitMinBars,
      void 0,
      "5m"
    ).signals;
    results.push({
      mode: "amb_zona",
      tf: "5m",
      engineTag: "MACD_V64",
      barsCount: m5.length,
      signals: macdV64_5m
    });
  }
  if (m15.length >= 40) {
    const core15m = computeCoreIndicators(m15, coreConfig, "15m");
    const lux15m = computeLuxAlgoSuite(m15, luxConfig, pair);
    const ark15m = generateSignalsAndBacktest(
      m15,
      core15m,
      lux15m,
      coreConfig,
      null,
      pair,
      manualRisk,
      emaExitMinBars,
      void 0,
      "15m",
      true
    ).signals;
    results.push({
      mode: "ark",
      tf: "15m",
      engineTag: "ARK",
      barsCount: m15.length,
      signals: ark15m
    });
  }
  return results;
}
export {
  clampPreTradeVerifyMs,
  evaluateLiveVerificationTick,
  evaluateServerAutoStreams
};
