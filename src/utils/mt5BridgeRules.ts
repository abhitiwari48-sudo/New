import { THREE_STAGE_BE_DEFAULTS } from '../engine/smartTrail';

export interface Mt5ExecutionRules {
  samePricePendingEnabled: boolean;
  /** Pending order wait window in minutes (clamped 2..5) */
  pendingExpiryMinutes: number;
  /** Live price tolerance vs signal entry for direct market fill ($) */
  samePriceToleranceUsd: number;
  /** Auto-cancel waiting pending order if price already moved X% toward TP */
  cancelAtTpPct: number;
  /** Mirror 3-Stage Smart BE+ locally inside MT5 EA as well as panel trail sync */
  beSyncEnabled: boolean;
  beStage1TriggerUsd: number;
  beStage1LockUsd: number;
  beStage2TriggerUsd: number;
  beStage2LockPct: number;
  beStage3TriggerUsd: number;
  beStage3LockPct: number;
}

export const DEFAULT_MT5_EXECUTION_RULES: Mt5ExecutionRules = {
  samePricePendingEnabled: true,
  pendingExpiryMinutes: 5,
  samePriceToleranceUsd: 0.35,
  cancelAtTpPct: 75,
  beSyncEnabled: true,
  beStage1TriggerUsd: THREE_STAGE_BE_DEFAULTS.stage1TriggerUsd,
  beStage1LockUsd: THREE_STAGE_BE_DEFAULTS.stage1MinLockUsd,
  beStage2TriggerUsd: THREE_STAGE_BE_DEFAULTS.stage2TriggerUsd,
  beStage2LockPct: Math.round(THREE_STAGE_BE_DEFAULTS.stage2LockPct * 100),
  beStage3TriggerUsd: THREE_STAGE_BE_DEFAULTS.stage3TriggerUsd,
  beStage3LockPct: Math.round(THREE_STAGE_BE_DEFAULTS.stage3LockPct * 100),
};

function clampNumber(val: unknown, fallback: number, min: number, max: number, decimals = 2): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.max(min, Math.min(max, n));
  const factor = Math.pow(10, decimals);
  return Math.round(clamped * factor) / factor;
}

export function sanitizeMt5ExecutionRules(raw?: Partial<Mt5ExecutionRules> | null): Mt5ExecutionRules {
  const src = raw && typeof raw === 'object' ? raw : {};
  const s1Trigger = clampNumber(
    src.beStage1TriggerUsd,
    DEFAULT_MT5_EXECUTION_RULES.beStage1TriggerUsd,
    0.5,
    10,
    2
  );
  const s1Lock = clampNumber(
    src.beStage1LockUsd,
    DEFAULT_MT5_EXECUTION_RULES.beStage1LockUsd,
    0.05,
    Math.max(0.1, s1Trigger - 0.1),
    2
  );
  const s2Trigger = clampNumber(
    src.beStage2TriggerUsd,
    DEFAULT_MT5_EXECUTION_RULES.beStage2TriggerUsd,
    Math.max(s1Trigger + 0.5, 1.5),
    20,
    2
  );
  const s3Trigger = clampNumber(
    src.beStage3TriggerUsd,
    DEFAULT_MT5_EXECUTION_RULES.beStage3TriggerUsd,
    Math.max(s2Trigger + 0.5, 3),
    40,
    2
  );
  const s2Pct = clampNumber(src.beStage2LockPct, DEFAULT_MT5_EXECUTION_RULES.beStage2LockPct, 25, 85, 0);
  const s3Pct = clampNumber(
    src.beStage3LockPct,
    DEFAULT_MT5_EXECUTION_RULES.beStage3LockPct,
    Math.max(s2Pct + 5, 40),
    95,
    0
  );

  return {
    samePricePendingEnabled:
      typeof src.samePricePendingEnabled === 'boolean'
        ? src.samePricePendingEnabled
        : DEFAULT_MT5_EXECUTION_RULES.samePricePendingEnabled,
    pendingExpiryMinutes: Math.round(
      clampNumber(src.pendingExpiryMinutes, DEFAULT_MT5_EXECUTION_RULES.pendingExpiryMinutes, 2, 5, 0)
    ),
    samePriceToleranceUsd: clampNumber(
      src.samePriceToleranceUsd,
      DEFAULT_MT5_EXECUTION_RULES.samePriceToleranceUsd,
      0.05,
      3.0,
      2
    ),
    cancelAtTpPct: Math.round(
      clampNumber(src.cancelAtTpPct, DEFAULT_MT5_EXECUTION_RULES.cancelAtTpPct, 30, 95, 0)
    ),
    beSyncEnabled:
      typeof src.beSyncEnabled === 'boolean'
        ? src.beSyncEnabled
        : DEFAULT_MT5_EXECUTION_RULES.beSyncEnabled,
    beStage1TriggerUsd: s1Trigger,
    beStage1LockUsd: s1Lock,
    beStage2TriggerUsd: s2Trigger,
    beStage2LockPct: s2Pct,
    beStage3TriggerUsd: s3Trigger,
    beStage3LockPct: s3Pct,
  };
}

export type Mt5OrderDecision =
  | { kind: 'MARKET'; price: number; reason: string }
  | { kind: 'BUY_LIMIT' | 'BUY_STOP' | 'SELL_LIMIT' | 'SELL_STOP'; price: number; expirySeconds: number; reason: string }
  | { kind: 'WATCHER'; price: number; expirySeconds: number; reason: string }
  | { kind: 'CANCEL'; reason: string };

/**
 * Pure execution decision mirroring the MQL5 EA v3.00 logic:
 * - Same price (within tolerance) -> instant MARKET order
 * - Drifted price -> real MT5 PENDING LIMIT/STOP at EXACT entry price (expires in 2-5 min)
 * - Too close for broker stops level -> local exact-price watcher with same 2-5 min expiry
 * - Already ran >= cancelAtTpPct% toward TP or invalidated past SL -> CANCEL
 */
export function decideMt5OrderType(params: {
  side: 'BUY' | 'SELL';
  entry: number;
  stopLoss: number;
  takeProfit: number;
  ask: number;
  bid: number;
  stopsMinDist?: number;
  rules: Mt5ExecutionRules;
}): Mt5OrderDecision {
  const { side, entry, stopLoss, takeProfit, ask, bid, stopsMinDist = 0, rules } = params;
  const livePx = side === 'BUY' ? ask : bid;
  const expirySeconds = Math.max(120, Math.min(300, Math.round(rules.pendingExpiryMinutes * 60)));

  if (!rules.samePricePendingEnabled || entry <= 0) {
    return { kind: 'MARKET', price: livePx, reason: 'Direct market mode enabled.' };
  }

  const slCrossed = side === 'BUY' ? bid <= stopLoss : ask >= stopLoss;
  if (slCrossed) {
    return { kind: 'CANCEL', reason: 'Price already crossed SL.' };
  }

  const tpDist = Math.abs(takeProfit - entry);
  if (tpDist > 0 && rules.cancelAtTpPct > 0) {
    const progressPct = ((side === 'BUY' ? livePx - entry : entry - livePx) / tpDist) * 100;
    if (progressPct >= rules.cancelAtTpPct) {
      return {
        kind: 'CANCEL',
        reason: `Price already moved ${Math.round(progressPct)}% toward TP (limit ${rules.cancelAtTpPct}%).`,
      };
    }
  }

  const drift = Math.abs(livePx - entry);
  if (drift <= rules.samePriceToleranceUsd + 1e-9) {
    return { kind: 'MARKET', price: livePx, reason: 'Live price matches signal entry.' };
  }

  if (side === 'BUY') {
    if (entry < ask) {
      if (ask - entry > stopsMinDist) {
        return {
          kind: 'BUY_LIMIT',
          price: entry,
          expirySeconds,
          reason: `Waiting for pullback to ${entry.toFixed(2)} (${rules.pendingExpiryMinutes}m max).`,
        };
      }
      return {
        kind: 'WATCHER',
        price: entry,
        expirySeconds,
        reason: `Inside stops level — watching exact ${entry.toFixed(2)} (${rules.pendingExpiryMinutes}m max).`,
      };
    }
    if (entry - ask > stopsMinDist) {
      return {
        kind: 'BUY_STOP',
        price: entry,
        expirySeconds,
        reason: `Waiting for price to touch ${entry.toFixed(2)} (${rules.pendingExpiryMinutes}m max).`,
      };
    }
    return {
      kind: 'WATCHER',
      price: entry,
      expirySeconds,
      reason: `Inside stops level — watching exact ${entry.toFixed(2)} (${rules.pendingExpiryMinutes}m max).`,
    };
  }

  // SELL
  if (entry > bid) {
    if (entry - bid > stopsMinDist) {
      return {
        kind: 'SELL_LIMIT',
        price: entry,
        expirySeconds,
        reason: `Waiting for retest to ${entry.toFixed(2)} (${rules.pendingExpiryMinutes}m max).`,
      };
    }
    return {
      kind: 'WATCHER',
      price: entry,
      expirySeconds,
      reason: `Inside stops level — watching exact ${entry.toFixed(2)} (${rules.pendingExpiryMinutes}m max).`,
    };
  }
  if (bid - entry > stopsMinDist) {
    return {
      kind: 'SELL_STOP',
      price: entry,
      expirySeconds,
      reason: `Waiting for price to touch ${entry.toFixed(2)} (${rules.pendingExpiryMinutes}m max).`,
    };
  }
  return {
    kind: 'WATCHER',
    price: entry,
    expirySeconds,
    reason: `Inside stops level — watching exact ${entry.toFixed(2)} (${rules.pendingExpiryMinutes}m max).`,
  };
}

export function formatPendingCountdown(expiresAt: number | null | undefined, nowMs: number): string {
  if (!expiresAt || !Number.isFinite(expiresAt)) return '—';
  const remSec = Math.floor((expiresAt - nowMs) / 1000);
  if (remSec <= 0) return 'EXPIRED';
  const m = Math.floor(remSec / 60);
  const s = remSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface Mt5PortfolioAccountInput {
  connected: boolean;
  balance: number | null;
  equity?: number | null;
  freeMargin?: number | null;
  floatingProfit?: number | null;
  currency?: string;
  openPositions: number | null;
  pendingOrdersCount?: number;
}

export function summarizeMt5Portfolio(accounts: readonly Mt5PortfolioAccountInput[]): {
  totalBalance: number | null;
  totalEquity: number | null;
  totalFreeMargin: number | null;
  totalFloatingProfit: number | null;
  totalOpenPositions: number;
  totalPendingOrders: number;
  currency: string;
} {
  const source = accounts.some((a) => a.connected)
    ? accounts.filter((a) => a.connected)
    : accounts;

  let balSum = 0;
  let hasBal = false;
  let eqSum = 0;
  let hasEq = false;
  let fmSum = 0;
  let hasFm = false;
  let pnlSum = 0;
  let hasPnl = false;
  let openSum = 0;
  let pendSum = 0;
  let currency = 'USD';

  for (const a of source) {
    if (a.currency) currency = a.currency;
    if (typeof a.balance === 'number' && Number.isFinite(a.balance)) {
      balSum += a.balance;
      hasBal = true;
    }
    if (typeof a.equity === 'number' && Number.isFinite(a.equity)) {
      eqSum += a.equity;
      hasEq = true;
    }
    if (typeof a.freeMargin === 'number' && Number.isFinite(a.freeMargin)) {
      fmSum += a.freeMargin;
      hasFm = true;
    }
    if (typeof a.floatingProfit === 'number' && Number.isFinite(a.floatingProfit)) {
      pnlSum += a.floatingProfit;
      hasPnl = true;
    }
    if (typeof a.openPositions === 'number' && Number.isFinite(a.openPositions)) {
      openSum += a.openPositions;
    }
    if (typeof a.pendingOrdersCount === 'number' && Number.isFinite(a.pendingOrdersCount)) {
      pendSum += a.pendingOrdersCount;
    }
  }

  return {
    totalBalance: hasBal ? Math.round(balSum * 100) / 100 : null,
    totalEquity: hasEq ? Math.round(eqSum * 100) / 100 : null,
    totalFreeMargin: hasFm ? Math.round(fmSum * 100) / 100 : null,
    totalFloatingProfit: hasPnl ? Math.round(pnlSum * 100) / 100 : null,
    totalOpenPositions: openSum,
    totalPendingOrders: pendSum,
    currency,
  };
}
