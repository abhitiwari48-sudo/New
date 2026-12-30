import React from 'react';
import { Activity, Layers, Power, RotateCcw, X } from 'lucide-react';
import type { AmbiComputed, AmbiConfig, SignalEngineMode } from '../types/trading';
import { DEFAULT_AMBI_CONFIG } from '../engine/ambiEngine';
import { NumericInput } from './NumericInput';

interface AmbiDrawerProps {
  open: boolean;
  onClose: () => void;
  config: AmbiConfig;
  onChange: (next: AmbiConfig) => void;
  ambiData: AmbiComputed;
  engineMode: SignalEngineMode;
  onToggleEngineMode: (next: SignalEngineMode) => void;
  isEnabled?: boolean;
  onToggleEnabled?: () => void;
  onFlushSave?: () => void;
}

const ToggleRow: React.FC<{
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}> = ({ label, description, checked, disabled, onToggle }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onToggle}
    className={`w-full flex items-center justify-between gap-3 py-2 px-3 rounded-lg text-left transition-colors ${
      disabled ? 'opacity-45 cursor-not-allowed' : 'hover:bg-[var(--skin-elevated)] cursor-pointer'
    }`}
  >
    <div className="min-w-0">
      <div className="text-xs font-semibold text-[var(--skin-text)] leading-snug">{label}</div>
      {description && (
        <div className="text-[11px] text-[var(--skin-muted)] leading-snug mt-0.5">{description}</div>
      )}
    </div>
    <div
      className="w-9 h-5 rounded-full shrink-0 transition-colors p-0.5"
      style={{
        backgroundColor: checked && !disabled ? 'var(--skin-accent)' : 'var(--skin-border-strong)',
      }}
    >
      <div
        className={`w-4 h-4 rounded-full bg-[var(--skin-accent-ink)] transition-transform ${
          checked && !disabled ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </div>
  </button>
);

const NumberField: React.FC<{
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step = 1, disabled, onChange }) => (
  <label className="block">
    <span className="block text-[11px] font-semibold text-[var(--skin-muted)] mb-1 truncate">
      {label}
    </span>
    <NumericInput
      value={value}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      onValueChange={onChange}
      className="w-full px-2.5 py-1.5 rounded bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono font-bold text-[var(--skin-text)] disabled:opacity-50"
    />
  </label>
);

const TextField: React.FC<{
  label: string;
  value: string;
  placeholder?: string;
  disabled?: boolean;
  onChange: (v: string) => void;
}> = ({ label, value, placeholder, disabled, onChange }) => (
  <label className="block">
    <span className="block text-[11px] font-semibold text-[var(--skin-muted)] mb-1 truncate">
      {label}
    </span>
    <input
      type="text"
      value={value}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-2.5 py-1.5 rounded bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono font-bold text-[var(--skin-text)] disabled:opacity-50"
    />
  </label>
);

const ColorField: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
}> = ({ label, value, onChange }) => (
  <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[var(--skin-inset)] border border-[var(--skin-border)] cursor-pointer">
    <span className="text-[11px] font-semibold text-[var(--skin-muted)] truncate">{label}</span>
    <div className="flex items-center gap-1.5 shrink-0">
      <span className="text-[10px] font-mono text-[var(--skin-dim)] uppercase">{value}</span>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-5 h-5 rounded border border-[var(--skin-border)] bg-transparent cursor-pointer p-0"
      />
    </div>
  </label>
);

const SelectRow = <T extends string>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  disabled?: boolean;
  onChange: (v: T) => void;
}) => (
  <div className="px-3 py-1.5">
    <div className="text-[11px] font-semibold text-[var(--skin-muted)] mb-1">{label}</div>
    <div
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${Math.min(options.length, 3)}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          disabled={disabled}
          onClick={() => onChange(opt)}
          className={`px-2 py-1.5 rounded text-[11px] font-semibold border cursor-pointer disabled:opacity-45 truncate ${
            value === opt
              ? 'border-[var(--skin-accent)] bg-[var(--skin-elevated)] text-[var(--skin-accent)]'
              : 'border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-muted)]'
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  </div>
);

const SectionHeader: React.FC<{ title: string }> = ({ title }) => (
  <div className="pb-1.5 pt-2 border-b border-[var(--skin-border)]">
    <h3 className="text-xs font-display font-extrabold uppercase tracking-wider text-[var(--skin-accent)]">
      {title}
    </h3>
  </div>
);

export const AmbiDrawer: React.FC<AmbiDrawerProps> = ({
  open,
  onClose,
  config,
  onChange,
  ambiData,
  engineMode,
  onToggleEngineMode,
  isEnabled,
  onToggleEnabled,
  onFlushSave,
}) => {
  if (!open) return null;

  const isActive = engineMode === 'ambi';
  const db = ambiData.dashboard;
  const set = <K extends keyof AmbiConfig>(key: K, val: AmbiConfig[K]) => {
    onChange({ ...config, [key]: val });
  };
  const toggle = (key: keyof AmbiConfig) => {
    onChange({ ...config, [key]: !config[key] } as AmbiConfig);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-[490px] h-full bg-[var(--skin-panel)] border-l border-[var(--skin-border-strong)] flex flex-col shadow-2xl">
        <div className="h-[3px] w-full funky-accent-bar shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--skin-border)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Activity className="w-5 h-5 text-[var(--skin-pop)] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-display font-extrabold text-[var(--skin-text)] truncate">
                AMB
              </h2>
              <p className="text-xs text-[var(--skin-muted)] font-mono tabular-nums truncate">
                Full Settings · SCOB · VP v12 · Retest · MACD · RSI/EMA Exit · TD Seq
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AMB settings"
            className="p-2 rounded-lg text-[var(--skin-muted)] hover:text-[var(--skin-text)] hover:bg-[var(--skin-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Activation Banner */}
        <div className="px-5 py-3 border-b border-[var(--skin-border)] bg-[var(--skin-inset)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
              AMB Signal Routing
            </div>
            <div className="text-[11px] text-[var(--skin-muted)] truncate">
              {isActive ? 'Chart, signals, stats & compact table active via AMB' : 'Click ACTIVATE to switch terminal to AMB'}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_AMBI_CONFIG })}
              title="Reset to script defaults"
              className="p-2 rounded-md border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[var(--skin-muted)] hover:text-[var(--skin-accent)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onToggleEnabled
                  ? onToggleEnabled()
                  : onToggleEngineMode(isActive ? 'amb_zona' : 'ambi')
              }
              className={`touch-manipulation inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-display font-extrabold uppercase whitespace-nowrap cursor-pointer border-2 border-[var(--skin-border)] ${
                (isEnabled ?? isActive)
                  ? 'bg-[var(--skin-bull)] text-white'
                  : 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)]'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{(isEnabled ?? isActive) ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        {/* Compact Live Summary Strip */}
        <div className="px-5 py-2.5 border-b border-[var(--skin-border)] grid grid-cols-4 gap-2 font-mono tabular-nums text-center">
          <div className="p-1.5 rounded bg-[var(--skin-inset)] border border-[var(--skin-border)]">
            <div className="text-[10px] font-sans text-[var(--skin-dim)]">VP Buy/Sell</div>
            <div className="text-xs font-extrabold text-[var(--skin-text)]">
              {Math.round(db.buyPct)}/{Math.round(db.sellPct)}%
            </div>
          </div>
          <div className="p-1.5 rounded bg-[var(--skin-inset)] border border-[var(--skin-border)]">
            <div className="text-[10px] font-sans text-[var(--skin-dim)]">Volume</div>
            <div
              className="text-xs font-extrabold"
              style={{ color: db.volOk ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
            >
              {db.volNow.toFixed(db.volNow < 10 ? 2 : 0)}
            </div>
          </div>
          <div className="p-1.5 rounded bg-[var(--skin-inset)] border border-[var(--skin-border)]">
            <div className="text-[10px] font-sans text-[var(--skin-dim)]">MACD</div>
            <div
              className="text-xs font-extrabold"
              style={{ color: db.macdOk ? 'var(--skin-bull)' : 'var(--skin-bear)' }}
            >
              {db.macdTxt}
            </div>
          </div>
          <div className="p-1.5 rounded bg-[var(--skin-inset)] border border-[var(--skin-border)]">
            <div className="text-[10px] font-sans text-[var(--skin-dim)]">Trades</div>
            <div className="text-xs font-extrabold text-[var(--skin-accent)]">
              {db.totAllW}W/{db.totAllL}L/{db.totAllB}B
            </div>
          </div>
        </div>

        {/* Scrollable Full Settings — EVERY SINGLE Pine Input */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-4">
          {/* 1. Single Candle Order Block Settings */}
          <section className="space-y-1">
            <SectionHeader title="Single Candle Order Block (Pressure)" />
            <ToggleRow
              label="Show Single Candle Order Block (Pressure)"
              checked={config.showPressure}
              onToggle={() => toggle('showPressure')}
            />
            <SelectRow
              label="Mitigation Method"
              value={config.mitigationStyle}
              options={['Close', 'Wick'] as const}
              onChange={(v) => set('mitigationStyle', v)}
            />
            <div className="px-3 grid grid-cols-2 gap-2 py-1">
              <NumberField
                label="Show Last X Blocks"
                value={config.showLast}
                min={1}
                max={50}
                onChange={(v) => set('showLast', Math.max(1, Math.min(50, Math.round(v))))}
              />
              <div className="flex items-end">
                <ToggleRow
                  label="Apply Volatility Filter"
                  checked={config.volatilityFilter}
                  onToggle={() => toggle('volatilityFilter')}
                />
              </div>
            </div>
            <div className="px-3 grid grid-cols-2 gap-2 py-1">
              <ColorField
                label="Bullish Pressure"
                value={config.bullishScobColor}
                onChange={(v) => set('bullishScobColor', v)}
              />
              <ColorField
                label="Bearish Pressure"
                value={config.bearishScobColor}
                onChange={(v) => set('bearishScobColor', v)}
              />
            </div>
          </section>

          {/* 2. Performance */}
          <section className="space-y-1">
            <SectionHeader title="Performance (History Limit)" />
            <ToggleRow
              label="History Limit ON (Load Time Fix)"
              checked={config.useHistLimit}
              onToggle={() => toggle('useHistLimit')}
            />
            <div className="px-3 py-1">
              <NumberField
                label="Kitne Din Ka History Calculate Kare"
                value={config.histDays}
                min={1}
                max={365}
                onChange={(v) => set('histDays', Math.max(1, Math.round(v)))}
              />
            </div>
          </section>

          {/* 3. Special Color MA */}
          <section className="space-y-1">
            <SectionHeader title="Special EMA (Color MA)" />
            <ToggleRow
              label="Show Color MA"
              checked={config.showColorMa}
              onToggle={() => toggle('showColorMa')}
            />
            <SelectRow
              label="MA Type"
              value={config.matype}
              options={['EMA', 'SMA'] as const}
              onChange={(v) => set('matype', v)}
            />
            <SelectRow
              label="Source"
              value={config.srcx}
              options={['close', 'open', 'high', 'low', 'hl2', 'hlc3'] as const}
              onChange={(v) => set('srcx', v)}
            />
            <div className="px-3 grid grid-cols-2 gap-2 py-1">
              <NumberField
                label="MA Length"
                value={config.lengthx}
                min={2}
                onChange={(v) => set('lengthx', Math.max(2, Math.round(v)))}
              />
              <NumberField
                label="Trend Angle"
                value={config.angleX}
                min={1}
                onChange={(v) => set('angleX', Math.max(1, Math.round(v)))}
              />
              <NumberField
                label="Angle Lookback"
                value={config.lookbackw}
                min={1}
                onChange={(v) => set('lookbackw', Math.max(1, Math.round(v)))}
              />
              <NumberField
                label="ATR Period"
                value={config.atrPeriodx}
                min={1}
                onChange={(v) => set('atrPeriodx', Math.max(1, Math.round(v)))}
              />
            </div>
          </section>

          {/* 4. Buy/Sell Signal & Trend Features */}
          <section className="space-y-1">
            <SectionHeader title="Buy/Sell Signal & Trend Features" />
            <ToggleRow
              label="Buy/Sell Signal"
              checked={config.nbuysell}
              onToggle={() => toggle('nbuysell')}
            />
            <div className="px-3 py-1">
              <NumberField
                label="Sensitivity"
                value={config.nsensitivity}
                min={0.5}
                max={50}
                step={0.5}
                onChange={(v) => set('nsensitivity', Math.max(0.5, Math.min(50, v)))}
              />
            </div>
            <ToggleRow
              label="Trend Cloud (HMA 600)"
              checked={config.longTrendAverage}
              onToggle={() => toggle('longTrendAverage')}
            />
            <ToggleRow
              label="Trend Follower (Range Filter 22, 6)"
              checked={config.trendFollower}
              onToggle={() => toggle('trendFollower')}
            />
          </section>

          {/* 5. Session Time Filter */}
          <section className="space-y-1">
            <SectionHeader title="Session Time Filter (v2.1)" />
            <ToggleRow
              label="Session Filter ON/OFF"
              description="OFF = 24H signals · ON = signals only in session window"
              checked={config.useSession}
              onToggle={() => toggle('useSession')}
            />
            <div className="px-3 py-1">
              <TextField
                label="Trading Session (HHmm-HHmm)"
                value={config.sessionStr}
                placeholder="0920-2330"
                onChange={(v) => set('sessionStr', v)}
              />
            </div>
            <SelectRow
              label="Session Timezone"
              value={config.sessTz}
              options={['Asia/Kolkata (IST)', 'UTC', 'Exchange'] as const}
              onChange={(v) => set('sessTz', v)}
            />
          </section>

          {/* 6. Support & Resistance (MAIN OB) */}
          <section className="space-y-1">
            <SectionHeader title="Support & Resistance (MAIN OB)" />
            <ToggleRow
              label="Show Support & Resistance"
              checked={config.showsr}
              onToggle={() => toggle('showsr')}
            />
            <div className="px-3 grid grid-cols-3 gap-2 py-1">
              <NumberField
                label="Sensitivity"
                value={config.swingLength}
                min={2}
                onChange={(v) => set('swingLength', Math.max(2, Math.round(v)))}
              />
              <NumberField
                label="Zone Width"
                value={config.boxWidth}
                min={0.5}
                step={0.5}
                onChange={(v) => set('boxWidth', Math.max(0.5, v))}
              />
              <TextField
                label="Time Frame"
                value={config.resTf}
                placeholder="Chart"
                onChange={(v) => set('resTf', v)}
              />
            </div>
            <SelectRow
              label="Extend Box"
              value={config.boxExtendOption}
              options={['Right', 'Both'] as const}
              onChange={(v) => set('boxExtendOption', v)}
            />
            <div className="px-3 grid grid-cols-2 gap-2 py-1">
              <ColorField
                label="Support (Demand)"
                value={config.demandColor}
                onChange={(v) => set('demandColor', v)}
              />
              <ColorField
                label="Resistance (Supply)"
                value={config.supplyColor}
                onChange={(v) => set('supplyColor', v)}
              />
            </div>
          </section>

          {/* 7. Volume Pressure Signals (v12) */}
          <section className="space-y-1">
            <SectionHeader title="Volume Pressure Signals (v12)" />
            <ToggleRow
              label="Volume Pressure Buy/Sell Signal"
              checked={config.useVPSignal}
              onToggle={() => toggle('useVPSignal')}
            />
            <SelectRow
              label="Sensitivity Mode"
              value={config.sigMode}
              options={['EASY', 'NORMAL', 'STRICT'] as const}
              onChange={(v) => set('sigMode', v)}
            />
            <ToggleRow
              label="Volume Filter ON/OFF"
              description="OFF karo agar volume data nahi ya spot coin volume alag ho"
              checked={config.useVolumeFilter}
              onToggle={() => toggle('useVolumeFilter')}
            />
            <ToggleRow
              label="Max Volume Filter (Exhaustion Protection)"
              checked={config.useMaxVol}
              onToggle={() => toggle('useMaxVol')}
            />
            <ToggleRow
              label="Custom Volume Range (Fixed Values)"
              description="ON = Min/Max fixed values (3K–10K) · OFF = SMA multiplier"
              checked={config.useCustomVol}
              onToggle={() => toggle('useCustomVol')}
            />
            <div className="px-3 grid grid-cols-2 gap-2 py-1">
              <NumberField
                label="Custom Min Volume"
                value={config.customMinVol}
                min={0}
                step={100}
                onChange={(v) => set('customMinVol', Math.max(0, v))}
              />
              <NumberField
                label="Custom Max Volume"
                value={config.customMaxVol}
                min={0}
                step={100}
                onChange={(v) => set('customMaxVol', Math.max(0, v))}
              />
              <NumberField
                label="Custom Min Pressure %"
                value={config.minPressureIn}
                min={1}
                max={100}
                onChange={(v) => set('minPressureIn', Math.max(1, Math.min(100, Math.round(v))))}
              />
              <NumberField
                label="Custom Strong Candle Body %"
                value={config.strongBodyIn}
                min={0}
                max={100}
                onChange={(v) => set('strongBodyIn', Math.max(0, Math.min(100, Math.round(v))))}
              />
              <NumberField
                label="Volume Spike Multiplier"
                value={config.volSpikeMult}
                min={1}
                step={0.1}
                onChange={(v) => set('volSpikeMult', Math.max(1, v))}
              />
              <NumberField
                label="Volume Average Length"
                value={config.volLookback}
                min={1}
                onChange={(v) => set('volLookback', Math.max(1, Math.round(v)))}
              />
              <NumberField
                label="Max Volume Multiplier"
                value={config.maxVolMult}
                min={1}
                step={0.1}
                onChange={(v) => set('maxVolMult', Math.max(1, v))}
              />
            </div>
            <ToggleRow
              label="MA Trend Filter (200 EMA)"
              checked={config.useTrendFilter}
              onToggle={() => toggle('useTrendFilter')}
            />
            <ToggleRow
              label="Retest Confirmation ON/OFF"
              checked={config.useRetest}
              onToggle={() => toggle('useRetest')}
            />
            <div className="px-3 grid grid-cols-2 gap-2 py-1">
              <NumberField
                label="Retest Max Wait (bars)"
                value={config.retestMaxBars}
                min={1}
                onChange={(v) => set('retestMaxBars', Math.max(1, Math.round(v)))}
              />
              <NumberField
                label="Zone/Level Retest Max Dist (ATR)"
                value={config.retestZoneMaxAtr}
                min={0.5}
                step={0.5}
                onChange={(v) => set('retestZoneMaxAtr', Math.max(0.5, v))}
              />
            </div>
            <ToggleRow
              label="MAIN OB Support/Resistance Zone Retest"
              checked={config.useZoneRetest}
              onToggle={() => toggle('useZoneRetest')}
            />
            <ToggleRow
              label="Retest Rejection Filter"
              description="BUY = green candle close · SELL = red candle close"
              checked={config.useRetestReject}
              onToggle={() => toggle('useRetestReject')}
            />
            <SelectRow
              label="Entry/SL/TP Lock Point"
              value={config.entryLockMode}
              options={['Signal Candle', 'Retest Candle'] as const}
              onChange={(v) => set('entryLockMode', v)}
            />
            <ToggleRow
              label="Stale Signal Filter (Fake Instant-TP)"
              checked={config.useStaleFilter}
              onToggle={() => toggle('useStaleFilter')}
            />
            <div className="px-3 py-1">
              <NumberField
                label="Stale Filter Threshold (%)"
                value={config.staleMaxPct}
                min={1}
                max={100}
                step={5}
                onChange={(v) => set('staleMaxPct', Math.max(1, Math.min(100, v)))}
              />
            </div>
          </section>

          {/* 8. MTF S&R Retest */}
          <section className="space-y-1">
            <SectionHeader title="MTF S&R Retest (Latest S/R)" />
            <ToggleRow
              label="MTF S&R Levels Retest"
              checked={config.useMtfRetest}
              onToggle={() => toggle('useMtfRetest')}
            />
            <div className="px-3 grid grid-cols-3 gap-2 py-1">
              <TextField label="Timeframe 1" value={config.mtfTf1} onChange={(v) => set('mtfTf1', v)} />
              <TextField label="Timeframe 2" value={config.mtfTf2} onChange={(v) => set('mtfTf2', v)} />
              <TextField label="Timeframe 3" value={config.mtfTf3} onChange={(v) => set('mtfTf3', v)} />
            </div>
            <div className="px-3 grid grid-cols-3 gap-2 py-1">
              <NumberField
                label="MTF Pivot Lookback"
                value={config.mtfSwingLen}
                min={2}
                onChange={(v) => set('mtfSwingLen', Math.max(2, Math.round(v)))}
              />
              <NumberField
                label="Touch Tol (ATR)"
                value={config.mtfTouchTolAtr}
                min={0.05}
                step={0.05}
                onChange={(v) => set('mtfTouchTolAtr', Math.max(0.05, v))}
              />
              <NumberField
                label="Pivot Line Width"
                value={config.pivotLnWidth}
                min={1}
                max={6}
                onChange={(v) => set('pivotLnWidth', Math.max(1, Math.min(6, Math.round(v))))}
              />
            </div>
            <ToggleRow
              label="Latest Pivot Support Blue Lines (Har TF)"
              checked={config.showPivotLines}
              onToggle={() => toggle('showPivotLines')}
            />
          </section>

          {/* 9. Chart TF Pivot S/R Lines */}
          <section className="space-y-1">
            <SectionHeader title="Pivot S/R Lines (Chart TF)" />
            <ToggleRow
              label="Pivot S/R Lines Show Karo"
              checked={config.showSrLines}
              onToggle={() => toggle('showSrLines')}
            />
            <ToggleRow
              label="S/R Value Labels"
              checked={config.showSrLbl}
              onToggle={() => toggle('showSrLbl')}
            />
            <div className="px-3 grid grid-cols-3 gap-2 py-1">
              <ColorField label="Res" value={config.resColor} onChange={(v) => set('resColor', v)} />
              <ColorField label="Sup" value={config.supColor} onChange={(v) => set('supColor', v)} />
              <NumberField
                label="S/R Line Width"
                value={config.srWidth}
                min={1}
                max={6}
                onChange={(v) => set('srWidth', Math.max(1, Math.min(6, Math.round(v))))}
              />
            </div>
          </section>

          {/* 10. MACD Filter (v2.3) */}
          <section className="space-y-1">
            <SectionHeader title="MACD Filter (v2.3)" />
            <ToggleRow
              label="MACD Filter ON/OFF"
              checked={config.useMacdFilter}
              onToggle={() => toggle('useMacdFilter')}
            />
            <SelectRow
              label="MACD Mode"
              value={config.macdMode}
              options={['Histogram', 'Line Cross', 'Zero Line'] as const}
              onChange={(v) => set('macdMode', v)}
            />
            <div className="px-3 grid grid-cols-3 gap-2 py-1">
              <NumberField
                label="MACD Fast"
                value={config.macdFast}
                min={1}
                onChange={(v) => set('macdFast', Math.max(1, Math.round(v)))}
              />
              <NumberField
                label="MACD Slow"
                value={config.macdSlow}
                min={2}
                onChange={(v) => set('macdSlow', Math.max(2, Math.round(v)))}
              />
              <NumberField
                label="MACD Signal"
                value={config.macdSig}
                min={1}
                onChange={(v) => set('macdSig', Math.max(1, Math.round(v)))}
              />
            </div>
            <ToggleRow
              label="Retest Par Bhi MACD Check Karo"
              checked={config.useMacdRetest}
              onToggle={() => toggle('useMacdRetest')}
            />
          </section>

          {/* 11. TP / SL Settings & SL Buffer & Exits & BE */}
          <section className="space-y-1">
            <SectionHeader title="TP / SL Settings (Manual)" />
            <SelectRow
              label="SL Method"
              value={config.slMethod}
              options={['Signal Candle', 'Manual Distance', 'ATR'] as const}
              onChange={(v) => set('slMethod', v)}
            />
            <div className="px-3 grid grid-cols-3 gap-2 py-1">
              <NumberField
                label="Manual SL ($ @ 0.01)"
                value={config.slManual}
                min={0}
                step={0.5}
                onChange={(v) => set('slManual', Math.max(0, v))}
              />
              <NumberField
                label="ATR Length (SL)"
                value={config.slAtrLen}
                min={1}
                onChange={(v) => set('slAtrLen', Math.max(1, Math.round(v)))}
              />
              <NumberField
                label="ATR Mult (SL)"
                value={config.slAtrMult}
                min={0.1}
                step={0.1}
                onChange={(v) => set('slAtrMult', Math.max(0.1, v))}
              />
            </div>
            {config.slMethod !== 'Manual Distance' && (
              <p className="px-3 text-[10px] font-mono text-[var(--skin-accent)]">
                Switch SL Method to &quot;Manual Distance&quot; to apply ${config.slManual}.
              </p>
            )}
            <SelectRow
              label="TP Method"
              value={config.tpMethod}
              options={['RR Multiple', 'Manual Distance'] as const}
              onChange={(v) => set('tpMethod', v)}
            />
            <div className="px-3 grid grid-cols-2 gap-2 py-1">
              <NumberField
                label="TP Risk:Reward (Full TP)"
                value={config.tpRr}
                min={0.1}
                step={0.1}
                onChange={(v) => set('tpRr', Math.max(0.1, v))}
              />
              <NumberField
                label="Manual TP ($ @ 0.01)"
                value={config.tpManual}
                min={0}
                step={0.5}
                onChange={(v) => set('tpManual', Math.max(0, v))}
              />
            </div>
            {config.tpMethod !== 'Manual Distance' && (
              <p className="px-3 text-[10px] font-mono text-[var(--skin-accent)]">
                Switch TP Method to &quot;Manual Distance&quot; to apply ${config.tpManual}.
              </p>
            )}
            <SelectRow
              label="SL Hit Trigger"
              value={config.slTrigger}
              options={['Wick', 'Close'] as const}
              onChange={(v) => set('slTrigger', v)}
            />
            <ToggleRow
              label="SL/TP Hit Lines + Labels Show Karo"
              checked={config.showHitLines}
              onToggle={() => toggle('showHitLines')}
            />
            <ToggleRow
              label="SL Buffer ON (Wick SL se bachav)"
              checked={config.useSlBuffer}
              onToggle={() => toggle('useSlBuffer')}
            />
            <div className="px-3 grid grid-cols-2 gap-2 py-1">
              <NumberField
                label="SL Buffer ATR Length"
                value={config.slBufferLen}
                min={1}
                onChange={(v) => set('slBufferLen', Math.max(1, Math.round(v)))}
              />
              <NumberField
                label="SL Buffer Mult (ATR)"
                value={config.slBufferMult}
                min={0}
                step={0.05}
                onChange={(v) => set('slBufferMult', Math.max(0, v))}
              />
            </div>
            <ToggleRow
              label="EMA 3/5 Exit ON/OFF"
              checked={config.useEmaExit}
              onToggle={() => toggle('useEmaExit')}
            />
            <ToggleRow
              label="RSI Exit ON/OFF"
              checked={config.useRsiExit}
              onToggle={() => toggle('useRsiExit')}
            />
            <div className="px-3 grid grid-cols-3 gap-2 py-1">
              <NumberField
                label="RSI Length"
                value={config.rsiLen}
                min={1}
                onChange={(v) => set('rsiLen', Math.max(1, Math.round(v)))}
              />
              <NumberField
                label="RSI OB Exit"
                value={config.rsiOB}
                min={1}
                max={100}
                onChange={(v) => set('rsiOB', Math.max(1, Math.min(100, v)))}
              />
              <NumberField
                label="RSI OS Exit"
                value={config.rsiOS}
                min={0}
                max={99}
                onChange={(v) => set('rsiOS', Math.max(0, Math.min(99, v)))}
              />
            </div>
            <div className="px-3 grid grid-cols-2 gap-2 py-1">
              <NumberField
                label="Exit Confirmation (bars)"
                value={config.revExitConfirm}
                min={1}
                max={50}
                onChange={(v) => set('revExitConfirm', Math.max(1, Math.min(50, Math.round(v))))}
              />
              <NumberField
                label="Min Bars in Trade"
                value={config.revExitMinBars}
                min={0}
                max={200}
                onChange={(v) => set('revExitMinBars', Math.max(0, Math.min(200, Math.round(v))))}
              />
            </div>
            <ToggleRow
              label="3-Stage Smart BE+ ON/OFF"
              checked={config.useBreakEven}
              onToggle={() => toggle('useBreakEven')}
            />
            <div className="px-3 grid grid-cols-2 gap-2 py-1">
              <NumberField
                label="BE Stage 1 ($ profit)"
                value={config.beTriggerUsd}
                min={0.1}
                step={0.1}
                onChange={(v) => set('beTriggerUsd', Math.max(0.1, v))}
              />
              <NumberField
                label="Stage 1 Trail Gap ($)"
                value={config.beTrailUsd}
                min={0.1}
                step={0.1}
                onChange={(v) => set('beTrailUsd', Math.max(0.1, v))}
              />
            </div>
            <div className="px-3 pb-1 text-[10px] font-mono text-[var(--skin-muted)]">
              {config.useBreakEven
                ? `Stage 1: +$${config.beTriggerUsd.toFixed(2)} -> +$0.35 lock (trail $${config.beTrailUsd.toFixed(2)}) · Stage 2: +$3.00 -> 55% · Stage 3: +$5.50+ -> 75% (Browser + 24/7 Server sync).`
                : 'OFF: 3-Stage Smart BE+ band hai · Sirf normal SL/TP aur exit rules active.'}
            </div>
          </section>

          {/* 12. Stats Settings (Daily Reset) & Table & TD Sequential */}
          <section className="space-y-1 pb-4">
            <SectionHeader title="Stats Settings, Dashboard Table & TD Seq" />
            <ToggleRow
              label="Daily Reset ON (Win/SL/Win% roz reset)"
              checked={config.useDailyReset}
              onToggle={() => toggle('useDailyReset')}
            />
            <SelectRow
              label="Reset Timezone"
              value={config.resetTimezone}
              options={['Exchange', 'UTC+5:30 (IST)', 'UTC'] as const}
              onChange={(v) => set('resetTimezone', v)}
            />
            <ToggleRow
              label="PnL $ Mode (Dollar me)"
              checked={config.useDollarPnl}
              onToggle={() => toggle('useDollarPnl')}
            />
            <div className="px-3 py-1">
              <NumberField
                label="$1 Price Move = Kitna $ PnL"
                value={config.dollarPer1}
                min={0.01}
                step={0.01}
                onChange={(v) => set('dollarPer1', Math.max(0.01, v))}
              />
            </div>
            <SelectRow
              label="Table Position"
              value={config.tblPosIn}
              options={['Top Right', 'Top Left', 'Middle Right', 'Bottom Right', 'Bottom Left'] as const}
              onChange={(v) => set('tblPosIn', v)}
            />
            <SelectRow
              label="Table Text Size"
              value={config.tblTxtSz}
              options={['Tiny', 'Small'] as const}
              onChange={(v) => set('tblTxtSz', v)}
            />
            <ToggleRow
              label="Checklist Rows Show Karo (1-6)"
              checked={config.showChecklist}
              onToggle={() => toggle('showChecklist')}
            />
            <ToggleRow
              label="TD Sequential (7 / 8 / ⛔ / ✅)"
              checked={config.showTdSequential}
              onToggle={() => toggle('showTdSequential')}
            />
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--skin-border)] bg-[var(--skin-inset)] space-y-2">
          <div className="text-[10.5px] font-mono text-[var(--skin-bull)] text-center">
            Auto-saves permanently · updates all trades &amp; reports live
          </div>
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onToggleEngineMode('ambi');
                onFlushSave?.();
                onClose();
              }}
              className="funky-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-extrabold whitespace-nowrap cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{isActive ? 'Using AMB' : 'Activate AMB'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onFlushSave?.();
                onClose();
              }}
              className="funky-btn-secondary px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Save &amp; Apply
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
