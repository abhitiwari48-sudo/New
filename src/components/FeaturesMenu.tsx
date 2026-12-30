import React, { useEffect, useRef } from 'react';
import {
  Activity,
  Cloud,
  Layers,
  Link2,
  LogOut,
  MoreVertical,
  Palette,
  Power,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ENGINE_META, type EngineToggleFeedback } from '../utils/indicatorToggles';
import type { SignalEngineMode } from '../types/trading';
import { FONTS, SKIN_LIST, SKINS, type FontId, type SkinId } from '../engine/skins';

export interface FeaturesMenuProps {
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  isViewer: boolean;
  engineEnabled: Record<SignalEngineMode, boolean>;
  signalEngineMode: SignalEngineMode;
  engineStatusSummary: {
    enabledCount: number;
    allOn: boolean;
    label: string;
  };
  toggleFeedback?: EngineToggleFeedback | null;
  onToggleAllEngines: () => void;
  onToggleEngineEnabled: (mode: SignalEngineMode) => void;
  onOpenEngineSettings: (mode: SignalEngineMode) => void;
  mt5Enabled: boolean;
  mt5OnlineCount: number;
  mt5Ready: boolean;
  onOpenMt5: () => void;
  cloudSynced: boolean;
  cloudSyncing: boolean;
  onOpenCloud: () => void;
  skinId: SkinId;
  fontId: FontId;
  onOpenThemes: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  authLoginId: string | null;
  activeSessionsCount: number;
  onOpenActiveSessions: () => void;
  onLogout: () => void;
}

const FeaturesMenuInner: React.FC<FeaturesMenuProps> = ({
  open,
  onToggleOpen,
  onClose,
  isViewer,
  engineEnabled,
  signalEngineMode,
  engineStatusSummary,
  toggleFeedback,
  onToggleAllEngines,
  onToggleEngineEnabled,
  onOpenEngineSettings,
  mt5Enabled,
  mt5OnlineCount,
  mt5Ready,
  onOpenMt5,
  cloudSynced,
  cloudSyncing,
  onOpenCloud,
  skinId,
  fontId,
  onOpenThemes,
  soundEnabled,
  onToggleSound,
  authLoginId,
  activeSessionsCount,
  onOpenActiveSessions,
  onLogout,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', handleOutside, { passive: true });
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, onClose]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={onToggleOpen}
        aria-label="Open Features Menu"
        aria-expanded={open}
        title={
          isViewer
            ? 'Features (Alerts, Themes & More)'
            : `Indicators: ${engineStatusSummary.label} · Features & More`
        }
        className="funky-btn-secondary relative w-8 h-8 sm:w-9 sm:h-9 rounded-[3px] flex items-center justify-center cursor-pointer"
      >
        <MoreVertical className="w-4 h-4" />
        {!isViewer && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border border-[var(--skin-border)]"
            style={{
              backgroundColor: engineStatusSummary.allOn
                ? 'var(--skin-bull)'
                : engineStatusSummary.enabledCount > 0
                ? 'var(--skin-pop)'
                : 'var(--skin-bear)',
            }}
          />
        )}
      </button>

      {open && (
        <div
          className="brutal-card ark-menu-pop absolute right-0 mt-2.5 w-[min(340px,calc(100vw-20px))] max-h-[82dvh] overflow-y-auto overscroll-contain rounded-[4px] border-2 border-[var(--skin-border)] bg-[var(--skin-panel)] z-50"
          style={{ boxShadow: 'var(--skin-card-shadow)' }}
        >
          {/* Section Header: FEATURES */}
          <div className="px-3.5 py-2 border-b-2 border-[var(--skin-border)] bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))] flex items-center justify-between">
            <span className="font-display text-[11px] font-extrabold uppercase tracking-[0.16em] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Features</span>
            </span>
            <span className="text-[10px] font-mono font-bold uppercase opacity-80">
              Ark Algo
            </span>
          </div>

          <div className="p-2 space-y-1">
            {!isViewer && (
              <>
                {/* All 3 Indicators Control: 1-Tap Master ON/OFF + Instant Toggle Switches */}
                <div className="rounded-[4px] border-2 border-[var(--skin-border)] bg-[var(--skin-inset)] p-2 space-y-1.5 mb-1.5">
                  <div className="flex items-center justify-between gap-2 px-1 pb-1 border-b border-[var(--skin-border)]/40">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[11px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                        Indicators
                      </span>
                      <span
                        data-testid="indicators-summary-badge"
                        className="px-1.5 py-0.5 rounded-[2px] border border-[var(--skin-border)] font-mono text-[9.5px] font-extrabold whitespace-nowrap"
                        style={{
                          backgroundColor: engineStatusSummary.allOn
                            ? 'var(--skin-bull)'
                            : engineStatusSummary.enabledCount > 0
                            ? 'var(--skin-pop)'
                            : 'var(--skin-panel)',
                          color: engineStatusSummary.allOn
                            ? '#FFFFFF'
                            : engineStatusSummary.enabledCount > 0
                            ? 'var(--skin-pop-ink)'
                            : 'var(--skin-muted)',
                        }}
                      >
                        {engineStatusSummary.label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleAllEngines}
                      aria-label={
                        engineStatusSummary.allOn
                          ? 'Turn all 3 indicators off'
                          : 'Turn all 3 indicators on'
                      }
                      aria-pressed={engineStatusSummary.allOn}
                      title={
                        engineStatusSummary.allOn
                          ? '1 tap to turn OFF all 3 indicators'
                          : '1 tap to turn ON all 3 indicators together'
                      }
                      className={`touch-manipulation select-none active:scale-[0.97] inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] border-2 border-[var(--skin-border)] text-[10px] font-display font-extrabold uppercase tracking-wide whitespace-nowrap shrink-0 cursor-pointer ${
                        engineStatusSummary.allOn
                          ? 'bg-[var(--skin-bear)] text-white hover:opacity-90'
                          : 'bg-[var(--skin-bull)] text-white hover:opacity-90'
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      <span>{engineStatusSummary.allOn ? 'OFF ALL' : 'ON ALL'}</span>
                    </button>
                  </div>

                  {/* Live instant confirmation strip */}
                  <div
                    role="status"
                    aria-live="polite"
                    data-testid="indicator-toggle-status"
                    className="h-5 px-1.5 rounded-[2px] flex items-center gap-1.5 text-[10px] font-mono font-extrabold tracking-wide transition-colors duration-75"
                    style={{
                      backgroundColor: toggleFeedback
                        ? toggleFeedback.tone === 'on'
                          ? 'var(--skin-bull)'
                          : 'var(--skin-bear)'
                        : 'transparent',
                      color: toggleFeedback ? '#FFFFFF' : 'var(--skin-muted)',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: toggleFeedback
                          ? '#FFFFFF'
                          : engineStatusSummary.allOn
                          ? 'var(--skin-bull)'
                          : engineStatusSummary.enabledCount > 0
                          ? 'var(--skin-pop)'
                          : 'var(--skin-bear)',
                      }}
                    />
                    <span className="truncate">
                      {toggleFeedback
                        ? toggleFeedback.message
                        : 'Single tap to turn indicator ON / OFF'}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {ENGINE_META.map((meta) => {
                      const isOn = engineEnabled[meta.mode];
                      const isFocused = signalEngineMode === meta.mode;
                      const Icon = meta.mode === 'ark' ? Layers : Activity;
                      return (
                        <div
                          key={meta.mode}
                          className={`flex items-center gap-1 rounded-[3px] border transition-colors duration-75 ${
                            isOn
                              ? 'border-[var(--skin-border)] bg-[var(--skin-panel)]'
                              : 'border-[var(--skin-border)]/35 bg-[var(--skin-panel)]/45'
                          }`}
                        >
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isOn}
                            data-testid={`indicator-toggle-${meta.mode}`}
                            onClick={() => onToggleEngineEnabled(meta.mode)}
                            aria-label={`${meta.label} indicator ${isOn ? 'ON' : 'OFF'}`}
                            className="touch-manipulation select-none active:scale-[0.99] flex-1 flex items-center justify-between gap-2 px-2 py-2 text-left min-w-0 cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-7 h-7 rounded-[3px] border border-[var(--skin-border)] flex items-center justify-center shrink-0 transition-colors duration-75"
                                style={{
                                  backgroundColor: isOn ? 'var(--skin-bull)' : 'var(--skin-canvas)',
                                  color: isOn ? '#FFFFFF' : 'var(--skin-muted)',
                                }}
                              >
                                <Icon className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-[11.5px] font-display font-extrabold uppercase tracking-wide text-[var(--skin-text)] truncate">
                                    {meta.label}
                                  </span>
                                  {isFocused && (
                                    <span className="px-1 py-[1px] rounded-[2px] border border-[var(--skin-border)]/60 bg-[var(--skin-inset)] text-[8.5px] font-mono font-bold uppercase text-[var(--skin-muted)] shrink-0">
                                      CHART
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-[var(--skin-muted)] truncate">
                                  {isOn ? `${meta.subtitle} · Active` : `${meta.subtitle} · Paused`}
                                </div>
                              </div>
                            </div>

                            {/* Instant GPU-accelerated visual toggle switch */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className="font-mono text-[9.5px] font-extrabold uppercase w-6 text-right"
                                style={{ color: isOn ? 'var(--skin-bull)' : 'var(--skin-muted)' }}
                              >
                                {isOn ? 'ON' : 'OFF'}
                              </span>
                              <span
                                aria-hidden="true"
                                className="relative inline-flex w-9 h-5 rounded-full border-2 border-[var(--skin-border)] transition-colors duration-75 shrink-0"
                                style={{
                                  backgroundColor: isOn ? 'var(--skin-bull)' : 'var(--skin-canvas)',
                                }}
                              >
                                <span
                                  className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full border border-[var(--skin-border)] bg-white transition-transform duration-75 ease-out will-change-transform ${
                                    isOn ? 'translate-x-4' : 'translate-x-0'
                                  }`}
                                />
                              </span>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEngineSettings(meta.mode)}
                            aria-label={`Open ${meta.label} settings`}
                            title={`${meta.label} Settings`}
                            className="touch-manipulation p-1.5 mr-1 rounded-[2px] border border-transparent hover:border-[var(--skin-border)] hover:bg-[var(--skin-elevated)] text-[var(--skin-muted)] hover:text-[var(--skin-text)] shrink-0 cursor-pointer"
                          >
                            <Settings className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* MT5 Live Auto-Trade Bridge */}
                <button
                  type="button"
                  onClick={onOpenMt5}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[3px] text-left hover:bg-[var(--skin-row-hover)] border border-transparent hover:border-[var(--skin-border)] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-[3px] border border-[var(--skin-border)] flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: mt5Enabled ? 'var(--skin-bull)' : 'var(--skin-inset)',
                        color: mt5Enabled ? '#FFFFFF' : 'var(--skin-text)',
                      }}
                    >
                      <Link2 className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-display font-extrabold uppercase tracking-wide text-[var(--skin-text)]">
                        MT5 Auto-Trade
                      </div>
                      <div className="text-[11px] text-[var(--skin-muted)] truncate">
                        {mt5OnlineCount > 0
                          ? `${mt5OnlineCount} EA Online · ${mt5Ready ? 'Ready' : 'Paused'}`
                          : 'Link Multiple MT5 EAs & SL/TP'}
                      </div>
                    </div>
                  </div>
                  <span
                    className="text-[10px] font-mono font-extrabold uppercase shrink-0"
                    style={{
                      color: mt5Enabled ? 'var(--skin-bull)' : 'var(--skin-muted)',
                    }}
                  >
                    {mt5Enabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                {/* Cloud Save & Sync (Firebase Firestore) */}
                <button
                  type="button"
                  onClick={onOpenCloud}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[3px] text-left hover:bg-[var(--skin-row-hover)] border border-transparent hover:border-[var(--skin-border)] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-8 h-8 rounded-[3px] border border-[var(--skin-border)] flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: cloudSynced ? 'var(--skin-bull)' : 'var(--skin-inset)',
                        color: cloudSynced ? '#FFFFFF' : 'var(--skin-text)',
                      }}
                    >
                      <Cloud className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-display font-extrabold uppercase tracking-wide text-[var(--skin-text)]">
                        Cloud Sync
                      </div>
                      <div className="text-[11px] text-[var(--skin-muted)] truncate">
                        {cloudSynced
                          ? cloudSyncing
                            ? 'Saving your settings...'
                            : 'Synced across devices'
                          : 'Save settings across phones'}
                      </div>
                    </div>
                  </div>
                  <span
                    className="text-[10px] font-mono font-extrabold uppercase shrink-0"
                    style={{
                      color: cloudSynced ? 'var(--skin-bull)' : 'var(--skin-muted)',
                    }}
                  >
                    {cloudSynced ? 'SYNCED' : 'LOCAL'}
                  </span>
                </button>

                {/* Themes Button */}
                <button
                  type="button"
                  onClick={onOpenThemes}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-[3px] text-left hover:bg-[var(--skin-row-hover)] border border-transparent hover:border-[var(--skin-border)] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-[3px] bg-[var(--skin-pop)] text-[var(--skin-pop-ink)] border border-[var(--skin-border)] flex items-center justify-center shrink-0">
                      <Palette className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-display font-extrabold uppercase tracking-wide text-[var(--skin-text)]">
                        Themes
                      </div>
                      <div className="text-[11px] text-[var(--skin-muted)] truncate">
                        {SKINS[skinId].name} · {FONTS[fontId].name}
                      </div>
                    </div>
                  </div>
                  <span className="px-1.5 py-0.5 rounded-[2px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] font-mono text-[10px] font-extrabold shrink-0">
                    {SKIN_LIST.length}
                  </span>
                </button>
              </>
            )}

            {/* Sound Alerts Toggle */}
            <button
              type="button"
              onClick={onToggleSound}
              className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-[3px] text-left hover:bg-[var(--skin-row-hover)] border border-transparent hover:border-[var(--skin-border)] cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-[3px] bg-[var(--skin-inset)] text-[var(--skin-text)] border border-[var(--skin-border)] flex items-center justify-center shrink-0">
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-[var(--skin-bull)]" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[var(--skin-muted)]" />
                  )}
                </span>
                <div>
                  <div className="text-xs font-display font-extrabold uppercase tracking-wide text-[var(--skin-text)]">
                    Sound Chimes
                  </div>
                  <div className="text-[11px] text-[var(--skin-muted)]">
                    {soundEnabled ? 'Enabled for signals & alerts' : 'Muted'}
                  </div>
                </div>
              </div>
              <span
                className="text-[10px] font-mono font-extrabold uppercase"
                style={{ color: soundEnabled ? 'var(--skin-bull)' : 'var(--skin-muted)' }}
              >
                {soundEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          {/* Signed-In Account & Logout Footer */}
          <div className="px-3.5 py-2.5 border-t-2 border-[var(--skin-border)] bg-[var(--skin-panel)] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase text-[var(--skin-muted)]">
                {isViewer ? 'Watch Only' : 'Signed in as'}
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-mono font-extrabold text-[var(--skin-text)] truncate">
                  {authLoginId}
                </span>
                <button
                  type="button"
                  onClick={onOpenActiveSessions}
                  title="See active users, devices & locations"
                  aria-label={`${activeSessionsCount} active users. Tap to view devices and locations.`}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border border-[var(--skin-border)] bg-[var(--skin-inset)] hover:border-[var(--skin-bull)] text-[10px] font-mono font-extrabold text-[var(--skin-text)] shrink-0 cursor-pointer"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--skin-bull)]" />
                  <span className="tabular-nums">{activeSessionsCount || 1}</span>
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="funky-btn-crimson inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] text-[11px] font-display font-extrabold uppercase tracking-wider shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const FeaturesMenu = React.memo(FeaturesMenuInner);
