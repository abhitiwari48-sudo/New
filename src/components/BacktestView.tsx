import React, { useEffect, useRef } from 'react';
import { NumericInput } from './NumericInput';
import type { BacktestStats, PairSymbol } from '../types/trading';
import {
  calculateUsdPnl,
  DEFAULT_LOT_SIZE,
  formatLotMoveReference,
  formatLotSizeLabel,
  formatPairDollarMove,
  formatPairMove,
  formatUsdPnl,
  getPairSpec,
} from '../config/pairs';

interface BacktestViewProps {
  pair?: PairSymbol;
  livePrice?: number | null;
  lotSize?: number;
  onChangeLotSize?: (nextLot: number) => void;
  stats: BacktestStats;
  skinId?: string;
}

export const BacktestView: React.FC<BacktestViewProps> = ({
  pair = 'XAUUSD',
  livePrice = null,
  lotSize = DEFAULT_LOT_SIZE,
  onChangeLotSize,
  stats,
  skinId,
}) => {
  const spec = getPairSpec(pair);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const styles = getComputedStyle(document.documentElement);
    const bg = styles.getPropertyValue('--skin-inset').trim() || '#0A0516';
    const bull = styles.getPropertyValue('--skin-bull').trim() || '#00F5B8';
    const bear = styles.getPropertyValue('--skin-bear').trim() || '#FF3B6B';
    const muted = styles.getPropertyValue('--skin-muted').trim() || '#A99BC9';

    const w = canvas.clientWidth || 760;
    const h = 240;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const pts = stats.equityCurve.map((p) => ({
      ...p,
      equity: calculateUsdPnl(p.equity, lotSize, spec, livePrice),
    }));
    if (pts.length < 2) {
      ctx.fillStyle = muted;
      ctx.font = '13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Not enough closed trades on current filter to render equity curve.', w / 2, h / 2);
      return;
    }

    let minEq = 0;
    let maxEq = 0;
    for (const p of pts) {
      if (p.equity < minEq) minEq = p.equity;
      if (p.equity > maxEq) maxEq = p.equity;
    }
    const minSpan = Math.max(0.5, (maxEq - minEq) * 0.05);
    const span = Math.max(minSpan, maxEq - minEq);
    const padL = 68;
    const padR = 20;
    const padT = 20;
    const padB = 28;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const xOf = (idx: number) => padL + (idx / Math.max(1, pts.length - 1)) * pw;
    const yOf = (val: number) => padT + ((maxEq - val) / span) * ph;

    for (let g = 0; g <= 4; g++) {
      const val = minEq + (span * g) / 4;
      const y = Math.round(yOf(val)) + 0.5;
      ctx.strokeStyle = 'rgba(186, 134, 255, 0.1)';
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();

      ctx.fillStyle = muted;
      ctx.font = '10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(formatUsdPnl(val, true), padL - 8, y + 3.5);
    }

    const zeroY = yOf(0);
    ctx.strokeStyle = 'rgba(186, 134, 255, 0.28)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, zeroY);
    ctx.lineTo(w - padR, zeroY);
    ctx.stroke();
    ctx.setLineDash([]);

    const finalEq = pts[pts.length - 1].equity;
    const lineColor = finalEq >= 0 ? bull : bear;
    const grad = ctx.createLinearGradient(0, padT, 0, h - padB);
    grad.addColorStop(0, finalEq >= 0 ? 'rgba(0, 245, 184, 0.28)' : 'rgba(255, 59, 107, 0.25)');
    grad.addColorStop(1, 'rgba(10, 5, 22, 0.0)');

    ctx.beginPath();
    ctx.moveTo(xOf(0), yOf(pts[0].equity));
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(xOf(i), yOf(pts[i].equity));
    }
    ctx.lineTo(xOf(pts.length - 1), h - padB);
    ctx.lineTo(xOf(0), h - padB);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(xOf(0), yOf(pts[0].equity));
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(xOf(i), yOf(pts[i].equity));
    }
    ctx.stroke();

    for (let i = 1; i < pts.length; i++) {
      const gained = pts[i].equity >= pts[i - 1].equity;
      ctx.fillStyle = gained ? bull : bear;
      ctx.beginPath();
      ctx.arc(xOf(i), yOf(pts[i].equity), 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [stats, skinId, spec, lotSize, livePrice]);

  return (
    <div className="max-w-[1440px] mx-auto w-full px-6 py-6 space-y-6">
      {/* Lot Size Calibration Strip */}
      <section className="flex flex-wrap items-center justify-between gap-3 border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl px-5 py-3">
        <div>
          <h2 className="text-sm font-display font-extrabold text-[var(--skin-text)]">
            {spec.label} Dollar Profit Simulator
          </h2>
          <p className="text-xs text-[var(--skin-muted)]">
            1.00 Standard Lot = {spec.lotUnitName}. At {formatLotSizeLabel(lotSize)} lot:{' '}
            <span className="font-mono font-bold text-[var(--skin-accent)]">
              {formatLotMoveReference(lotSize, spec, livePrice)}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 bg-[var(--skin-inset)] border border-[var(--skin-border)] rounded-lg px-2.5 py-1.5">
          <span className="text-[11px] font-display font-extrabold uppercase text-[var(--skin-muted)]">
            Lot Size:
          </span>
          {([0.01, 0.02, 0.05, 0.1, 0.5, 1.0] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onChangeLotSize?.(preset)}
              className={`px-2 py-0.5 text-xs font-mono font-bold rounded cursor-pointer ${
                Math.abs(lotSize - preset) < 0.0005
                  ? 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)] font-extrabold'
                  : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
              }`}
            >
              {preset.toFixed(2)}
            </button>
          ))}
          <NumericInput
            aria-label="Backtest lot size"
            min={0.01}
            max={100}
            step={0.01}
            value={lotSize}
            onValueChange={(v) => {
              if (v > 0) onChangeLotSize?.(v);
            }}
            className="w-16 px-2 py-0.5 rounded bg-[var(--skin-panel)] border border-[var(--skin-border)] text-xs font-mono font-bold text-[var(--skin-text)]"
          />
        </div>
      </section>

      {/* KPI Metrics Row */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-4">
          <div className="text-xs text-[var(--skin-muted)]">Verified Win Rate</div>
          <div
            className="text-2xl font-mono font-extrabold tabular-nums mt-1"
            style={{ color: stats.winRate >= 70 ? 'var(--skin-bull)' : 'var(--skin-accent)' }}
          >
            {stats.winRate.toFixed(1)}%
          </div>
          <div className="text-[11px] text-[var(--skin-dim)] mt-1 font-mono">
            {stats.wins}W · {stats.losses}L ({stats.totalClosed} closed)
          </div>
        </div>

        <div className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-4">
          <div className="text-xs text-[var(--skin-muted)]">Profit Factor</div>
          <div className="text-2xl font-mono font-extrabold tabular-nums text-[var(--skin-cyan)] mt-1">
            {stats.profitFactor.toFixed(2)}
          </div>
          <div className="text-[11px] text-[var(--skin-dim)] mt-1">Gross Profit / Loss</div>
        </div>

        <div className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-4">
          <div className="text-xs text-[var(--skin-muted)]">
            Net Profit ({formatLotSizeLabel(lotSize)} Lot)
          </div>
          <div
            className="text-2xl font-mono font-extrabold tabular-nums mt-1"
            style={{ color: stats.netPoints >= 0 ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
          >
            {formatPairDollarMove(stats.netPoints, lotSize, spec, livePrice)}
          </div>
          <div className="text-[11px] text-[var(--skin-dim)] mt-1 font-mono">
            Exp {formatPairDollarMove(stats.expectancyPoints, lotSize, spec, livePrice)} ({formatPairMove(stats.netPoints, spec)})
          </div>
        </div>

        <div className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-4">
          <div className="text-xs text-[var(--skin-muted)]">Max Drawdown ($)</div>
          <div className="text-2xl font-mono font-extrabold tabular-nums text-[var(--skin-bear)] mt-1">
            -{formatPairDollarMove(stats.maxDrawdownPoints, lotSize, spec, livePrice, false)}
          </div>
          <div className="text-[11px] text-[var(--skin-dim)] mt-1 font-mono">
            -{formatPairMove(stats.maxDrawdownPoints, spec, false)} peak-to-trough
          </div>
        </div>

        <div className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-4">
          <div className="text-xs text-[var(--skin-muted)]">Avg Win / Loss ($)</div>
          <div className="text-base font-mono font-extrabold tabular-nums text-[var(--skin-text)] mt-1.5">
            <span className="text-[var(--skin-bull)]">
              {formatPairDollarMove(stats.avgWinPoints, lotSize, spec, livePrice)}
            </span>
            <span className="text-[var(--skin-dim)]"> / </span>
            <span className="text-[var(--skin-bear)]">
              -{formatPairDollarMove(stats.avgLossPoints, lotSize, spec, livePrice, false)}
            </span>
          </div>
          <div className="text-[11px] text-[var(--skin-dim)] mt-1">Per trade ({formatLotSizeLabel(lotSize)} Lot)</div>
        </div>

        <div className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-4">
          <div className="text-xs text-[var(--skin-muted)]">TP Target Hits</div>
          <div className="text-lg font-mono font-extrabold tabular-nums text-[var(--skin-accent)] mt-1.5">
            {stats.tp1Hits} / {stats.tp2Hits + stats.tp3Hits}
          </div>
          <div className="text-[11px] text-[var(--skin-dim)] mt-1">TP1 · Full TP</div>
        </div>
      </section>

      {/* Equity Curve + Interactive Strategy Optimizer */}
      <section className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-display font-extrabold text-[var(--skin-text)]">
              Cumulative Equity Curve ({spec.label} · $ at {formatLotSizeLabel(lotSize)} Lot)
            </h2>
            <p className="text-xs text-[var(--skin-muted)]">
              Evaluated bar-by-bar on loaded historical candles with fixed $4 SL / $7 TP1 / $10 Full TP rule
            </p>
          </div>
        </div>
        <canvas ref={canvasRef} className="w-full h-[240px] rounded-lg border border-[var(--skin-border)]" />
      </section>

      {/* Liquidity Session Breakdown */}
      <section className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--skin-border)]">
          <h2 className="text-base font-display font-extrabold text-[var(--skin-text)]">
            Performance by {spec.label} Liquidity Session
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs text-[var(--skin-dim)]">
                <th className="py-3 px-5">Session (UTC)</th>
                <th className="py-3 px-4 text-right">Closed Trades</th>
                <th className="py-3 px-4 text-right">Wins</th>
                <th className="py-3 px-4 text-right">Win Rate</th>
                <th className="py-3 px-5 text-right">
                  Net Profit ({formatLotSizeLabel(lotSize)} Lot)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--skin-border)]/70 text-xs font-mono tabular-nums">
              {stats.sessionBreakdown.map((row) => (
                <tr key={row.session} className="hover:bg-[var(--skin-row-hover)]">
                  <td className="py-3 px-5 font-sans font-semibold text-[var(--skin-text)]">
                    {row.session}
                  </td>
                  <td className="py-3 px-4 text-right text-[var(--skin-text-soft)]">{row.trades}</td>
                  <td className="py-3 px-4 text-right text-[var(--skin-bull)] font-semibold">{row.wins}</td>
                  <td className="py-3 px-4 text-right text-[var(--skin-accent)] font-semibold">
                    {row.trades > 0 ? `${row.winRate.toFixed(1)}%` : '—'}
                  </td>
                  <td
                    className="py-3 px-5 text-right"
                    style={{ color: row.netPoints >= 0 ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
                  >
                    <div className="font-extrabold">
                      {formatPairDollarMove(row.netPoints, lotSize, spec, livePrice)}
                    </div>
                    <div className="text-[10px] font-normal text-[var(--skin-dim)]">
                      {formatPairMove(row.netPoints, spec)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
