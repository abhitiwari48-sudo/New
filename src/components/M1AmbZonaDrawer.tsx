import React from 'react';
import { X, RotateCcw, Power } from 'lucide-react';
import type {
  M1AmbZonaComputed,
  M1AmbZonaConfig,
  ManualRiskConfig,
  PairSymbol,
  SignalEngineMode,
} from '../types/trading';
import { DEFAULT_M1_AMB_ZONA_CONFIG } from '../engine/m1AmbZonaPivot';
import { NumericInput } from './NumericInput';
import { clampPreTradeVerifyMs } from '../engine/fakeTradeFilter';

interface M1AmbZonaDrawerProps {
  open: boolean;
  onClose: () => void;
  config: M1AmbZonaConfig;
  onChange: (next: M1AmbZonaConfig) => void;
  ambData: M1AmbZonaComputed;
  engineMode: SignalEngineMode;
  onToggleEngineMode: (mode: SignalEngineMode) => void;
  isEnabled?: boolean;
  onToggleEnabled?: () => void;
  pair?: PairSymbol;
  livePrice?: number | null;
  manualRisk?: ManualRiskConfig;
  onChangeManualRisk?: (next: ManualRiskConfig) => void;
  onFlushSave?: () => void;
}

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-[10.5px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-accent)] pt-3 pb-1 border-b border-[var(--skin-border)]/70">
    {children}
  </div>
);

const ToggleRow: React.FC<{
  label: string;
  checked: boolean;
  onToggle: () => void;
  hint?: string;
}> = ({ label, checked, onToggle, hint }) => (
  <div className="flex items-center justify-between gap-3 py-1.5">
    <div className="min-w-0">
      <div className="text-xs font-semibold text-[var(--skin-text)] leading-snug">{label}</div>
      {hint && <div className="text-[10px] text-[var(--skin-dim)] mt-0.5">{hint}</div>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border transition-colors ${
        checked
          ? 'bg-[var(--skin-bull)] border-[var(--skin-bull)]'
          : 'bg-[var(--skin-inset)] border-[var(--skin-border)]'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform mt-[1px] ${
          checked ? 'translate-x-4' : 'translate-x-[1px]'
        }`}
      />
    </button>
  </div>
);

const NumberRow: React.FC<{
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step = 0.1, onChange }) => (
  <div className="flex items-center justify-between gap-3 py-1.5">
    <span className="text-xs font-semibold text-[var(--skin-text)] leading-snug">{label}</span>
    <NumericInput
      value={Number.isFinite(value) ? value : 0}
      min={min}
      max={max}
      step={step}
      onValueChange={onChange}
      className="w-24 px-2 py-1 text-left font-mono text-xs font-bold rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
    />
  </div>
);

const SelectRow = <T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (val: T) => void;
}) => (
  <div className="flex items-center justify-between gap-3 py-1.5">
    <span className="text-xs font-semibold text-[var(--skin-text)] leading-snug">{label}</span>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className="px-2 py-1 font-mono text-xs font-bold rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
    >
      {options.map((opt) => (
        <option key={opt} value={opt}>
          {opt}
        </option>
      ))}
    </select>
  </div>
);

export const M1AmbZonaDrawer: React.FC<M1AmbZonaDrawerProps> = ({
  open,
  onClose,
  config,
  onChange,
  ambData,
  engineMode,
  onToggleEngineMode,
  isEnabled,
  onToggleEnabled,
  onFlushSave,
}) => {
  if (!open) return null;

  const isActive = engineMode === 'amb_zona';
  const toggle = (key: keyof M1AmbZonaConfig) =>
    onChange({ ...config, [key]: !config[key] });
  const set = <K extends keyof M1AmbZonaConfig>(key: K, val: M1AmbZonaConfig[K]) =>
    onChange({ ...config, [key]: val });

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60">
      <div className="relative flex flex-col w-full max-w-md h-full bg-[var(--skin-panel)] border-l-2 border-[var(--skin-border)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b-2 border-[var(--skin-border)] bg-[var(--skin-elevated)]">
          <div className="min-w-0">
            <h2 className="text-sm font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)] truncate">
              AMB-2.0
            </h2>
            <p className="text-[10.5px] font-mono text-[var(--skin-muted)]">
              RANGE CLIMAX + REJECTION · 5m Exact Settings
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AMB-2.0 panel"
            className="p-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] hover:border-[var(--skin-accent)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Route Banner */}
        <div className="px-4 py-2.5 border-b border-[var(--skin-border)] bg-[var(--skin-inset)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[var(--skin-text)]">
              {isActive ? 'Active on Chart & Signals' : 'Running silently in background'}
            </div>
            <div className="text-[10px] font-mono text-[var(--skin-dim)]">
              Signals {ambData.signals.length} · BE {ambData.beExitCount} · EMA {ambData.emaExitCount} · OB {ambData.obBoxes.length}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onToggleEnabled
                ? onToggleEnabled()
                : onToggleEngineMode(isActive ? 'ambi' : 'amb_zona')
            }
            className={`touch-manipulation inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] border border-[var(--skin-border)] text-[11px] font-extrabold whitespace-nowrap cursor-pointer ${
              (isEnabled ?? isActive)
                ? 'bg-[var(--skin-bull)] text-white'
                : 'bg-[var(--skin-panel)] text-[var(--skin-text)] hover:border-[var(--skin-accent)]'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            <span>{(isEnabled ?? isActive) ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {/* Scrollable Body — All 38 inputs */}
        <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-0.5">
          <SectionTitle>GENERAL</SectionTitle>
          <ToggleRow
            label="OB Boxes Show Karo"
            checked={config.showOb}
            onToggle={() => toggle('showOb')}
          />
          <ToggleRow
            label="Dashboard Show Karo"
            checked={config.showDashboard}
            onToggle={() => toggle('showDashboard')}
          />

          <SectionTitle>STRATEGY FILTERS (V6.4)</SectionTitle>
          <ToggleRow
            label="EMA 9 Momentum Direction ON/OFF"
            checked={config.useEma9Mom}
            onToggle={() => toggle('useEma9Mom')}
          />
          <ToggleRow
            label="EMA 9/21/55 Structure ON/OFF"
            checked={config.useEmaStruct}
            onToggle={() => toggle('useEmaStruct')}
          />
          <ToggleRow
            label="Session VWAP + DI / Money Flow ON/OFF"
            checked={config.useVwapDi}
            onToggle={() => toggle('useVwapDi')}
          />
          <ToggleRow
            label="Fast MACD (12,26,9) Direction ON/OFF"
            checked={config.useFastMacd}
            onToggle={() => toggle('useFastMacd')}
          />
          <ToggleRow
            label="RSI (14) Anti-Chase Zone ON/OFF"
            checked={config.useRsiZone}
            onToggle={() => toggle('useRsiZone')}
          />
          <ToggleRow
            label="OB Zone Filter ON/OFF"
            checked={config.useObFilter}
            onToggle={() => toggle('useObFilter')}
          />
          <NumberRow
            label="Min Score (5 me se kitne OK)"
            value={config.minScore}
            min={1}
            max={5}
            step={1}
            onChange={(v) => set('minScore', Math.max(1, Math.min(5, Math.round(v))))}
          />
          <NumberRow
            label="RSI BUY Min"
            value={config.rsiBuyMin}
            min={0}
            max={100}
            step={1}
            onChange={(v) => set('rsiBuyMin', Math.max(0, Math.min(100, v)))}
          />
          <NumberRow
            label="RSI BUY Max (Anti-Chase)"
            value={config.rsiBuyMax}
            min={0}
            max={100}
            step={1}
            onChange={(v) => set('rsiBuyMax', Math.max(0, Math.min(100, v)))}
          />

          <SectionTitle>RANGE CLIMAX FILTER (V6.4) - BUY + SELL</SectionTitle>
          <ToggleRow
            label="BUY Climax ON/OFF"
            checked={config.useVolClimaxBuy}
            onToggle={() => toggle('useVolClimaxBuy')}
          />
          <ToggleRow
            label="SELL Climax ON/OFF"
            checked={config.useVolClimaxSell}
            onToggle={() => toggle('useVolClimaxSell')}
          />
          <NumberRow
            label="Volume Climax Multiplier (Avg x)"
            value={config.volClimaxMult}
            min={1}
            step={0.1}
            onChange={(v) => set('volClimaxMult', Math.max(1, v))}
          />
          <NumberRow
            label="Candle Range Multiplier (ATR x)"
            value={config.rangeClimaxMult}
            min={0.5}
            step={0.1}
            onChange={(v) => set('rangeClimaxMult', Math.max(0.5, v))}
          />
          <NumberRow
            label="Climax Min Score Bina MACD (4 me se)"
            value={config.climaxMinScoreNm}
            min={1}
            max={4}
            step={1}
            onChange={(v) => set('climaxMinScoreNm', Math.max(1, Math.min(4, Math.round(v))))}
          />
          <NumberRow
            label="Rejection Wick Min %"
            value={config.rejectWickPct}
            min={0}
            max={100}
            step={1}
            onChange={(v) => set('rejectWickPct', Math.max(0, Math.min(100, v)))}
          />

          <SectionTitle>SIGNAL</SectionTitle>
          <SelectRow
            label="Sensitivity"
            value={config.sigMode}
            options={['EASY', 'NORMAL', 'STRICT'] as const}
            onChange={(v) => set('sigMode', v)}
          />
          <ToggleRow
            label="Volume Filter ON/OFF"
            checked={config.useVolumeFilter}
            onToggle={() => toggle('useVolumeFilter')}
          />
          <NumberRow
            label="Trade Close Cooldown (bars)"
            value={config.cooldownBars}
            min={0}
            step={1}
            onChange={(v) => set('cooldownBars', Math.max(0, Math.round(v)))}
          />

          <SectionTitle>FAKE TRADE FILTER &amp; PRE-TRADE VERIFY</SectionTitle>
          <ToggleRow
            label="Fake Trade Filter (5,000-Run Audit)"
            checked={config.useFakeTradeFilter !== false}
            onToggle={() => set('useFakeTradeFilter', config.useFakeTradeFilter === false)}
            hint="Blocks fake breakouts, wick sweeps, low-volume traps, chop & high SL risk before placing AMB-2.0 trades."
          />
          <NumberRow
            label="Pre-Trade Verify Window (0–5000 ms)"
            value={clampPreTradeVerifyMs(config.preTradeVerifyMs)}
            min={0}
            max={5000}
            step={100}
            onChange={(v) => set('preTradeVerifyMs', clampPreTradeVerifyMs(v))}
          />
          <p className="text-[10px] font-mono text-[var(--skin-muted)] pb-1">
            Holds &amp; verifies live price logic for {clampPreTradeVerifyMs(config.preTradeVerifyMs)}ms (max 5000ms) before placing order.
          </p>

          <SectionTitle>SL / TP &amp; TRAILING BREAKEVEN (MANUAL)</SectionTitle>
          <p className="text-[10px] font-mono text-[var(--skin-muted)] pb-1">
            Saved values unchanged — edit any SL, TP, Buffer or BE setting manually.
          </p>
          <SelectRow
            label="SL/TP Hit Trigger"
            value={config.slTrigger}
            options={['Wick', 'Close'] as const}
            onChange={(v) => set('slTrigger', v)}
          />
          <SelectRow
            label="SL Method"
            value={config.slMethod}
            options={['Signal Candle', 'Manual Distance', 'ATR'] as const}
            onChange={(v) => set('slMethod', v)}
          />
          <NumberRow
            label="Manual SL ($ @ 0.01 lot)"
            value={config.slManual}
            min={0}
            step={0.5}
            onChange={(v) => set('slManual', Math.max(0, v))}
          />
          {config.slMethod !== 'Manual Distance' && (
            <p className="px-3 -mt-1 text-[10px] font-mono text-[var(--skin-accent)]">
              Switch SL Method to &quot;Manual Distance&quot; to apply ${config.slManual}.
            </p>
          )}
          <NumberRow
            label="ATR Length (SL)"
            value={config.slAtrLen}
            min={1}
            step={1}
            onChange={(v) => set('slAtrLen', Math.max(1, Math.round(v)))}
          />
          <NumberRow
            label="ATR Multiplier (SL)"
            value={config.slAtrMult}
            min={0.1}
            step={0.1}
            onChange={(v) => set('slAtrMult', Math.max(0.1, v))}
          />
          <NumberRow
            label="SL Buffer (ATR Mult - Signal Candle)"
            value={config.slBufferMult}
            min={0}
            step={0.05}
            onChange={(v) => set('slBufferMult', Math.max(0, v))}
          />
          <SelectRow
            label="TP Method"
            value={config.tpMethod}
            options={['RR Multiple', 'Manual Distance'] as const}
            onChange={(v) => set('tpMethod', v)}
          />
          <NumberRow
            label="TP Risk:Reward"
            value={config.tpRr}
            min={0.1}
            step={0.1}
            onChange={(v) => set('tpRr', Math.max(0.1, v))}
          />
          <NumberRow
            label="Manual TP ($ @ 0.01 lot)"
            value={config.tpManual}
            min={0}
            step={0.5}
            onChange={(v) => set('tpManual', Math.max(0, v))}
          />
          {config.tpMethod !== 'Manual Distance' && (
            <p className="px-3 -mt-1 text-[10px] font-mono text-[var(--skin-accent)]">
              Switch TP Method to &quot;Manual Distance&quot; to apply ${config.tpManual}.
            </p>
          )}
          <ToggleRow
            label="3-Stage Smart BE+ ON/OFF"
            checked={config.useBe}
            onToggle={() => toggle('useBe')}
            hint={
              config.useBe
                ? `Stage 1: +$${config.beTriggerUsd.toFixed(2)} -> +$0.35 lock (trail $${config.beTrailUsd.toFixed(2)}) · Stage 2: +$3.00 -> 55% · Stage 3: +$5.50+ -> 75% (Browser + 24/7 Server + MT5 sync).`
                : 'OFF: Trade sirf SL / TP / EMA Exit par close hoga.'
            }
          />
          <NumberRow
            label="BE Activation ($)"
            value={config.beTriggerUsd}
            min={0.1}
            step={0.1}
            onChange={(v) => set('beTriggerUsd', Math.max(0.1, v))}
          />
          <NumberRow
            label="BE Trail ($) - Sirf Aage Badhega"
            value={config.beTrailUsd}
            min={0.1}
            step={0.1}
            onChange={(v) => set('beTrailUsd', Math.max(0.1, v))}
          />

          <SectionTitle>EMA EXIT</SectionTitle>
          <ToggleRow
            label="EMA EXIT ON/OFF (Master)"
            checked={config.useEmaExit}
            onToggle={() => toggle('useEmaExit')}
          />
          <ToggleRow
            label="EMA 9 Cross Exit ON/OFF"
            checked={config.useEma9Exit}
            onToggle={() => toggle('useEma9Exit')}
          />
          <ToggleRow
            label="EMA 3/5 Cross Exit ON/OFF"
            checked={config.useEma3Exit}
            onToggle={() => toggle('useEma3Exit')}
          />
          <NumberRow
            label="EMA Exit Min Bars in Trade"
            value={config.emaExitMinBars}
            min={0}
            step={1}
            onChange={(v) => set('emaExitMinBars', Math.max(0, Math.round(v)))}
          />

          <SectionTitle>PNL / DASHBOARD</SectionTitle>
          <NumberRow
            label="$1 Move = $ PnL (0.01 lot)"
            value={config.dollarPer1}
            min={0.01}
            step={0.01}
            onChange={(v) => set('dollarPer1', Math.max(0.01, v))}
          />
          <SelectRow
            label="Dashboard Position"
            value={config.tblPosIn}
            options={['Top Right', 'Top Left', 'Bottom Right', 'Bottom Left'] as const}
            onChange={(v) => set('tblPosIn', v)}
          />
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t-2 border-[var(--skin-border)] bg-[var(--skin-elevated)] space-y-2">
          <div className="text-[10.5px] font-mono text-[var(--skin-bull)] text-center">
            Auto-saves permanently · updates all trades &amp; reports live
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_M1_AMB_ZONA_CONFIG })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-xs font-bold text-[var(--skin-text)] hover:border-[var(--skin-accent)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Photo Defaults</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onToggleEngineMode('amb_zona');
                onFlushSave?.();
                onClose();
              }}
              className="funky-btn-primary px-3.5 py-1.5 rounded-[3px] text-xs font-extrabold cursor-pointer"
            >
              {isActive ? 'Save & Apply' : 'Use AMB-2.0'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
