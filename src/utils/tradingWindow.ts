export interface TradingWindowSessions {
  asian: boolean;
  london: boolean;
  ny: boolean;
}

export interface TradingWindowConfig {
  enabled: boolean;
  startIst: string; // HH:MM (24h IST)
  endIst: string;   // HH:MM (24h IST)
  sessions: TradingWindowSessions;
}

export interface TradingWindowStatus {
  open: boolean;
  reason: string;
  currentIst: string;
  activeSessions: ('asian' | 'london' | 'ny')[];
}

export const DEFAULT_TRADING_WINDOW: TradingWindowConfig = {
  enabled: true,
  startIst: '06:00',
  endIst: '18:30',
  sessions: {
    asian: true,
    london: true,
    ny: true,
  },
};

const STORAGE_KEY = 'ark_trading_window_v1';
const IST_OFFSET_MIN = 330;

export function isValidHHMM(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return (h % 24) * 60 + (m % 60);
}

export function normalizeTradingWindow(raw: unknown): TradingWindowConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_TRADING_WINDOW,
      sessions: { ...DEFAULT_TRADING_WINDOW.sessions },
    };
  }
  const obj = raw as Partial<TradingWindowConfig>;
  const sessionsRaw = (obj.sessions ?? {}) as Partial<TradingWindowSessions>;
  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_TRADING_WINDOW.enabled,
    startIst: isValidHHMM(obj.startIst) ? obj.startIst : DEFAULT_TRADING_WINDOW.startIst,
    endIst: isValidHHMM(obj.endIst) ? obj.endIst : DEFAULT_TRADING_WINDOW.endIst,
    sessions: {
      asian: typeof sessionsRaw.asian === 'boolean' ? sessionsRaw.asian : true,
      london: typeof sessionsRaw.london === 'boolean' ? sessionsRaw.london : true,
      ny: typeof sessionsRaw.ny === 'boolean' ? sessionsRaw.ny : true,
    },
  };
}

export function loadTradingWindow(): TradingWindowConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeTradingWindow(DEFAULT_TRADING_WINDOW);
    return normalizeTradingWindow(JSON.parse(raw));
  } catch {
    return normalizeTradingWindow(DEFAULT_TRADING_WINDOW);
  }
}

export function saveTradingWindow(config: TradingWindowConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeTradingWindow(config)));
  } catch {
    // ignore quota errors
  }
}

function getTzMinutesOfDay(ms: number, timeZone: string): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(ms));
    let hour = 0;
    let minute = 0;
    for (const p of parts) {
      if (p.type === 'hour') hour = Number(p.value) % 24;
      else if (p.type === 'minute') minute = Number(p.value);
    }
    return hour * 60 + minute;
  } catch {
    const d = new Date(ms);
    return d.getUTCHours() * 60 + d.getUTCMinutes();
  }
}

export function getActiveSessionIdsAt(ts: number): ('asian' | 'london' | 'ny')[] {
  const ms = ts < 1e11 ? ts * 1000 : ts;
  const active: ('asian' | 'london' | 'ny')[] = [];
  const tokyoMin = getTzMinutesOfDay(ms, 'Asia/Tokyo');
  if (tokyoMin >= 9 * 60 && tokyoMin < 18 * 60) active.push('asian');
  const londonMin = getTzMinutesOfDay(ms, 'Europe/London');
  if (londonMin >= 8 * 60 && londonMin < 17 * 60) active.push('london');
  const nyMin = getTzMinutesOfDay(ms, 'America/New_York');
  if (nyMin >= 9 * 60 && nyMin < 17 * 60) active.push('ny');
  return active;
}

export function isMinuteInWindow(istMin: number, startIst: string, endIst: string): boolean {
  const startMin = hhmmToMinutes(startIst);
  const endMin = hhmmToMinutes(endIst);
  if (startMin === endMin) return true; // Full 24H window
  if (startMin < endMin) {
    return istMin >= startMin && istMin < endMin;
  }
  // Overnight wrap (e.g. 20:00 -> 04:00 IST)
  return istMin >= startMin || istMin < endMin;
}

export function getIstMinutesFromTs(ts: number): number {
  const ms = ts < 1e11 ? ts * 1000 : ts;
  const d = new Date(ms + IST_OFFSET_MIN * 60_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function formatTime12h(hhmm: string): string {
  if (!isValidHHMM(hhmm)) return hhmm;
  const [h24, m] = hhmm.split(':').map(Number);
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function isTimestampInTradingWindow(ts: number, config: TradingWindowConfig): boolean {
  const allSessionsEnabled = config.sessions.asian && config.sessions.london && config.sessions.ny;
  const noneSessionsEnabled = !config.sessions.asian && !config.sessions.london && !config.sessions.ny;
  if (noneSessionsEnabled) return false;

  if (config.enabled) {
    const istMin = getIstMinutesFromTs(ts);
    if (!isMinuteInWindow(istMin, config.startIst, config.endIst)) {
      return false;
    }
  }

  if (!allSessionsEnabled) {
    const active = getActiveSessionIdsAt(ts);
    if (!active.some((id) => config.sessions[id])) {
      return false;
    }
  }

  return true;
}

export function evaluateTradingWindowStatus(
  ts: number,
  config: TradingWindowConfig
): TradingWindowStatus {
  const ms = ts < 1e11 ? ts * 1000 : ts;
  const istMin = getIstMinutesFromTs(ms);
  const h = String(Math.floor(istMin / 60)).padStart(2, '0');
  const m = String(istMin % 60).padStart(2, '0');
  const currentIst = `${h}:${m}`;
  const activeSessions = getActiveSessionIdsAt(ms);

  const allSessionsEnabled = config.sessions.asian && config.sessions.london && config.sessions.ny;
  const noneSessionsEnabled = !config.sessions.asian && !config.sessions.london && !config.sessions.ny;

  if (noneSessionsEnabled) {
    return {
      open: false,
      reason: 'All sessions (Asian/London/NY) are turned OFF.',
      currentIst,
      activeSessions,
    };
  }

  if (config.enabled && !isMinuteInWindow(istMin, config.startIst, config.endIst)) {
    return {
      open: false,
      reason: `Outside ${config.startIst}–${config.endIst} IST window (now ${currentIst} IST).`,
      currentIst,
      activeSessions,
    };
  }

  if (!allSessionsEnabled && !activeSessions.some((id) => config.sessions[id])) {
    const allowed = (['asian', 'london', 'ny'] as const)
      .filter((k) => config.sessions[k])
      .map((k) => (k === 'asian' ? 'Asian' : k === 'london' ? 'London' : 'NY'))
      .join('/');
    return {
      open: false,
      reason: `Waiting for ${allowed} session.`,
      currentIst,
      activeSessions,
    };
  }

  return {
    open: true,
    reason: '',
    currentIst,
    activeSessions,
  };
}
