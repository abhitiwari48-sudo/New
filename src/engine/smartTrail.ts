import { DEFAULT_LOT_SIZE, roundForPair, usdTargetToPriceDistance, type PairSpec } from '../config/pairs';

export interface SmartTrailResult {
  nextStop: number;
  stage: number;
  label: string;
  improved: boolean;
}

export const THREE_STAGE_BE_DEFAULTS = {
  stage1TriggerUsd: 1.5,
  stage1TrailUsd: 1.25,
  stage1MinLockUsd: 0.35,
  stage2TriggerUsd: 3.0,
  stage2LockPct: 0.55,
  stage3TriggerUsd: 5.5,
  stage3LockPct: 0.75,
} as const;

/**
 * Pure, strictly monotonic 3-Stage Smart Break-Even+ (USD-scaled per pair @ 0.01 lot).
 * Replaces the overly tight $0.10 Gold trail (smaller than spread!) with spread-safe breathing room:
 * - Stage 1 (>= $1.50 default): lock max(+$0.35 spread-safe floor, peak - $1.25 trail)
 * - Stage 2 (>= $3.00):         lock max(+$1.65, 55% of peak favorable move)
 * - Stage 3 (>= $5.50):         lock 75% of peak favorable move
 */
export function evaluateThreeStageBe(params: {
  side: 'BUY' | 'SELL';
  entry: number;
  initialSl: number;
  currentSl: number;
  currentStage: number;
  currentLabel: string;
  bestPrice: number;
  spec: PairSpec;
  triggerUsd?: number;
  trailUsd?: number;
  lotSize?: number;
}): SmartTrailResult {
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
    lotSize = DEFAULT_LOT_SIZE,
  } = params;

  const isBuy = side === 'BUY';
  const peakFav = Math.max(0, isBuy ? bestPrice - entry : entry - bestPrice);

  const s1TriggerUsd = Math.max(0.1, Number.isFinite(triggerUsd) ? triggerUsd : THREE_STAGE_BE_DEFAULTS.stage1TriggerUsd);
  const s1TrailUsd = Math.max(0.1, Number.isFinite(trailUsd) ? trailUsd : THREE_STAGE_BE_DEFAULTS.stage1TrailUsd);
  const s1MinLockUsd = Math.min(s1TriggerUsd * 0.55, THREE_STAGE_BE_DEFAULTS.stage1MinLockUsd);
  const s2TriggerUsd = Math.max(s1TriggerUsd * 2, THREE_STAGE_BE_DEFAULTS.stage2TriggerUsd);
  const s3TriggerUsd = Math.max(s2TriggerUsd + 2.5, THREE_STAGE_BE_DEFAULTS.stage3TriggerUsd);

  const toDist = (usd: number) => usdTargetToPriceDistance(usd, spec, entry, lotSize);
  const s1TriggerDist = toDist(s1TriggerUsd);
  const s1TrailDist = toDist(s1TrailUsd);
  const s1MinLockDist = toDist(s1MinLockUsd);
  const s2TriggerDist = toDist(s2TriggerUsd);
  const s2MinLockDist = toDist(s2TriggerUsd * THREE_STAGE_BE_DEFAULTS.stage2LockPct);
  const s3TriggerDist = toDist(s3TriggerUsd);

  let nextStop = currentSl;
  let stage = currentStage;
  let label = currentLabel;

  const applyCandidate = (rawCandidate: number, nextStage: number, nextLabel: string) => {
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
      'BE+ S3 (75%)'
    );
  } else if (peakFav >= s2TriggerDist) {
    const lockDist2 = Math.max(s2MinLockDist, peakFav * THREE_STAGE_BE_DEFAULTS.stage2LockPct);
    applyCandidate(
      isBuy ? entry + lockDist2 : entry - lockDist2,
      2,
      'BE+ S2 (55%)'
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

/**
 * Multi-stage, strictly monotonic Smart Trailing Stop-Loss.
 * - Never loosens risk: BUY stops only move UP, SELL stops only move DOWN.
 *
 * GOLD (XAUUSD) — 3-Stage Smart BE+:
 * - Stage 1 (>= $1.50): lock max(+$0.35 spread-safe floor, peak - $1.25)
 * - Stage 2 (>= $3.00): lock max(+$1.65, 55% of peak move)
 * - Stage 3 (>= $5.50): lock 75% of peak move
 * - TP1 hit:            keep at least +55% of TP1 move if higher
 *
 * FOREX / ENERGY (Default):
 * - Stage 1 (BE+):      >= 58% of TP1 move -> lock +8% of TP1 (covers spread/fees)
 * - Stage 2 (TP1 Lock): TP1 reached (100%) -> lock +55% of TP1
 * - Stage 3 (Trail 65): 35% of TP1 -> TP2  -> lock 65% of peak favorable move
 * - Stage 4 (Trail 78): 60% of TP1 -> TP2  -> lock 78% of peak favorable move
 * - Stage 5 (Trail 90): 82% of TP1 -> TP2  -> lock 90% of peak favorable move
 *
 * CRYPTO SHIELD (BTC/ETH/Top 10 only — fee-aware + loss-minimizing):
 * - Stage 1 (Risk Cut -60%): >= 50% of TP1 move -> shrink SL to 40% of initial risk (e.g. -$3 -> -$1.20)
 * - Stage 2 (Fee+ Lock):     >= 78% of TP1 move -> lock max(22% of TP1, 3.5x broker fee) gross profit
 * - Stage 3 (TP1 Lock +60%): TP1 reached (100%) -> lock +60% of TP1
 * - Stage 4 (Trail +68%):    30% of TP1 -> TP2  -> lock 68% of peak favorable move
 * - Stage 5 (Trail +80%):    55% of TP1 -> TP2  -> lock 80% of peak favorable move
 * - Stage 6 (Trail +92%):    78% of TP1 -> TP2  -> lock 92% of peak favorable move
 */
export function evaluateSmartTrail(params: {
  side: 'BUY' | 'SELL';
  entry: number;
  stopLoss: number;
  tp1: number;
  tp2: number;
  currentTrailStop: number;
  currentStage: number;
  currentLabel: string;
  favorablePrice: number;
  tp1Reached: boolean;
  spec: PairSpec;
  isCrypto?: boolean;
  feeBufferDist?: number;
}): SmartTrailResult {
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
    feeBufferDist = 0,
  } = params;

  const isBuy = side === 'BUY';
  const riskDist = Math.abs(entry - stopLoss);
  const tp1Dist = Math.abs(tp1 - entry);
  const tp2Dist = Math.abs(tp2 - entry);
  const peakFav = Math.max(0, isBuy ? favorablePrice - entry : entry - favorablePrice);

  let nextStop = currentTrailStop;
  let stage = currentStage;
  let label = currentLabel;

  const applyCandidate = (rawCandidate: number, nextStage: number, nextLabel: string) => {
    const candidate = roundForPair(rawCandidate, spec);
    if (!Number.isFinite(candidate) || candidate <= 0) return;
    // Keep candidate strictly on the valid side of the original stop
    const validVsInitial = isBuy ? candidate >= stopLoss : candidate <= stopLoss;
    if (!validVsInitial) return;

    const strictlyTighter = isBuy
      ? candidate > nextStop
      : candidate < nextStop;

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
      // Stage 1: Risk Cut -60% (gives noisy BTC wicks breathing room while slashing SL pain)
      if (peakFav >= tp1Dist * 0.50 && riskDist > 0) {
        const reducedRisk = riskDist * 0.40;
        applyCandidate(isBuy ? entry - reducedRisk : entry + reducedRisk, 1, 'Risk Cut -60%');
      }

      // Stage 2: Fee+ Profit Lock (covers $0.20 round-trip broker fee with solid net profit)
      if (peakFav >= tp1Dist * 0.78) {
        const feeTarget = feeBufferDist > 0 ? feeBufferDist * 3.5 : 0;
        const lockDist = Math.min(tp1Dist * 0.68, Math.max(tp1Dist * 0.22, feeTarget));
        applyCandidate(isBuy ? entry + lockDist : entry - lockDist, 2, 'Fee+ Lock');
      }

      // Stage 3: TP1 hit -> lock 60% of TP1 profit immediately
      if (tp1Reached || peakFav >= tp1Dist) {
        applyCandidate(isBuy ? entry + tp1Dist * 0.60 : entry - tp1Dist * 0.60, 3, 'TP1 Profit +60%');
      }

      // Stages 4-6: Tighter peak trailing on crypto runners so reversals keep maximum profit
      const legSpan = tp2Dist - tp1Dist;
      if ((tp1Reached || peakFav >= tp1Dist) && legSpan > 0) {
        const progressBeyondTp1 = (peakFav - tp1Dist) / legSpan;
        if (progressBeyondTp1 >= 0.78) {
          applyCandidate(isBuy ? entry + peakFav * 0.92 : entry - peakFav * 0.92, 6, 'Trail +92%');
        } else if (progressBeyondTp1 >= 0.55) {
          applyCandidate(isBuy ? entry + peakFav * 0.80 : entry - peakFav * 0.80, 5, 'Trail +80%');
        } else if (progressBeyondTp1 >= 0.30) {
          applyCandidate(isBuy ? entry + peakFav * 0.68 : entry - peakFav * 0.68, 4, 'Trail +68%');
        }
      }
    } else if (spec.id === 'XAUUSD') {
      // Gold (XAUUSD) 3-Stage Smart BE+ (spread-safe, protects winners & saves reversals)
      const beRes = evaluateThreeStageBe({
        side,
        entry,
        initialSl: stopLoss,
        currentSl: nextStop,
        currentStage: stage,
        currentLabel: label,
        bestPrice: favorablePrice,
        spec,
      });
      nextStop = beRes.nextStop;
      stage = beRes.stage;
      label = beRes.label;
      // Keep higher profit lock if runner reaches full TP1
      if (tp1Reached || peakFav >= tp1Dist) {
        applyCandidate(isBuy ? entry + tp1Dist * 0.55 : entry - tp1Dist * 0.55, 3, 'TP1 Profit Lock');
      }
    } else {
      // Stage 1: Breakeven+ lock once trade travels >= 58% toward TP1
      if (peakFav >= tp1Dist * 0.58) {
        const beOffset = tp1Dist * 0.08;
        applyCandidate(isBuy ? entry + beOffset : entry - beOffset, 1, 'BE+ Lock');
      }

      // Stage 2: TP1 hit -> lock 55% of TP1 profit immediately
      if (tp1Reached || peakFav >= tp1Dist) {
        applyCandidate(isBuy ? entry + tp1Dist * 0.55 : entry - tp1Dist * 0.55, 2, 'TP1 Profit Lock');
      }

      // Stages 3-5: Dynamic profit trail between TP1 and TP2
      const legSpan = tp2Dist - tp1Dist;
      if ((tp1Reached || peakFav >= tp1Dist) && legSpan > 0) {
        const progressBeyondTp1 = (peakFav - tp1Dist) / legSpan;
        if (progressBeyondTp1 >= 0.82) {
          applyCandidate(isBuy ? entry + peakFav * 0.90 : entry - peakFav * 0.90, 5, 'Trail +90%');
        } else if (progressBeyondTp1 >= 0.60) {
          applyCandidate(isBuy ? entry + peakFav * 0.78 : entry - peakFav * 0.78, 4, 'Trail +78%');
        } else if (progressBeyondTp1 >= 0.35) {
          applyCandidate(isBuy ? entry + peakFav * 0.65 : entry - peakFav * 0.65, 3, 'Trail +65%');
        }
      }
    }
  }

  const improved = isBuy
    ? nextStop > currentTrailStop
    : nextStop < currentTrailStop;

  return { nextStop, stage, label, improved };
}
