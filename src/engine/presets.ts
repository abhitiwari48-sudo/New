import type { CoreIndicatorConfig, LuxAlgoConfig, PresetId, Timeframe } from '../types/trading';

export interface TimeframeAutoProfile {
  id: 'scalp_1m' | 'trend_5m' | 'swing_htf';
  badge: string;
  label: string;
  macdFast: number;
  macdSlow: number;
  macdSig: number;
  ambMacdFast: number;
  ambMacdSlow: number;
  ambMacdSig: number;
  adxFloor: number;
  erThreshold: number;
  boxRangeAtrFloor: number;
  strictEma55Trend: boolean;
  minVolRatio: number;
  slCooldownBars: number;
  samePriceGuardBars: number;
  samePriceGuardAtr: number;
  emaExitGapAtr: number;
  slAtrMult: number;
  tp1RR: number;
  tp2RR: number;
  ambSlBufferAtr: number;
}

export function getBestTimeframeProfile(timeframe?: Timeframe): TimeframeAutoProfile {
  if (timeframe === '1m') {
    return {
      id: 'scalp_1m',
      badge: '1m SCALP BEST',
      label: 'MACD 8/17/6 · ADX≥18 · ER≥0.24 · 4B SL Cool',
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
      ambSlBufferAtr: 0.55,
    };
  }
  if (timeframe === '5m') {
    return {
      id: 'trend_5m',
      badge: '5m TREND BEST',
      label: 'MACD 12/26/9 · EMA55 Strict · ADX≥19 · ER≥0.22',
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
      samePriceGuardAtr: 0.90,
      emaExitGapAtr: 0.04,
      slAtrMult: 2.30,
      tp1RR: 1.25,
      tp2RR: 2.25,
      ambSlBufferAtr: 0.50,
    };
  }
  return {
    id: 'swing_htf',
    badge: 'HTF SWING BEST',
    label: 'MACD 12/26/9 · EMA55 Strict · ADX≥20',
    macdFast: 12,
    macdSlow: 26,
    macdSig: 9,
    ambMacdFast: 12,
    ambMacdSlow: 26,
    ambMacdSig: 9,
    adxFloor: 20,
    erThreshold: 0.20,
    boxRangeAtrFloor: 4.0,
    strictEma55Trend: true,
    minVolRatio: 0.70,
    slCooldownBars: 3,
    samePriceGuardBars: 10,
    samePriceGuardAtr: 0.85,
    emaExitGapAtr: 0.04,
    slAtrMult: 2.50,
    tp1RR: 1.25,
    tp2RR: 2.25,
    ambSlBufferAtr: 0.45,
  };
}

export const CORE_PRESETS: Record<
  PresetId,
  {
    name: string;
    subtitle: string;
    config: CoreIndicatorConfig;
  }
> = {
  gold_sniper: {
    name: 'EMA 9/21/55 + Fast MACD + StochRSI (Best)',
    subtitle: 'All-direction convergence: EMA 9/21/55 + Session VWAP + Fast MACD (8,17,6) + RSI/StochRSI + Ark Algo',
    config: {
      presetId: 'gold_sniper',
      showEmaRibbon: false,
      emaFast: 9,
      emaMid: 21,
      emaSlow: 55,
      showSupertrend: false,
      supertrendPeriod: 10,
      supertrendMultiplier: 3.0,
      showVwap: false,
      showUtBot: false,
      utBotKeyValue: 2.0,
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
      preTradeVerifyMs: 1500,
    },
  },
  london_scalp: {
    name: 'London / NY Scalp',
    subtitle: 'Faster EMA 13/34/100 momentum pullbacks with quick TP1 profit-lock trail for 1m–15m setups',
    config: {
      presetId: 'london_scalp',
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
      preTradeVerifyMs: 1500,
    },
  },
  swing_rider: {
    name: 'Institutional Swing',
    subtitle: 'Strict high-conviction 30m/1H/4H reversals with wide stop-hunt buffer and big runners',
    config: {
      presetId: 'swing_rider',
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
      preTradeVerifyMs: 1500,
    },
  },
};

const ALL_OFF_LUX_CONFIG: LuxAlgoConfig = {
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
  liquiditySwings: false,
};

export const DEFAULT_LUX_ALGO_CONFIG: LuxAlgoConfig = {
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
  liquiditySwings: true,
};

export const LUX_PRESETS: Record<string, { name: string; description: string; config: LuxAlgoConfig }> = {
  all_on: {
    name: 'Full Ark Algo Suite',
    description: 'Activates every Ark Algo module: SMC, Signals & Overlays, Oscillator Matrix, PAC & Predictive Ranges',
    config: DEFAULT_LUX_ALGO_CONFIG,
  },
  clean_chart: {
    name: 'Balanced Sniper',
    description: 'SMC OB/BOS, Smart Trail, Liquidity Sweeps & Oscillator Matrix',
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
      liquiditySwings: false,
    },
  },
  smc_institutional: {
    name: 'SMC Institutional',
    description: 'Clean Smart Money Concepts: BOS/CHoCH, Order Blocks, FVGs, Liquidity Sweeps & Premium/Discount',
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
      liquiditySwings: true,
    },
  },
  all_off: {
    name: 'All Off (Clean)',
    description: 'Turns off optional Ark Algo overlays if you only want raw candles and M1 AMB ZONA',
    config: ALL_OFF_LUX_CONFIG,
  },
};

export function countActiveLuxModules(cfg: LuxAlgoConfig): number {
  let count = 0;
  if (cfg.smcEnabled) {
    if (cfg.smcStructure) count++;
    if (cfg.smcOrderBlocks) count++;
    if (cfg.smcFvg) count++;
    if (cfg.smcEqualHL) count++;
    if (cfg.smcPremiumDiscount) count++;
  }
  if (cfg.signalsEnabled) {
    if (cfg.confirmationSignals) count++;
    if (cfg.smartTrail) count++;
    if (cfg.trendCatcher) count++;
    if (cfg.neoCloud) count++;
    if (cfg.reversalZones) count++;
  }
  if (cfg.oscillatorEnabled) {
    if (cfg.hyperWave) count++;
    if (cfg.moneyFlow) count++;
    if (cfg.reversalDots) count++;
    if (cfg.autoDivergences) count++;
  }
  if (cfg.pacEnabled) {
    if (cfg.autoTrendlines) count++;
    if (cfg.liquiditySweeps) count++;
    if (cfg.volumetricOB) count++;
    if (cfg.sessionKillzones) count++;
  }
  if (cfg.predictiveRanges) count++;
  if (cfg.liquiditySwings) count++;
  return count;
}
