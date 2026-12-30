import type { ForexSubGroup, MarketSection, PairCategory, PairSymbol } from '../config/pairs';
export type { ForexSubGroup, MarketSection, PairCategory, PairSymbol };

export type Timeframe = '1m' | '5m' | '15m' | '30m' | '1h' | '4h' | '1d';

export type WorkspaceTab = 'terminal' | 'signals' | 'backtest' | 'indicators';

export type PresetId = 'gold_sniper' | 'london_scalp' | 'swing_rider';

export type SignalEngineMode = 'ark' | 'amb_zona' | 'ambi';

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketSummary {
  price: number;
  bid: number;
  ask: number;
  spread: number;
  change: number;
  changePct: number;
  high24h: number;
  low24h: number;
  updatedAt: number;
}

export interface MarketResponse {
  symbol: PairSymbol | string;
  interval: Timeframe;
  isLive: boolean;
  source: string;
  summary: MarketSummary;
  candles: Candle[];
}

export interface CoreIndicatorConfig {
  presetId: PresetId;
  showEmaRibbon: boolean;
  emaFast: number;
  emaMid: number;
  emaSlow: number;
  showSupertrend: boolean;
  supertrendPeriod: number;
  supertrendMultiplier: number;
  showVwap: boolean;
  showUtBot: boolean;
  utBotKeyValue: number;
  utBotAtrPeriod: number;
  rsiPeriod: number;
  adxPeriod: number;
  adxMinThreshold: number;
  minConfluenceScore: number; // Out of 8 confirmations (strict 6+ = high accuracy)
  slAtrMultiplier: number;
  tp1RR: number;
  tp2RR: number;
  tp3RR: number;
  requireLuxConfirmation: boolean;
  fakeTradeFilterEnabled?: boolean;
  preTradeVerifyMs?: number; // 0 to 5000 ms pre-trade logic verification window
}

export interface LuxAlgoConfig {
  // Suite 1: Smart Money Concepts (SMC)
  smcEnabled: boolean;
  smcStructure: boolean;        // BOS & CHoCH
  smcOrderBlocks: boolean;      // Bull/Bear Order Blocks
  smcFvg: boolean;              // Fair Value Gaps
  smcEqualHL: boolean;          // EQH / EQL Liquidity
  smcPremiumDiscount: boolean;  // Premium / Equilibrium / Discount zones
  smcStructureLength: number;   // Swing pivot length (default 5)

  // Suite 2: Signals & Overlays
  signalsEnabled: boolean;
  confirmationSignals: boolean; // Buy / Sell / Strong+
  smartTrail: boolean;          // Adaptive trailing ribbon
  trendCatcher: boolean;        // Fast regime shift line
  neoCloud: boolean;            // Adaptive momentum cloud
  reversalZones: boolean;       // Exhaustion upper/lower bands
  signalSensitivity: number;    // 1 - 26 (calibrated 12)

  // Suite 3: Oscillator Matrix
  oscillatorEnabled: boolean;
  hyperWave: boolean;
  moneyFlow: boolean;
  reversalDots: boolean;
  autoDivergences: boolean;

  // Suite 4: Price Action Concepts (PAC)
  pacEnabled: boolean;
  autoTrendlines: boolean;
  liquiditySweeps: boolean;
  volumetricOB: boolean;
  sessionKillzones: boolean;    // Asian / London / NY shaded sessions

  // Suite 5: Predictive Ranges & Liquidity Swings
  predictiveRanges: boolean;
  liquiditySwings: boolean;
}

export interface ConfluenceFactor {
  id: string;
  label: string;
  passed: boolean;
  direction: 'bullish' | 'bearish' | 'neutral';
  detail: string;
}

export interface LiveTick {
  bid: number;
  ask: number;
  price: number;
  spread: number;
  ts: number;
  source: string;
  isLive: boolean;
}

export type CandlePatternId =
  | 'bull_marubozu'
  | 'bear_marubozu'
  | 'bull_engulfing'
  | 'bear_engulfing'
  | 'hammer'
  | 'shooting_star'
  | 'dragonfly_doji'
  | 'gravestone_doji'
  | 'doji_bull_confirm'
  | 'doji_bear_confirm'
  | 'morning_star'
  | 'evening_star'
  | 'bull_harami'
  | 'bear_harami'
  | 'tweezer_bottom'
  | 'tweezer_top';

export interface CandlePatternSignal {
  id: CandlePatternId;
  name: string;
  shortLabel: string;
  category:
    | 'Momentum Continuation'
    | 'Reversal'
    | 'Rejection / Pin Bar'
    | 'Indecision / Breakout'
    | 'Multi-Candle Reversal'
    | 'Inside Bar Breakout'
    | 'Double Rejection';
  direction: 'bullish' | 'bearish';
  strength: 1 | 2 | 3;
  detail: string;
}

export interface TradeSignal {
  id: string;
  engineMode?: SignalEngineMode;
  index: number;
  time: number;
  detectedAt?: number;
  side: 'BUY' | 'SELL';
  strength: 'STRONG' | 'CONFIRMED';
  entry: number;
  stopLoss: number;
  tp1: number;
  tp2: number;
  tp3: number;
  riskPoints: number;
  rrTarget: number;
  confluenceScore: number;
  maxScore: number;
  luxConfirmed: boolean;
  candlePattern?: CandlePatternSignal | null;
  session: 'Asian' | 'London' | 'New York' | 'Off-Hours';
  outcome: 'WIN_TP3' | 'WIN_TP2' | 'WIN_TP1' | 'LOSS' | 'ACTIVE';
  exitReasonType?: 'TP2' | 'TP1' | 'SL' | 'EMA_EXIT' | 'RSI_EXIT' | 'BE_EXIT' | 'MANUAL_CLOSE';
  exitIndex: number | null;
  exitTime: number | null;
  exitPrice: number | null;
  trailingSl?: number;
  trailStage?: number;
  trailLabel?: string;
  outcomeLocked?: boolean;
  pnlPoints: number;
  entryReason: string;
  outcomeReason: string;
  factors: ConfluenceFactor[];
  analysis?: SignalStressAnalysis;
}

export interface SignalStressWarning {
  severity: 'critical' | 'warn';
  code: string;
  title: string;
  detail: string;
}

export interface SignalStressAnalysis {
  iterations: number;
  elapsedMs: number;
  elapsedUs?: number;
  winProbPct: number;
  tp2ProbPct: number;
  slRiskPct: number;
  whipsawPct: number;
  atrRatio: number;
  spreadDragPct: number;
  adxAtBar: number;
  emaExitRiskPct: number;
  verdict: 'SAFE' | 'CAUTION' | 'DANGER';
  verdictLabel: string;
  warnings: SignalStressWarning[];
  isGoldAudit?: boolean;
  fakeMomentumPct?: number;
  momentumVerdict?: 'REAL_TRADE' | 'FAKE_MOMENTUM' | 'MIXED_CAUTION';
}

export interface SlSettingDiagnostic {
  severity: 'critical' | 'warn' | 'ok';
  code: string;
  title: string;
  detail: string;
  fixAction?: 'use_atr_sl' | 'raise_adx' | 'ema_exit_5b' | 'amb_strict_retest';
  fixLabel?: string;
}

export interface BacktestStats {
  totalClosed: number;
  activeCount: number;
  wins: number;
  losses: number;
  winRate: number;
  profitFactor: number;
  netPoints: number;
  maxDrawdownPoints: number;
  avgWinPoints: number;
  avgLossPoints: number;
  expectancyPoints: number;
  tp1Hits: number;
  tp2Hits: number;
  tp3Hits: number;
  equityCurve: { index: number; time: number; equity: number }[];
  sessionBreakdown: {
    session: 'Asian' | 'London' | 'New York' | 'Off-Hours';
    trades: number;
    wins: number;
    winRate: number;
    netPoints: number;
  }[];
}

export interface CoreIndicatorSeries {
  emaFast: number[];
  emaMid: number[];
  emaSlow: number[];
  supertrend: number[];
  supertrendDir: (1 | -1)[];
  vwap: number[];
  utBotStop: number[];
  utBotDir: (1 | -1)[];
  atr: number[];
  rsi: number[];
  stochRsiK: number[];
  stochRsiD: number[];
  macdLine: number[];
  macdSignal: number[];
  macdHist: number[];
  adx: number[];
  plusDI: number[];
  minusDI: number[];
}

export interface StructureEvent {
  type: 'BOS' | 'CHoCH';
  direction: 'bullish' | 'bearish';
  fromIndex: number;
  toIndex: number;
  price: number;
}

export interface OrderBlockZone {
  id: string;
  direction: 'bullish' | 'bearish';
  startIndex: number;
  createdAtIndex?: number;
  endIndex: number;
  top: number;
  bottom: number;
  mitigated: boolean;
  volumeStrengthPct: number;
}

export interface FairValueGap {
  id: string;
  direction: 'bullish' | 'bearish';
  startIndex: number;
  endIndex: number;
  top: number;
  bottom: number;
  filled: boolean;
}

export interface EqualLevel {
  type: 'EQH' | 'EQL';
  fromIndex: number;
  toIndex: number;
  price: number;
}

export interface LuxSignalMarker {
  index: number;
  side: 'BUY' | 'SELL';
  strong: boolean;
  price: number;
}

export interface LiquiditySweep {
  index: number;
  direction: 'bullish' | 'bearish'; // bullish = swept low and rejected up
  price: number;
  sweptLevel: number;
}

export interface AutoTrendline {
  type: 'resistance' | 'support';
  startIndex: number;
  startPrice: number;
  endIndex: number;
  endPrice: number;
}

export interface DivergenceLine {
  type: 'bullish' | 'bearish';
  fromIndex: number;
  toIndex: number;
  fromOsc: number;
  toOsc: number;
}

export interface PredictiveRange {
  upper2: number;
  upper1: number;
  mid: number;
  lower1: number;
  lower2: number;
}

export interface LuxAlgoComputed {
  structures: StructureEvent[];
  orderBlocks: OrderBlockZone[];
  allOrderBlocks?: OrderBlockZone[];
  fvgs: FairValueGap[];
  equalLevels: EqualLevel[];
  premiumDiscount: {
    high: number;
    low: number;
    equilibrium: number;
    premiumStart: number;
    discountEnd: number;
  } | null;
  luxSignals: LuxSignalMarker[];
  smartTrail: number[];
  smartTrailDir: (1 | -1)[];
  trendCatcher: number[];
  trendCatcherDir: (1 | -1)[];
  neoCloudUpper: number[];
  neoCloudLower: number[];
  reversalUpper: number[];
  reversalLower: number[];
  hyperWave: number[];
  hyperWaveSignal: number[];
  moneyFlow: number[];
  reversalDots: { index: number; direction: 'bullish' | 'bearish'; value: number }[];
  divergences: DivergenceLine[];
  trendlines: AutoTrendline[];
  liquiditySweeps: LiquiditySweep[];
  liquiditySwings: { index: number; type: 'high' | 'low'; price: number; volume: number }[];
  predictiveRange: PredictiveRange | null;
  smcBias: 'bullish' | 'bearish' | 'neutral';
}

export type PriceAlertCondition = 'above' | 'below';

export interface PriceAlert {
  id: string;
  pair?: PairSymbol;
  targetPrice: number;
  condition: PriceAlertCondition;
  note: string;
  repeat: boolean;
  active: boolean;
  createdAt: number;
  triggeredAt: number | null;
  triggeredPrice: number | null;
}

export interface PriceAlertTriggerEvent {
  alertId: string;
  pair?: PairSymbol;
  targetPrice: number;
  triggeredPrice: number;
  condition: PriceAlertCondition;
  note: string;
  triggeredAt: number;
}

export interface MacdScalpObBox {
  id: string;
  kind: 'demand' | 'supply';
  top: number;
  bottom: number;
  startIndex: number;
  endIndex: number;
  volPct: number;
  rating: 'STRONG' | 'MEDIUM' | 'WEAK';
}

export interface M1AmbZonaConfig {
  // GENERAL
  showOb: boolean;
  showDashboard: boolean;

  // STRATEGY FILTERS (V6.4)
  useEma9Mom: boolean;
  useEmaStruct: boolean;
  useVwapDi: boolean;
  useFastMacd: boolean;
  useRsiZone: boolean;
  useObFilter: boolean;
  minScore: number;
  rsiBuyMin: number;
  rsiBuyMax: number;

  // RANGE CLIMAX FILTER (V6.4) - BUY + SELL
  useVolClimaxBuy: boolean;
  useVolClimaxSell: boolean;
  volClimaxMult: number;
  rangeClimaxMult: number;
  climaxMinScoreNm: number;
  rejectWickPct: number;

  // SIGNAL
  sigMode: 'EASY' | 'NORMAL' | 'STRICT';
  useVolumeFilter: boolean;
  cooldownBars: number;

  // SL / TP & TRAILING BREAKEVEN
  slTrigger: 'Wick' | 'Close';
  slMethod: 'Signal Candle' | 'Manual Distance' | 'ATR';
  slManual: number;
  slAtrLen: number;
  slAtrMult: number;
  slBufferMult: number;
  tpMethod: 'RR Multiple' | 'Manual Distance';
  tpRr: number;
  tpManual: number;
  useBe: boolean;
  beTriggerUsd: number;
  beTrailUsd: number;

  // EMA EXIT
  useEmaExit: boolean;
  useEma9Exit: boolean;
  useEma3Exit: boolean;
  emaExitMinBars: number;

  // PNL / DASHBOARD
  dollarPer1: number;
  tblPosIn: 'Top Right' | 'Top Left' | 'Bottom Right' | 'Bottom Left';

  // FAKE TRADE FILTER & PRE-TRADE VERIFY (0-5000 ms)
  useFakeTradeFilter?: boolean;
  preTradeVerifyMs?: number;
}

export interface M1AmbZonaPressureBox {
  id: string;
  direction: 'bullish' | 'bearish';
  top: number;
  bottom: number;
  startIndex: number;
  endIndex: number;
  mitigated: boolean;
}

export interface M1AmbZonaSrZone {
  id: string;
  kind: 'demand' | 'supply';
  top: number;
  bottom: number;
  startIndex: number;
  endIndex: number;
  broken: boolean;
}

export interface M1AmbZonaPivotLevel {
  tfLabel: string;
  kind: 'support' | 'resistance';
  price: number;
  fromIndex: number;
}

export interface M1AmbZonaPendingState {
  side: 'BUY' | 'SELL';
  sigBarIndex: number;
  sigTime: number;
  sigLevel: number;
  sigHigh: number;
  sigLow: number;
  expiresAtIndex: number;
}

export interface M1AmbZonaComputed {
  // Core MACD SCALP PRO V6.4 series
  ema3: number[];
  ema5: number[];
  ema9: number[];
  ema21: number[];
  ema55: number[];
  sessVwap: number[];
  plusDI: number[];
  minusDI: number[];
  mfi: number[];
  rsi: number[];
  macdHist: number[];
  macdLine: number[];
  macdSignal: number[];
  obBoxes: MacdScalpObBox[];
  buyScore: number[];
  sellScore: number[];
  // Kept for backward compatibility with shared chart fields
  colorMa: number[];
  colorMaDir: ('bull' | 'bear' | 'neutral')[];
  trendFollower: number[];
  trendFollowerDir: (1 | -1 | 0)[];
  trendCloud: number[];
  scobBoxes: M1AmbZonaPressureBox[];
  srZones: M1AmbZonaSrZone[];
  chartPivotSupport: M1AmbZonaPivotLevel | null;
  chartPivotResistance: M1AmbZonaPivotLevel | null;
  mtfPivotLevels: M1AmbZonaPivotLevel[];
  whiteEngulfingIndices: number[];
  signals: TradeSignal[];
  stats: BacktestStats;
  pendingRetest: M1AmbZonaPendingState | null;
  // V6.4 breakdown counters
  climaxBuyCount: number;
  climaxSellCount: number;
  rejectBuyCount: number;
  rejectSellCount: number;
  beExitCount: number;
  emaExitCount: number;
  liveEvaluation: {
    directCall: 'BUY' | 'SELL' | 'WAIT';
    bias: 'STRONG BUY' | 'BUY' | 'NEUTRAL / WAIT' | 'SELL' | 'STRONG SELL';
    directSummary: string;
    score: number;
    maxScore: number;
    factors: ConfluenceFactor[];
  };
}

export interface ManualRiskConfig {
  enabled: boolean;
  slUsd: number;
  tp1Usd: number;
  fullTpUsd: number;
}

export interface AmbiConfig {
  // Single Candle Order Block (Pressure) Settings
  showPressure: boolean;
  mitigationStyle: 'Close' | 'Wick';
  showLast: number;
  volatilityFilter: boolean;
  bullishScobColor: string;
  bearishScobColor: string;

  // Performance: History Limit
  useHistLimit: boolean;
  histDays: number;

  // Special EMA (Color MA)
  showColorMa: boolean;
  lengthx: number;
  angleX: number;
  srcx: 'close' | 'open' | 'high' | 'low' | 'hl2' | 'hlc3';
  matype: 'EMA' | 'SMA';
  lookbackw: number;
  atrPeriodx: number;

  // Buy / Sell Signal & Trend Features
  nbuysell: boolean;
  nsensitivity: number;
  longTrendAverage: boolean;
  trendFollower: boolean;

  // Session Time Filter (v2.1)
  useSession: boolean;
  sessionStr: string;
  sessTz: 'Asia/Kolkata (IST)' | 'UTC' | 'Exchange';

  // Support & Resistance (MAIN OB)
  showsr: boolean;
  swingLength: number;
  boxWidth: number;
  boxExtendOption: 'Right' | 'Both';
  resTf: string;
  demandColor: string;
  supplyColor: string;

  // Volume Pressure Engine (v12)
  useVPSignal: boolean;
  sigMode: 'EASY' | 'NORMAL' | 'STRICT';
  useVolumeFilter: boolean;
  useMaxVol: boolean;
  useCustomVol: boolean;
  customMinVol: number;
  customMaxVol: number;
  minPressureIn: number;
  strongBodyIn: number;
  volSpikeMult: number;
  volLookback: number;
  maxVolMult: number;
  useTrendFilter: boolean;

  // Retest & Rejection & Entry Lock & Stale Filter
  useRetest: boolean;
  retestMaxBars: number;
  useZoneRetest: boolean;
  retestZoneMaxAtr: number;
  useRetestReject: boolean;
  entryLockMode: 'Signal Candle' | 'Retest Candle';
  useStaleFilter: boolean;
  staleMaxPct: number;

  // MTF S&R Retest & Latest Pivot Blue Lines
  useMtfRetest: boolean;
  mtfTf1: string;
  mtfTf2: string;
  mtfTf3: string;
  mtfSwingLen: number;
  mtfTouchTolAtr: number;
  showPivotLines: boolean;
  pivotLnWidth: number;

  // Chart TF Pivot S/R Lines
  showSrLines: boolean;
  showSrLbl: boolean;
  resColor: string;
  supColor: string;
  srWidth: number;

  // MACD Filter (v2.3)
  useMacdFilter: boolean;
  macdMode: 'Histogram' | 'Line Cross' | 'Zero Line';
  macdFast: number;
  macdSlow: number;
  macdSig: number;
  useMacdRetest: boolean;

  // TP / SL Settings (Manual)
  slMethod: 'Signal Candle' | 'Manual Distance' | 'ATR';
  slManual: number;
  slAtrLen: number;
  slAtrMult: number;
  tpMethod: 'RR Multiple' | 'Manual Distance';
  tpRr: number;
  tpManual: number;
  slTrigger: 'Wick' | 'Close';
  showHitLines: boolean;

  // SL Buffer (v2.3)
  useSlBuffer: boolean;
  slBufferLen: number;
  slBufferMult: number;

  // EMA 3/5 Exit & RSI Exit
  useEmaExit: boolean;
  useRsiExit: boolean;
  rsiLen: number;
  rsiOB: number;
  rsiOS: number;

  // Reversal Exit Tuning (v1.9)
  revExitConfirm: number;
  revExitMinBars: number;

  // Trailing Breakeven (v2.1)
  useBreakEven: boolean;
  beTriggerUsd: number;
  beTrailUsd: number;

  // Stats Settings (Daily Reset & Dollar PnL)
  useDailyReset: boolean;
  resetTimezone: 'Exchange' | 'UTC+5:30 (IST)' | 'UTC';
  useDollarPnl: boolean;
  dollarPer1: number;

  // Compact Table Settings
  tblPosIn: 'Top Right' | 'Top Left' | 'Middle Right' | 'Bottom Right' | 'Bottom Left';
  tblTxtSz: 'Tiny' | 'Small';
  showChecklist: boolean;

  // TD Sequential Overlay
  showTdSequential: boolean;
}

export interface AmbiSrZone extends M1AmbZonaSrZone {
  volumePct: number;
}

export interface AmbiTdMarker {
  index: number;
  direction: 'up' | 'down'; // up = bullish TDDn below bar, down = bearish TDUp above bar
  count: 7 | 8 | 9;
  label: string;
}

export interface AmbiPendingState extends M1AmbZonaPendingState {
  pendingEntry: number;
  pendingSL: number;
  pendingTP: number;
  pendingVP: number;
  pendingBodyPct: number;
  pendingVolOk: boolean;
  pendingTrendOk: boolean;
  waitBars: number;
}

export interface AmbiDashboardSnapshot {
  isPending: boolean;
  buyPct: number;
  sellPct: number;
  volNow: number;
  volMin: number;
  volMax: number;
  bodyPct: number;
  bodyOk: boolean;
  pressOk: boolean;
  effPressure: number;
  volOk: boolean;
  trendOk: boolean;
  inSession: boolean;
  macdOk: boolean;
  macdTxt: string;
  macdHist: number;
  statusTxt: string;
  statusKind: 'closed' | 'wait' | 'active' | 'ready';
  waitBarsDisp: number;
  dayLabel: string;
  dayPnl: number;
  dayTrades: number;
  dayWins: number;
  dayLosses: number;
  dayBe: number;
  dayWinPct: number;
  weekPnl: number;
  weekTrades: number;
  weekWins: number;
  weekLosses: number;
  weekBe: number;
  monthPnl: number;
  monthTrades: number;
  monthWins: number;
  monthLosses: number;
  monthBe: number;
  totAllW: number;
  totAllL: number;
  totAllB: number;
  totAllN: number;
  totAllPct: number;
  rsiExitCount: number;
  emaExitCount: number;
  barsLoaded: number;
  daysCovered: number;
}

export interface AmbiComputed {
  colorMa: number[];
  colorMaDir: ('bull' | 'bear' | 'neutral')[];
  trendFollower: number[];
  trendFollowerDir: (1 | -1 | 0)[];
  trendCloud: number[];
  scobBoxes: M1AmbZonaPressureBox[];
  srZones: AmbiSrZone[];
  chartPivotSupport: M1AmbZonaPivotLevel | null;
  chartPivotResistance: M1AmbZonaPivotLevel | null;
  mtfPivotLevels: M1AmbZonaPivotLevel[];
  whiteEngulfingIndices: number[];
  tdMarkers: AmbiTdMarker[];
  macdHist: number[];
  macdLine: number[];
  macdSignal: number[];
  ema3: number[];
  ema5: number[];
  rsi: number[];
  signals: TradeSignal[];
  stats: BacktestStats;
  pendingRetest: AmbiPendingState | null;
  cancelledEvents: Array<{ index: number; side: 'BUY' | 'SELL'; reason: string }>;
  dashboard: AmbiDashboardSnapshot;
  liveEvaluation: {
    directCall: 'BUY' | 'SELL' | 'WAIT';
    bias: 'STRONG BUY' | 'BUY' | 'NEUTRAL / WAIT' | 'SELL' | 'STRONG SELL';
    directSummary: string;
    score: number;
    maxScore: number;
    factors: ConfluenceFactor[];
  };
}
