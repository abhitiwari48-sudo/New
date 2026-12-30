import type {
  AmbiConfig,
  Candle,
  CoreIndicatorConfig,
  LuxAlgoConfig,
  M1AmbZonaConfig,
  ManualRiskConfig,
  SignalEngineMode,
} from '../types/trading';

export interface EngineConfigInputs {
  ambiConfig?: AmbiConfig | null;
  ambZonaConfig?: M1AmbZonaConfig | null;
  coreConfig?: CoreIndicatorConfig | null;
  luxConfig?: LuxAlgoConfig | null;
  manualRisk?: ManualRiskConfig | null;
  emaExitMinBars?: number;
}

export interface LockedOutcomeLike {
  rulesVer?: string;
  cfgSig?: string;
}

export interface BarCoverageStats {
  barCount: number;
  spanDays: number;
  isFull30d: boolean;
}

// Purely visual / UI-only keys whose toggle should NOT invalidate trade P&L locks
const DISPLAY_ONLY_KEYS = new Set<string>([
  'showOb',
  'showDashboard',
  'tblPosIn',
  'showPressure',
  'showLast',
  'bullishScobColor',
  'bearishScobColor',
  'showColorMa',
  'showsr',
  'boxWidth',
  'boxExtendOption',
  'demandColor',
  'supplyColor',
  'showPivotLines',
  'pivotLnWidth',
  'srWidth',
  'showTable',
]);

function canonicalizeValue(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'NaN';
    // Avoid -0 vs 0 mismatch
    return Object.is(value, -0) ? 0 : value;
  }
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeValue(item));
  }
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  const out: Record<string, unknown> = {};
  for (const key of sortedKeys) {
    if (DISPLAY_ONLY_KEYS.has(key)) continue;
    out[key] = canonicalizeValue(obj[key]);
  }
  return out;
}

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Produces a deterministic compact hash representing all manual strategy, SL,
 * TP, BE, exit, and filter settings for a given indicator engine.
 * Whenever any manual setting changes, this signature changes so previously
 * locked trade outcomes are cleanly bypassed and recalculated live.
 */
export function computeEngineConfigSignature(
  mode: SignalEngineMode,
  inputs: EngineConfigInputs
): string {
  let payload: unknown;
  if (mode === 'ambi') {
    payload = {
      m: 'ambi',
      c: canonicalizeValue(inputs.ambiConfig ?? {}),
    };
  } else if (mode === 'amb_zona') {
    payload = {
      m: 'amb_zona',
      c: canonicalizeValue(inputs.ambZonaConfig ?? {}),
      r: canonicalizeValue(inputs.manualRisk ?? {}),
      e: inputs.emaExitMinBars ?? 3,
    };
  } else {
    payload = {
      m: 'ark',
      c: canonicalizeValue(inputs.coreConfig ?? {}),
      l: canonicalizeValue(inputs.luxConfig ?? {}),
      r: canonicalizeValue(inputs.manualRisk ?? {}),
      e: inputs.emaExitMinBars ?? 3,
    };
  }
  return `${mode}_${fnv1aHex(JSON.stringify(payload))}`;
}

/**
 * Returns true ONLY if a locked outcome matches the active engine's current
 * manual settings signature (and rulesVer for Ark XAUUSD). Legacy records
 * without cfgSig or records created under older SL/TP/BE settings return false
 * so historical trades recalculate accurately under the user's current inputs.
 */
export function isLockedOutcomeValidForConfig(
  rec: LockedOutcomeLike | undefined | null,
  activeCfgSig: string,
  options?: { isArkGold?: boolean; requiredRulesVer?: string }
): boolean {
  if (!rec) return false;
  if (options?.isArkGold && options.requiredRulesVer && rec.rulesVer !== options.requiredRulesVer) {
    return false;
  }
  if (!rec.cfgSig || rec.cfgSig !== activeCfgSig) {
    return false;
  }
  return true;
}

/**
 * Computes how many calendar days of bar history are currently loaded.
 */
export function computeBarCoverageStats(candles: Pick<Candle, 'time'>[]): BarCoverageStats {
  const barCount = candles.length;
  if (barCount < 2) {
    return { barCount, spanDays: 0, isFull30d: false };
  }
  const rawFirst = candles[0].time;
  const rawLast = candles[barCount - 1].time;
  const firstMs = rawFirst < 1e11 ? rawFirst * 1000 : rawFirst;
  const lastMs = rawLast < 1e11 ? rawLast * 1000 : rawLast;
  const diffDays = Math.max(0, (lastMs - firstMs) / 86_400_000);
  const spanDays = diffDays >= 1 ? Math.round(diffDays) : Number(diffDays.toFixed(1));
  return {
    barCount,
    spanDays,
    isFull30d: diffDays >= 28.5,
  };
}

/** 30 calendar days of 5-minute bars (30 * 24 * 12 = 8,640 bars). */
export const THIRTY_DAYS_5M_BARS = 8640;
