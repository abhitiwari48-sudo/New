import type { SignalEngineMode } from '../types/trading';

export type EngineEnabledMap = Record<SignalEngineMode, boolean>;

export const ENGINE_ORDER: readonly SignalEngineMode[] = ['ark', 'amb_zona', 'ambi'] as const;

export interface EngineMeta {
  mode: SignalEngineMode;
  label: string;
  subtitle: string;
}

export const ENGINE_META: readonly EngineMeta[] = [
  { mode: 'ark', label: 'ARK ALGO', subtitle: '5m & 15m · Live + MT5' },
  { mode: 'amb_zona', label: 'AMB-2.0', subtitle: '5m · Live + MT5' },
  { mode: 'ambi', label: 'AMB', subtitle: '5m · Live + MT5' },
] as const;

export function countEnabledEngines(engineEnabled: EngineEnabledMap): number {
  return ENGINE_ORDER.reduce((sum, mode) => sum + (engineEnabled[mode] ? 1 : 0), 0);
}

export function areAllEnginesEnabled(engineEnabled: EngineEnabledMap): boolean {
  return ENGINE_ORDER.every((mode) => Boolean(engineEnabled[mode]));
}

/**
 * Single-tap master toggle for all 3 signal engines:
 * - If all 3 are ON, turns all 3 OFF together.
 * - If any (1, 2, or all 3) is OFF, turns all 3 ON together.
 */
export function toggleAllEngines(engineEnabled: EngineEnabledMap): {
  next: EngineEnabledMap;
  turnedOn: boolean;
} {
  const turnedOn = !areAllEnginesEnabled(engineEnabled);
  return {
    next: {
      ark: turnedOn,
      amb_zona: turnedOn,
      ambi: turnedOn,
    },
    turnedOn,
  };
}

export interface EngineStatusSummary {
  enabledCount: number;
  total: number;
  allOn: boolean;
  allOff: boolean;
  label: string;
}

export function getEngineStatusSummary(engineEnabled: EngineEnabledMap): EngineStatusSummary {
  const total = ENGINE_ORDER.length;
  const enabledCount = countEnabledEngines(engineEnabled);
  const allOn = enabledCount === total;
  const allOff = enabledCount === 0;
  const label = allOff ? `0/${total} OFF` : `${enabledCount}/${total} ON`;
  return { enabledCount, total, allOn, allOff, label };
}

export function getEngineLabel(mode: SignalEngineMode): string {
  return ENGINE_META.find((m) => m.mode === mode)?.label ?? mode.toUpperCase();
}

/**
 * Pure single-click toggle for one indicator using the latest map.
 * Never mutates the input map, so rapid multi-taps stay deterministic.
 */
export function toggleSingleEngine(
  engineEnabled: EngineEnabledMap,
  mode: SignalEngineMode
): {
  next: EngineEnabledMap;
  turnedOn: boolean;
} {
  const turnedOn = !engineEnabled[mode];
  return {
    next: {
      ...engineEnabled,
      [mode]: turnedOn,
    },
    turnedOn,
  };
}

export interface EngineToggleFeedback {
  id: number;
  message: string;
  tone: 'on' | 'off';
}

export function formatEngineToggleFeedback(
  target: SignalEngineMode | 'all',
  turnedOn: boolean,
  nextMap: EngineEnabledMap
): Omit<EngineToggleFeedback, 'id'> {
  const { enabledCount, total } = getEngineStatusSummary(nextMap);
  if (target === 'all') {
    return {
      message: turnedOn ? `ALL ${total} INDICATORS ON` : `ALL ${total} INDICATORS OFF`,
      tone: turnedOn ? 'on' : 'off',
    };
  }
  const name = getEngineLabel(target);
  return {
    message: turnedOn
      ? `${name} ON · ${enabledCount}/${total} active`
      : `${name} OFF · ${enabledCount}/${total} active`,
    tone: turnedOn ? 'on' : 'off',
  };
}

