import type { PairSpec } from '../config/pairs';
import { calculateUsdPnl } from '../config/pairs';
import type { TradeSignal } from '../types/trading';
import { normalizeTimestampMs } from './timeAgo';

const IST_OFFSET_MS = 330 * 60_000;
const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export interface PeriodPerformanceBucket {
  key: string;
  label: string;
  sublabel: string;
  isCurrent: boolean;
  sortKey: number;
  totalTrades: number;
  closedTrades: number;
  wins: number;
  tp1: number;
  tp2: number;
  tp3: number;
  losses: number;
  active: number;
  winRate: number;
  netPoints: number;
  netUsd: number;
  grossProfitUsd: number;
  grossLossUsd: number;
  profitFactor: number;
  bestTradeUsd: number;
  worstTradeUsd: number;
  signals: TradeSignal[];
}

export interface PeriodPerformanceSummary {
  monthly: PeriodPerformanceBucket[];
  weekly: PeriodPerformanceBucket[];
  overall: {
    totalTrades: number;
    closedTrades: number;
    wins: number;
    tp1: number;
    tp2: number;
    tp3: number;
    losses: number;
    active: number;
    winRate: number;
    netPoints: number;
    netUsd: number;
    profitFactor: number;
    monthsCovered: number;
    weeksCovered: number;
    profitableMonths: number;
    profitableWeeks: number;
  };
}

function getIstParts(ts: number) {
  const ist = new Date(normalizeTimestampMs(ts) + IST_OFFSET_MS);
  return {
    year: ist.getUTCFullYear(),
    monthIndex: ist.getUTCMonth(),
    day: ist.getUTCDate(),
    dayOfWeek: ist.getUTCDay(),
  };
}

export function getIstMonthInfo(ts: number) {
  const { year, monthIndex } = getIstParts(ts);
  const key = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const label = `${MONTH_LONG[monthIndex]} ${year}`;
  const shortLabel = `${MONTH_SHORT[monthIndex]} ${year}`;
  return {
    key,
    label,
    shortLabel,
    sortKey: year * 100 + (monthIndex + 1),
  };
}

export function getIstWeekInfo(ts: number) {
  const { year, monthIndex, day, dayOfWeek } = getIstParts(ts);
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const mondayUtcMs = Date.UTC(year, monthIndex, day + diffToMonday);
  const sundayUtcMs = mondayUtcMs + 6 * 86_400_000;

  const mon = new Date(mondayUtcMs);
  const sun = new Date(sundayUtcMs);

  const key = `${mon.getUTCFullYear()}-${String(mon.getUTCMonth() + 1).padStart(2, '0')}-${String(
    mon.getUTCDate()
  ).padStart(2, '0')}`;

  const monStr = `${String(mon.getUTCDate()).padStart(2, '0')} ${MONTH_SHORT[mon.getUTCMonth()]}`;
  const sunStr = `${String(sun.getUTCDate()).padStart(2, '0')} ${MONTH_SHORT[sun.getUTCMonth()]}`;
  const label =
    mon.getUTCFullYear() === sun.getUTCFullYear()
      ? `${monStr} – ${sunStr} ${sun.getUTCFullYear()}`
      : `${monStr} ${mon.getUTCFullYear()} – ${sunStr} ${sun.getUTCFullYear()}`;

  return {
    key,
    label,
    sortKey: mondayUtcMs,
  };
}

function buildBuckets(
  signals: TradeSignal[],
  lotSize: number,
  spec: PairSpec,
  livePrice: number | null | undefined,
  nowMs: number,
  mode: 'monthly' | 'weekly'
): PeriodPerformanceBucket[] {
  const currentKey =
    mode === 'monthly' ? getIstMonthInfo(nowMs).key : getIstWeekInfo(nowMs).key;

  const map = new Map<
    string,
    {
      key: string;
      label: string;
      sortKey: number;
      signals: TradeSignal[];
    }
  >();

  for (const sig of signals) {
    const ts = sig.time;
    const info = mode === 'monthly' ? getIstMonthInfo(ts) : getIstWeekInfo(ts);
    const existing = map.get(info.key);
    if (existing) {
      existing.signals.push(sig);
    } else {
      map.set(info.key, {
        key: info.key,
        label: info.label,
        sortKey: info.sortKey,
        signals: [sig],
      });
    }
  }

  const buckets: PeriodPerformanceBucket[] = [];
  for (const entry of map.values()) {
    let wins = 0;
    let tp1 = 0;
    let tp2 = 0;
    let tp3 = 0;
    let losses = 0;
    let active = 0;
    let netPoints = 0;
    let grossProfitUsd = 0;
    let grossLossUsd = 0;
    let bestTradeUsd = -Infinity;
    let worstTradeUsd = Infinity;

    for (const s of entry.signals) {
      if (s.outcome === 'WIN_TP1') {
        wins += 1;
        tp1 += 1;
      } else if (s.outcome === 'WIN_TP2') {
        wins += 1;
        tp2 += 1;
      } else if (s.outcome === 'WIN_TP3') {
        wins += 1;
        tp3 += 1;
      } else if (s.outcome === 'LOSS') {
        losses += 1;
      } else {
        active += 1;
      }

      netPoints += s.pnlPoints;
      const usd = calculateUsdPnl(s.pnlPoints, lotSize, spec, livePrice);
      if (usd >= 0) grossProfitUsd += usd;
      else grossLossUsd += Math.abs(usd);
      if (usd > bestTradeUsd) bestTradeUsd = usd;
      if (usd < worstTradeUsd) worstTradeUsd = usd;
    }

    const closedTrades = wins + losses;
    const winRate = closedTrades > 0 ? (wins / closedTrades) * 100 : 0;
    const netUsd = calculateUsdPnl(netPoints, lotSize, spec, livePrice);
    const profitFactor =
      grossLossUsd > 0 ? grossProfitUsd / grossLossUsd : grossProfitUsd > 0 ? 9.99 : 0;
    const isCurrent = entry.key === currentKey;

    buckets.push({
      key: entry.key,
      label: entry.label,
      sublabel: isCurrent
        ? mode === 'monthly'
          ? 'Current Month'
          : 'Current Week'
        : mode === 'monthly'
        ? 'Completed Month'
        : 'Completed Week',
      isCurrent,
      sortKey: entry.sortKey,
      totalTrades: entry.signals.length,
      closedTrades,
      wins,
      tp1,
      tp2,
      tp3,
      losses,
      active,
      winRate,
      netPoints,
      netUsd,
      grossProfitUsd,
      grossLossUsd,
      profitFactor,
      bestTradeUsd: Number.isFinite(bestTradeUsd) ? bestTradeUsd : 0,
      worstTradeUsd: Number.isFinite(worstTradeUsd) ? worstTradeUsd : 0,
      signals: [...entry.signals].sort(
        (a, b) => normalizeTimestampMs(b.time) - normalizeTimestampMs(a.time)
      ),
    });
  }

  buckets.sort((a, b) => b.sortKey - a.sortKey);
  return buckets;
}

export function summarizeWeeklyAndMonthlyPerformance(
  signals: TradeSignal[],
  lotSize: number,
  spec: PairSpec,
  livePrice?: number | null,
  nowMs: number = Date.now()
): PeriodPerformanceSummary {
  const monthly = buildBuckets(signals, lotSize, spec, livePrice, nowMs, 'monthly');
  const weekly = buildBuckets(signals, lotSize, spec, livePrice, nowMs, 'weekly');

  let wins = 0;
  let tp1 = 0;
  let tp2 = 0;
  let tp3 = 0;
  let losses = 0;
  let active = 0;
  let netPoints = 0;
  let grossProfitUsd = 0;
  let grossLossUsd = 0;

  for (const s of signals) {
    if (s.outcome === 'WIN_TP1') {
      wins += 1;
      tp1 += 1;
    } else if (s.outcome === 'WIN_TP2') {
      wins += 1;
      tp2 += 1;
    } else if (s.outcome === 'WIN_TP3') {
      wins += 1;
      tp3 += 1;
    } else if (s.outcome === 'LOSS') {
      losses += 1;
    } else {
      active += 1;
    }
    netPoints += s.pnlPoints;
    const usd = calculateUsdPnl(s.pnlPoints, lotSize, spec, livePrice);
    if (usd >= 0) grossProfitUsd += usd;
    else grossLossUsd += Math.abs(usd);
  }

  const closedTrades = wins + losses;
  const netUsd = calculateUsdPnl(netPoints, lotSize, spec, livePrice);

  return {
    monthly,
    weekly,
    overall: {
      totalTrades: signals.length,
      closedTrades,
      wins,
      tp1,
      tp2,
      tp3,
      losses,
      active,
      winRate: closedTrades > 0 ? (wins / closedTrades) * 100 : 0,
      netPoints,
      netUsd,
      profitFactor:
        grossLossUsd > 0 ? grossProfitUsd / grossLossUsd : grossProfitUsd > 0 ? 9.99 : 0,
      monthsCovered: monthly.length,
      weeksCovered: weekly.length,
      profitableMonths: monthly.filter((m) => m.netUsd > 0).length,
      profitableWeeks: weekly.filter((w) => w.netUsd > 0).length,
    },
  };
}
