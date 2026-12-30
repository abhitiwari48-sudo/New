import React from 'react';
import { Layers, Power, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type {
  CoreIndicatorConfig,
  LuxAlgoComputed,
  LuxAlgoConfig,
  ManualRiskConfig,
} from '../types/trading';
import { countActiveLuxModules, DEFAULT_LUX_ALGO_CONFIG, LUX_PRESETS } from '../engine/presets';
import { NumericInput } from './NumericInput';
import { clampPreTradeVerifyMs } from '../engine/fakeTradeFilter';

interface LuxAlgoDrawerProps {
  open: boolean;
  onClose: () => void;
  config: LuxAlgoConfig;
  onChange: (next: LuxAlgoConfig) => void;
  luxData: LuxAlgoComputed;
  onToggleMaster?: () => void;
  coreConfig?: CoreIndicatorConfig;
  onChangeCore?: (next: CoreIndicatorConfig) => void;
  manualRisk?: ManualRiskConfig;
  onChangeManualRisk?: (next: ManualRiskConfig) => void;
  onFlushSave?: () => void;
}

const ManualNumberField: React.FC<{
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  labelClassName?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step = 1, labelClassName, onChange }) => (
  <label className="block">
    <span className={`block text-[11px] font-semibold mb-1 truncate ${labelClassName ?? 'text-[var(--skin-muted)]'}`}>
      {label}
    </span>
    <NumericInput
      value={Number.isFinite(value) ? value : 0}
      min={min}
      max={max}
      step={step}
      onValueChange={onChange}
      className="w-full px-2.5 py-1.5 rounded bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono font-bold text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
    />
  </label>
);

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onToggle: () => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  label,
  description,
  checked,
  disabled,
  onToggle,
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onToggle}
    className={`w-full flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg text-left transition-colors ${
      disabled
        ? 'opacity-45 cursor-not-allowed'
        : 'hover:bg-[var(--skin-elevated)] cursor-pointer'
    }`}
  >
    <div className="min-w-0">
      <div className="text-sm font-semibold text-[var(--skin-text)] leading-snug">{label}</div>
      <div className="text-xs text-[var(--skin-muted)] leading-snug mt-0.5">{description}</div>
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

export const LuxAlgoDrawer: React.FC<LuxAlgoDrawerProps> = ({
  open,
  onClose,
  config,
  onChange,
  luxData,
  onToggleMaster,
  coreConfig,
  onChangeCore,
  manualRisk,
  onChangeManualRisk,
  onFlushSave,
}) => {
  if (!open) return null;

  const activeCount = countActiveLuxModules(config);
  const isMasterOn = activeCount > 0;
  const handleToggleMaster = () => {
    if (onToggleMaster) {
      onToggleMaster();
    } else {
      onChange(isMasterOn ? LUX_PRESETS.all_off.config : DEFAULT_LUX_ALGO_CONFIG);
    }
  };

  const toggle = (key: keyof LuxAlgoConfig) => {
    onChange({ ...config, [key]: !config[key] });
  };

  const activeOBCount = luxData.orderBlocks.filter((o) => !o.mitigated).length;
  const activeFvgCount = luxData.fvgs.filter((f) => !f.filled).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-[440px] h-full bg-[var(--skin-panel)] border-l border-[var(--skin-border-strong)] flex flex-col shadow-2xl">
        {/* Top Trim */}
        <div className="h-[3px] w-full funky-accent-bar shrink-0" />

        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[var(--skin-border)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Layers className="w-5 h-5 text-[var(--skin-accent)] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-display font-extrabold text-[var(--skin-text)] truncate">
                Ark Algo Indicator Suite
              </h2>
              <p className="text-xs text-[var(--skin-muted)] font-mono tabular-nums">
                {activeCount} / 20 modules active · SMC {luxData.smcBias}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ark Algo panel"
            className="p-2 rounded-lg text-[var(--skin-muted)] hover:text-[var(--skin-text)] hover:bg-[var(--skin-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Master Ark Algo ON / OFF Banner */}
        <div className="px-5 py-3.5 border-b border-[var(--skin-border)] bg-[var(--skin-inset)] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                Ark Algo Suite Master
              </div>
              <div className="text-[11px] text-[var(--skin-muted)]">
                {isMasterOn
                  ? `${activeCount}/20 Ark Algo chart overlays & modules active`
                  : 'Ark Algo overlays are OFF · Switch ON to restore full 20/20 suite'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleMaster}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-display font-extrabold uppercase whitespace-nowrap shrink-0 cursor-pointer border-2 border-[var(--skin-border)] ${
                isMasterOn
                  ? 'bg-[var(--skin-bull)] text-white shadow-[var(--skin-pop-shadow-sm)]'
                  : 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)] shadow-[var(--skin-pop-shadow-sm)]'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{isMasterOn ? 'ACTIVE ON' : 'TURN ON'}</span>
            </button>
          </div>
        </div>

        {/* 1-Click Suite Presets */}
        <div className="px-5 py-3.5 border-b border-[var(--skin-border)] bg-[var(--skin-inset)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[var(--skin-muted)]">Quick Suite Presets</span>
            <button
              type="button"
              onClick={() => onChange(DEFAULT_LUX_ALGO_CONFIG)}
              className="flex items-center gap-1 text-xs font-semibold text-[var(--skin-muted)] hover:text-[var(--skin-accent)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(LUX_PRESETS).map(([id, preset]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChange(preset.config)}
                className="px-3 py-2 text-left rounded-lg border border-[var(--skin-border)] bg-[var(--skin-panel)] hover:border-[var(--skin-accent)] hover:bg-[var(--skin-elevated)] transition-colors cursor-pointer"
              >
                <div className="text-xs font-bold text-[var(--skin-text)] truncate">{preset.name}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Modules */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {/* Live Structural Snapshot */}
          <div className="grid grid-cols-3 gap-3 pb-4 border-b border-[var(--skin-border)] font-mono tabular-nums">
            <div>
              <div className="text-[11px] font-sans text-[var(--skin-dim)]">Active OBs</div>
              <div className="text-base font-extrabold text-[var(--skin-text)] mt-0.5">{activeOBCount}</div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-[var(--skin-dim)]">Open FVGs</div>
              <div className="text-base font-extrabold text-[var(--skin-cyan)] mt-0.5">{activeFvgCount}</div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-[var(--skin-dim)]">Liq Sweeps</div>
              <div className="text-base font-extrabold text-[var(--skin-accent)] mt-0.5">
                {luxData.liquiditySweeps.length}
              </div>
            </div>
          </div>

          {/* 1. Smart Money Concepts (SMC) */}
          <section className="space-y-1">
            <div className="flex items-center justify-between pb-1.5 border-b border-[var(--skin-border)]">
              <h3 className="text-sm font-display font-bold text-[var(--skin-accent)]">
                01. Smart Money Concepts (SMC)
              </h3>
              <button
                type="button"
                onClick={() => toggle('smcEnabled')}
                className="text-xs font-semibold text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
              >
                {config.smcEnabled ? 'Disable Group' : 'Enable Group'}
              </button>
            </div>
            <ToggleRow
              label="Market Structure (BOS & CHoCH)"
              description="Break of Structure & Change of Character institutional shifts"
              checked={config.smcStructure}
              disabled={!config.smcEnabled}
              onToggle={() => toggle('smcStructure')}
            />
            <ToggleRow
              label="Institutional Order Blocks (OB)"
              description="Unmitigated bullish demand & bearish supply zones"
              checked={config.smcOrderBlocks}
              disabled={!config.smcEnabled}
              onToggle={() => toggle('smcOrderBlocks')}
            />
            <ToggleRow
              label="Fair Value Gaps (FVG)"
              description="3-candle institutional price imbalances with fill detection"
              checked={config.smcFvg}
              disabled={!config.smcEnabled}
              onToggle={() => toggle('smcFvg')}
            />
            <ToggleRow
              label="Equal Highs & Lows (EQH / EQL)"
              description="Resting stop-hunt liquidity pools above highs and below lows"
              checked={config.smcEqualHL}
              disabled={!config.smcEnabled}
              onToggle={() => toggle('smcEqualHL')}
            />
            <ToggleRow
              label="Premium / Equilibrium / Discount"
              description="Dealing range Fib zones to buy discount & sell premium"
              checked={config.smcPremiumDiscount}
              disabled={!config.smcEnabled}
              onToggle={() => toggle('smcPremiumDiscount')}
            />

            <div className="px-3 pt-2">
              <div className="flex items-center justify-between gap-2 text-xs mb-1">
                <span className="text-[var(--skin-muted)]">Swing Structure Length</span>
                <NumericInput
                  min={1}
                  max={50}
                  step={1}
                  integer
                  aria-label="Swing Structure Length"
                  value={config.smcStructureLength}
                  onValueChange={(v) =>
                    onChange({ ...config, smcStructureLength: Math.max(1, Math.min(50, Math.round(v))) })
                  }
                  className="w-16 px-2 py-0.5 text-left rounded bg-[var(--skin-inset)] border border-[var(--skin-border)] font-mono font-bold text-[var(--skin-accent)]"
                />
              </div>
              <input
                type="range"
                min={3}
                max={20}
                value={Math.max(3, Math.min(20, config.smcStructureLength))}
                onChange={(e) =>
                  onChange({ ...config, smcStructureLength: Number(e.target.value) })
                }
                className="w-full cursor-pointer"
                style={{ accentColor: 'var(--skin-accent)' }}
              />
            </div>
          </section>

          {/* 2. Signals & Overlays */}
          <section className="space-y-1">
            <div className="flex items-center justify-between pb-1.5 border-b border-[var(--skin-border)]">
              <h3 className="text-sm font-display font-bold text-[var(--skin-accent)]">
                02. Signals &amp; Overlays
              </h3>
              <button
                type="button"
                onClick={() => toggle('signalsEnabled')}
                className="text-xs font-semibold text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
              >
                {config.signalsEnabled ? 'Disable Group' : 'Enable Group'}
              </button>
            </div>
            <ToggleRow
              label="Confirmation Signals (ARK+ / ARK-)"
              description="Multi-factor trend shift markers with Strong+ momentum filter"
              checked={config.confirmationSignals}
              disabled={!config.signalsEnabled}
              onToggle={() => toggle('confirmationSignals')}
            />
            <ToggleRow
              label="Smart Trail"
              description="Adaptive ATR trailing ribbon acting as dynamic Gold S/R"
              checked={config.smartTrail}
              disabled={!config.signalsEnabled}
              onToggle={() => toggle('smartTrail')}
            />
            <ToggleRow
              label="Trend Catcher"
              description="Low-lag Hull moving trend detector for early reversals"
              checked={config.trendCatcher}
              disabled={!config.signalsEnabled}
              onToggle={() => toggle('trendCatcher')}
            />
            <ToggleRow
              label="Neo Cloud"
              description="Dual-speed adaptive momentum cloud showing trend strength"
              checked={config.neoCloud}
              disabled={!config.signalsEnabled}
              onToggle={() => toggle('neoCloud')}
            />
            <ToggleRow
              label="Reversal Zones (Upper / Lower)"
              description="Exhaustion volatility envelopes for scaling out profits"
              checked={config.reversalZones}
              disabled={!config.signalsEnabled}
              onToggle={() => toggle('reversalZones')}
            />

            <div className="px-3 pt-2">
              <div className="flex items-center justify-between gap-2 text-xs mb-1">
                <span className="text-[var(--skin-muted)] flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Signal Sensitivity (Optimal XAU: 11–14)</span>
                </span>
                <NumericInput
                  min={1}
                  max={50}
                  step={1}
                  integer
                  aria-label="Signal Sensitivity"
                  value={config.signalSensitivity}
                  onValueChange={(v) =>
                    onChange({ ...config, signalSensitivity: Math.max(1, Math.min(50, Math.round(v))) })
                  }
                  className="w-16 px-2 py-0.5 text-left rounded bg-[var(--skin-inset)] border border-[var(--skin-border)] font-mono font-bold text-[var(--skin-accent)]"
                />
              </div>
              <input
                type="range"
                min={5}
                max={26}
                value={Math.max(5, Math.min(26, config.signalSensitivity))}
                onChange={(e) =>
                  onChange({ ...config, signalSensitivity: Number(e.target.value) })
                }
                className="w-full cursor-pointer"
                style={{ accentColor: 'var(--skin-accent)' }}
              />
            </div>
          </section>

          {/* 3. Oscillator Matrix */}
          <section className="space-y-1">
            <div className="flex items-center justify-between pb-1.5 border-b border-[var(--skin-border)]">
              <h3 className="text-sm font-display font-bold text-[var(--skin-accent)]">
                03. Oscillator Matrix
              </h3>
              <button
                type="button"
                onClick={() => toggle('oscillatorEnabled')}
                className="text-xs font-semibold text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
              >
                {config.oscillatorEnabled ? 'Disable Group' : 'Enable Group'}
              </button>
            </div>
            <ToggleRow
              label="Hyper Wave & Signal"
              description="Smoothed institutional momentum wave in lower chart pane"
              checked={config.hyperWave}
              disabled={!config.oscillatorEnabled}
              onToggle={() => toggle('hyperWave')}
            />
            <ToggleRow
              label="Money Flow Profile"
              description="Buying vs selling institutional volume pressure histogram"
              checked={config.moneyFlow}
              disabled={!config.oscillatorEnabled}
              onToggle={() => toggle('moneyFlow')}
            />
            <ToggleRow
              label="Smart Money Reversal Dots"
              description="High-probability exhaustion turn signals at extremes"
              checked={config.reversalDots}
              disabled={!config.oscillatorEnabled}
              onToggle={() => toggle('reversalDots')}
            />
            <ToggleRow
              label="Auto Bullish / Bearish Divergences"
              description="Detects hidden price-vs-momentum divergences automatically"
              checked={config.autoDivergences}
              disabled={!config.oscillatorEnabled}
              onToggle={() => toggle('autoDivergences')}
            />
          </section>

          {/* 4. Price Action Concepts (PAC) */}
          <section className="space-y-1">
            <div className="flex items-center justify-between pb-1.5 border-b border-[var(--skin-border)]">
              <h3 className="text-sm font-display font-bold text-[var(--skin-accent)]">
                04. Price Action Concepts (PAC)
              </h3>
              <button
                type="button"
                onClick={() => toggle('pacEnabled')}
                className="text-xs font-semibold text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
              >
                {config.pacEnabled ? 'Disable Group' : 'Enable Group'}
              </button>
            </div>
            <ToggleRow
              label="Auto Trendlines"
              description="Algorithmic diagonal support & resistance trendlines"
              checked={config.autoTrendlines}
              disabled={!config.pacEnabled}
              onToggle={() => toggle('autoTrendlines')}
            />
            <ToggleRow
              label="Liquidity Grabs & Sweeps"
              description="Identifies Gold stop-hunt wick sweeps and instant rejections"
              checked={config.liquiditySweeps}
              disabled={!config.pacEnabled}
              onToggle={() => toggle('liquiditySweeps')}
            />
            <ToggleRow
              label="Volumetric Order Blocks (%)"
              description="Displays institutional volume strength % on Order Block zones"
              checked={config.volumetricOB}
              disabled={!config.pacEnabled}
              onToggle={() => toggle('volumetricOB')}
            />
            <ToggleRow
              label="Session Killzones (Asian / London / NY)"
              description="Highlights high-liquidity institutional Gold trading windows"
              checked={config.sessionKillzones}
              disabled={!config.pacEnabled}
              onToggle={() => toggle('sessionKillzones')}
            />
          </section>

          {/* 5. Predictive Ranges & Liquidity Swings */}
          <section className="space-y-1 pb-4">
            <div className="pb-1.5 border-b border-[var(--skin-border)]">
              <h3 className="text-sm font-display font-bold text-[var(--skin-accent)]">
                05. Predictive Ranges &amp; Liquidity Swings
              </h3>
            </div>
            <ToggleRow
              label="Predictive Ranges (R2 / R1 / Mid / S1 / S2)"
              description="Volatility-projected intraday Gold targets & support/resistance"
              checked={config.predictiveRanges}
              onToggle={() => toggle('predictiveRanges')}
            />
            <ToggleRow
              label="Liquidity Swings"
              description="Marks high-volume swing high/low institutional pivot nodes"
              checked={config.liquiditySwings}
              onToggle={() => toggle('liquiditySwings')}
            />
          </section>

          {/* 6. TP / SL & Manual Risk (Full Manual Control — Saved Values Preserved) */}
          {(manualRisk && onChangeManualRisk) || (coreConfig && onChangeCore) ? (
            <section className="space-y-2 pb-2">
              <div className="pb-1.5 border-b border-[var(--skin-border)]">
                <h3 className="text-sm font-display font-bold text-[var(--skin-accent)]">
                  06. TP / SL &amp; Manual Risk (0.01 Lot)
                </h3>
                <p className="text-[11px] text-[var(--skin-muted)] mt-0.5">
                  Saved defaults unchanged — adjust SL, TP1, Full TP, TP3 or Auto R manually.
                </p>
              </div>

              {manualRisk && onChangeManualRisk && (
                <>
                  <ToggleRow
                    label="Manual $ Risk Mode"
                    description="ON = fixed Manual $ SL/TP · OFF = Auto R / ATR multiples"
                    checked={manualRisk.enabled}
                    onToggle={() =>
                      onChangeManualRisk({ ...manualRisk, enabled: !manualRisk.enabled })
                    }
                  />
                  <div className="px-3 grid grid-cols-3 gap-2">
                    <ManualNumberField
                      label="Manual SL ($)"
                      labelClassName="text-[var(--skin-bear)]"
                      value={manualRisk.slUsd}
                      min={0.1}
                      step={0.5}
                      onChange={(v) => {
                        if (v > 0) onChangeManualRisk({ ...manualRisk, slUsd: v });
                      }}
                    />
                    <ManualNumberField
                      label="TP1 ($)"
                      labelClassName="text-[var(--skin-cyan)]"
                      value={manualRisk.tp1Usd}
                      min={0.1}
                      step={0.5}
                      onChange={(v) => {
                        if (v > 0) onChangeManualRisk({ ...manualRisk, tp1Usd: v });
                      }}
                    />
                    <ManualNumberField
                      label="Full TP ($)"
                      labelClassName="text-[var(--skin-bull)]"
                      value={manualRisk.fullTpUsd}
                      min={0.1}
                      step={0.5}
                      onChange={(v) => {
                        if (v > 0) onChangeManualRisk({ ...manualRisk, fullTpUsd: v });
                      }}
                    />
                  </div>
                </>
              )}

              {coreConfig && onChangeCore && (
                <div className="px-3 grid grid-cols-2 gap-2 pt-1">
                  <ManualNumberField
                    label="SL ATR Multiplier"
                    value={coreConfig.slAtrMultiplier}
                    min={0.1}
                    step={0.1}
                    onChange={(v) =>
                      onChangeCore({ ...coreConfig, slAtrMultiplier: Math.max(0.1, v) })
                    }
                  />
                  <ManualNumberField
                    label="TP1 Ratio (R)"
                    value={coreConfig.tp1RR}
                    min={0.1}
                    step={0.05}
                    onChange={(v) => onChangeCore({ ...coreConfig, tp1RR: Math.max(0.1, v) })}
                  />
                  <ManualNumberField
                    label="Full TP Ratio (R)"
                    value={coreConfig.tp2RR}
                    min={0.1}
                    step={0.05}
                    onChange={(v) => onChangeCore({ ...coreConfig, tp2RR: Math.max(0.1, v) })}
                  />
                  <ManualNumberField
                    label="TP3 Ratio (R)"
                    value={coreConfig.tp3RR}
                    min={0.1}
                    step={0.05}
                    onChange={(v) => onChangeCore({ ...coreConfig, tp3RR: Math.max(0.1, v) })}
                  />
                </div>
              )}
            </section>
          ) : null}

          {/* 7. Core Indicators & Signal Filters (Manual) */}
          {coreConfig && onChangeCore && (
            <section className="space-y-2 pb-4">
              <div className="pb-1.5 border-b border-[var(--skin-border)]">
                <h3 className="text-sm font-display font-bold text-[var(--skin-accent)]">
                  07. Core Indicators &amp; Signal Filters
                </h3>
              </div>

              <ToggleRow
                label="EMA Trend Ribbon"
                description="Show/hide fast, mid & macro EMA lines"
                checked={coreConfig.showEmaRibbon}
                onToggle={() =>
                  onChangeCore({ ...coreConfig, showEmaRibbon: !coreConfig.showEmaRibbon })
                }
              />
              <div className="px-3 grid grid-cols-3 gap-2">
                <ManualNumberField
                  label="Fast EMA"
                  value={coreConfig.emaFast}
                  min={2}
                  step={1}
                  onChange={(v) => onChangeCore({ ...coreConfig, emaFast: Math.max(2, Math.round(v)) })}
                />
                <ManualNumberField
                  label="Mid EMA"
                  value={coreConfig.emaMid}
                  min={2}
                  step={1}
                  onChange={(v) => onChangeCore({ ...coreConfig, emaMid: Math.max(2, Math.round(v)) })}
                />
                <ManualNumberField
                  label="Macro EMA"
                  value={coreConfig.emaSlow}
                  min={2}
                  step={1}
                  onChange={(v) => onChangeCore({ ...coreConfig, emaSlow: Math.max(2, Math.round(v)) })}
                />
              </div>

              <ToggleRow
                label="Supertrend ATR"
                description="Show/hide Supertrend overlay"
                checked={coreConfig.showSupertrend}
                onToggle={() =>
                  onChangeCore({ ...coreConfig, showSupertrend: !coreConfig.showSupertrend })
                }
              />
              <div className="px-3 grid grid-cols-2 gap-2">
                <ManualNumberField
                  label="Supertrend Period"
                  value={coreConfig.supertrendPeriod}
                  min={1}
                  step={1}
                  onChange={(v) =>
                    onChangeCore({ ...coreConfig, supertrendPeriod: Math.max(1, Math.round(v)) })
                  }
                />
                <ManualNumberField
                  label="Supertrend Mult"
                  value={coreConfig.supertrendMultiplier}
                  min={0.1}
                  step={0.1}
                  onChange={(v) =>
                    onChangeCore({ ...coreConfig, supertrendMultiplier: Math.max(0.1, v) })
                  }
                />
              </div>

              <ToggleRow
                label="UT Bot Trailing Stop"
                description="Show/hide UT Bot trailing stop"
                checked={coreConfig.showUtBot}
                onToggle={() => onChangeCore({ ...coreConfig, showUtBot: !coreConfig.showUtBot })}
              />
              <div className="px-3 grid grid-cols-2 gap-2">
                <ManualNumberField
                  label="UT Key Value"
                  value={coreConfig.utBotKeyValue}
                  min={0.1}
                  step={0.1}
                  onChange={(v) =>
                    onChangeCore({ ...coreConfig, utBotKeyValue: Math.max(0.1, v) })
                  }
                />
                <ManualNumberField
                  label="UT ATR Period"
                  value={coreConfig.utBotAtrPeriod}
                  min={1}
                  step={1}
                  onChange={(v) =>
                    onChangeCore({ ...coreConfig, utBotAtrPeriod: Math.max(1, Math.round(v)) })
                  }
                />
              </div>

              <ToggleRow
                label="Session VWAP"
                description="Show/hide daily institutional VWAP"
                checked={coreConfig.showVwap}
                onToggle={() => onChangeCore({ ...coreConfig, showVwap: !coreConfig.showVwap })}
              />

              <div className="px-3 grid grid-cols-2 gap-2">
                <ManualNumberField
                  label="RSI Period"
                  value={coreConfig.rsiPeriod}
                  min={2}
                  step={1}
                  onChange={(v) =>
                    onChangeCore({ ...coreConfig, rsiPeriod: Math.max(2, Math.round(v)) })
                  }
                />
                <ManualNumberField
                  label="ADX Period"
                  value={coreConfig.adxPeriod}
                  min={2}
                  step={1}
                  onChange={(v) =>
                    onChangeCore({ ...coreConfig, adxPeriod: Math.max(2, Math.round(v)) })
                  }
                />
                <ManualNumberField
                  label="ADX Min Threshold"
                  value={coreConfig.adxMinThreshold}
                  min={0}
                  step={1}
                  onChange={(v) =>
                    onChangeCore({ ...coreConfig, adxMinThreshold: Math.max(0, v) })
                  }
                />
                <ManualNumberField
                  label="Min Confluence Score (1–8)"
                  value={coreConfig.minConfluenceScore}
                  min={1}
                  max={8}
                  step={1}
                  onChange={(v) =>
                    onChangeCore({
                      ...coreConfig,
                      minConfluenceScore: Math.max(1, Math.min(8, Math.round(v))),
                    })
                  }
                />
              </div>

              <ToggleRow
                label="Require Ark Algo Confirmation"
                description="When ON, core signals also require Ark Algo directional confirmation"
                checked={coreConfig.requireLuxConfirmation}
                onToggle={() =>
                  onChangeCore({
                    ...coreConfig,
                    requireLuxConfirmation: !coreConfig.requireLuxConfirmation,
                  })
                }
              />

              <ToggleRow
                label="Fake Trade Filter (5,000-Run Audit)"
                description="Blocks wick sweeps, low-volume traps, dead chop & high SL-risk fake signals before placing trades"
                checked={coreConfig.fakeTradeFilterEnabled !== false}
                onToggle={() =>
                  onChangeCore({
                    ...coreConfig,
                    fakeTradeFilterEnabled: coreConfig.fakeTradeFilterEnabled === false,
                  })
                }
              />
              <div className="px-3">
                <ManualNumberField
                  label="Pre-Trade Verify Window (0–5000 ms)"
                  value={clampPreTradeVerifyMs(coreConfig.preTradeVerifyMs)}
                  min={0}
                  max={5000}
                  step={100}
                  onChange={(v) =>
                    onChangeCore({
                      ...coreConfig,
                      preTradeVerifyMs: clampPreTradeVerifyMs(v),
                    })
                  }
                />
                <p className="text-[10px] font-mono text-[var(--skin-muted)] mt-1">
                  Checks live tick reversal, spike chase &amp; spread within {clampPreTradeVerifyMs(coreConfig.preTradeVerifyMs)}ms before placing order.
                </p>
              </div>
            </section>
          )}
        </div>

        {/* Footer Action */}
        <div className="px-5 py-3 border-t border-[var(--skin-border)] bg-[var(--skin-inset)] space-y-2">
          <div className="text-[10.5px] font-mono text-[var(--skin-bull)] text-center">
            Auto-saves permanently · updates all trades &amp; reports live
          </div>
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onChange(LUX_PRESETS.all_on.config)}
              className="funky-btn-secondary px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Enable All Ark Algo
            </button>
            <button
              type="button"
              onClick={() => {
                onFlushSave?.();
                onClose();
              }}
              className="funky-btn-primary px-4 py-2 rounded-lg text-xs font-extrabold whitespace-nowrap cursor-pointer"
            >
              Save &amp; Apply
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
