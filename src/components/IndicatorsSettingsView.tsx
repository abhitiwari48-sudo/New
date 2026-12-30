import React, { useState } from 'react';
import { Layers, Monitor, X } from 'lucide-react';
import type {
  AmbiConfig,
  CoreIndicatorConfig,
  M1AmbZonaConfig,
  ManualRiskConfig,
  PairSymbol,
  PresetId,
  SignalEngineMode,
} from '../types/trading';
import { CORE_PRESETS } from '../engine/presets';
import {
  DEFAULT_LOT_SIZE,
  DEFAULT_MANUAL_RISK_CONFIG,
  formatPairMove,
  getPairSpec,
  usdTargetToPriceDistance,
} from '../config/pairs';
import {
  DisplaySettingsSection,
  type DensityMode,
  type RefreshMode,
} from './RefreshPanelModal';
import { NumericInput } from './NumericInput';

interface IndicatorsSettingsViewProps {
  coreConfig: CoreIndicatorConfig;
  onChangeCore: (next: CoreIndicatorConfig) => void;
  manualRisk?: ManualRiskConfig;
  onChangeManualRisk?: (next: ManualRiskConfig) => void;
  onOpenLuxAlgo: () => void;
  activeLuxCount: number;
  isArkAlgoOn?: boolean;
  onToggleArkAlgo?: () => void;
  pair?: PairSymbol;
  livePrice?: number | null;
  signalEngineMode?: SignalEngineMode;
  onToggleEngineMode?: (next: SignalEngineMode) => void;
  engineEnabled?: Record<SignalEngineMode, boolean>;
  onToggleEngineEnabled?: (mode: SignalEngineMode) => void;
  onOpenAmbZona?: () => void;
  onOpenAmbi?: () => void;
  ambiConfig?: AmbiConfig;
  ambZonaConfig?: M1AmbZonaConfig;
  timeframe?: string;
  refreshMode?: RefreshMode;
  onChangeRefreshMode?: (mode: RefreshMode) => void;
  densityMode?: DensityMode;
  onChangeDensityMode?: (mode: DensityMode) => void;
  smoothGestures?: boolean;
  onChangeSmoothGestures?: (enabled: boolean) => void;
}

export const IndicatorsSettingsView: React.FC<IndicatorsSettingsViewProps> = ({
  coreConfig,
  onChangeCore,
  manualRisk = DEFAULT_MANUAL_RISK_CONFIG,
  onChangeManualRisk,
  onOpenLuxAlgo,
  activeLuxCount,
  pair = 'XAUUSD',
  livePrice = null,
  onOpenAmbZona,
  onOpenAmbi,
  refreshMode = 'auto',
  onChangeRefreshMode,
  densityMode = 'auto',
  onChangeDensityMode,
  smoothGestures = true,
  onChangeSmoothGestures,
}) => {
  const [displayOpen, setDisplayOpen] = useState(false);
  const spec = getPairSpec(pair);
  const slMove = usdTargetToPriceDistance(manualRisk.slUsd, spec, livePrice, DEFAULT_LOT_SIZE);
  const tp1Move = usdTargetToPriceDistance(manualRisk.tp1Usd, spec, livePrice, DEFAULT_LOT_SIZE);
  const fullTpMove = usdTargetToPriceDistance(manualRisk.fullTpUsd, spec, livePrice, DEFAULT_LOT_SIZE);
  const applyPreset = (id: PresetId) => {
    onChangeCore({ ...CORE_PRESETS[id].config });
  };

  return (
    <div className="max-w-[1440px] mx-auto w-full px-3 sm:px-6 py-5 sm:py-6 space-y-6">
      {/* Header Banner + Direct Ark Algo & M1 AMB ZONA Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--skin-border)]">
        <div>
          <h1 className="text-2xl font-display font-extrabold tracking-tight text-[var(--skin-text)]">
            {spec.label} Indicator Calibration Studio
          </h1>
          <p className="text-sm text-[var(--skin-muted)] mt-1">
            Every indicator below auto-scales to {spec.label} ({spec.shortName}) volatility to filter sideways chop and focus on high-probability setups.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenAmbi && (
            <button
              type="button"
              onClick={onOpenAmbi}
              className="funky-btn-secondary flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Configure AMB</span>
            </button>
          )}
          {onOpenAmbZona && (
            <button
              type="button"
              onClick={onOpenAmbZona}
              className="funky-btn-secondary flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Configure AMB-2.0</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenLuxAlgo}
            className="funky-btn-primary flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            <span>Configure Ark Algo ({activeLuxCount}/20)</span>
          </button>
          {onChangeRefreshMode && onChangeDensityMode && onChangeSmoothGestures && (
            <button
              type="button"
              onClick={() => setDisplayOpen(true)}
              className="funky-btn-secondary flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Monitor className="w-4 h-4" />
              <span>
                Display ({refreshMode === 'auto' ? 'AUTO' : `${refreshMode}Hz`})
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Display & 120Hz Settings Panel (Opens when Display button is pressed) */}
      {displayOpen && onChangeRefreshMode && onChangeDensityMode && onChangeSmoothGestures && (
        <div
          className="fixed inset-0 z-[92] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65"
          onClick={() => setDisplayOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Display Settings"
        >
          <div
            className="brutal-card w-full sm:max-w-3xl max-h-[90dvh] rounded-t-[14px] sm:rounded-[12px] border-2 border-[var(--skin-border)] bg-[var(--skin-canvas)] flex flex-col overflow-hidden safe-pb"
            onClick={(e) => e.stopPropagation()}
            style={{ boxShadow: 'var(--skin-card-shadow)' }}
          >
            <div className="px-4 py-3 border-b-2 border-[var(--skin-border)] bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider">
                <Monitor className="w-4 h-4" />
                <span>Display Settings</span>
              </div>
              <button
                type="button"
                onClick={() => setDisplayOpen(false)}
                aria-label="Close Display Settings"
                className="w-8 h-8 rounded-[6px] border border-current/35 hover:bg-black/15 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 sm:p-4 overflow-y-auto">
              <DisplaySettingsSection
                refreshMode={refreshMode}
                onChangeRefreshMode={onChangeRefreshMode}
                densityMode={densityMode}
                onChangeDensityMode={onChangeDensityMode}
                smoothGestures={smoothGestures}
                onChangeSmoothGestures={onChangeSmoothGestures}
              />
            </div>
          </div>
        </div>
      )}

      {/* Calibrated XAUUSD Strategy Presets */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(Object.keys(CORE_PRESETS) as PresetId[]).map((id) => {
          const preset = CORE_PRESETS[id];
          const active = coreConfig.presetId === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => applyPreset(id)}
              className="text-left p-4 rounded-xl border transition-all cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--skin-elevated)' : 'var(--skin-panel)',
                borderColor: active ? 'var(--skin-accent)' : 'var(--skin-border)',
                boxShadow: active ? 'var(--skin-pop-shadow-sm)' : 'none',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-display font-extrabold text-[var(--skin-text)]">
                  {preset.name}
                </h3>
                {active && (
                  <span className="text-[11px] font-mono font-extrabold text-[var(--skin-accent)]">
                    ACTIVE
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--skin-muted)] mt-1.5 leading-relaxed">
                {preset.subtitle}
              </p>
            </button>
          );
        })}
      </section>

      {/* Detailed Indicator Controls Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* EMA Institutional Ribbon */}
        <div className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-display font-bold text-[var(--skin-text)]">
                01. Institutional EMA Trend Ribbon
              </h3>
              <p className="text-xs text-[var(--skin-muted)]">
                Blocks counter-trend entries by requiring aligned fast, mid, and macro EMAs.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onChangeCore({ ...coreConfig, showEmaRibbon: !coreConfig.showEmaRibbon })
              }
              className={`px-3 py-1 rounded-md text-xs font-mono font-bold cursor-pointer ${
                coreConfig.showEmaRibbon
                  ? 'bg-[var(--skin-accent)] text-[var(--skin-accent-ink)]'
                  : 'bg-[var(--skin-inset)] text-[var(--skin-dim)] border border-[var(--skin-border)]'
              }`}
            >
              {coreConfig.showEmaRibbon ? 'VISIBLE' : 'HIDDEN'}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[var(--skin-muted)] mb-1">Fast EMA</label>
              <NumericInput
                min={2}
                max={300}
                step={1}
                integer
                value={coreConfig.emaFast}
                onValueChange={(v) =>
                  onChangeCore({ ...coreConfig, emaFast: Math.max(2, Math.round(v)) })
                }
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--skin-muted)] mb-1">Mid EMA</label>
              <NumericInput
                min={2}
                max={300}
                step={1}
                integer
                value={coreConfig.emaMid}
                onValueChange={(v) =>
                  onChangeCore({ ...coreConfig, emaMid: Math.max(2, Math.round(v)) })
                }
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--skin-muted)] mb-1">Macro EMA</label>
              <NumericInput
                min={2}
                max={500}
                step={1}
                integer
                value={coreConfig.emaSlow}
                onValueChange={(v) =>
                  onChangeCore({ ...coreConfig, emaSlow: Math.max(2, Math.round(v)) })
                }
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
              />
            </div>
          </div>
        </div>

        {/* Supertrend ATR */}
        <div className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-display font-bold text-[var(--skin-text)]">
                02. Gold-Calibrated Supertrend ATR
              </h3>
              <p className="text-xs text-[var(--skin-muted)]">
                3.0× ATR multiplier eliminates whipsaw stops during NY gold news spikes.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onChangeCore({ ...coreConfig, showSupertrend: !coreConfig.showSupertrend })
              }
              className={`px-3 py-1 rounded-md text-xs font-mono font-bold cursor-pointer ${
                coreConfig.showSupertrend
                  ? 'bg-[var(--skin-accent)] text-[var(--skin-accent-ink)]'
                  : 'bg-[var(--skin-inset)] text-[var(--skin-dim)] border border-[var(--skin-border)]'
              }`}
            >
              {coreConfig.showSupertrend ? 'VISIBLE' : 'HIDDEN'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--skin-muted)] mb-1">ATR Period</label>
              <NumericInput
                min={1}
                max={100}
                step={1}
                integer
                value={coreConfig.supertrendPeriod}
                onValueChange={(v) =>
                  onChangeCore({
                    ...coreConfig,
                    supertrendPeriod: Math.max(1, Math.round(v)),
                  })
                }
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--skin-muted)] mb-1">ATR Multiplier</label>
              <NumericInput
                min={0.1}
                max={20}
                step={0.1}
                value={coreConfig.supertrendMultiplier}
                onValueChange={(v) =>
                  onChangeCore({
                    ...coreConfig,
                    supertrendMultiplier: Math.max(0.1, v),
                  })
                }
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
              />
            </div>
          </div>
        </div>

        {/* UT Bot Alerts + Session VWAP */}
        <div className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-display font-bold text-[var(--skin-text)]">
                03. UT Bot Trailing Stop &amp; Session VWAP
              </h3>
              <p className="text-xs text-[var(--skin-muted)]">
                Combines dynamic ATR trailing triggers with daily institutional Gold fair value.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeCore({ ...coreConfig, showUtBot: !coreConfig.showUtBot })}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold cursor-pointer ${
                  coreConfig.showUtBot
                    ? 'bg-[var(--skin-accent)] text-[var(--skin-accent-ink)]'
                    : 'bg-[var(--skin-inset)] text-[var(--skin-dim)] border border-[var(--skin-border)]'
                }`}
              >
                UT BOT
              </button>
              <button
                type="button"
                onClick={() => onChangeCore({ ...coreConfig, showVwap: !coreConfig.showVwap })}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold cursor-pointer ${
                  coreConfig.showVwap
                    ? 'bg-[var(--skin-accent)] text-[var(--skin-accent-ink)]'
                    : 'bg-[var(--skin-inset)] text-[var(--skin-dim)] border border-[var(--skin-border)]'
                }`}
              >
                VWAP
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--skin-muted)] mb-1">UT Key Value</label>
              <NumericInput
                min={0.1}
                max={20}
                step={0.1}
                value={coreConfig.utBotKeyValue}
                onValueChange={(v) =>
                  onChangeCore({
                    ...coreConfig,
                    utBotKeyValue: Math.max(0.1, v),
                  })
                }
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--skin-muted)] mb-1">UT ATR Period</label>
              <NumericInput
                min={1}
                max={100}
                step={1}
                integer
                value={coreConfig.utBotAtrPeriod}
                onValueChange={(v) =>
                  onChangeCore({
                    ...coreConfig,
                    utBotAtrPeriod: Math.max(1, Math.round(v)),
                  })
                }
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
              />
            </div>
          </div>
        </div>

        {/* Take Profit & Stop Loss Risk Architecture (2 Targets Only: TP1 & Full TP) */}
        <div className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-display font-bold text-[var(--skin-text)]">
                04. Manual Risk &amp; 2-Target TP Architecture (0.01 Lot)
              </h3>
              <p className="text-xs text-[var(--skin-muted)]">
                Fixed Manual SL (-${manualRisk.slUsd}), TP1 (+${manualRisk.tp1Usd} Profit Lock), and Full TP (+${manualRisk.fullTpUsd} Exit) — 2 targets only.
              </p>
            </div>
            {onChangeManualRisk && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChangeManualRisk({ ...manualRisk, enabled: !manualRisk.enabled })
                  }
                  className={`px-3 py-1 rounded-md text-xs font-extrabold border cursor-pointer ${
                    manualRisk.enabled
                      ? 'border-[var(--skin-bull)] bg-[var(--skin-bull)] text-white'
                      : 'border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-muted)]'
                  }`}
                >
                  Manual $: {manualRisk.enabled ? 'ON' : 'OFF (Auto R)'}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeManualRisk({ ...DEFAULT_MANUAL_RISK_CONFIG })}
                  className="text-xs font-bold text-[var(--skin-muted)] hover:text-[var(--skin-accent)] cursor-pointer"
                >
                  Reset Defaults
                </button>
              </div>
            )}
          </div>

          {manualRisk.enabled && onChangeManualRisk ? (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--skin-bear)] mb-1">
                  Manual SL ($)
                </label>
                <NumericInput
                  min={0.1}
                  max={5000}
                  step={0.5}
                  value={manualRisk.slUsd}
                  onValueChange={(v) => {
                    if (v > 0) {
                      onChangeManualRisk({ ...manualRisk, slUsd: v });
                    }
                  }}
                  className="w-full px-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono font-bold text-[var(--skin-bear)] focus:outline-none focus:border-[var(--skin-accent)]"
                />
                <div className="text-[11px] font-mono text-[var(--skin-dim)] mt-1">
                  {formatPairMove(slMove, spec, false)}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--skin-cyan)] mb-1">
                  TP1 ($)
                </label>
                <NumericInput
                  min={0.1}
                  max={10000}
                  step={0.5}
                  value={manualRisk.tp1Usd}
                  onValueChange={(v) => {
                    if (v > 0) {
                      onChangeManualRisk({ ...manualRisk, tp1Usd: v });
                    }
                  }}
                  className="w-full px-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono font-bold text-[var(--skin-cyan)] focus:outline-none focus:border-[var(--skin-accent)]"
                />
                <div className="text-[11px] font-mono text-[var(--skin-dim)] mt-1">
                  {formatPairMove(tp1Move, spec, false)}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--skin-bull)] mb-1">
                  Full TP ($)
                </label>
                <NumericInput
                  min={0.1}
                  max={50000}
                  step={0.5}
                  value={manualRisk.fullTpUsd}
                  onValueChange={(v) => {
                    if (v > 0) {
                      onChangeManualRisk({ ...manualRisk, fullTpUsd: v });
                    }
                  }}
                  className="w-full px-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono font-bold text-[var(--skin-bull)] focus:outline-none focus:border-[var(--skin-accent)]"
                />
                <div className="text-[11px] font-mono text-[var(--skin-dim)] mt-1">
                  {formatPairMove(fullTpMove, spec, false)}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--skin-muted)] mb-1">TP1 Ratio (R)</label>
                <NumericInput
                  min={0.1}
                  max={20}
                  step={0.05}
                  value={coreConfig.tp1RR}
                  onValueChange={(v) =>
                    onChangeCore({ ...coreConfig, tp1RR: Math.max(0.1, v) })
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--skin-muted)] mb-1">Full TP Ratio (R)</label>
                <NumericInput
                  min={0.1}
                  max={50}
                  step={0.05}
                  value={coreConfig.tp2RR}
                  onValueChange={(v) =>
                    onChangeCore({ ...coreConfig, tp2RR: Math.max(0.1, v) })
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-[var(--skin-inset)] border border-[var(--skin-border)] text-xs font-mono text-[var(--skin-text)] focus:outline-none focus:border-[var(--skin-accent)]"
                />
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
