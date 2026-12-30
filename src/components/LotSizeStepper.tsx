import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { NumericInput } from './NumericInput';

interface LotSizeStepperProps {
  value: number;
  onChange: (nextLot: number) => void;
  ariaLabel?: string;
  referenceLabel?: string;
  className?: string;
}

const MIN_LOT = 0.01;
const MAX_LOT = 100;
const STEP_LOT = 0.01;

function clampLot(raw: number): number {
  const rounded = Math.round(raw * 100) / 100;
  return Math.max(MIN_LOT, Math.min(MAX_LOT, rounded));
}

export const LotSizeStepper: React.FC<LotSizeStepperProps> = ({
  value,
  onChange,
  ariaLabel = 'Lot size',
  referenceLabel,
  className = '',
}) => {
  const safeVal = Number.isFinite(value) && value > 0 ? clampLot(value) : MIN_LOT;

  const adjust = (delta: number) => {
    const next = clampLot(safeVal + delta);
    if (next !== safeVal) onChange(next);
  };

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-lg border border-[var(--skin-border)] bg-[var(--skin-panel)] px-1.5 py-0.5 shrink-0 ${className}`}
    >
      <span className="text-[10px] font-display font-extrabold uppercase tracking-wide text-[var(--skin-muted)] pl-0.5 shrink-0">
        Lot
      </span>
      <button
        type="button"
        onClick={() => adjust(-STEP_LOT)}
        disabled={safeVal <= MIN_LOT}
        aria-label="Decrease lot size"
        className="w-6 h-6 rounded border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] hover:bg-[var(--skin-elevated)] active:scale-95 disabled:opacity-35 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </button>
      <NumericInput
        aria-label={ariaLabel}
        min={MIN_LOT}
        max={MAX_LOT}
        step={STEP_LOT}
        value={value}
        onValueChange={(v) => {
          onChange(clampLot(v));
        }}
        className="w-14 h-6 px-1.5 rounded bg-[var(--skin-inset)] border border-[var(--skin-border)] text-center text-[11px] font-mono font-extrabold text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
      />
      <button
        type="button"
        onClick={() => adjust(STEP_LOT)}
        disabled={safeVal >= MAX_LOT}
        aria-label="Increase lot size"
        className="w-6 h-6 rounded border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] hover:bg-[var(--skin-elevated)] active:scale-95 disabled:opacity-35 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
      >
        <ChevronUp className="w-3.5 h-3.5" />
      </button>
      {referenceLabel && (
        <span className="hidden lg:inline text-[10.5px] font-mono font-bold text-[var(--skin-accent)] pl-1.5 ml-0.5 border-l border-[var(--skin-border)] whitespace-nowrap">
          {referenceLabel}
        </span>
      )}
    </div>
  );
};
