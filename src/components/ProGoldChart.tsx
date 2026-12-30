import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronsRight,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import type {
  AmbiComputed,
  AmbiConfig,
  Candle,
  CoreIndicatorConfig,
  CoreIndicatorSeries,
  LuxAlgoComputed,
  LuxAlgoConfig,
  M1AmbZonaComputed,
  M1AmbZonaConfig,
  PairSymbol,
  PriceAlert,
  SignalEngineMode,
  Timeframe,
  TradeSignal,
} from '../types/trading';
import { ArkAlgoLogo } from './ArkAlgoLogo';
import type { SkinDefinition } from '../engine/skins';
import { classifyCandleSession } from '../engine/sessions';
import { formatPairPrice, inferPairSpecFromPrice } from '../config/pairs';
import { countActiveLuxModules } from '../engine/presets';

const FULLSCREEN_TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'];

interface ProGoldChartProps {
  pair?: PairSymbol;
  candles: Candle[];
  timeframe: Timeframe;
  onChangeTimeframe: (tf: Timeframe) => void;
  livePrice?: number;
  directCall: 'BUY' | 'SELL' | 'WAIT';
  coreConfig: CoreIndicatorConfig;
  coreSeries: CoreIndicatorSeries;
  luxConfig: LuxAlgoConfig;
  luxData: LuxAlgoComputed;
  signals: TradeSignal[];
  selectedSignalId: string | null;
  onSelectSignal: (signal: TradeSignal) => void;
  skin: SkinDefinition;
  priceAlerts?: PriceAlert[];
  signalEngineMode?: SignalEngineMode;
  ambZonaConfig?: M1AmbZonaConfig;
  ambZonaData?: M1AmbZonaComputed | null;
  ambiConfig?: AmbiConfig;
  ambiData?: AmbiComputed | null;
  lowerMode?: LowerPaneMode;
  onChangeLowerMode?: (mode: LowerPaneMode) => void;
  cleanPriceMode?: boolean;
  onChangeCleanPriceMode?: (clean: boolean) => void;
  refreshMode?: 'auto' | '60' | '90' | '120';
  smoothGestures?: boolean;
}

export type LowerPaneMode = 'dual_pro' | 'lux_matrix' | 'hidden';

function formatAxisTime(ts: number, tf: Timeframe): string {
  const d = new Date(ts);
  if (tf === '1d') {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (tf === '4h' || tf === '1h') {
    const day = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `${day} ${hh}:${mm}`;
  }
  return `${hh}:${mm}`;
}

const ProGoldChartInner: React.FC<ProGoldChartProps> = ({
  pair = 'XAUUSD',
  candles,
  timeframe,
  onChangeTimeframe,
  livePrice,
  directCall,
  coreConfig,
  coreSeries,
  luxConfig,
  luxData,
  signals,
  selectedSignalId,
  onSelectSignal,
  skin,
  priceAlerts = [],
  signalEngineMode = 'amb_zona',
  ambZonaConfig,
  ambZonaData = null,
  ambiConfig,
  ambiData = null,
  lowerMode: controlledLowerMode,
  onChangeLowerMode,
  cleanPriceMode: controlledCleanPriceMode,
  onChangeCleanPriceMode,
  refreshMode = 'auto',
  smoothGestures = true,
}) => {
  const dprCap = refreshMode === '120' ? 2.5 : refreshMode === '60' ? 1.5 : 2;
  const sc = skin.chart;
  const spec = inferPairSpecFromPrice(
    livePrice ?? (candles.length > 0 ? candles[candles.length - 1].close : undefined),
    pair
  );
  const priceDecimals = spec.decimals;
  const macdDecimals = priceDecimals === 5 ? 5 : priceDecimals === 3 ? 3 : 2;
  const fsHostRef = useRef<HTMLDivElement>(null);
  const chartRootRef = useRef<HTMLDivElement>(null);
  const chartAreaRef = useRef<HTMLDivElement>(null);
  const mainCanvasRef = useRef<HTMLCanvasElement>(null);
  const pane2CanvasRef = useRef<HTMLCanvasElement>(null);
  const pane3CanvasRef = useRef<HTMLCanvasElement>(null);

  const [visibleCount, setVisibleCount] = useState(78);
  const [rightOffset, setRightOffset] = useState(0);
  const [pricePanOffset, setPricePanOffset] = useState(0);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [hoverY, setHoverY] = useState<number | null>(null);
  const [internalLowerMode, setInternalLowerMode] = useState<LowerPaneMode>('dual_pro');
  const [internalCleanPriceMode, setInternalCleanPriceMode] = useState(false);
  const lowerMode = controlledLowerMode ?? internalLowerMode;
  const isArkEngineMode = signalEngineMode === 'ark';
  const effectiveLowerMode: LowerPaneMode =
    lowerMode === 'lux_matrix' && !isArkEngineMode ? 'dual_pro' : lowerMode;
  const setLowerMode = (next: LowerPaneMode) => {
    setInternalLowerMode(next);
    onChangeLowerMode?.(next);
  };
  const cleanPriceMode = controlledCleanPriceMode ?? internalCleanPriceMode;
  const setCleanPriceMode = (updater: boolean | ((v: boolean) => boolean)) => {
    const next = typeof updater === 'function' ? updater(cleanPriceMode) : updater;
    setInternalCleanPriceMode(next);
    onChangeCleanPriceMode?.(next);
  };
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCssRotated, setIsCssRotated] = useState(false);
  const [viewportSize, setViewportSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 960,
    h: typeof window !== 'undefined' ? window.innerHeight : 620,
  }));
  const [dimensions, setDimensions] = useState({ width: 960, height: 620 });

  const isDraggingRef = useRef(false);
  const didDragMoveRef = useRef(false);
  const touchGestureLockRef = useRef<'h' | 'v' | null>(null);
  const dragStartCoordRef = useRef(0);
  const dragStartYCoordRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const dragStartPricePanRef = useRef(0);
  const lastYSpanRef = useRef(1);
  const lastRawSpanRef = useRef(1);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartVisibleRef = useRef(78);
  const lastExitTsRef = useRef(0);
  const enteredNativeFsRef = useRef(false);
  const gestureRafRef = useRef<number | null>(null);
  const pendingGestureRef = useRef<(() => void) | null>(null);

  const scheduleGesture = (fn: () => void) => {
    if (!smoothGestures) {
      fn();
      return;
    }
    pendingGestureRef.current = fn;
    if (gestureRafRef.current !== null) return;
    gestureRafRef.current = window.requestAnimationFrame(() => {
      gestureRafRef.current = null;
      const run = pendingGestureRef.current;
      pendingGestureRef.current = null;
      run?.();
    });
  };

  useEffect(() => {
    return () => {
      if (gestureRafRef.current !== null) {
        window.cancelAnimationFrame(gestureRafRef.current);
        gestureRafRef.current = null;
      }
    };
  }, []);

  const total = candles.length;
  const clampedVisible = Math.max(24, Math.min(Math.max(24, total), visibleCount));
  const maxOffset = Math.max(0, total - clampedVisible);
  const safeOffset = Math.max(0, Math.min(maxOffset, rightOffset));
  const endIdx = total - safeOffset;
  const startIdx = Math.max(0, endIdx - clampedVisible);

  const totalRef = useRef(total);
  const maxOffsetRef = useRef(maxOffset);
  const clampedVisibleRef = useRef(clampedVisible);
  const plotWidthRef = useRef(800);
  const isCssRotatedRef = useRef(isCssRotated);
  totalRef.current = total;
  maxOffsetRef.current = maxOffset;
  clampedVisibleRef.current = clampedVisible;
  isCssRotatedRef.current = isCssRotated;

  const lockOrientationSafe = useCallback(async (mode: 'landscape' | 'portrait') => {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
        unlock?: () => void;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock(mode);
        return true;
      }
    } catch {
      // Orientation lock not supported or blocked in iframe/iOS
    }
    return false;
  }, []);

  const unlockOrientationSafe = useCallback(() => {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        unlock?: () => void;
      };
      if (orientation && typeof orientation.unlock === 'function') {
        orientation.unlock();
      }
    } catch {
      // ignore
    }
  }, []);

  const enterFullscreen = useCallback(async () => {
    if (Date.now() - lastExitTsRef.current < 450) return;

    const vw = typeof window !== 'undefined' ? window.innerWidth : 960;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 620;
    const portraitMobile = vw < vh && vw < 1024;

    // Immediately show horizontal rotated fullscreen on portrait phones without waiting on browser promises
    setViewportSize({ w: vw, h: vh });
    setIsFullscreen(true);
    setIsCssRotated(portraitMobile);

    const host = fsHostRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    if (host) {
      try {
        if (typeof host.requestFullscreen === 'function') {
          await host.requestFullscreen();
          enteredNativeFsRef.current = true;
        } else if (typeof host.webkitRequestFullscreen === 'function') {
          await host.webkitRequestFullscreen();
          enteredNativeFsRef.current = true;
        }
      } catch {
        // Fallback to CSS fixed fullscreen
        enteredNativeFsRef.current = false;
      }
    }

    const locked = await lockOrientationSafe('landscape');
    const nowW = typeof window !== 'undefined' ? window.innerWidth : vw;
    const nowH = typeof window !== 'undefined' ? window.innerHeight : vh;
    setViewportSize({ w: nowW, h: nowH });
    setIsCssRotated(!locked && nowW < nowH && nowW < 1024);
  }, [lockOrientationSafe]);

  const exitFullscreen = useCallback(async () => {
    lastExitTsRef.current = Date.now();
    enteredNativeFsRef.current = false;
    setIsFullscreen(false);
    setIsCssRotated(false);

    // Return mobile back to vertical (portrait), then unlock so auto-rotate still works
    await lockOrientationSafe('portrait');
    window.setTimeout(() => {
      unlockOrientationSafe();
    }, 300);

    try {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (typeof document.exitFullscreen === 'function') {
          await document.exitFullscreen();
        } else if (typeof doc.webkitExitFullscreen === 'function') {
          await doc.webkitExitFullscreen();
        }
      }
    } catch {
      // ignore
    }
  }, [lockOrientationSafe, unlockOrientationSafe]);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      void exitFullscreen();
    } else {
      void enterFullscreen();
    }
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  // Reset vertical price pan when pair or timeframe changes
  useEffect(() => {
    setPricePanOffset(0);
  }, [spec.id, timeframe]);

  // Keep CSS rotation and viewport dimensions synced with real device orientation while in fullscreen
  useEffect(() => {
    if (!isFullscreen) {
      setIsCssRotated(false);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const syncRotation = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewportSize({ w: vw, h: vh });
      setIsCssRotated(vw < vh && vw < 1024);
    };
    syncRotation();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') void exitFullscreen();
    };
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      if (!document.fullscreenElement && !doc.webkitFullscreenElement) {
        if (enteredNativeFsRef.current) {
          enteredNativeFsRef.current = false;
          setIsFullscreen(false);
          setIsCssRotated(false);
          void lockOrientationSafe('portrait').then(() => {
            window.setTimeout(() => unlockOrientationSafe(), 300);
          });
          return;
        }
        syncRotation();
      } else {
        syncRotation();
      }
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', syncRotation);
    window.addEventListener('orientationchange', syncRotation);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', syncRotation);
      window.removeEventListener('orientationchange', syncRotation);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [isFullscreen, exitFullscreen, lockOrientationSafe, unlockOrientationSafe]);

  // Native non-passive wheel handler so zooming chart NEVER zooms browser page
  useEffect(() => {
    const el = chartAreaRef.current;
    if (!el) return;

    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15) {
        const candleStep = plotWidthRef.current / Math.max(1, clampedVisibleRef.current);
        const shift = Math.round(e.deltaX / Math.max(4, candleStep * 0.7));
        if (shift !== 0) {
          setRightOffset((prev) =>
            Math.max(0, Math.min(maxOffsetRef.current, prev - shift))
          );
        }
        return;
      }

      const zoomIntensity = e.ctrlKey ? 0.015 : 0.0018;
      const clampedDelta = Math.max(-120, Math.min(120, e.deltaY));
      const factor = Math.exp(clampedDelta * zoomIntensity);

      setVisibleCount((prev) => {
        const maxBars = Math.max(60, totalRef.current);
        const next = Math.round(prev * factor);
        if (next === prev) {
          return clampedDelta > 0
            ? Math.min(maxBars, prev + 2)
            : Math.max(24, prev - 2);
        }
        return Math.max(24, Math.min(maxBars, next));
      });
    };

    const onGesturePrevent = (e: Event) => {
      e.preventDefault();
    };

    el.addEventListener('wheel', onNativeWheel, { passive: false });
    el.addEventListener('gesturestart', onGesturePrevent, { passive: false });
    el.addEventListener('gesturechange', onGesturePrevent, { passive: false });

    return () => {
      el.removeEventListener('wheel', onNativeWheel);
      el.removeEventListener('gesturestart', onGesturePrevent);
      el.removeEventListener('gesturechange', onGesturePrevent);
    };
  }, []);

  useEffect(() => {
    if (!selectedSignalId || candles.length === 0) return;
    const sig = signals.find((s) => s.id === selectedSignalId);
    if (!sig) return;
    const targetEnd = Math.min(candles.length, sig.index + Math.round(visibleCount * 0.35));
    const newOffset = Math.max(0, candles.length - targetEnd);
    setRightOffset(newOffset);
  }, [selectedSignalId, candles.length]);

  useEffect(() => {
    const el = chartAreaRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.max(300, Math.floor(isCssRotated ? el.clientWidth : el.getBoundingClientRect().width));
      const h = Math.max(220, Math.floor(isCssRotated ? el.clientHeight : el.getBoundingClientRect().height));
      setDimensions({ width: w, height: h });
    };
    measure();
    const raf = window.requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [isFullscreen, isCssRotated, viewportSize.w, viewportSize.h]);

  const compactLandscape = isFullscreen && dimensions.height < 430;
  const compactMobileNormal = !isFullscreen && dimensions.width < 640;
  const pane2Height =
    effectiveLowerMode === 'dual_pro'
      ? compactLandscape
        ? 64
        : compactMobileNormal
        ? 58
        : isFullscreen
        ? 100
        : 92
      : effectiveLowerMode === 'lux_matrix'
      ? compactLandscape
        ? 82
        : compactMobileNormal
        ? 76
        : isFullscreen
        ? 136
        : 126
      : 0;
  const pane3Height =
    effectiveLowerMode === 'dual_pro'
      ? compactLandscape
        ? 64
        : compactMobileNormal
        ? 58
        : isFullscreen
        ? 100
        : 92
      : 0;
  const mainHeight = Math.max(180, dimensions.height - pane2Height - pane3Height);

  const rightAxisWidth = compactMobileNormal ? 62 : 78;
  const bottomAxisHeight = compactMobileNormal ? 22 : 26;
  const plotWidth = Math.max(120, dimensions.width - rightAxisWidth);
  const plotHeight = Math.max(150, mainHeight - bottomAxisHeight);
  plotWidthRef.current = plotWidth;

  const activeSignal = useMemo(() => {
    if (selectedSignalId) {
      const found = signals.find((s) => s.id === selectedSignalId);
      if (found) return found;
    }
    return signals.length > 0 ? signals[signals.length - 1] : null;
  }, [signals, selectedSignalId]);

  const hoveredCandle =
    hoverIndex !== null && hoverIndex >= 0 && hoverIndex < total
      ? candles[hoverIndex]
      : total > 0
      ? candles[total - 1]
      : null;
  const hoveredIdxSafe =
    hoverIndex !== null && hoverIndex >= 0 && hoverIndex < total
      ? hoverIndex
      : Math.max(0, total - 1);

  // =========================================================================
  // PANE 1: MAIN CANDLESTICK + EMA 9/21/55 + SESSION VWAP + LUXALGO OVERLAYS
  // =========================================================================
  useEffect(() => {
    const canvas = mainCanvasRef.current;
    if (!canvas || total === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    canvas.width = Math.floor(dimensions.width * dpr);
    canvas.height = Math.floor(mainHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = sc.bg;
    ctx.fillRect(0, 0, dimensions.width, mainHeight);

    const visibleSlice = candles.slice(startIdx, endIdx);
    if (visibleSlice.length === 0) return;

    const rightMarginSlots =
      safeOffset === 0 ? Math.min(8, Math.max(4, Math.round(visibleSlice.length * 0.08))) : 0;
    const totalSlots = visibleSlice.length + rightMarginSlots;
    const candleStep = plotWidth / totalSlots;
    const xOf = (idx: number) => (idx - startIdx + 0.5) * candleStep;

    let minPrice = Infinity;
    let maxPrice = -Infinity;
    for (let i = startIdx; i < endIdx; i++) {
      if (candles[i].low < minPrice) minPrice = candles[i].low;
      if (candles[i].high > maxPrice) maxPrice = candles[i].high;
    }

    if (activeSignal && activeSignal.index >= startIdx - 15 && activeSignal.index < endIdx) {
      minPrice = Math.min(minPrice, activeSignal.stopLoss, activeSignal.tp2);
      maxPrice = Math.max(maxPrice, activeSignal.stopLoss, activeSignal.tp2);
    }

    const rawSpan = Math.max(spec.minRiskFloor * 2, maxPrice - minPrice);
    const padPrice = rawSpan * 0.14;
    const yMin = minPrice - padPrice + pricePanOffset;
    const yMax = maxPrice + padPrice + pricePanOffset;
    const ySpan = yMax - yMin;
    lastRawSpanRef.current = rawSpan;
    lastYSpanRef.current = ySpan;

    const yOf = (price: number) => ((yMax - price) / ySpan) * (plotHeight - 20) + 10;

    // Session Killzones (Asian / London / New York)
    if (!cleanPriceMode && luxConfig.pacEnabled && luxConfig.sessionKillzones) {
      for (let i = startIdx; i < endIdx; i++) {
        const sess = classifyCandleSession(candles[i].time);
        let fill: string | null = null;
        if (sess === 'London') fill = 'rgba(56, 189, 248, 0.04)';
        else if (sess === 'New York') fill = 'rgba(212, 175, 55, 0.045)';
        else if (sess === 'Asian') fill = 'rgba(167, 139, 250, 0.03)';
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fillRect((i - startIdx) * candleStep, 0, candleStep + 0.5, plotHeight);
        }
      }
    }

    // Crisp Grid & Right Price Axis
    ctx.strokeStyle = sc.grid;
    ctx.lineWidth = 1;
    const priceLevels = isFullscreen ? 8 : 6;
    for (let g = 0; g <= priceLevels; g++) {
      const p = yMin + (ySpan * g) / priceLevels;
      const y = Math.round(yOf(p)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotWidth, y);
      ctx.stroke();

      ctx.fillStyle = sc.axisText;
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(p.toFixed(priceDecimals), plotWidth + 8, y + 3.5);
    }

    const timeLabelsCount = Math.max(4, Math.min(10, Math.floor(plotWidth / 115)));
    const timeStep = Math.max(1, Math.floor(visibleSlice.length / timeLabelsCount));
    for (let i = startIdx; i < endIdx; i += timeStep) {
      const x = Math.round(xOf(i)) + 0.5;
      ctx.strokeStyle = sc.gridVert;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, plotHeight);
      ctx.stroke();

      ctx.fillStyle = sc.axisText;
      ctx.font = '10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(formatAxisTime(candles[i].time, timeframe), x, mainHeight - 8);
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, plotWidth, plotHeight);
    ctx.clip();

    const isAmbMode = signalEngineMode === 'amb_zona' && Boolean(ambZonaData) && Boolean(ambZonaConfig);
    const isAmbiMode = signalEngineMode === 'ambi' && Boolean(ambiData) && Boolean(ambiConfig);
    const whiteEngulfSet = new Set<number>(
      isAmbMode && ambZonaData
        ? ambZonaData.whiteEngulfingIndices
        : isAmbiMode && ambiData
        ? ambiData.whiteEngulfingIndices
        : []
    );

    const hexToRgba = (hex: string, alpha: number) => {
      const clean = hex.replace('#', '');
      if (clean.length !== 6) return `rgba(0, 188, 212, ${alpha})`;
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
        return `rgba(0, 188, 212, ${alpha})`;
      }
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };

    // Ambi (M1 AMB ZONA PIVOT V2.5) Overlays
    if (!cleanPriceMode && isAmbiMode && ambiData && ambiConfig) {
      // 1. Optional HMA Trend Cloud
      if (ambiConfig.longTrendAverage && ambiData.trendCloud.length > 0) {
        ctx.lineWidth = 4;
        for (let i = startIdx + 1; i < endIdx; i++) {
          const v0 = ambiData.trendCloud[i - 1];
          const v1 = ambiData.trendCloud[i];
          if (!Number.isFinite(v0) || !Number.isFinite(v1)) continue;
          const refClose = candles[Math.max(0, i - 8)]?.close ?? candles[i].close;
          ctx.strokeStyle = refClose > v1 ? 'rgba(0, 226, 255, 0.35)' : 'rgba(254, 1, 0, 0.35)';
          ctx.beginPath();
          ctx.moveTo(xOf(i - 1), yOf(v0));
          ctx.lineTo(xOf(i), yOf(v1));
          ctx.stroke();
        }
      }

      // 2. MAIN OB Demand & Supply Zones (with VOL % strength text)
      if (ambiConfig.showsr) {
        for (const z of ambiData.srZones) {
          if (z.endIndex < startIdx || z.startIndex >= endIdx) continue;
          const x1 = ambiConfig.boxExtendOption === 'Both' ? 0 : Math.max(0, xOf(z.startIndex));
          const x2 = z.broken ? Math.min(plotWidth, xOf(z.endIndex)) : plotWidth;
          const y1 = yOf(z.top);
          const y2 = yOf(z.bottom);
          const h = Math.max(8, y2 - y1);
          const isDemand = z.kind === 'demand';
          const baseCol = isDemand ? ambiConfig.demandColor : ambiConfig.supplyColor;
          ctx.fillStyle = hexToRgba(baseCol, 0.25);
          ctx.fillRect(x1, y1, Math.max(12, x2 - x1), h);
          ctx.strokeStyle = hexToRgba(baseCol, 0.72);
          ctx.lineWidth = 2;
          ctx.strokeRect(x1, y1, Math.max(12, x2 - x1), h);
          // Dotted POI midline
          const yMid = (y1 + y2) / 2;
          ctx.setLineDash([2, 3]);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x1, yMid);
          ctx.lineTo(x2, yMid);
          ctx.stroke();
          ctx.setLineDash([]);
          if (x2 - x1 > 70) {
            ctx.fillStyle = isDemand ? '#E0F2FE' : '#FEE2E2';
            ctx.font = '700 9.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(
              `MAIN OB · VOL ${z.volumePct}%`,
              x1 + (x2 - x1) / 2,
              y1 + Math.min(h / 2 + 3, h - 2)
            );
          }
        }
      }

      // 3. SCOB Single Candle Order Blocks (Pressure)
      if (ambiConfig.showPressure) {
        for (const b of ambiData.scobBoxes) {
          if (b.endIndex < startIdx || b.startIndex >= endIdx) continue;
          const x1 = Math.max(0, xOf(b.startIndex));
          const x2 = b.mitigated ? Math.min(plotWidth, xOf(b.endIndex)) : plotWidth;
          const y1 = yOf(b.top);
          const y2 = yOf(b.bottom);
          const h = Math.max(4, y2 - y1);
          const isBull = b.direction === 'bullish';
          const baseCol = isBull ? ambiConfig.bullishScobColor : ambiConfig.bearishScobColor;
          ctx.fillStyle = hexToRgba(baseCol, 0.2);
          ctx.fillRect(x1, y1, Math.max(10, x2 - x1), h);
          ctx.strokeStyle = hexToRgba(baseCol, 0.65);
          ctx.lineWidth = 1;
          ctx.strokeRect(x1, y1, Math.max(10, x2 - x1), h);
          if (x2 - x1 > 65) {
            ctx.fillStyle = isBull ? '#4ADE80' : '#E879F9';
            ctx.font = '700 9.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(
              isBull ? 'Bullish pressure' : 'Bearish pressure',
              Math.min(plotWidth - 8, x2 - 6),
              y1 + Math.min(12, h - 2)
            );
          }
        }
      }

      // 4. Chart TF Pivot S/R Lines + Labels
      if (ambiConfig.showSrLines) {
        const chartLvls = [ambiData.chartPivotResistance, ambiData.chartPivotSupport];
        for (const lv of chartLvls) {
          if (!lv) continue;
          const yy = Math.round(yOf(lv.price)) + 0.5;
          if (yy < 6 || yy > plotHeight - 6) continue;
          const x1 = Math.max(0, xOf(Math.max(startIdx, lv.fromIndex)));
          const isSup = lv.kind === 'support';
          const lnColor = isSup ? ambiConfig.supColor : ambiConfig.resColor;
          ctx.strokeStyle = lnColor;
          ctx.lineWidth = Math.max(1, Math.min(4, ambiConfig.srWidth));
          ctx.beginPath();
          ctx.moveTo(x1, yy);
          ctx.lineTo(plotWidth, yy);
          ctx.stroke();
          if (ambiConfig.showSrLbl) {
            const lbl = `${isSup ? '🔵 S' : '🔴 R'}: ${lv.price.toFixed(priceDecimals)}`;
            ctx.font = '700 9.5px "JetBrains Mono", monospace';
            const tw = ctx.measureText(lbl).width + 8;
            const lx = Math.max(4, plotWidth - tw - 6);
            ctx.fillStyle = hexToRgba(lnColor, 0.85);
            ctx.fillRect(lx, yy - 16, tw, 14);
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'left';
            ctx.fillText(lbl, lx + 4, yy - 6);
          }
        }
      }

      // 5. Latest Pivot Support Blue Lines (MTF 15/60/240)
      if (ambiConfig.showPivotLines) {
        for (const lv of ambiData.mtfPivotLevels) {
          if (lv.kind !== 'support') continue;
          const yy = Math.round(yOf(lv.price)) + 0.5;
          if (yy < 6 || yy > plotHeight - 6) continue;
          ctx.strokeStyle = '#2563EB';
          ctx.lineWidth = Math.max(1, Math.min(4, ambiConfig.pivotLnWidth));
          ctx.beginPath();
          ctx.moveTo(0, yy);
          ctx.lineTo(plotWidth, yy);
          ctx.stroke();
          const tag = `${lv.tfLabel} SUP`;
          ctx.font = '700 8.5px "JetBrains Mono", monospace';
          const tw = ctx.measureText(tag).width + 6;
          ctx.fillStyle = '#2563EB';
          ctx.fillRect(4, yy - 13, tw, 12);
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'left';
          ctx.fillText(tag, 7, yy - 4);
        }
      }

      // 6. Special Color MA (Glow + ATR Angle)
      if (ambiConfig.showColorMa && ambiData.colorMa.length > 0) {
        for (let pass = 0; pass < 2; pass++) {
          ctx.lineWidth = pass === 0 ? 6 : 2;
          for (let i = startIdx + 1; i < endIdx; i++) {
            const dir = ambiData.colorMaDir[i];
            const baseCol =
              dir === 'bull' ? '#00FF00' : dir === 'bear' ? '#EF4444' : '#CFDDFA';
            ctx.strokeStyle = pass === 0 ? hexToRgba(baseCol, 0.2) : baseCol;
            ctx.beginPath();
            ctx.moveTo(xOf(i - 1), yOf(ambiData.colorMa[i - 1]));
            ctx.lineTo(xOf(i), yOf(ambiData.colorMa[i]));
            ctx.stroke();
          }
        }
      }

      // 7. Trend Follower Range Filter (22, 6)
      if (ambiConfig.trendFollower && ambiData.trendFollower.length > 0) {
        ctx.lineWidth = 1.6;
        for (let i = startIdx + 1; i < endIdx; i++) {
          const d = ambiData.trendFollowerDir[i];
          ctx.strokeStyle = d > 0 ? 'rgba(0, 226, 255, 0.72)' : d < 0 ? 'rgba(254, 1, 0, 0.72)' : '#56328F';
          ctx.beginPath();
          ctx.moveTo(xOf(i - 1), yOf(ambiData.trendFollower[i - 1]));
          ctx.lineTo(xOf(i), yOf(ambiData.trendFollower[i]));
          ctx.stroke();
        }
      }

      // 8. TD Sequential (7, 8, ⛔ / ✅)
      if (ambiConfig.showTdSequential && ambiData.tdMarkers.length > 0) {
        ctx.font = '800 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        for (const m of ambiData.tdMarkers) {
          if (m.index < startIdx || m.index >= endIdx) continue;
          const x = xOf(m.index);
          const bar = candles[m.index];
          if (m.direction === 'down') {
            ctx.fillStyle = '#EF4444';
            ctx.fillText(m.label, x, yOf(bar.high) - 6);
          } else {
            ctx.fillStyle = '#22C55E';
            ctx.fillText(m.label, x, yOf(bar.low) + 12);
          }
        }
      }

      // 9. Orange RETEST WAIT floating label (mirrors TradingView Pine label)
      const pRet = ambiData.pendingRetest;
      if (pRet && pRet.sigBarIndex >= startIdx - 2 && pRet.sigBarIndex < endIdx) {
        const barIdx = Math.max(0, Math.min(candles.length - 1, pRet.sigBarIndex));
        const anchorBar = candles[barIdx];
        const anchorX = xOf(barIdx);
        const isSell = pRet.side === 'SELL';
        const anchorY = isSell ? yOf(anchorBar.high) : yOf(anchorBar.low);

        const line1 = `⏳ ${pRet.side} - RETEST WAIT (${pRet.waitBars}/${ambiConfig.retestMaxBars})`;
        const line2 = `${pRet.sigLevel.toFixed(priceDecimals)} / S/R zone / MTF S/R touch par confirm`;
        ctx.font = '700 10px "JetBrains Mono", monospace';
        const w1 = ctx.measureText(line1).width;
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        const w2 = ctx.measureText(line2).width;
        const padX = 8;
        const boxW = Math.min(plotWidth - 16, Math.max(w1, w2) + padX * 2);
        const boxH = 32;
        const ptrH = 6;

        const boxX = Math.max(6, Math.min(plotWidth - boxW - 6, anchorX - boxW / 2));
        let boxY = isSell ? anchorY - boxH - ptrH - 4 : anchorY + ptrH + 4;
        boxY = Math.max(6, Math.min(mainHeight - boxH - 6, boxY));

        // Pointer triangle
        const ptrX = Math.max(boxX + 10, Math.min(boxX + boxW - 10, anchorX));
        ctx.fillStyle = 'rgba(245, 158, 11, 0.96)';
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 4);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        if (isSell && boxY + boxH < anchorY) {
          ctx.moveTo(ptrX - 5, boxY + boxH);
          ctx.lineTo(ptrX + 5, boxY + boxH);
          ctx.lineTo(ptrX, boxY + boxH + ptrH);
        } else if (!isSell && boxY > anchorY) {
          ctx.moveTo(ptrX - 5, boxY);
          ctx.lineTo(ptrX + 5, boxY);
          ctx.lineTo(ptrX, boxY - ptrH);
        }
        ctx.closePath();
        ctx.fill();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#111827';
        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.fillText(line1, boxX + boxW / 2, boxY + 11, boxW - 8);
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillText(line2, boxX + boxW / 2, boxY + 23, boxW - 8);
        ctx.textBaseline = 'alphabetic';
      }
    }

    // MACD SCALP PRO V6.4 Overlays (when MACD V6.4 engine is active)
    if (!cleanPriceMode && isAmbMode && ambZonaData && ambZonaConfig) {
      // 1. Institutional Demand / Supply Order Blocks (showOb)
      if (ambZonaConfig.showOb && ambZonaData.obBoxes.length > 0) {
        for (const z of ambZonaData.obBoxes) {
          if (z.endIndex < startIdx || z.startIndex >= endIdx) continue;
          const x1 = Math.max(0, xOf(z.startIndex));
          const x2 = Math.min(plotWidth, xOf(z.endIndex));
          const y1 = yOf(z.top);
          const y2 = yOf(z.bottom);
          const h = Math.max(5, y2 - y1);
          const isDemand = z.kind === 'demand';
          ctx.fillStyle = isDemand ? 'rgba(0, 229, 255, 0.14)' : 'rgba(239, 68, 68, 0.14)';
          ctx.fillRect(x1, y1, Math.max(12, x2 - x1), h);
          ctx.strokeStyle = isDemand ? 'rgba(0, 229, 255, 0.65)' : 'rgba(239, 68, 68, 0.65)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x1, y1, Math.max(12, x2 - x1), h);
          if (x2 - x1 > 60) {
            ctx.fillStyle = isDemand ? '#22D3EE' : '#F87171';
            ctx.font = '700 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(
              `${isDemand ? 'DEMAND' : 'SUPPLY'} OB ${Math.round(z.volPct)}% ${z.rating}`,
              Math.min(plotWidth - 8, x2 - 6),
              y1 + Math.min(12, h - 2)
            );
          }
        }
      }

      // Helper for V6.4 continuous line overlays
      const drawSeriesLine = (arr: number[], color: string, width: number) => {
        if (!arr || arr.length === 0) return;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        let started = false;
        for (let i = startIdx; i < endIdx; i++) {
          const v = arr[i];
          if (!Number.isFinite(v)) {
            started = false;
            continue;
          }
          const x = xOf(i);
          const y = yOf(v);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      };

      // 2. EMA 9 (Yellow), EMA 21 (Blue), EMA 55 (Purple), Session VWAP (Orange)
      drawSeriesLine(ambZonaData.ema55, '#A855F7', 1.9);
      drawSeriesLine(ambZonaData.ema21, '#3B82F6', 1.9);
      drawSeriesLine(ambZonaData.ema9, '#FACC15', 1.9);
      drawSeriesLine(ambZonaData.sessVwap, '#F97316', 1.9);
    }

    // Indicator & Ark Algo Overlays (only drawn when ARK ALGO engine is active, unless Clean Price mode is toggled)
    if (!cleanPriceMode && isArkEngineMode) {
      if (luxConfig.smcEnabled && luxConfig.smcPremiumDiscount && luxData.premiumDiscount) {
        const pd = luxData.premiumDiscount;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.045)';
        ctx.fillRect(0, yOf(pd.high), plotWidth, Math.max(2, yOf(pd.premiumStart) - yOf(pd.high)));
        ctx.fillStyle = 'rgba(16, 185, 129, 0.045)';
        ctx.fillRect(0, yOf(pd.discountEnd), plotWidth, Math.max(2, yOf(pd.low) - yOf(pd.discountEnd)));
      }

      if (luxConfig.signalsEnabled && luxConfig.neoCloud) {
        for (let i = startIdx + 1; i < endIdx; i++) {
          const u0 = luxData.neoCloudUpper[i - 1];
          const l0 = luxData.neoCloudLower[i - 1];
          const u1 = luxData.neoCloudUpper[i];
          const l1 = luxData.neoCloudLower[i];
          if (!Number.isFinite(u0) || !Number.isFinite(l0)) continue;
          ctx.fillStyle = u1 >= l1 ? 'rgba(22, 199, 132, 0.06)' : 'rgba(234, 57, 67, 0.06)';
          ctx.beginPath();
          ctx.moveTo(xOf(i - 1), yOf(u0));
          ctx.lineTo(xOf(i), yOf(u1));
          ctx.lineTo(xOf(i), yOf(l1));
          ctx.lineTo(xOf(i - 1), yOf(l0));
          ctx.closePath();
          ctx.fill();
        }
      }

      if (luxConfig.smcEnabled && luxConfig.smcOrderBlocks) {
        for (const ob of luxData.orderBlocks) {
          if (ob.endIndex < startIdx || ob.startIndex >= endIdx) continue;
          const x1 = Math.max(0, xOf(ob.startIndex));
          const x2 = ob.mitigated ? xOf(ob.endIndex) : plotWidth;
          const y1 = yOf(ob.top);
          const y2 = yOf(ob.bottom);
          const h = Math.max(4, y2 - y1);
          const isBull = ob.direction === 'bullish';
          ctx.fillStyle = ob.mitigated
            ? isBull
              ? 'rgba(22, 199, 132, 0.03)'
              : 'rgba(234, 57, 67, 0.03)'
            : isBull
            ? 'rgba(22, 199, 132, 0.09)'
            : 'rgba(234, 57, 67, 0.09)';
          ctx.fillRect(x1, y1, Math.max(8, x2 - x1), h);
          ctx.strokeStyle = isBull ? 'rgba(22, 199, 132, 0.30)' : 'rgba(234, 57, 67, 0.30)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x1, y1, Math.max(8, x2 - x1), h);
          if (!ob.mitigated && x2 - x1 > 60) {
            ctx.fillStyle = isBull ? 'rgba(52, 211, 153, 0.85)' : 'rgba(248, 113, 113, 0.85)';
            ctx.font = '600 9.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(
              luxConfig.pacEnabled && luxConfig.volumetricOB
                ? `${isBull ? 'Bull' : 'Bear'} OB · ${ob.volumeStrengthPct}%`
                : `${isBull ? 'Bull' : 'Bear'} OB`,
              Math.min(plotWidth - 8, x2 - 6),
              y1 + Math.min(12, h - 2)
            );
          }
        }
      }

      if (luxConfig.smcEnabled && luxConfig.smcFvg) {
        for (const fvg of luxData.fvgs) {
          if (fvg.endIndex < startIdx || fvg.startIndex >= endIdx) continue;
          const x1 = Math.max(0, xOf(fvg.startIndex));
          const x2 = fvg.filled ? xOf(fvg.endIndex) : plotWidth;
          const y1 = yOf(fvg.top);
          const y2 = yOf(fvg.bottom);
          const isBull = fvg.direction === 'bullish';
          ctx.fillStyle = fvg.filled
            ? 'rgba(148, 163, 184, 0.04)'
            : isBull
            ? 'rgba(56, 189, 248, 0.10)'
            : 'rgba(251, 146, 60, 0.10)';
          ctx.fillRect(x1, y1, Math.max(6, x2 - x1), Math.max(3, y2 - y1));
        }
      }

      if (luxConfig.smcEnabled && luxConfig.smcStructure) {
        for (const st of luxData.structures) {
          if (st.toIndex < startIdx || st.fromIndex >= endIdx) continue;
          const x1 = Math.max(0, xOf(st.fromIndex));
          const x2 = Math.min(plotWidth, xOf(st.toIndex));
          const y = yOf(st.price);
          const isBull = st.direction === 'bullish';
          ctx.strokeStyle = isBull ? 'rgba(52, 211, 153, 0.55)' : 'rgba(248, 113, 113, 0.55)';
          ctx.lineWidth = st.type === 'CHoCH' ? 1.2 : 1;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = isBull ? 'rgba(52, 211, 153, 0.88)' : 'rgba(248, 113, 113, 0.88)';
          ctx.font = '600 9px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(st.type, (x1 + x2) / 2, isBull ? y - 4 : y + 11);
        }
      }

      if (luxConfig.smcEnabled && luxConfig.smcEqualHL) {
        for (const eq of luxData.equalLevels) {
          if (eq.toIndex < startIdx || eq.fromIndex >= endIdx) continue;
          const x1 = xOf(eq.fromIndex);
          const x2 = xOf(eq.toIndex);
          const y = yOf(eq.price);
          ctx.strokeStyle = 'rgba(212, 175, 55, 0.65)';
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      if (luxConfig.pacEnabled && luxConfig.autoTrendlines) {
        for (const tl of luxData.trendlines) {
          if (tl.endIndex < startIdx || tl.startIndex >= endIdx) continue;
          ctx.strokeStyle =
            tl.type === 'support' ? 'rgba(22, 199, 132, 0.65)' : 'rgba(234, 57, 67, 0.65)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(xOf(tl.startIndex), yOf(tl.startPrice));
          ctx.lineTo(xOf(tl.endIndex), yOf(tl.endPrice));
          ctx.stroke();
        }
      }

      if (luxConfig.predictiveRanges && luxData.predictiveRange) {
        const pr = luxData.predictiveRange;
        const levels = [
          { p: pr.upper2, label: 'PR R2', color: 'rgba(239, 68, 68, 0.55)' },
          { p: pr.upper1, label: 'PR R1', color: 'rgba(251, 146, 60, 0.5)' },
          { p: pr.mid, label: 'PR MID', color: 'rgba(212, 175, 55, 0.5)' },
          { p: pr.lower1, label: 'PR S1', color: 'rgba(56, 189, 248, 0.5)' },
          { p: pr.lower2, label: 'PR S2', color: 'rgba(16, 185, 129, 0.55)' },
        ];
        const rx1 = Math.max(0, xOf(total - 20));
        for (const lv of levels) {
          const y = yOf(lv.p);
          ctx.strokeStyle = lv.color;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(rx1, y);
          ctx.lineTo(plotWidth, y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      const drawLine = (series: number[], color: string, width = 1.4, dash: number[] = []) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.setLineDash(dash);
        ctx.beginPath();
        let started = false;
        for (let i = startIdx; i < endIdx; i++) {
          const v = series[i];
          if (!Number.isFinite(v)) continue;
          const x = xOf(i);
          const y = yOf(v);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
      };

      const drawDirectionalLine = (
        series: number[],
        dirs: (1 | -1)[],
        bullColor: string,
        bearColor: string,
        width: number,
        dash: number[] = []
      ) => {
        ctx.lineWidth = width;
        ctx.setLineDash(dash);
        for (let i = startIdx + 1; i < endIdx; i++) {
          if (dirs[i] !== dirs[i - 1]) continue;
          ctx.strokeStyle = dirs[i] === 1 ? bullColor : bearColor;
          ctx.beginPath();
          ctx.moveTo(xOf(i - 1), yOf(series[i - 1]));
          ctx.lineTo(xOf(i), yOf(series[i]));
          ctx.stroke();
        }
        ctx.setLineDash([]);
      };

      // Skin-Synced EMA 9 / EMA 21 / EMA 55 / Session VWAP
      if (coreConfig.showEmaRibbon) {
        drawLine(coreSeries.emaSlow, sc.emaSlow, 1.45);
        drawLine(coreSeries.emaMid, sc.emaMid, 1.55);
        drawLine(coreSeries.emaFast, sc.emaFast, 1.65);
      }

      if (coreConfig.showVwap) {
        drawLine(coreSeries.vwap, sc.vwap, 1.65, [2.5, 3]);
      }

      if (coreConfig.showSupertrend) {
        drawDirectionalLine(
          coreSeries.supertrend,
          coreSeries.supertrendDir,
          'rgba(22, 199, 132, 0.72)',
          'rgba(234, 57, 67, 0.72)',
          1.6
        );
      }

      if (coreConfig.showUtBot) {
        drawDirectionalLine(
          coreSeries.utBotStop,
          coreSeries.utBotDir,
          'rgba(52, 211, 153, 0.52)',
          'rgba(248, 113, 113, 0.52)',
          1.15,
          [2, 2]
        );
      }

      if (luxConfig.signalsEnabled && luxConfig.smartTrail) {
        drawDirectionalLine(
          luxData.smartTrail,
          luxData.smartTrailDir,
          'rgba(20, 184, 166, 0.78)',
          'rgba(244, 63, 94, 0.78)',
          1.8
        );
      }

      if (luxConfig.signalsEnabled && luxConfig.trendCatcher) {
        drawDirectionalLine(
          luxData.trendCatcher,
          luxData.trendCatcherDir,
          'rgba(134, 239, 172, 0.75)',
          'rgba(253, 164, 175, 0.75)',
          1.25
        );
      }
    }

    // Active / Selected Trade Entry, SL & TP1 / Full TP Projection Bracket
    if (activeSignal && activeSignal.index >= startIdx - 30 && activeSignal.index < endIdx) {
      const sx1 = Math.max(0, xOf(activeSignal.index));
      const sx2 = activeSignal.exitIndex
        ? Math.min(plotWidth, xOf(activeSignal.exitIndex))
        : plotWidth - 4;
      const boxW = Math.max(36, sx2 - sx1);

      const yEntry = yOf(activeSignal.entry);
      const ySL = yOf(activeSignal.stopLoss);
      const yTP1 = yOf(activeSignal.tp1);
      const yFullTP = yOf(activeSignal.tp2);

      ctx.fillStyle = 'rgba(234, 57, 67, 0.08)';
      ctx.fillRect(sx1, Math.min(yEntry, ySL), boxW, Math.abs(ySL - yEntry));

      ctx.fillStyle = 'rgba(22, 199, 132, 0.08)';
      ctx.fillRect(sx1, Math.min(yEntry, yFullTP), boxW, Math.abs(yFullTP - yEntry));

      const drawBracketLine = (y: number, color: string, label: string, dash: number[] = []) => {
        const yy = Math.round(y) + 0.5;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.1;
        ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.moveTo(sx1, yy);
        ctx.lineTo(sx1 + boxW, yy);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = color;
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(label, Math.min(plotWidth - 6, sx1 + boxW - 4), yy - 3.5);
      };

      drawBracketLine(yEntry, sc.accent, `ENTRY ${activeSignal.entry.toFixed(priceDecimals)}`);
      drawBracketLine(ySL, sc.bearBody, `SL ${activeSignal.stopLoss.toFixed(priceDecimals)}`, [4, 3]);
      drawBracketLine(yTP1, sc.cyan, `TP1 ${activeSignal.tp1.toFixed(priceDecimals)}`, [3, 3]);
      drawBracketLine(yFullTP, sc.bullBody, `FULL TP ${activeSignal.tp2.toFixed(priceDecimals)}`, [3, 3]);
    }

    // Crisp Pixel-Aligned Candlesticks
    const bodyW = Math.max(3, Math.min(18, Math.floor(candleStep * 0.68)));
    for (let i = startIdx; i < endIdx; i++) {
      const c = candles[i];
      const cx = Math.round(xOf(i)) + 0.5;
      const isUp = c.close >= c.open;
      const isWhiteEngulf = whiteEngulfSet.has(i);
      const fillCol = isWhiteEngulf ? '#FFFFFF' : isUp ? sc.bullBody : sc.bearBody;
      const wickCol = isWhiteEngulf ? '#E2E8F0' : isUp ? sc.bullWick : sc.bearWick;

      ctx.strokeStyle = wickCol;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx, yOf(c.high));
      ctx.lineTo(cx, yOf(c.low));
      ctx.stroke();

      const yOpen = yOf(c.open);
      const yClose = yOf(c.close);
      ctx.fillStyle = fillCol;
      const bx = Math.round(cx - bodyW / 2);
      const by = Math.min(yOpen, yClose);
      const bh = Math.max(1.8, Math.abs(yClose - yOpen));
      ctx.fillRect(bx, by, bodyW, bh);
      if (isWhiteEngulf) {
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 0.9;
        ctx.strokeRect(bx, by, bodyW, bh);
      }
    }

    // Direct BUY / SELL Signal Markers & TP/SL Exit Badges
    const distinctEngineModes = new Set(signals.map((s) => s.engineMode ?? 'ark'));
    const hasMultiEngineSignals = distinctEngineModes.size > 1;
    const entryStackByBarSide = new Map<string, number>();
    const exitStackByBar = new Map<number, number>();

    for (const sig of signals) {
      const sigMode = sig.engineMode ?? 'ark';
      const engineAccent =
        sigMode === 'amb_zona' ? sc.cyan : sigMode === 'ambi' ? '#F59E0B' : sc.accent;
      const engineShort =
        sigMode === 'amb_zona' ? '2.0' : sigMode === 'ambi' ? 'AMB' : 'ARK';

      if (sig.index >= startIdx && sig.index < endIdx) {
        const x = xOf(sig.index);
        const c = candles[sig.index];
        const isBuy = sig.side === 'BUY';
        const isSelected = activeSignal?.id === sig.id;
        const stackKey = `${sig.index}:${sig.side}`;
        const stackIdx = entryStackByBarSide.get(stackKey) ?? 0;
        entryStackByBarSide.set(stackKey, stackIdx + 1);
        const baseY = isBuy
          ? yOf(c.low) + 28 + stackIdx * 23
          : yOf(c.high) - 28 - stackIdx * 23;

        if (stackIdx === 0) {
          ctx.fillStyle = isBuy ? sc.bullBody : sc.bearBody;
          ctx.beginPath();
          if (isBuy) {
            ctx.moveTo(x, baseY - 13);
            ctx.lineTo(x - 4.5, baseY - 8);
            ctx.lineTo(x + 4.5, baseY - 8);
          } else {
            ctx.moveTo(x, baseY + 13);
            ctx.lineTo(x - 4.5, baseY + 8);
            ctx.lineTo(x + 4.5, baseY + 8);
          }
          ctx.closePath();
          ctx.fill();
        }

        const tagText = hasMultiEngineSignals ? `${engineShort} ${sig.side}` : sig.side;
        const tagW = tagText.length * 6.5 + (hasMultiEngineSignals ? 14 : 16);
        const tagH = 19;

        ctx.fillStyle = isBuy ? sc.bullBody : sc.bearBody;
        ctx.strokeStyle = isSelected
          ? sc.accent
          : hasMultiEngineSignals
          ? engineAccent
          : '#FFFFFF';
        ctx.lineWidth = isSelected ? 2.2 : hasMultiEngineSignals ? 1.8 : 1;

        ctx.beginPath();
        ctx.roundRect(x - tagW / 2, baseY - tagH / 2, tagW, tagH, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isBuy ? (skin.isLight ? '#FFFFFF' : '#07040F') : '#FFFFFF';
        ctx.font = hasMultiEngineSignals
          ? '800 9.5px "JetBrains Mono", monospace'
          : '800 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(tagText, x, baseY + 3.5);
      }

      if (
        sig.exitIndex !== null &&
        sig.exitIndex >= startIdx &&
        sig.exitIndex < endIdx &&
        sig.exitPrice !== null
      ) {
        const ex = xOf(sig.exitIndex);
        const exitStackIdx = exitStackByBar.get(sig.exitIndex) ?? 0;
        exitStackByBar.set(sig.exitIndex, exitStackIdx + 1);
        const ey = yOf(sig.exitPrice) + exitStackIdx * 17;
        const isLoss = sig.outcome === 'LOSS';
        const badgeText =
          sig.exitReasonType === 'MANUAL_CLOSE'
            ? 'EXIT'
            : sig.exitReasonType === 'BE_EXIT'
            ? 'BE'
            : sig.exitReasonType === 'EMA_EXIT'
            ? 'EMA'
            : sig.exitReasonType === 'RSI_EXIT'
            ? 'RSI'
            : sig.outcome === 'WIN_TP2' || sig.outcome === 'WIN_TP3'
            ? 'FULL'
            : sig.outcome === 'WIN_TP1'
            ? 'TP1'
            : 'SL';
        const bw =
          badgeText === 'FULL'
            ? 32
            : badgeText === 'EMA' || badgeText === 'RSI' || badgeText === 'EXIT'
            ? 30
            : 28;
        const bh = 15;

        ctx.fillStyle = isLoss ? sc.bearBody : sc.bullBody;
        ctx.beginPath();
        ctx.roundRect(ex - bw / 2, ey - bh / 2, bw, bh, 3.5);
        ctx.fill();

        ctx.fillStyle = isLoss ? '#FFFFFF' : (skin.isLight ? '#FFFFFF' : '#07040F');
        ctx.font = '800 8.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(badgeText, ex, ey + 3);
      }
    }

    ctx.restore();

    // Active User Price Alert Lines (scoped to active pair)
    const activeChartAlerts = priceAlerts.filter(
      (a) => a.active && (a.pair ?? 'XAUUSD') === spec.id
    );
    for (const alert of activeChartAlerts) {
      const ay = Math.round(yOf(alert.targetPrice)) + 0.5;
      if (ay < 8 || ay > plotHeight - 8) continue;
      const alertColor = alert.condition === 'above' ? sc.bullBody : sc.bearBody;

      ctx.strokeStyle = alertColor;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(0, ay);
      ctx.lineTo(plotWidth, ay);
      ctx.stroke();
      ctx.setLineDash([]);

      // Alert pill badge inside chart right edge
      const arrow = alert.condition === 'above' ? '▲' : '▼';
      const label = `ALERT ${arrow} ${alert.targetPrice.toFixed(priceDecimals)}`;
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      const labelW = ctx.measureText(label).width + 12;
      const bx = Math.max(8, plotWidth - labelW - 8);
      ctx.fillStyle = sc.pop;
      ctx.fillRect(bx, ay - 9, labelW, 17);
      ctx.strokeStyle = sc.axisBorder;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx, ay - 9, labelW, 17);
      ctx.fillStyle = skin.isLight ? '#2D120B' : '#FFFFFF';
      ctx.textAlign = 'left';
      ctx.fillText(label, bx + 6, ay + 3);
    }

    // Live Price Line
    const lastCandle = candles[total - 1];
    const lastY = Math.round(yOf(lastCandle.close)) + 0.5;
    if (lastY >= 0 && lastY <= plotHeight) {
      const liveColor = lastCandle.close >= lastCandle.open ? sc.bullBody : sc.bearBody;
      ctx.strokeStyle = liveColor;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(0, lastY);
      ctx.lineTo(plotWidth, lastY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = liveColor;
      ctx.fillRect(plotWidth + 1, lastY - 9.5, rightAxisWidth - 2, 19);
      ctx.fillStyle =
        lastCandle.close >= lastCandle.open
          ? skin.isLight
            ? '#FFFFFF'
            : '#07040F'
          : '#FFFFFF';
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(lastCandle.close.toFixed(priceDecimals), plotWidth + 7, lastY + 3.5);
    }

    ctx.strokeStyle = sc.axisBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotWidth + 0.5, 0);
    ctx.lineTo(plotWidth + 0.5, mainHeight);
    ctx.moveTo(0, plotHeight + 0.5);
    ctx.lineTo(dimensions.width, plotHeight + 0.5);
    ctx.stroke();

    // Crosshair
    if (hoverIndex !== null && hoverIndex >= startIdx && hoverIndex < endIdx) {
      const hx = Math.round(xOf(hoverIndex)) + 0.5;
      ctx.strokeStyle = sc.crosshair;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(hx, 0);
      ctx.lineTo(hx, plotHeight);
      if (hoverY !== null && hoverY >= 0 && hoverY <= plotHeight) {
        const hy = Math.round(hoverY) + 0.5;
        ctx.moveTo(0, hy);
        ctx.lineTo(plotWidth, hy);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      if (hoverY !== null && hoverY >= 0 && hoverY <= plotHeight) {
        const hoverPrice = yMax - ((hoverY - 10) / (plotHeight - 20)) * ySpan;
        ctx.fillStyle = sc.hoverBoxBg;
        ctx.fillRect(plotWidth + 1, hoverY - 9.5, rightAxisWidth - 2, 19);
        ctx.fillStyle = sc.hoverBoxText;
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(hoverPrice.toFixed(priceDecimals), plotWidth + 7, hoverY + 3.5);
      }
    }
  }, [
    candles,
    total,
    startIdx,
    endIdx,
    safeOffset,
    pricePanOffset,
    dimensions,
    mainHeight,
    plotWidth,
    plotHeight,
    timeframe,
    isFullscreen,
    cleanPriceMode,
    coreConfig,
    coreSeries,
    luxConfig,
    luxData,
    signals,
    activeSignal,
    hoverIndex,
    hoverY,
    sc,
    skin.isLight,
    priceAlerts,
    priceDecimals,
    spec.id,
    spec.minRiskFloor,
    signalEngineMode,
    ambZonaConfig,
    ambZonaData,
    ambiConfig,
    ambiData,
    dprCap,
  ]);

  // =========================================================================
  // PANE 2: FAST MACD (8, 17, 6) OR LUXALGO OSCILLATOR MATRIX
  // =========================================================================
  useEffect(() => {
    if (pane2Height <= 0) return;
    const canvas = pane2CanvasRef.current;
    if (!canvas || total === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    canvas.width = Math.floor(dimensions.width * dpr);
    canvas.height = Math.floor(pane2Height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = sc.paneBg;
    ctx.fillRect(0, 0, dimensions.width, pane2Height);

    const visibleNow = endIdx - startIdx;
    if (visibleNow <= 0) return;
    const rightMarginSlots =
      safeOffset === 0 ? Math.min(8, Math.max(4, Math.round(visibleNow * 0.08))) : 0;
    const candleStep = plotWidth / (visibleNow + rightMarginSlots);
    const xOf = (idx: number) => (idx - startIdx + 0.5) * candleStep;

    if (effectiveLowerMode === 'dual_pro') {
      const useAmbMacd = signalEngineMode === 'amb_zona' && Boolean(ambZonaData) && ambZonaData!.macdLine.length === total;
      const useAmbiMacd = signalEngineMode === 'ambi' && Boolean(ambiData) && ambiData!.macdLine.length === total;
      const macdLineArr = useAmbiMacd
        ? ambiData!.macdLine
        : useAmbMacd
        ? ambZonaData!.macdLine
        : coreSeries.macdLine;
      const macdSigArr = useAmbiMacd
        ? ambiData!.macdSignal
        : useAmbMacd
        ? ambZonaData!.macdSignal
        : coreSeries.macdSignal;
      const macdHistArr = useAmbiMacd
        ? ambiData!.macdHist
        : useAmbMacd
        ? ambZonaData!.macdHist
        : coreSeries.macdHist;

      // Pane 2: Fast MACD (8, 21, 5 for M1 AMB V2.3 or 8, 17, 6 for Ark)
      let maxAbs = spec.minRangeFloor * 0.5;
      for (let i = startIdx; i < endIdx; i++) {
        maxAbs = Math.max(
          maxAbs,
          Math.abs(macdLineArr[i] ?? 0),
          Math.abs(macdSigArr[i] ?? 0),
          Math.abs(macdHistArr[i] ?? 0)
        );
      }
      const pad = maxAbs * 1.15;
      const yOf = (v: number) => ((pad - v) / (2 * pad)) * (pane2Height - 24) + 16;
      const zeroY = Math.round(yOf(0)) + 0.5;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.beginPath();
      ctx.moveTo(0, zeroY);
      ctx.lineTo(plotWidth, zeroY);
      ctx.stroke();

      ctx.fillStyle = sc.axisText;
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('0.0', plotWidth + 8, zeroY + 3);
      ctx.fillText(pad.toFixed(macdDecimals === 2 ? 1 : macdDecimals), plotWidth + 8, 22);

      // Histogram bars (brighter when expanding, softer when contracting)
      const barW = Math.max(2, candleStep * 0.56);
      for (let i = startIdx; i < endIdx; i++) {
        const h = macdHistArr[i] ?? 0;
        const prevH = i > 0 ? (macdHistArr[i - 1] ?? 0) : 0;
        const expanding = Math.abs(h) >= Math.abs(prevH);
        const y = yOf(h);
        ctx.fillStyle =
          h >= 0
            ? expanding
              ? 'rgba(15, 138, 75, 0.78)'
              : 'rgba(15, 138, 75, 0.34)'
            : expanding
            ? 'rgba(200, 20, 30, 0.78)'
            : 'rgba(200, 20, 30, 0.34)';
        ctx.fillRect(
          xOf(i) - barW / 2,
          Math.min(y, zeroY),
          barW,
          Math.max(1, Math.abs(zeroY - y))
        );
      }

      // Fast MACD line & Signal line
      const drawSeries = (arr: number[], color: string, width: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let i = startIdx; i < endIdx; i++) {
          const x = xOf(i);
          const y = yOf(arr[i] ?? 0);
          if (i === startIdx) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };
      drawSeries(macdSigArr, sc.emaFast, 1.35);
      drawSeries(macdLineArr, sc.emaMid, 1.6);
    } else if (effectiveLowerMode === 'lux_matrix') {
      const yOf = (val: number) => ((95 - val) / 190) * (pane2Height - 20) + 10;
      for (const g of [40, 0, -40]) {
        const y = Math.round(yOf(g)) + 0.5;
        ctx.strokeStyle = g === 0 ? 'rgba(148, 163, 184, 0.32)' : 'rgba(148, 163, 184, 0.14)';
        ctx.setLineDash(g === 0 ? [] : [3, 3]);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(plotWidth, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = sc.axisText;
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(String(g), plotWidth + 8, y + 3);
      }
      if (luxConfig.moneyFlow) {
        const zeroY = yOf(0);
        const barW = Math.max(2, candleStep * 0.58);
        for (let i = startIdx; i < endIdx; i++) {
          const mf = luxData.moneyFlow[i] ?? 0;
          const y = yOf(mf);
          ctx.fillStyle = mf >= 0 ? 'rgba(15, 138, 75, 0.38)' : 'rgba(200, 20, 30, 0.38)';
          ctx.fillRect(xOf(i) - barW / 2, Math.min(y, zeroY), barW, Math.max(1, Math.abs(zeroY - y)));
        }
      }
      if (luxConfig.hyperWave) {
        ctx.strokeStyle = sc.emaMid;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = startIdx; i < endIdx; i++) {
          const x = xOf(i);
          const y = yOf(luxData.hyperWave[i] ?? 0);
          if (i === startIdx) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.strokeStyle = sc.emaFast;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (let i = startIdx; i < endIdx; i++) {
          const x = xOf(i);
          const y = yOf(luxData.hyperWaveSignal[i] ?? 0);
          if (i === startIdx) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    ctx.strokeStyle = sc.axisBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotWidth + 0.5, 0);
    ctx.lineTo(plotWidth + 0.5, pane2Height);
    ctx.moveTo(0, 0.5);
    ctx.lineTo(dimensions.width, 0.5);
    ctx.stroke();

    if (hoverIndex !== null && hoverIndex >= startIdx && hoverIndex < endIdx) {
      const hx = Math.round(xOf(hoverIndex)) + 0.5;
      ctx.strokeStyle = sc.crosshair;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(hx, 0);
      ctx.lineTo(hx, pane2Height);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [
    pane2Height,
    effectiveLowerMode,
    dimensions,
    plotWidth,
    startIdx,
    endIdx,
    safeOffset,
    total,
    coreSeries,
    luxConfig,
    luxData,
    hoverIndex,
    sc,
    spec.minRangeFloor,
    macdDecimals,
    signalEngineMode,
    ambZonaData,
    ambiData,
    dprCap,
  ]);

  // =========================================================================
  // PANE 3: RSI (14) & STOCHRSI (14, 14, 3, 3)
  // =========================================================================
  useEffect(() => {
    if (pane3Height <= 0) return;
    const canvas = pane3CanvasRef.current;
    if (!canvas || total === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    canvas.width = Math.floor(dimensions.width * dpr);
    canvas.height = Math.floor(pane3Height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = sc.bg;
    ctx.fillRect(0, 0, dimensions.width, pane3Height);

    const visibleNow = endIdx - startIdx;
    if (visibleNow <= 0) return;
    const rightMarginSlots =
      safeOffset === 0 ? Math.min(8, Math.max(4, Math.round(visibleNow * 0.08))) : 0;
    const candleStep = plotWidth / (visibleNow + rightMarginSlots);
    const xOf = (idx: number) => (idx - startIdx + 0.5) * candleStep;
    const yOf = (v: number) => ((100 - v) / 100) * (pane3Height - 24) + 16;

    // 80 / 50 / 20 Zones
    ctx.fillStyle = 'rgba(192, 132, 252, 0.065)';
    ctx.fillRect(0, yOf(80), plotWidth, yOf(20) - yOf(80));

    for (const g of [80, 50, 20]) {
      const y = Math.round(yOf(g)) + 0.5;
      ctx.strokeStyle = g === 50 ? 'rgba(186, 134, 255, 0.25)' : 'rgba(186, 134, 255, 0.12)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotWidth, y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = sc.axisText;
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(String(g), plotWidth + 8, y + 3);
    }

    const drawCurve = (arr: number[], color: string, width: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = startIdx; i < endIdx; i++) {
        const x = xOf(i);
        const y = yOf(arr[i] ?? 50);
        if (i === startIdx) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    // StochRSI %K, StochRSI %D, RSI 14 (uses AMB-2.0 RSI when AMB-2.0 engine is active)
    const activeRsiArr =
      signalEngineMode === 'amb_zona' && ambZonaData && ambZonaData.rsi.length === total
        ? ambZonaData.rsi
        : coreSeries.rsi;
    drawCurve(coreSeries.stochRsiD, sc.vwap, 1.2);
    drawCurve(coreSeries.stochRsiK, sc.cyan, 1.45);
    drawCurve(activeRsiArr, sc.accent, 1.6);

    ctx.strokeStyle = sc.axisBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotWidth + 0.5, 0);
    ctx.lineTo(plotWidth + 0.5, pane3Height);
    ctx.moveTo(0, 0.5);
    ctx.lineTo(dimensions.width, 0.5);
    ctx.stroke();

    if (hoverIndex !== null && hoverIndex >= startIdx && hoverIndex < endIdx) {
      const hx = Math.round(xOf(hoverIndex)) + 0.5;
      ctx.strokeStyle = sc.crosshair;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(hx, 0);
      ctx.lineTo(hx, pane3Height);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [
    pane3Height,
    dimensions,
    plotWidth,
    startIdx,
    endIdx,
    safeOffset,
    total,
    coreSeries,
    signalEngineMode,
    ambZonaData,
    hoverIndex,
    sc,
    dprCap,
  ]);

  const computeIdxFromMouseX = (mx: number) => {
    const visibleNow = Math.max(1, endIdx - startIdx);
    const rightMarginSlots =
      safeOffset === 0 ? Math.min(8, Math.max(4, Math.round(visibleNow * 0.08))) : 0;
    const totalSlots = visibleNow + rightMarginSlots;
    const rawIdx = startIdx + Math.floor((mx / plotWidth) * totalSlots);
    return Math.max(0, Math.min(total - 1, rawIdx));
  };

  const getLocalCoords = (clientX: number, clientY: number, rect: DOMRect) => {
    if (isCssRotatedRef.current) {
      return {
        mx: clientY - rect.top,
        my: rect.right - clientX,
      };
    }
    return {
      mx: clientX - rect.left,
      my: clientY - rect.top,
    };
  };

  const applyPanDelta = (clientX: number, clientY: number) => {
    const dx = isCssRotatedRef.current
      ? clientY - dragStartCoordRef.current
      : clientX - dragStartCoordRef.current;
    const dy = isCssRotatedRef.current
      ? -(clientX - dragStartYCoordRef.current)
      : clientY - dragStartYCoordRef.current;

    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      didDragMoveRef.current = true;
    }

    const candleStep = plotWidth / Math.max(1, clampedVisible);
    const deltaCandles = Math.round(dx / Math.max(3, candleStep));
    setRightOffset(Math.max(0, Math.min(maxOffset, dragStartOffsetRef.current + deltaCandles)));

    const maxPan = Math.max(spec.minRiskFloor * 8, lastRawSpanRef.current * 6);
    const deltaPrice = (dy / Math.max(40, plotHeight - 20)) * lastYSpanRef.current;
    const nextPan = Math.max(-maxPan, Math.min(maxPan, dragStartPricePanRef.current + deltaPrice));
    setPricePanOffset(nextPan);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = e.clientX;
    const cy = e.clientY;
    const { mx, my } = getLocalCoords(cx, cy, rect);

    if (isDraggingRef.current) {
      scheduleGesture(() => applyPanDelta(cx, cy));
      return;
    }

    scheduleGesture(() => {
      if (mx >= 0 && mx <= plotWidth) {
        setHoverIndex(computeIdxFromMouseX(mx));
        setHoverY(my);
      } else {
        setHoverIndex(null);
        setHoverY(null);
      }
    });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    isDraggingRef.current = true;
    didDragMoveRef.current = false;
    dragStartCoordRef.current = isCssRotatedRef.current ? e.clientY : e.clientX;
    dragStartYCoordRef.current = isCssRotatedRef.current ? e.clientX : e.clientY;
    dragStartOffsetRef.current = safeOffset;
    dragStartPricePanRef.current = pricePanOffset;
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      // In normal vertical mobile mode, let touches on the right price axis scroll the page freely
      if (!isFullscreen) {
        const rect = e.currentTarget.getBoundingClientRect();
        const { mx } = getLocalCoords(t.clientX, t.clientY, rect);
        if (mx > plotWidth) {
          isDraggingRef.current = false;
          touchGestureLockRef.current = 'v';
          return;
        }
      }
      isDraggingRef.current = true;
      didDragMoveRef.current = false;
      touchGestureLockRef.current = isFullscreen ? 'h' : null;
      dragStartCoordRef.current = isCssRotatedRef.current ? t.clientY : t.clientX;
      dragStartYCoordRef.current = isCssRotatedRef.current ? t.clientX : t.clientY;
      dragStartOffsetRef.current = safeOffset;
      dragStartPricePanRef.current = pricePanOffset;
      pinchStartDistRef.current = null;
    } else if (e.touches.length === 2) {
      isDraggingRef.current = false;
      didDragMoveRef.current = true;
      touchGestureLockRef.current = null;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartVisibleRef.current = clampedVisible;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 1 && isDraggingRef.current) {
      const t = e.touches[0];
      if (!isFullscreen) {
        const dx = t.clientX - dragStartCoordRef.current;
        const dy = t.clientY - dragStartYCoordRef.current;
        if (touchGestureLockRef.current === null) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
          if (Math.abs(dy) > Math.abs(dx) * 1.1) {
            // Vertical swipe in normal mobile view -> let the page scroll up/down naturally
            touchGestureLockRef.current = 'v';
            isDraggingRef.current = false;
            return;
          }
          touchGestureLockRef.current = 'h';
        }
        if (touchGestureLockRef.current === 'v') return;

        // Horizontal swipe in normal mobile view -> pan chart candles left/right (aage / peeche)
        if (Math.abs(dx) > 4) didDragMoveRef.current = true;
        const candleStep = plotWidth / Math.max(1, clampedVisible);
        const deltaCandles = Math.round(dx / Math.max(3, candleStep));
        const nextOffset = Math.max(0, Math.min(maxOffset, dragStartOffsetRef.current + deltaCandles));
        scheduleGesture(() => setRightOffset(nextOffset));
        return;
      }

      // Fullscreen horizontal mode -> full free 4-way map panning (left/right AND up/down)
      const cx = t.clientX;
      const cy = t.clientY;
      scheduleGesture(() => applyPanDelta(cx, cy));
    } else if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const scale = pinchStartDistRef.current / Math.max(10, dist);
      const nextVisible = Math.max(
        24,
        Math.min(Math.max(60, total), Math.round(pinchStartVisibleRef.current * scale))
      );
      scheduleGesture(() => setVisibleCount(nextVisible));
    }
  };

  const handleTouchEnd = () => {
    isDraggingRef.current = false;
    touchGestureLockRef.current = null;
    pinchStartDistRef.current = null;
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (didDragMoveRef.current) {
      didDragMoveRef.current = false;
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const { mx } = getLocalCoords(e.clientX, e.clientY, rect);
    if (mx < 0 || mx > plotWidth) return;
    const clickedIdx = computeIdxFromMouseX(mx);
    const nearby = signals.find((s) => Math.abs(s.index - clickedIdx) <= 2);
    if (nearby) {
      onSelectSignal(nearby);
    }
  };

  const isPannedAway =
    safeOffset > 0 || Math.abs(pricePanOffset) > spec.minRiskFloor * 0.05;

  // Outer fullscreen host receives requestFullscreen() with NO CSS transform so Chrome Android never clips the rotation.
  // Inner shell receives rotate(90deg) on portrait mobile for instant horizontal edge-to-edge layout.
  const innerStyle: React.CSSProperties | undefined =
    isFullscreen && isCssRotated
      ? {
          position: 'absolute',
          top: 0,
          left: viewportSize.w,
          width: viewportSize.h,
          height: viewportSize.w,
          transform: 'rotate(90deg)',
          transformOrigin: 'top left',
        }
      : undefined;

  return (
    <div
      ref={fsHostRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[60] bg-[var(--skin-canvas)] overflow-hidden select-none'
          : 'relative flex flex-col h-full bg-[var(--skin-inset)] select-none overflow-hidden'
      }
    >
      <div
        ref={chartRootRef}
        style={innerStyle}
        className={
          isFullscreen
            ? isCssRotated
              ? 'flex flex-col bg-[var(--skin-canvas)] select-none overflow-hidden'
              : 'flex flex-col w-full h-full bg-[var(--skin-canvas)] select-none overflow-hidden'
            : 'relative flex flex-col h-full bg-[var(--skin-inset)] select-none overflow-hidden'
        }
      >
      {/* Fullscreen Top Bar (compact single-row for horizontal mobile view) */}
      {isFullscreen && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-1.5 sm:py-2 border-b-2 border-[var(--skin-border)] bg-[var(--skin-panel)] shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 font-mono tabular-nums min-w-0">
            <ArkAlgoLogo size="sm" showWordmark={!compactLandscape} sublabel={spec.label} />
            <span className="text-xs font-display font-extrabold uppercase text-[var(--skin-muted)]">
              {spec.label}
            </span>
            <span className="text-base font-extrabold text-[var(--skin-accent)]">
              {livePrice
                ? formatPairPrice(livePrice, spec)
                : hoveredCandle
                ? formatPairPrice(hoveredCandle.close, spec)
                : '—'}
            </span>
            <span
              className="text-xs font-extrabold"
              style={{
                color:
                  directCall === 'BUY'
                    ? 'var(--skin-bull)'
                    : directCall === 'SELL'
                    ? 'var(--skin-bear)'
                    : 'var(--skin-muted)',
              }}
            >
              {directCall === 'BUY'
                ? 'BUY NOW'
                : directCall === 'SELL'
                ? 'SELL NOW'
                : 'WAIT'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="flex items-center bg-[var(--skin-inset)] border border-[var(--skin-border)] rounded-lg p-0.5">
              {FULLSCREEN_TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => onChangeTimeframe(tf)}
                  className={`px-2 py-1 text-xs font-mono font-semibold rounded-md transition-all cursor-pointer ${
                    timeframe === tf
                      ? 'bg-[var(--skin-accent)] text-[var(--skin-accent-ink)]'
                      : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setVisibleCount((v) => Math.max(24, Math.round(v * 0.8)))}
                title="Zoom in chart"
                className="p-1.5 rounded-md border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-muted)] hover:text-[var(--skin-accent)] hover:border-[var(--skin-accent)] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setVisibleCount((v) => Math.min(Math.max(60, total), Math.round(v * 1.25)))
                }
                title="Zoom out chart"
                className="p-1.5 rounded-md border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-muted)] hover:text-[var(--skin-accent)] hover:border-[var(--skin-accent)] transition-colors cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setVisibleCount(78);
                  setRightOffset(0);
                  setPricePanOffset(0);
                }}
                title="Reset zoom & center live candle"
                className="p-1.5 rounded-md border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-muted)] hover:text-[var(--skin-accent)] hover:border-[var(--skin-accent)] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={toggleFullscreen}
              onDoubleClick={() => void exitFullscreen()}
              title="Exit Full Screen back to Vertical Normal View (Esc or double-tap)"
              className="funky-btn-crimson flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-[3px] text-[11px] font-display font-extrabold uppercase tracking-wide whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Normal</span>
            </button>
          </div>
        </div>
      )}

      {/* Legend + OHLCV + Controls Strip (hidden on ultra-compact horizontal mobile fullscreen to maximize chart height) */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-1.5 sm:py-2 border-b border-[var(--skin-border)] bg-[var(--skin-panel)] text-xs shrink-0 ${
          compactLandscape ? 'hidden' : ''
        }`}
      >
        <div className="flex flex-col gap-1">
          {signalEngineMode === 'ambi' && ambiData && ambiConfig ? (
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5 font-mono tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-bold text-[var(--skin-pop)]">
                AMB ({ambiConfig.sigMode})
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--skin-text-soft)]">
                <span className="w-3 h-0.5 inline-block bg-[#00FF00]" />
                {ambiConfig.lengthx} {ambiConfig.matype}{' '}
                <span className="text-[var(--skin-text)]">
                  {(ambiData.colorMa[hoveredIdxSafe] ?? 0).toFixed(priceDecimals)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--skin-text-soft)]">
                <span className="w-3 h-0.5 inline-block bg-[#00E2FF]" />
                Tracer{' '}
                <span style={{ color: '#00E2FF' }}>
                  {(ambiData.trendFollower[hoveredIdxSafe] ?? 0).toFixed(priceDecimals)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--skin-text-soft)]">
                SCOB {ambiData.scobBoxes.length} · OB {ambiData.srZones.length} · MTF {ambiData.mtfPivotLevels.length} · TD {ambiData.tdMarkers.length}
              </span>
            </div>
          ) : signalEngineMode === 'amb_zona' && ambZonaData && ambZonaConfig ? (
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5 font-mono tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-bold text-[var(--skin-pop)]">
                AMB-2.0 ({ambZonaConfig.sigMode})
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--skin-text-soft)]">
                <span className="w-3 h-0.5 inline-block bg-[#FACC15]" />
                EMA 9{' '}
                <span style={{ color: '#FACC15' }}>
                  {(ambZonaData.ema9[hoveredIdxSafe] ?? 0).toFixed(priceDecimals)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--skin-text-soft)]">
                <span className="w-3 h-0.5 inline-block bg-[#3B82F6]" />
                EMA 21{' '}
                <span style={{ color: '#3B82F6' }}>
                  {(ambZonaData.ema21[hoveredIdxSafe] ?? 0).toFixed(priceDecimals)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--skin-text-soft)]">
                <span className="w-3 h-0.5 inline-block bg-[#A855F7]" />
                EMA 55{' '}
                <span style={{ color: '#A855F7' }}>
                  {(ambZonaData.ema55[hoveredIdxSafe] ?? 0).toFixed(priceDecimals)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--skin-text-soft)]">
                <span className="w-3 h-0.5 inline-block bg-[#F97316]" />
                VWAP{' '}
                <span style={{ color: '#F97316' }}>
                  {(ambZonaData.sessVwap[hoveredIdxSafe] ?? 0).toFixed(priceDecimals)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--skin-text-soft)]">
                OB {ambZonaData.obBoxes.length}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5 font-mono tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-[var(--skin-text-soft)]">
                <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: sc.emaFast }} />
                EMA {coreConfig.emaFast}{' '}
                <span style={{ color: sc.emaFast }}>
                  {(coreSeries.emaFast[hoveredIdxSafe] ?? 0).toFixed(priceDecimals)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--skin-text-soft)]">
                <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: sc.emaMid }} />
                EMA {coreConfig.emaMid}{' '}
                <span style={{ color: sc.emaMid }}>
                  {(coreSeries.emaMid[hoveredIdxSafe] ?? 0).toFixed(priceDecimals)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--skin-text-soft)]">
                <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: sc.emaSlow }} />
                EMA {coreConfig.emaSlow}{' '}
                <span style={{ color: sc.emaSlow }}>
                  {(coreSeries.emaSlow[hoveredIdxSafe] ?? 0).toFixed(priceDecimals)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--skin-text-soft)]">
                <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: sc.vwap }} />
                Session VWAP{' '}
                <span style={{ color: sc.vwap }}>
                  {(coreSeries.vwap[hoveredIdxSafe] ?? 0).toFixed(priceDecimals)}
                </span>
              </span>
            </div>
          )}

          {hoveredCandle && (
            <div className="flex flex-wrap items-center gap-x-3 text-[11px] font-mono tabular-nums text-[var(--skin-muted)]">
              <span>
                <span className="font-bold text-[var(--skin-text)]">{spec.label}</span>
              </span>
              <span>
                O <span className="text-[var(--skin-text)]">{hoveredCandle.open.toFixed(priceDecimals)}</span>
              </span>
              <span>
                H <span className="text-[var(--skin-bull)]">{hoveredCandle.high.toFixed(priceDecimals)}</span>
              </span>
              <span>
                L <span className="text-[var(--skin-bear)]">{hoveredCandle.low.toFixed(priceDecimals)}</span>
              </span>
              <span>
                C <span className="text-[var(--skin-pop)] font-bold">{hoveredCandle.close.toFixed(priceDecimals)}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {signalEngineMode === 'ambi' && ambiConfig
                  ? `Pane 2: MACD (${ambiConfig.macdFast}, ${ambiConfig.macdSlow}, ${ambiConfig.macdSig})`
                  : signalEngineMode === 'amb_zona' && ambZonaConfig
                  ? 'Pane 2: MACD (12, 26, 9)'
                  : 'Pane 2: Fast MACD (8, 17, 6)'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Pane 3: RSI (14) &amp; StochRSI</span>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 w-full sm:w-auto sm:items-end shrink-0">
          {!isFullscreen && (
            <div className="flex items-center self-start sm:self-end bg-[var(--skin-inset)] border-2 border-[var(--skin-border)] rounded-[3px] p-0.5 overflow-x-auto max-w-full">
              {FULLSCREEN_TIMEFRAMES.map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => onChangeTimeframe(tf)}
                  className={`px-2.5 py-1 text-xs font-mono font-bold rounded-[2px] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    timeframe === tf
                      ? 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)]'
                      : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setCleanPriceMode((v) => !v)}
            title="Toggle clean price action vs indicator overlays"
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              cleanPriceMode
                ? 'border-[var(--skin-accent)] bg-[var(--skin-elevated)] text-[var(--skin-accent)]'
                : 'border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
            }`}
          >
            {cleanPriceMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{cleanPriceMode ? 'Clean Chart' : 'Overlays'}</span>
          </button>

          <div className="flex items-center bg-[var(--skin-inset)] border border-[var(--skin-border)] rounded-md p-0.5">
            <button
              type="button"
              onClick={() => setLowerMode('dual_pro')}
              className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                effectiveLowerMode === 'dual_pro'
                  ? 'bg-[var(--skin-elevated)] text-[var(--skin-accent)]'
                  : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
              }`}
            >
              MACD + StochRSI
            </button>
            {isArkEngineMode && (
              <button
                type="button"
                onClick={() => setLowerMode('lux_matrix')}
                className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  effectiveLowerMode === 'lux_matrix'
                    ? 'bg-[var(--skin-elevated)] text-[var(--skin-accent)]'
                    : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                }`}
              >
                Ark Osc
              </button>
            )}
            <button
              type="button"
              onClick={() => setLowerMode('hidden')}
              className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                effectiveLowerMode === 'hidden'
                  ? 'bg-[var(--skin-elevated)] text-[var(--skin-text)]'
                  : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
              }`}
            >
              Hide
            </button>
          </div>

          <button
            type="button"
            onClick={() => setVisibleCount((v) => Math.max(24, Math.round(v * 0.8)))}
            title="Zoom in chart"
            className="p-1.5 rounded-md border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-muted)] hover:text-[var(--skin-accent)] hover:border-[var(--skin-accent)] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              setVisibleCount((v) => Math.min(Math.max(60, total), Math.round(v * 1.25)))
            }
            title="Zoom out chart"
            className="p-1.5 rounded-md border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-muted)] hover:text-[var(--skin-accent)] hover:border-[var(--skin-accent)] transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setVisibleCount(78);
              setRightOffset(0);
              setPricePanOffset(0);
            }}
            title="Reset zoom & jump to live candle"
            className="p-1.5 rounded-md border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-muted)] hover:text-[var(--skin-accent)] hover:border-[var(--skin-accent)] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            onDoubleClick={() => {
              if (isFullscreen) void exitFullscreen();
            }}
            title={
              isFullscreen
                ? 'Normal Vertical Screen (press or double-press)'
                : 'Full Screen Horizontal View'
            }
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
              isFullscreen ? 'funky-btn-crimson' : 'funky-btn-secondary'
            }`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Normal</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Full Screen</span>
              </>
            )}
          </button>
          </div>
        </div>
      </div>

      {/* Interactive 3-Pane Canvas Stack (compact + touch-pan-y on mobile normal view; full touch-none 4-way pan in fullscreen) */}
      <div
        ref={chartAreaRef}
        className={`relative flex-1 w-full overflow-hidden ${
          isFullscreen
            ? 'touch-none overscroll-contain min-h-0'
            : 'touch-pan-y h-[390px] sm:h-auto sm:min-h-[480px]'
        }`}
      >
        {/* Floating Quick Fullscreen / Normal Toggle on Chart Canvas */}
        <button
          type="button"
          onClick={toggleFullscreen}
          onDoubleClick={() => {
            if (isFullscreen) void exitFullscreen();
          }}
          title={
            isFullscreen
              ? 'Normal Vertical Screen (tap or double-tap)'
              : 'Full Screen Horizontal Chart'
          }
          aria-label={isFullscreen ? 'Exit Full Screen' : 'Full Screen Chart'}
          style={{ right: rightAxisWidth + 8 }}
          className={`absolute top-2 z-20 inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-[var(--skin-border)] font-display text-[10px] font-extrabold uppercase tracking-wide shadow-sm cursor-pointer ${
            isFullscreen
              ? 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)]'
              : 'bg-[var(--skin-panel)]/95 text-[var(--skin-text)] hover:bg-[var(--skin-pop)] hover:text-[var(--skin-pop-ink)]'
          }`}
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3 h-3" />
              <span>Normal</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3 h-3" />
              <span>Full</span>
            </>
          )}
        </button>

        {/* Jump-to-Live & Re-center Button when panned horizontally or vertically */}
        {isPannedAway && (
          <button
            type="button"
            onClick={() => {
              setRightOffset(0);
              setPricePanOffset(0);
            }}
            title="Reset view & jump to latest live candle"
            style={{
              right: rightAxisWidth + 8,
              bottom: pane2Height + pane3Height + bottomAxisHeight + 8,
            }}
            className="absolute z-20 inline-flex items-center gap-0.5 px-2.5 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-bull)] text-white font-mono text-[10px] font-extrabold uppercase shadow-md cursor-pointer"
          >
            <span>Live</span>
            <ChevronsRight className="w-3 h-3" />
          </button>
        )}

        {/* Ambi Compact Dashboard Table Overlay (mirrors Pine table positions) */}
        {!cleanPriceMode && signalEngineMode === 'ambi' && ambiData && ambiConfig && (() => {
          const db = ambiData.dashboard;
          const posStyle: React.CSSProperties =
            ambiConfig.tblPosIn === 'Top Left'
              ? { top: 8, left: 8 }
              : ambiConfig.tblPosIn === 'Middle Right'
              ? { top: Math.max(8, mainHeight / 2 - 110), right: rightAxisWidth + 8 }
              : ambiConfig.tblPosIn === 'Bottom Right'
              ? { bottom: pane2Height + pane3Height + bottomAxisHeight + 8, right: rightAxisWidth + 8 }
              : ambiConfig.tblPosIn === 'Bottom Left'
              ? { bottom: pane2Height + pane3Height + bottomAxisHeight + 8, left: 8 }
              : { top: 38, right: rightAxisWidth + 8 };
          const txtCls =
            ambiConfig.tblTxtSz === 'Small'
              ? 'text-[9.5px] sm:text-[10.5px]'
              : 'text-[8.5px] sm:text-[9px]';
          const fmtVol = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}K` : v.toFixed(v < 10 ? 2 : 0));
          return (
            <div
              style={posStyle}
              className={`pointer-events-none absolute z-10 max-w-[220px] sm:max-w-[265px] rounded border border-gray-500/60 bg-black/85 font-mono leading-tight ${txtCls}`}
            >
              <div className="px-1.5 sm:px-2 py-1 text-center font-bold text-white bg-blue-600/70">
                AMB ({ambiConfig.sigMode})
              </div>
              {ambiConfig.showChecklist && (
                <div className="divide-y divide-gray-600/40 px-2 py-0.5 text-slate-200">
                  <div className="flex justify-between gap-2 py-0.5">
                    <span className="text-slate-400">Buy/Sell</span>
                    <span className={db.buyPct >= 50 ? 'text-lime-400 font-bold' : 'text-red-400 font-bold'}>
                      {Math.round(db.buyPct)}% / {Math.round(db.sellPct)}%{db.isPending ? ' (L)' : ''}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-0.5">
                    <span className="text-slate-400">Vol Now</span>
                    <span className="text-white">
                      {fmtVol(db.volNow)} / {fmtVol(db.volMin)}-{fmtVol(db.volMax)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-0.5">
                    <span className="text-slate-400">1. Body</span>
                    <span className={db.bodyOk ? 'text-lime-400' : 'text-red-400'}>
                      {db.bodyOk ? '✓' : '✗'} {Math.round(db.bodyPct)}%
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-0.5">
                    <span className="text-slate-400">2. Press</span>
                    <span className={db.pressOk ? 'text-lime-400' : 'text-red-400'}>
                      {db.pressOk ? '✓' : '✗'} (≥{db.effPressure}%)
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-0.5">
                    <span className="text-slate-400">3. Vol Rng</span>
                    <span className={db.volOk ? 'text-lime-400' : 'text-red-400'}>{db.volOk ? '✓' : '✗'}</span>
                  </div>
                  <div className="flex justify-between gap-2 py-0.5">
                    <span className="text-slate-400">4. Trend</span>
                    <span className={db.trendOk ? 'text-lime-400' : 'text-red-400'}>{db.trendOk ? '✓' : '✗'}</span>
                  </div>
                  <div className="flex justify-between gap-2 py-0.5">
                    <span className="text-slate-400">5. Sess</span>
                    <span className={db.inSession ? 'text-lime-400' : 'text-red-400'}>
                      {db.inSession ? `✓ ${ambiConfig.sessionStr}` : '✗ CLOSED'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-0.5">
                    <span className="text-slate-400">6. MACD</span>
                    <span className={db.macdOk ? 'text-lime-400' : 'text-red-400'}>
                      {db.macdTxt} ({db.macdHist >= 0 ? '+' : ''}{db.macdHist.toFixed(macdDecimals)})
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 py-0.5">
                    <span className="text-slate-400">Status</span>
                    <span
                      className={
                        db.statusKind === 'ready'
                          ? 'text-lime-400 font-bold'
                          : db.statusKind === 'wait'
                          ? 'text-yellow-300 font-bold'
                          : 'text-orange-400 font-bold'
                      }
                    >
                      {db.statusTxt}
                    </span>
                  </div>
                </div>
              )}
              <div className="px-2 py-0.5 text-center font-bold text-white bg-purple-700/70">
                TODAY {db.dayLabel}
              </div>
              <div className="px-2 py-0.5 flex justify-between gap-2 text-slate-200">
                <span className="text-slate-400">W/L/B</span>
                <span className={db.dayWinPct >= 50 ? 'text-lime-400 font-bold' : 'text-red-400 font-bold'}>
                  {db.dayWins}/{db.dayLosses}/{db.dayBe} ({Math.round(db.dayWinPct)}%)
                </span>
              </div>
              <div className="px-2 py-0.5 text-center font-bold text-white bg-purple-700/70">
                TOTAL (ALL)
              </div>
              <div className="px-2 py-0.5 flex justify-between gap-2 text-slate-200">
                <span className="text-slate-400">W/L/B</span>
                <span className={db.totAllPct >= 50 ? 'text-lime-400 font-bold' : 'text-red-400 font-bold'}>
                  {db.totAllW}/{db.totAllL}/{db.totAllB} ({Math.round(db.totAllPct)}%)
                </span>
              </div>
              <div className="px-2 py-0.5 text-center font-bold text-white bg-rose-900/75">
                PNL ($) D / W / M
              </div>
              <div className="px-2 py-0.5 space-y-0.5 text-slate-200">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">DAY</span>
                  <span className={db.dayPnl >= 0 ? 'text-lime-400' : 'text-red-400'}>
                    ${db.dayPnl.toFixed(2)} | T:{db.dayTrades}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">WK</span>
                  <span className={db.weekPnl >= 0 ? 'text-lime-400' : 'text-red-400'}>
                    ${db.weekPnl.toFixed(2)} | T:{db.weekTrades}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">MO</span>
                  <span className={db.monthPnl >= 0 ? 'text-lime-400' : 'text-red-400'}>
                    ${db.monthPnl.toFixed(2)} | T:{db.monthTrades}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-orange-300 border-t border-gray-600/40 pt-0.5">
                  <span>RSIx:{db.rsiExitCount} EMAx:{db.emaExitCount}</span>
                  <span>{db.barsLoaded}b/{Math.round(db.daysCovered)}d</span>
                </div>
              </div>
            </div>
          );
        })()}

        <canvas
          ref={mainCanvasRef}
          style={{ width: dimensions.width, height: mainHeight }}
          className={`block cursor-crosshair ${isFullscreen ? 'touch-none' : 'touch-pan-y'}`}
          onMouseMove={handleMouseMove}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            isDraggingRef.current = false;
            setHoverIndex(null);
            setHoverY(null);
          }}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onClick={handleCanvasClick}
        />

        {/* Pane 2: Fast MACD (8, 17, 6) OR Ark Algo Oscillator Matrix */}
        {pane2Height > 0 && (
          <div className="relative">
            <div
              style={{ right: rightAxisWidth + 4 }}
              className="pointer-events-none absolute top-1 left-2 sm:left-3 z-10 flex items-center gap-x-2 sm:gap-x-3 text-[9px] sm:text-[10.5px] font-mono tabular-nums overflow-hidden whitespace-nowrap"
            >
              {effectiveLowerMode === 'dual_pro' ? (
                (() => {
                  const useAmbMacd = signalEngineMode === 'amb_zona' && Boolean(ambZonaData) && ambZonaData!.macdLine.length === total;
                  const useAmbiMacd = signalEngineMode === 'ambi' && Boolean(ambiData) && ambiData!.macdLine.length === total;
                  const ml = useAmbiMacd
                    ? (ambiData!.macdLine[hoveredIdxSafe] ?? 0)
                    : useAmbMacd
                    ? (ambZonaData!.macdLine[hoveredIdxSafe] ?? 0)
                    : (coreSeries.macdLine[hoveredIdxSafe] ?? 0);
                  const ms = useAmbiMacd
                    ? (ambiData!.macdSignal[hoveredIdxSafe] ?? 0)
                    : useAmbMacd
                    ? (ambZonaData!.macdSignal[hoveredIdxSafe] ?? 0)
                    : (coreSeries.macdSignal[hoveredIdxSafe] ?? 0);
                  const mh = useAmbiMacd
                    ? (ambiData!.macdHist[hoveredIdxSafe] ?? 0)
                    : useAmbMacd
                    ? (ambZonaData!.macdHist[hoveredIdxSafe] ?? 0)
                    : (coreSeries.macdHist[hoveredIdxSafe] ?? 0);
                  return (
                    <>
                      <span className="font-sans font-bold text-[var(--skin-text-soft)]">
                        {compactMobileNormal
                          ? 'MACD'
                          : useAmbiMacd && ambiConfig
                          ? `Pane 2: MACD (${ambiConfig.macdFast}, ${ambiConfig.macdSlow}, ${ambiConfig.macdSig})`
                          : useAmbMacd && ambZonaConfig
                          ? 'Pane 2: MACD (12, 26, 9)'
                          : 'Pane 2: Fast MACD (8, 17, 6)'}
                      </span>
                      <span style={{ color: sc.cyan }}>
                        {compactMobileNormal ? ml.toFixed(macdDecimals) : `MACD ${ml.toFixed(macdDecimals)}`}
                      </span>
                      <span style={{ color: sc.accent }}>
                        Sig {ms.toFixed(macdDecimals)}
                      </span>
                      {!compactMobileNormal && (
                        <span
                          style={{
                            color: mh >= 0 ? sc.bullBody : sc.bearBody,
                          }}
                        >
                          Hist {mh.toFixed(macdDecimals)}
                        </span>
                      )}
                    </>
                  );
                })()
              ) : (
                <>
                  <span className="font-sans font-bold text-[var(--skin-text-soft)]">
                    {compactMobileNormal ? 'Ark Osc' : 'Ark Algo Oscillator Matrix'}
                  </span>
                  <span style={{ color: sc.cyan }}>
                    HW {(luxData.hyperWave[hoveredIdxSafe] ?? 0).toFixed(1)}
                  </span>
                  <span style={{ color: sc.bullBody }}>
                    MF {(luxData.moneyFlow[hoveredIdxSafe] ?? 0).toFixed(1)}
                  </span>
                </>
              )}
            </div>
            <canvas
              ref={pane2CanvasRef}
              style={{ width: dimensions.width, height: pane2Height }}
              className={`block cursor-crosshair ${isFullscreen ? 'touch-none' : 'touch-pan-y'}`}
              onMouseMove={handleMouseMove}
              onMouseLeave={() => {
                setHoverIndex(null);
                setHoverY(null);
              }}
            />
          </div>
        )}

        {/* Pane 3: RSI (14) & StochRSI (14, 14, 3, 3) */}
        {pane3Height > 0 && (
          <div className="relative">
            <div
              style={{ right: rightAxisWidth + 4 }}
              className="pointer-events-none absolute top-1 left-2 sm:left-3 z-10 flex items-center gap-x-2 sm:gap-x-3 text-[9px] sm:text-[10.5px] font-mono tabular-nums overflow-hidden whitespace-nowrap"
            >
              <span className="font-sans font-bold text-[var(--skin-text-soft)]">
                {compactMobileNormal ? 'RSI / Stoch' : 'Pane 3: RSI (14) & StochRSI'}
              </span>
              <span style={{ color: sc.accent }}>
                RSI{' '}
                {(
                  (signalEngineMode === 'amb_zona' && ambZonaData && ambZonaData.rsi.length === total
                    ? ambZonaData.rsi[hoveredIdxSafe]
                    : coreSeries.rsi[hoveredIdxSafe]) ?? 50
                ).toFixed(1)}
              </span>
              <span style={{ color: sc.cyan }}>
                K {(coreSeries.stochRsiK[hoveredIdxSafe] ?? 50).toFixed(1)}
              </span>
              <span style={{ color: sc.vwap }}>
                D {(coreSeries.stochRsiD[hoveredIdxSafe] ?? 50).toFixed(1)}
              </span>
            </div>
            <canvas
              ref={pane3CanvasRef}
              style={{ width: dimensions.width, height: pane3Height }}
              className={`block cursor-crosshair ${isFullscreen ? 'touch-none' : 'touch-pan-y'}`}
              onMouseMove={handleMouseMove}
              onMouseLeave={() => {
                setHoverIndex(null);
                setHoverY(null);
              }}
            />
          </div>
        )}

      </div>
      </div>
    </div>
  );
};

export const ProGoldChart = React.memo(ProGoldChartInner);
