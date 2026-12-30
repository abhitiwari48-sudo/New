import React, { useEffect, useRef, useState } from 'react';
import { Gauge, Monitor, Smartphone, Sparkles, Tablet, Zap } from 'lucide-react';

export type RefreshMode = 'auto' | '60' | '90' | '120';
export type DensityMode = 'auto' | 'compact' | 'comfortable';

export interface DisplaySettingsSectionProps {
  refreshMode: RefreshMode;
  onChangeRefreshMode: (mode: RefreshMode) => void;
  densityMode: DensityMode;
  onChangeDensityMode: (mode: DensityMode) => void;
  smoothGestures: boolean;
  onChangeSmoothGestures: (enabled: boolean) => void;
}

const REFRESH_OPTIONS: Array<{
  id: RefreshMode;
  label: string;
  hz: string;
  desc: string;
}> = [
  { id: '120', label: '120Hz Ultra', hz: '8.3 ms', desc: 'Crisp chart & instant touch response' },
  { id: '90', label: '90Hz Smooth', hz: '11.1 ms', desc: 'Balanced OLED fluidity & battery' },
  { id: '60', label: '60Hz Eco', hz: '16.7 ms', desc: 'Low power & zero blur lag on older phones' },
  { id: 'auto', label: 'Auto Native', hz: 'Screen', desc: 'Matches your display refresh rate' },
];

const DENSITY_OPTIONS: Array<{ id: DensityMode; label: string; desc: string }> = [
  { id: 'auto', label: 'Auto', desc: 'Adapts per device' },
  { id: 'compact', label: 'Compact', desc: 'More chart space' },
  { id: 'comfortable', label: 'Relaxed', desc: 'Larger tap targets' },
];

function classifyDevice(width: number): { label: string; icon: 'phone' | 'tablet' | 'desktop' } {
  if (width < 640) return { label: 'Phone', icon: 'phone' };
  if (width < 1024) return { label: 'Tablet', icon: 'tablet' };
  if (width < 1440) return { label: 'Laptop', icon: 'desktop' };
  if (width < 1920) return { label: 'Desktop', icon: 'desktop' };
  return { label: 'Ultrawide', icon: 'desktop' };
}

export const DisplaySettingsSection: React.FC<DisplaySettingsSectionProps> = ({
  refreshMode,
  onChangeRefreshMode,
  densityMode,
  onChangeDensityMode,
  smoothGestures,
  onChangeSmoothGestures,
}) => {
  const [liveFps, setLiveFps] = useState<number>(0);
  const [frameMs, setFrameMs] = useState<number>(0);
  const [detectedHz, setDetectedHz] = useState<number>(60);
  const [bars, setBars] = useState<number[]>(() => new Array(24).fill(60));
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
    dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  }));
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => {
      setViewport({
        w: window.innerWidth,
        h: window.innerHeight,
        dpr: window.devicePixelRatio || 1,
      });
    };
    onResize();
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Measure live display refresh rate only while Settings Display section is mounted & visible
  useEffect(() => {
    let lastTs = performance.now();
    let frameCount = 0;
    let accumMs = 0;
    let peakHz = 60;

    const tick = (now: number) => {
      if (document.visibilityState === 'hidden') {
        lastTs = now;
        rafRef.current = window.requestAnimationFrame(tick);
        return;
      }
      const dt = now - lastTs;
      lastTs = now;
      if (dt > 1 && dt < 200) {
        accumMs += dt;
        frameCount += 1;

        if (accumMs >= 320) {
          const avgDt = accumMs / frameCount;
          const fps = Math.max(1, Math.min(240, Math.round(1000 / avgDt)));
          if (fps > peakHz) {
            peakHz = fps >= 135 ? 144 : fps >= 105 ? 120 : fps >= 80 ? 90 : 60;
          }
          const snappedDetected =
            peakHz >= 135 ? 144 : peakHz >= 105 ? 120 : peakHz >= 80 ? 90 : 60;
          setLiveFps(fps);
          setFrameMs(Number(avgDt.toFixed(1)));
          setDetectedHz(snappedDetected);
          setBars((prev) => [...prev.slice(1), fps]);
          accumMs = 0;
          frameCount = 0;
        }
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  const device = classifyDevice(viewport.w);
  const maxBar = Math.max(120, detectedHz, ...bars);
  const targetHz = refreshMode === 'auto' ? detectedHz : Number(refreshMode);
  const healthPct = Math.min(100, Math.round((liveFps / Math.max(1, targetHz)) * 100));

  return (
    <section
      id="settings-display-section"
      className="border border-[var(--skin-border)] bg-[var(--skin-panel)] rounded-xl p-4 sm:p-5 space-y-4"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dashed border-[var(--skin-divider-dashed)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-8 h-8 rounded-lg border border-[var(--skin-border)] flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--skin-cta-bg, var(--skin-accent))',
              color: 'var(--skin-cta-ink, var(--skin-accent-ink))',
            }}
          >
            <Zap className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-display font-extrabold text-[var(--skin-text)]">
              Display &amp; 120Hz Refresh
            </h2>
            <p className="text-xs text-[var(--skin-muted)]">
              Refresh rate profile, live FPS pacing, responsive density &amp; smooth chart gestures.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--skin-border)] bg-[var(--skin-inset)] font-mono text-[10.5px] font-bold text-[var(--skin-text)] shrink-0">
          {device.icon === 'phone' ? (
            <Smartphone className="w-3.5 h-3.5 text-[var(--skin-pop)]" />
          ) : device.icon === 'tablet' ? (
            <Tablet className="w-3.5 h-3.5 text-[var(--skin-pop)]" />
          ) : (
            <Monitor className="w-3.5 h-3.5 text-[var(--skin-pop)]" />
          )}
          <span>
            {device.label} · {viewport.w}×{viewport.h} · {viewport.dpr.toFixed(1)}×
          </span>
        </span>
      </div>

      {/* Responsive 2-Column Body */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Live Monitor + Smooth Gestures */}
        <div className="space-y-3">
          <div className="rounded-lg border border-[var(--skin-border)] bg-[var(--skin-canvas)] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10.5px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-muted)]">
                <Gauge className="w-3.5 h-3.5 text-[var(--skin-pop)]" />
                <span>Live Refresh Monitor</span>
              </div>
              <span className="px-1.5 py-0.5 rounded-[4px] border border-[var(--skin-border)] bg-[var(--skin-panel)] font-mono text-[10px] font-extrabold uppercase text-[var(--skin-text)]">
                {refreshMode === 'auto' ? 'AUTO' : `${refreshMode}HZ`}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono">
              <div className="rounded-md border border-[var(--skin-border)]/70 bg-[var(--skin-inset)] px-2.5 py-2">
                <div className="text-[9.5px] uppercase text-[var(--skin-muted)]">Live FPS</div>
                <div className="text-lg sm:text-xl font-extrabold leading-tight text-[var(--skin-bull)] tabular-nums">
                  {liveFps || '—'}
                </div>
              </div>
              <div className="rounded-md border border-[var(--skin-border)]/70 bg-[var(--skin-inset)] px-2.5 py-2">
                <div className="text-[9.5px] uppercase text-[var(--skin-muted)]">Frame Time</div>
                <div className="text-lg sm:text-xl font-extrabold leading-tight text-[var(--skin-text)] tabular-nums">
                  {frameMs ? `${frameMs}ms` : '—'}
                </div>
              </div>
              <div className="rounded-md border border-[var(--skin-border)]/70 bg-[var(--skin-inset)] px-2.5 py-2">
                <div className="text-[9.5px] uppercase text-[var(--skin-muted)]">Screen Max</div>
                <div className="text-lg sm:text-xl font-extrabold leading-tight text-[var(--skin-pop)] tabular-nums">
                  {detectedHz}Hz
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-end gap-[3px] h-10 px-1.5 py-1 rounded-md border border-[var(--skin-border)]/60 bg-[var(--skin-inset)]">
                {bars.map((v, i) => {
                  const pct = Math.max(12, Math.min(100, Math.round((v / maxBar) * 100)));
                  const color =
                    v >= 95
                      ? 'var(--skin-bull)'
                      : v >= 55
                        ? 'var(--skin-pop)'
                        : 'var(--skin-bear)';
                  return (
                    <div
                      key={i}
                      className="flex-1 rounded-[2px]"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: color,
                        opacity: 0.45 + (i / bars.length) * 0.55,
                      }}
                    />
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-[var(--skin-muted)]">
                <span>Smoothness vs {targetHz}Hz target</span>
                <span className="font-bold text-[var(--skin-text)]">{healthPct}%</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onChangeSmoothGestures(!smoothGestures)}
            className="w-full flex items-center justify-between gap-3 p-3 rounded-lg border border-[var(--skin-border)] bg-[var(--skin-canvas)] hover:bg-[var(--skin-row-hover)] text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-md border border-[var(--skin-border)] bg-[var(--skin-inset)] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-[var(--skin-pop)]" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-display font-extrabold uppercase tracking-wide text-[var(--skin-text)]">
                  Smooth rAF Touch &amp; Chart Pan
                </div>
                <div className="text-[10.5px] text-[var(--skin-muted)]">
                  Frame-synced drag, hover &amp; pinch-zoom at up to 120Hz
                </div>
              </div>
            </div>
            <span
              className="px-2 py-0.5 rounded-[5px] border border-[var(--skin-border)] font-mono text-[10px] font-extrabold uppercase shrink-0"
              style={{
                backgroundColor: smoothGestures ? 'var(--skin-bull)' : 'var(--skin-inset)',
                color: smoothGestures ? '#FFFFFF' : 'var(--skin-muted)',
              }}
            >
              {smoothGestures ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* Right: Refresh Profiles + Density */}
        <div className="space-y-3">
          <div className="space-y-2">
            <div className="text-[10.5px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-muted)]">
              Refresh Rate Profile
            </div>
            <div className="grid grid-cols-2 gap-2">
              {REFRESH_OPTIONS.map((opt) => {
                const active = refreshMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeRefreshMode(opt.id)}
                    className={`flex flex-col items-start gap-0.5 p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[var(--skin-border-strong)] bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))] shadow-[var(--skin-pop-shadow-sm)]'
                        : 'border-[var(--skin-border)] bg-[var(--skin-canvas)] text-[var(--skin-text)] hover:bg-[var(--skin-row-hover)]'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-1">
                      <span className="text-xs font-display font-extrabold">{opt.label}</span>
                      <span className="text-[9.5px] font-mono font-bold opacity-80">{opt.hz}</span>
                    </div>
                    <span className="text-[10px] leading-snug opacity-80">{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[10.5px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-muted)]">
              Responsive Layout Density
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DENSITY_OPTIONS.map((opt) => {
                const active = densityMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeDensityMode(opt.id)}
                    className={`flex flex-col items-center justify-center py-2 px-2 rounded-lg border text-center transition-all cursor-pointer ${
                      active
                        ? 'border-[var(--skin-border-strong)] bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))]'
                        : 'border-[var(--skin-border)] bg-[var(--skin-canvas)] text-[var(--skin-text)] hover:bg-[var(--skin-row-hover)]'
                    }`}
                  >
                    <span className="text-xs font-display font-extrabold">{opt.label}</span>
                    <span className="text-[9.5px] opacity-75">{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-[10px] font-mono leading-relaxed text-[var(--skin-muted)]">
            Tip: Frame rate follows your phone or monitor hardware limit (60 / 90 / 120Hz). On
            120Hz displays, enable High Refresh Rate in device settings to unlock full 8.3ms pacing.
          </p>
        </div>
      </div>
    </section>
  );
};
