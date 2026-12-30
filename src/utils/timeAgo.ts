import { useEffect, useState } from 'react';

export function normalizeTimestampMs(ts: number): number {
  if (!Number.isFinite(ts) || ts <= 0) return Date.now();
  return ts < 1e11 ? ts * 1000 : ts;
}

export function getIstDayKey(ts: number): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(normalizeTimestampMs(ts)));
}

export function getYesterdayIstDayKey(nowMs: number = Date.now()): string {
  return getIstDayKey(nowMs - 86_400_000);
}

export function formatSignalIstClock(ts: number): string {
  return `${new Date(normalizeTimestampMs(ts)).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })} IST`;
}

export function formatSignalIstShortDate(ts: number): string {
  return new Date(normalizeTimestampMs(ts)).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
  });
}

export function formatSignalIstDateTime(ts: number, nowMs: number = Date.now()): string {
  const ms = normalizeTimestampMs(ts);
  const sameIstDay = getIstDayKey(ms) === getIstDayKey(nowMs);
  if (sameIstDay) {
    return formatSignalIstClock(ms);
  }
  return `${formatSignalIstShortDate(ms)}, ${formatSignalIstClock(ms)}`;
}

/**
 * Formats how long ago a signal arrived in crisp, easy-to-scan text:
 * e.g. "Just now", "2m ago", "5m ago", "1h ago", "1h 15m ago", "1d 3h ago".
 */
export function formatSignalRelativeAge(ts: number, nowMs: number = Date.now()): string {
  const ms = normalizeTimestampMs(ts);
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));

  if (diffSec < 45) return 'Just now';

  const totalMin = Math.floor(diffSec / 60);
  if (totalMin < 60) {
    return `${totalMin}m ago`;
  }

  const totalHours = Math.floor(totalMin / 60);
  const remMin = totalMin % 60;
  if (totalHours < 24) {
    return remMin === 0 ? `${totalHours}h ago` : `${totalHours}h ${remMin}m ago`;
  }

  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours === 0 ? `${days}d ago` : `${days}d ${remHours}h ago`;
}

/**
 * Keeps signal relative age labels ("Just now" -> "2m ago" -> "1h ago") updating live.
 */
export function useLiveNow(intervalMs = 5000): number {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return nowMs;
}
