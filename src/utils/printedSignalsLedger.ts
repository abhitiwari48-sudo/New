import type { Candle, PairSymbol, SignalEngineMode, Timeframe, TradeSignal } from '../types/trading';

export interface PrintedSignalRecord {
  key: string;
  engineMode: SignalEngineMode;
  pair: PairSymbol;
  timeframe: Timeframe;
  printedAt: number;
  cfgSig?: string;
  signal: TradeSignal;
}

export type PrintedSignalsLedger = Record<string, PrintedSignalRecord>;

export const MAX_PRINTED_SIGNAL_AGE_DAYS = 35;
export const MAX_PRINTED_SIGNAL_COUNT = 1500;

export function normalizePrintedTimeMs(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return t < 1e12 ? Math.round(t * 1000) : Math.round(t);
}

export function makePrintedSignalKey(
  engineMode: SignalEngineMode,
  pair: PairSymbol,
  timeframe: Timeframe,
  side: 'BUY' | 'SELL',
  time: number
): string {
  return `${engineMode}:${pair}:${timeframe}:${side}:${normalizePrintedTimeMs(time)}`;
}

export function stripHeavyFieldsForLedger(sig: TradeSignal): TradeSignal {
  // Keep full trade geometry, outcome, reasons & factors while dropping bulky simulation arrays
  const copy: TradeSignal = { ...sig };
  if (copy.analysis) {
    delete copy.analysis;
  }
  if (Array.isArray(copy.factors) && copy.factors.length > 10) {
    copy.factors = copy.factors.slice(0, 10);
  }
  return copy;
}

export function mergeIncomingIntoLedger(
  existing: PrintedSignalRecord | undefined,
  incoming: PrintedSignalRecord
): PrintedSignalRecord | null {
  const cleanSignal = stripHeavyFieldsForLedger(incoming.signal);
  const nextRec: PrintedSignalRecord = {
    ...incoming,
    signal: cleanSignal,
  };

  if (!existing) return nextRec;

  const existingClosed = existing.signal.outcome !== 'ACTIVE';
  const incomingClosed = cleanSignal.outcome !== 'ACTIVE';
  const sameCfg = Boolean(existing.cfgSig && nextRec.cfgSig && existing.cfgSig === nextRec.cfgSig);

  // Never downgrade a closed/printed trade back to ACTIVE under the same config
  if (existingClosed && !incomingClosed && sameCfg) {
    return null;
  }

  // If the exact same config already saved the exact same exit, skip no-op write
  if (
    sameCfg &&
    existing.signal.outcome === cleanSignal.outcome &&
    existing.signal.exitPrice === cleanSignal.exitPrice &&
    existing.signal.exitReasonType === cleanSignal.exitReasonType &&
    existing.signal.entry === cleanSignal.entry &&
    existing.signal.stopLoss === cleanSignal.stopLoss &&
    existing.signal.tp1 === cleanSignal.tp1 &&
    existing.signal.tp2 === cleanSignal.tp2 &&
    existing.signal.pnlPoints === cleanSignal.pnlPoints &&
    existing.signal.trailStage === cleanSignal.trailStage
  ) {
    return null;
  }

  // Keep earliest printedAt timestamp so the record never shifts order
  const printedAt = Math.min(existing.printedAt || nextRec.printedAt, nextRec.printedAt || Date.now());

  // If an explicit manual config update arrives (different cfgSig), keep the trade & update its values
  if (!sameCfg && nextRec.cfgSig && nextRec.cfgSig !== existing.cfgSig) {
    return {
      ...nextRec,
      printedAt,
    };
  }

  // Under same config, never let a WIN_TP2 be overwritten by a lower outcome
  if (sameCfg && existing.signal.outcome === 'WIN_TP2' && cleanSignal.outcome !== 'WIN_TP2') {
    return null;
  }

  return {
    ...nextRec,
    printedAt,
  };
}

export function prunePrintedSignalsLedger(
  ledger: PrintedSignalsLedger,
  nowMs: number = Date.now(),
  maxAgeDays: number = MAX_PRINTED_SIGNAL_AGE_DAYS,
  maxCount: number = MAX_PRINTED_SIGNAL_COUNT
): PrintedSignalsLedger {
  const cutoffMs = nowMs - maxAgeDays * 86_400_000;
  const kept: PrintedSignalRecord[] = [];
  for (const rec of Object.values(ledger)) {
    if (!rec || !rec.signal) continue;
    const tMs = normalizePrintedTimeMs(rec.signal.time);
    if (tMs >= cutoffMs) {
      kept.push(rec);
    }
  }
  kept.sort((a, b) => normalizePrintedTimeMs(b.signal.time) - normalizePrintedTimeMs(a.signal.time));
  const sliced = kept.slice(0, maxCount);
  const out: PrintedSignalsLedger = {};
  for (const rec of sliced) {
    out[rec.key] = rec;
  }
  return out;
}

export function findNearestCandleIndex(candles: Candle[], targetTime: number): number {
  if (candles.length === 0) return 0;
  const targetMs = normalizePrintedTimeMs(targetTime);
  let lo = 0;
  let hi = candles.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (normalizePrintedTimeMs(candles[mid].time) < targetMs) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  if (lo > 0) {
    const prevDiff = Math.abs(normalizePrintedTimeMs(candles[lo - 1].time) - targetMs);
    const currDiff = Math.abs(normalizePrintedTimeMs(candles[lo].time) - targetMs);
    if (prevDiff <= currDiff) return lo - 1;
  }
  return lo;
}

export function mergeSignalsWithPrintedLedger(params: {
  engineMode: SignalEngineMode;
  pair: PairSymbol;
  timeframe: Timeframe;
  currentSignals: TradeSignal[];
  deepSignals?: TradeSignal[];
  ledger: PrintedSignalsLedger;
  candlesForIndex?: Candle[];
  activeConfigSignature?: string;
  dayFilter?: (timeMs: number) => boolean;
}): TradeSignal[] {
  const {
    engineMode,
    pair,
    timeframe,
    currentSignals,
    deepSignals = [],
    ledger,
    candlesForIndex,
    activeConfigSignature,
    dayFilter,
  } = params;

  const byKey = new Map<string, TradeSignal>();

  const matchesFilter = (t: number) => (dayFilter ? dayFilter(normalizePrintedTimeMs(t)) : true);

  // 1. Seed from permanent printed ledger so NO previously printed trade ever disappears
  const prefix = `${engineMode}:${pair}:${timeframe}:`;
  for (const [k, rec] of Object.entries(ledger)) {
    if (!k.startsWith(prefix) || !rec?.signal) continue;
    if (!matchesFilter(rec.signal.time)) continue;
    const restored: TradeSignal = {
      ...rec.signal,
      index:
        candlesForIndex && candlesForIndex.length > 0
          ? findNearestCandleIndex(candlesForIndex, rec.signal.time)
          : rec.signal.index,
      outcomeLocked: rec.signal.outcome !== 'ACTIVE' ? true : rec.signal.outcomeLocked,
    };
    byKey.set(k, restored);
  }

  // 2. Overlay deep history signals (respecting same-config locked closed outcomes)
  for (const s of deepSignals) {
    if (!matchesFilter(s.time)) continue;
    const k = makePrintedSignalKey(engineMode, pair, timeframe, s.side, s.time);
    const prevRec = ledger[k];
    const prevLockedSameCfg =
      prevRec &&
      prevRec.signal.outcome !== 'ACTIVE' &&
      activeConfigSignature &&
      prevRec.cfgSig === activeConfigSignature;
    if (prevLockedSameCfg && s.outcome === 'ACTIVE') continue;
    if (prevLockedSameCfg && prevRec.signal.outcome === 'WIN_TP2' && s.outcome !== 'WIN_TP2') {
      continue;
    }
    byKey.set(k, s);
  }

  // 3. Overlay live chart signals (keeps live tick P&L & Smart Trail SL real-time)
  for (const s of currentSignals) {
    if (!matchesFilter(s.time)) continue;
    const k = makePrintedSignalKey(engineMode, pair, timeframe, s.side, s.time);
    const prevRec = ledger[k];
    const prevLockedSameCfg =
      prevRec &&
      prevRec.signal.outcome !== 'ACTIVE' &&
      activeConfigSignature &&
      prevRec.cfgSig === activeConfigSignature;
    if (prevLockedSameCfg && s.outcome === 'ACTIVE') continue;
    if (prevLockedSameCfg && prevRec.signal.outcome === 'WIN_TP2' && s.outcome !== 'WIN_TP2') {
      continue;
    }
    byKey.set(k, s);
  }

  return Array.from(byKey.values()).sort(
    (a, b) => normalizePrintedTimeMs(a.time) - normalizePrintedTimeMs(b.time)
  );
}
