import { getPairSpec, type PairSymbol } from '../config/pairs';

export interface MarketSessionWindow {
  id: 'asian' | 'london' | 'ny';
  label: string;
  istRange: string;
  active: boolean;
  timerLabel: 'Ends' | 'Opens';
  timerText: string;
}

export interface GoldSessionStatus {
  name: string;
  badge: string;
  volatility: string;
  isOpen: boolean;
  isForexClosed: boolean;
  isOverlap: boolean;
  asianActive: boolean;
  londonActive: boolean;
  nyActive: boolean;
  nextLabel: string;
  countdownText: string;
  secondaryTimerLabel: string;
  secondaryTimerText: string;
  accentColor: string;
  istTime: string;
  istDate: string;
  utcTime: string;
  segments: MarketSessionWindow[];
}

function getTzMinutes(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
  weekday: string;
  hour: number;
  minute: number;
  second: number;
  minutes: number;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  let year = date.getUTCFullYear();
  let month = date.getUTCMonth() + 1;
  let day = date.getUTCDate();
  let weekday = 'Mon';
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const p of parts) {
    if (p.type === 'year') year = Number(p.value);
    else if (p.type === 'month') month = Number(p.value);
    else if (p.type === 'day') day = Number(p.value);
    else if (p.type === 'weekday') weekday = p.value;
    else if (p.type === 'hour') hour = Number(p.value) % 24;
    else if (p.type === 'minute') minute = Number(p.value);
    else if (p.type === 'second') second = Number(p.value);
  }
  return { year, month, day, weekday, hour, minute, second, minutes: hour * 60 + minute };
}

// Computes exact UTC offset in minutes for a given IANA timezone at the current date (DST-aware)
function getTzOffsetMinutes(date: Date, timeZone: string): number {
  const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
  const tzDate = new Date(date.toLocaleString('en-US', { timeZone }));
  return Math.round((tzDate.getTime() - utcDate.getTime()) / 60_000);
}

// Converts a local calendar date+hour in `timeZone` to exact UTC epoch milliseconds (DST-safe)
function localWallClockToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  timeZone: string
): number {
  const roughUtc = Date.UTC(year, month - 1, day, hour, 0, 0);
  const offset1 = getTzOffsetMinutes(new Date(roughUtc), timeZone);
  const adjusted = roughUtc - offset1 * 60_000;
  const offset2 = getTzOffsetMinutes(new Date(adjusted), timeZone);
  return roughUtc - offset2 * 60_000;
}

function formatIstMinuteOfDay(minOfDay: number): string {
  const wrapped = ((minOfDay % 1440) + 1440) % 1440;
  const h24 = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

// Convert a local timezone window [startHour, endHour) into an IST string e.g. "7:30 PM–3:30 AM"
function formatSessionWindowInIst(
  date: Date,
  timeZone: string,
  startHourLocal: number,
  endHourLocal: number
): string {
  const istOffset = 330; // Asia/Kolkata is fixed UTC+5:30 (330 min)
  const zoneOffset = getTzOffsetMinutes(date, timeZone);
  const startIst = startHourLocal * 60 - zoneOffset + istOffset;
  const endIst = endHourLocal * 60 - zoneOffset + istOffset;
  return `${formatIstMinuteOfDay(startIst)}–${formatIstMinuteOfDay(endIst)}`;
}

function formatCountdownSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const hh = String(hrs).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function formatCompactDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) return `${hrs}h ${mm}m ${ss}s`;
  return `${mm}m ${ss}s`;
}

// Computes exact remaining/upcoming seconds for a Mon-Fri local trading window
function computeWindowCountdown(
  now: Date,
  timeZone: string,
  startHourLocal: number,
  endHourLocal: number,
  forexClosed: boolean
): { active: boolean; timerLabel: 'Ends' | 'Opens'; seconds: number } {
  const nowMs = now.getTime();
  const local = getTzMinutes(now, timeZone);
  const isLocalWeekday = local.weekday !== 'Sat' && local.weekday !== 'Sun';

  if (!forexClosed && isLocalWeekday && local.minutes >= startHourLocal * 60 && local.minutes < endHourLocal * 60) {
    const endMs = localWallClockToUtcMs(local.year, local.month, local.day, endHourLocal, timeZone);
    return {
      active: true,
      timerLabel: 'Ends',
      seconds: Math.max(0, Math.floor((endMs - nowMs) / 1000)),
    };
  }

  for (let offset = 0; offset <= 7; offset++) {
    const candidateUtc = new Date(Date.UTC(local.year, local.month - 1, local.day + offset, 12, 0, 0));
    const candParts = getTzMinutes(candidateUtc, timeZone);
    if (candParts.weekday === 'Sat' || candParts.weekday === 'Sun') continue;
    const startMs = localWallClockToUtcMs(
      candParts.year,
      candParts.month,
      candParts.day,
      startHourLocal,
      timeZone
    );
    if (startMs > nowMs) {
      return {
        active: false,
        timerLabel: 'Opens',
        seconds: Math.max(0, Math.floor((startMs - nowMs) / 1000)),
      };
    }
  }

  return { active: false, timerLabel: 'Opens', seconds: 0 };
}

// Check if Spot Gold (XAU/USD) is closed for weekend: Fri 22:00 UTC -> Sun 22:00 UTC
function isSpotGoldWeekendClosed(now: Date): boolean {
  const utcDay = now.getUTCDay();
  const utcHour = now.getUTCHours();
  return utcDay === 6 || (utcDay === 5 && utcHour >= 22) || (utcDay === 0 && utcHour < 22);
}

// Exact seconds until Sunday 22:00 UTC market reopen
function getSecondsUntilWeekendReopen(now: Date): number {
  const utcDay = now.getUTCDay();
  const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 22, 0, 0));
  if (utcDay === 5) {
    target.setUTCDate(target.getUTCDate() + 2);
  } else if (utcDay === 6) {
    target.setUTCDate(target.getUTCDate() + 1);
  }
  return Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
}

/**
 * DST-aware Forex / Spot Gold Session Classifier:
 * - Asian (Tokyo):     09:00 - 18:00 Asia/Tokyo        (5:30 AM - 2:30 PM IST year-round)
 * - London:            08:00 - 17:00 Europe/London     (1:30 PM - 10:30 PM IST in Winter GMT; 12:30 PM - 9:30 PM IST in Summer BST)
 * - New York:          09:00 - 17:00 America/New_York  (7:30 PM - 3:30 AM IST in Winter EST; 6:30 PM - 2:30 AM IST in Summer EDT)
 */
export function getGoldSessionStatus(
  now: Date = new Date(),
  pair?: PairSymbol
): GoldSessionStatus {
  const spec = getPairSpec(pair);
  const isCrypto = spec.category === 'Crypto';
  const forexClosed = isSpotGoldWeekendClosed(now);

  const asianWin = computeWindowCountdown(now, 'Asia/Tokyo', 9, 18, forexClosed);
  const londonWin = computeWindowCountdown(now, 'Europe/London', 8, 17, forexClosed);
  const nyWin = computeWindowCountdown(now, 'America/New_York', 9, 17, forexClosed);

  const asianActive = asianWin.active;
  const londonActive = londonWin.active;
  const nyActive = nyWin.active;

  const segments: MarketSessionWindow[] = [
    {
      id: 'asian',
      label: 'ASIAN',
      istRange: formatSessionWindowInIst(now, 'Asia/Tokyo', 9, 18),
      active: asianActive,
      timerLabel: asianWin.timerLabel,
      timerText: formatCountdownSeconds(asianWin.seconds),
    },
    {
      id: 'london',
      label: 'LONDON',
      istRange: formatSessionWindowInIst(now, 'Europe/London', 8, 17),
      active: londonActive,
      timerLabel: londonWin.timerLabel,
      timerText: formatCountdownSeconds(londonWin.seconds),
    },
    {
      id: 'ny',
      label: 'NEW YORK',
      istRange: formatSessionWindowInIst(now, 'America/New_York', 9, 17),
      active: nyActive,
      timerLabel: nyWin.timerLabel,
      timerText: formatCountdownSeconds(nyWin.seconds),
    },
  ];

  const istTime = now.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const utcTime = now.toLocaleTimeString('en-GB', {
    timeZone: 'UTC',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const istDate = now.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });

  if (forexClosed) {
    const reopenSecs = getSecondsUntilWeekendReopen(now);
    const nextFirstOpen = [
      { label: 'Asian', sec: asianWin.seconds },
      { label: 'London', sec: londonWin.seconds },
      { label: 'NY', sec: nyWin.seconds },
    ].sort((a, b) => a.sec - b.sec)[0];

    return {
      name: 'Market Closed',
      badge: 'WEEKEND',
      volatility: isCrypto ? 'Forex & Metals Closed' : `${spec.shortName} Closed`,
      isOpen: isCrypto,
      isForexClosed: true,
      isOverlap: false,
      asianActive: false,
      londonActive: false,
      nyActive: false,
      nextLabel: 'Market Opens',
      countdownText: formatCompactDuration(reopenSecs),
      secondaryTimerLabel: `${nextFirstOpen.label} Session`,
      secondaryTimerText: formatCompactDuration(nextFirstOpen.sec),
      accentColor: 'var(--skin-muted)',
      istTime,
      istDate,
      utcTime,
      segments,
    };
  }

  // Helper: soonest upcoming session open when active
  const nextUpcoming = [
    !asianActive ? { label: 'Asian Open', sec: asianWin.seconds } : null,
    !londonActive ? { label: 'London Open', sec: londonWin.seconds } : null,
    !nyActive ? { label: 'NY Open', sec: nyWin.seconds } : null,
  ]
    .filter((x): x is { label: string; sec: number } => x !== null)
    .sort((a, b) => a.sec - b.sec)[0];

  // Priority 1: London + New York Overlap (Peak Killzone)
  if (londonActive && nyActive) {
    return {
      name: 'London + NY Overlap',
      badge: 'PEAK KILLZONE',
      volatility: 'Maximum Market Volume',
      isOpen: true,
      isForexClosed: false,
      isOverlap: true,
      asianActive,
      londonActive,
      nyActive,
      nextLabel: 'London Left',
      countdownText: formatCompactDuration(londonWin.seconds),
      secondaryTimerLabel: 'NY Left',
      secondaryTimerText: formatCompactDuration(nyWin.seconds),
      accentColor: 'var(--skin-pop)',
      istTime,
      istDate,
      utcTime,
      segments,
    };
  }

  // Priority 2: Asian + London Overlap (early London breakout while Tokyo closes)
  if (asianActive && londonActive) {
    return {
      name: 'London + Asian Overlap',
      badge: 'LONDON OPEN',
      volatility: 'London Breakout Vol.',
      isOpen: true,
      isForexClosed: false,
      isOverlap: true,
      asianActive,
      londonActive,
      nyActive,
      nextLabel: 'Asian Left',
      countdownText: formatCompactDuration(asianWin.seconds),
      secondaryTimerLabel: 'NY Open',
      secondaryTimerText: formatCompactDuration(nyWin.seconds),
      accentColor: 'var(--skin-bull)',
      istTime,
      istDate,
      utcTime,
      segments,
    };
  }

  // Priority 3: New York Session alone
  if (nyActive) {
    return {
      name: 'New York Session',
      badge: 'NY LIVE',
      volatility: 'Strong US Momentum',
      isOpen: true,
      isForexClosed: false,
      isOverlap: false,
      asianActive,
      londonActive,
      nyActive,
      nextLabel: 'NY Left',
      countdownText: formatCompactDuration(nyWin.seconds),
      secondaryTimerLabel: nextUpcoming?.label ?? 'Asian Open',
      secondaryTimerText: formatCompactDuration(nextUpcoming?.sec ?? asianWin.seconds),
      accentColor: 'var(--skin-bull)',
      istTime,
      istDate,
      utcTime,
      segments,
    };
  }

  // Priority 4: London Session alone
  if (londonActive) {
    return {
      name: 'London Session',
      badge: 'LONDON LIVE',
      volatility: 'European Trend Flow',
      isOpen: true,
      isForexClosed: false,
      isOverlap: false,
      asianActive,
      londonActive,
      nyActive,
      nextLabel: 'London Left',
      countdownText: formatCompactDuration(londonWin.seconds),
      secondaryTimerLabel: 'NY Open',
      secondaryTimerText: formatCompactDuration(nyWin.seconds),
      accentColor: 'var(--skin-bull)',
      istTime,
      istDate,
      utcTime,
      segments,
    };
  }

  // Priority 5: Asian (Tokyo) Session alone
  if (asianActive) {
    return {
      name: 'Asian Session',
      badge: 'ASIAN LIVE',
      volatility: 'Range & Liquidity Build',
      isOpen: true,
      isForexClosed: false,
      isOverlap: false,
      asianActive,
      londonActive,
      nyActive,
      nextLabel: 'Asian Left',
      countdownText: formatCompactDuration(asianWin.seconds),
      secondaryTimerLabel: 'London Open',
      secondaryTimerText: formatCompactDuration(londonWin.seconds),
      accentColor: 'var(--skin-cyan)',
      istTime,
      istDate,
      utcTime,
      segments,
    };
  }

  // Between NY Close (17:00 NY) and Asian Open (09:00 Tokyo)
  return {
    name: 'Sydney / Rollover',
    badge: 'OFF-HOURS',
    volatility: 'Low Liquidity Spread',
    isOpen: true,
    isForexClosed: false,
    isOverlap: false,
    asianActive: false,
    londonActive: false,
    nyActive: false,
    nextLabel: nextUpcoming?.label ?? 'Asian Open',
    countdownText: formatCompactDuration(nextUpcoming?.sec ?? asianWin.seconds),
    secondaryTimerLabel: 'London Open',
    secondaryTimerText: formatCompactDuration(londonWin.seconds),
    accentColor: 'var(--skin-muted)',
    istTime,
    istDate,
    utcTime,
    segments,
  };
}

export function classifyCandleSession(timestamp: number): 'Asian' | 'London' | 'New York' | 'Off-Hours' {
  const d = new Date(timestamp);
  const ny = getTzMinutes(d, 'America/New_York');
  if (ny.minutes >= 9 * 60 && ny.minutes < 17 * 60) return 'New York';
  const london = getTzMinutes(d, 'Europe/London');
  if (london.minutes >= 8 * 60 && london.minutes < 17 * 60) return 'London';
  const tokyo = getTzMinutes(d, 'Asia/Tokyo');
  if (tokyo.minutes >= 9 * 60 && tokyo.minutes < 18 * 60) return 'Asian';
  return 'Off-Hours';
}
