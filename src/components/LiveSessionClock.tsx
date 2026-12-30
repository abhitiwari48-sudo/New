import React, { useEffect, useState } from 'react';
import { Clock, Globe } from 'lucide-react';
import { getGoldSessionStatus } from '../engine/sessions';
import type { PairSymbol } from '../config/pairs';

interface LiveSessionClockProps {
  pair?: PairSymbol;
  alertCount?: number;
  signalPopupBadge?: string | null;
  signalPopupActive?: boolean;
  onOpenAlerts?: () => void;
  onTriggerSignalPopup?: () => void;
}

const LiveSessionClockInner: React.FC<LiveSessionClockProps> = ({
  pair,
  alertCount = 0,
  signalPopupBadge = null,
  signalPopupActive = false,
  onOpenAlerts,
  onTriggerSignalPopup,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const session = getGoldSessionStatus(now, pair);

  return (
    <section
      aria-label="Live Time and Active Trading Session"
      className="w-full px-2.5 sm:px-6 py-3 border-b-2 border-dashed border-[var(--skin-divider-dashed)] bg-[var(--skin-canvas)]/90 shrink-0"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Live IST Clock | Price Alert & Signal Pop | Date & UTC Reference */}
        <div className="flex items-center justify-between gap-1.5 sm:gap-3 lg:justify-start lg:gap-4 shrink-0">
          <div className="shrink-0">
            <div className="flex items-center gap-1 text-[9px] sm:text-[10px] font-display font-extrabold uppercase tracking-[0.1em] sm:tracking-[0.14em] text-[var(--skin-muted)]">
              <Clock className="w-3 h-3 text-[var(--skin-pop)] shrink-0" />
              <span className="whitespace-nowrap">Live Time (IST)</span>
            </div>
            <div className="font-mono tabular-nums text-[15px] sm:text-lg font-extrabold text-[var(--skin-text)] leading-tight mt-0.5 whitespace-nowrap">
              {session.istTime}
            </div>
          </div>

          {(onOpenAlerts || onTriggerSignalPopup) && (
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {onOpenAlerts && (
                <button
                  type="button"
                  onClick={onOpenAlerts}
                  title="Manage Price Alerts"
                  aria-label={`Price Alert (${alertCount})`}
                  className="funky-btn-secondary h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-[3px] flex items-center justify-center gap-1 text-[9px] sm:text-[11px] font-display font-extrabold uppercase tracking-tight sm:tracking-wide whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Price Alert</span>
                  {alertCount > 0 && (
                    <span className="min-w-[14px] h-[14px] sm:min-w-[16px] sm:h-[16px] px-1 rounded-[2px] border border-[var(--skin-border)] bg-[var(--skin-pop)] text-[var(--skin-pop-ink)] text-[8.5px] sm:text-[9px] font-mono font-extrabold flex items-center justify-center leading-none">
                      {alertCount}
                    </span>
                  )}
                </button>
              )}

              {onTriggerSignalPopup && (
                <button
                  type="button"
                  onClick={onTriggerSignalPopup}
                  title="Show single newest live signal popup"
                  aria-label="Signal Pop"
                  className={`funky-btn-secondary h-7 sm:h-8 px-1.5 sm:px-2.5 rounded-[3px] flex items-center justify-center gap-1 text-[9px] sm:text-[11px] font-display font-extrabold uppercase tracking-tight sm:tracking-wide whitespace-nowrap shrink-0 cursor-pointer ${
                    signalPopupActive ? 'ring-2 ring-[var(--skin-pop)]' : ''
                  }`}
                >
                  <span>Signal Pop</span>
                  {signalPopupBadge && (
                    <span className="min-w-[14px] h-[14px] sm:min-w-[16px] sm:h-[16px] px-1 rounded-[2px] border border-[var(--skin-border)] bg-[var(--skin-pop)] text-[var(--skin-pop-ink)] text-[8.5px] sm:text-[9px] font-mono font-extrabold flex items-center justify-center leading-none">
                      {signalPopupBadge}
                    </span>
                  )}
                </button>
              )}
            </div>
          )}

          <div className="text-right lg:text-left font-mono tabular-nums lg:pl-4 lg:border-l-2 lg:border-dashed lg:border-[var(--skin-divider-dashed)] shrink-0">
            <div className="text-[9px] sm:text-[10px] font-bold uppercase text-[var(--skin-muted)] whitespace-nowrap">
              {session.istDate}
            </div>
            <div className="text-[10px] sm:text-xs font-extrabold text-[var(--skin-text-soft)] mt-0.5 whitespace-nowrap">
              {session.utcTime} UTC
            </div>
          </div>
        </div>

        {/* Active Market Session Card */}
        <div
          className="flex-1 lg:max-w-[820px] rounded-[3px] border-2 border-[var(--skin-border)] bg-[var(--skin-panel)] px-3 py-2.5 flex flex-col gap-2"
          style={{ boxShadow: 'var(--skin-pop-shadow-sm)' }}
        >
          <div className="space-y-2 lg:space-y-0 lg:flex lg:items-center lg:justify-between lg:gap-4">
            <div className="flex items-center justify-between gap-2 lg:shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Globe className="w-4 h-4 shrink-0" style={{ color: session.accentColor }} />
                <div className="min-w-0">
                  <div className="text-[10px] font-sans font-bold uppercase tracking-wider text-[var(--skin-muted)] leading-none">
                    Active Session
                  </div>
                  <div
                    className="font-display text-sm font-extrabold uppercase tracking-tight truncate mt-0.5"
                    style={{ color: session.accentColor }}
                  >
                    {session.name}
                  </div>
                </div>
              </div>

              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] border border-[var(--skin-border)] font-mono text-[10px] font-extrabold uppercase shrink-0"
                style={{
                  backgroundColor: session.isOverlap
                    ? 'var(--skin-pop)'
                    : !session.isForexClosed && session.isOpen
                    ? 'var(--skin-cta-bg, var(--skin-accent))'
                    : 'var(--skin-inset)',
                  color: session.isOverlap
                    ? 'var(--skin-pop-ink)'
                    : !session.isForexClosed && session.isOpen
                    ? 'var(--skin-cta-ink, var(--skin-accent-ink))'
                    : 'var(--skin-muted)',
                }}
              >
                {!session.isForexClosed && session.isOpen && (
                  <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                )}
                <span>{session.badge}</span>
              </span>
            </div>

            {/* 3-Session Status Pills with Exact Live IST Hours */}
            <div className="grid grid-cols-3 gap-1.5 lg:min-w-[330px]">
              {session.segments.map((seg) => (
                <div
                  key={seg.id}
                  className={`px-1 sm:px-1.5 py-1.5 rounded-[2px] border text-center transition-all overflow-hidden ${
                    seg.active
                      ? 'border-[var(--skin-border)] bg-[var(--skin-bull)] text-white'
                      : 'border-[var(--skin-border)]/35 bg-[var(--skin-inset)] text-[var(--skin-muted)] opacity-90'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 font-display text-[10px] font-extrabold tracking-wide leading-none">
                    <span>{seg.label}</span>
                    {seg.active && (
                      <span className="text-[8px] px-1 py-0.2 rounded-[2px] bg-black/25 text-white font-mono">
                        LIVE
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[8px] sm:text-[9px] mt-1 leading-none opacity-90 whitespace-nowrap">
                    {seg.istRange}
                  </div>
                </div>
              ))}
            </div>

            {/* Live Countdown Timer (Market Reopen / Current Session Left + Next Session) */}
            <div className="flex items-center justify-between lg:flex-col lg:items-end lg:justify-center text-[11px] pt-0.5 lg:pt-0 border-t lg:border-t-0 border-dashed border-[var(--skin-divider-dashed)] shrink-0 font-mono tabular-nums">
              <span className="font-extrabold text-[var(--skin-text)] whitespace-nowrap">
                {session.nextLabel}: {session.countdownText}
              </span>
              <span className="text-[10px] font-bold text-[var(--skin-muted)] whitespace-nowrap ml-2 lg:ml-0">
                {session.secondaryTimerLabel}: {session.secondaryTimerText}
              </span>
            </div>
          </div>

          {/* Bottom-Right Corner: Crypto Market 24x7 Live Status */}
          <div className="flex items-center justify-end pt-1.5 border-t border-dashed border-[var(--skin-divider-dashed)]">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-extrabold uppercase tracking-wide text-[var(--skin-bull)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--skin-bull)] animate-pulse" />
              <span>Crypto Market ON 24×7</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};

export const LiveSessionClock = React.memo(LiveSessionClockInner);
