import type {
  AmbiConfig,
  Candle,
  CoreIndicatorConfig,
  LuxAlgoConfig,
  M1AmbZonaConfig,
  ManualRiskConfig,
  PairSymbol,
  SignalEngineMode,
  Timeframe,
  TradeSignal,
} from '../types/trading';
import { DEFAULT_MANUAL_RISK_CONFIG, sanitizeManualRiskConfig } from '../config/pairs';
import { computeCoreIndicators } from './coreIndicators';
import { computeLuxAlgoSuite } from './luxAlgoEngine';
import { computeM1AmbZonaPivot, DEFAULT_M1_AMB_ZONA_CONFIG } from './m1AmbZonaPivot';
import { computeAmbiEngine, DEFAULT_AMBI_CONFIG } from './ambiEngine';
import { generateSignalsAndBacktest } from './signalEngine';
import { CORE_PRESETS, DEFAULT_LUX_ALGO_CONFIG } from './presets';
export { clampPreTradeVerifyMs, evaluateLiveVerificationTick } from './fakeTradeFilter';

export interface ServerAutoEvalConfig {
  emaExitMinBars?: 0 | 3 | 5;
  manualRisk?: Partial<ManualRiskConfig>;
  ambZonaConfig?: Partial<M1AmbZonaConfig>;
  ambZonaConfigVersion?: number;
  ambiConfig?: Partial<AmbiConfig>;
  ambiConfigVersion?: number;
  coreConfig?: Partial<CoreIndicatorConfig>;
  luxConfig?: Partial<LuxAlgoConfig>;
}

export interface ServerAutoEvalInput {
  pair: PairSymbol;
  candlesByTf: Partial<Record<Timeframe, Candle[]>>;
  config?: ServerAutoEvalConfig | null;
}

export interface ServerAutoStreamResult {
  mode: SignalEngineMode;
  tf: Timeframe;
  engineTag: string;
  barsCount: number;
  signals: TradeSignal[];
}

const AMB_ZONA_CONFIG_VERSION = 5;
const AMBI_CONFIG_VERSION = 5;

const DEFAULT_CORE_CONFIG: CoreIndicatorConfig = CORE_PRESETS.gold_sniper.config;

export function evaluateServerAutoStreams(input: ServerAutoEvalInput): ServerAutoStreamResult[] {
  const { pair, candlesByTf, config } = input;
  const m1 = candlesByTf['1m'] ?? [];
  const m5 = candlesByTf['5m'] ?? [];
  const m15 = candlesByTf['15m'] ?? [];

  const emaExitMinBars: 0 | 3 | 5 =
    config?.emaExitMinBars === 0 ? 0 : config?.emaExitMinBars === 5 ? 5 : 3;

  const manualRisk: ManualRiskConfig =
    config?.manualRisk && typeof config.manualRisk === 'object'
      ? sanitizeManualRiskConfig({ ...DEFAULT_MANUAL_RISK_CONFIG, ...config.manualRisk })
      : DEFAULT_MANUAL_RISK_CONFIG;

  const coreConfig: CoreIndicatorConfig =
    config?.coreConfig && typeof config.coreConfig === 'object'
      ? { ...DEFAULT_CORE_CONFIG, ...config.coreConfig }
      : DEFAULT_CORE_CONFIG;

  const luxConfig: LuxAlgoConfig =
    config?.luxConfig && typeof config.luxConfig === 'object'
      ? { ...DEFAULT_LUX_ALGO_CONFIG, ...config.luxConfig }
      : DEFAULT_LUX_ALGO_CONFIG;

  const ambZonaConfig: M1AmbZonaConfig =
    config?.ambZonaConfig &&
    typeof config.ambZonaConfig === 'object' &&
    config.ambZonaConfigVersion === AMB_ZONA_CONFIG_VERSION
      ? { ...DEFAULT_M1_AMB_ZONA_CONFIG, ...config.ambZonaConfig }
      : DEFAULT_M1_AMB_ZONA_CONFIG;

  const ambiConfig: AmbiConfig =
    config?.ambiConfig &&
    typeof config.ambiConfig === 'object' &&
    config.ambiConfigVersion === AMBI_CONFIG_VERSION
      ? { ...DEFAULT_AMBI_CONFIG, ...config.ambiConfig }
      : DEFAULT_AMBI_CONFIG;

  const mtfCandles: Partial<Record<string, Candle[]>> = {};
  if (m1.length > 0) mtfCandles['1m'] = m1;
  if (m5.length > 0) mtfCandles['5m'] = m5;
  if (m15.length > 0) mtfCandles['15m'] = m15;
  if (candlesByTf['1h'] && candlesByTf['1h'].length > 0) mtfCandles['1h'] = candlesByTf['1h'];
  if (candlesByTf['4h'] && candlesByTf['4h'].length > 0) mtfCandles['4h'] = candlesByTf['4h'];

  const results: ServerAutoStreamResult[] = [];

  if (m5.length >= 40) {
    const ambiSigs = computeAmbiEngine(
      m5,
      ambiConfig,
      null,
      pair,
      undefined,
      mtfCandles,
      true
    ).signals;
    results.push({
      mode: 'ambi',
      tf: '5m',
      engineTag: 'AMB',
      barsCount: m5.length,
      signals: ambiSigs,
    });

    const core5m = computeCoreIndicators(m5, coreConfig, '5m');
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
      undefined,
      '5m',
      true
    ).signals;
    results.push({
      mode: 'ark',
      tf: '5m',
      engineTag: 'ARK',
      barsCount: m5.length,
      signals: ark5m,
    });
    const macdV64_5m = computeM1AmbZonaPivot(
      m5,
      ambZonaConfig,
      null,
      pair,
      manualRisk,
      emaExitMinBars,
      undefined,
      '5m'
    ).signals;
    results.push({
      mode: 'amb_zona',
      tf: '5m',
      engineTag: 'MACD_V64',
      barsCount: m5.length,
      signals: macdV64_5m,
    });
  }

  if (m15.length >= 40) {
    const core15m = computeCoreIndicators(m15, coreConfig, '15m');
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
      undefined,
      '15m',
      true
    ).signals;
    results.push({
      mode: 'ark',
      tf: '15m',
      engineTag: 'ARK',
      barsCount: m15.length,
      signals: ark15m,
    });
  }

  return results;
}
