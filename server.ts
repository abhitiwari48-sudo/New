import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// ============================================================================
// SERVER-SIDE AUTHENTICATION & STATELESS SIGNED SESSION TOKENS
// (Works identically across multi-instance Cloud Run & restarts)
// ============================================================================
type AuthRole = 'admin' | 'viewer';

const DEFAULT_ID_SALT = 'b3996fbe09a6eff2d70e87ad9dcce0d5';
const DEFAULT_ID_HASH = 'a093946565accfdfaa6360122197cb4fd0dd6141d98308254e7bd8a5f60cc837';
const DEFAULT_PW_SALT = '86fa561cc9e4a31a83ad8649c75b0b3c';
const DEFAULT_PW_HASH =
  '7861add6ad2a155a34f827121076178b73c323aa03b7e492c0a20941e243a75e794d5e21bf8d3278d13c0a26627f196611368cf0bac0c713fb64666ca4ebb68e';

const DEFAULT_VIEWER_ACCOUNTS = [
  {
    envIdKey: 'ARK_VIEWER1_ID',
    envPwKey: 'ARK_VIEWER1_PASSWORD',
    idSalt: '0c446e9fcfeffb20c7fd3ab0ae9a3ae9',
    idHash: '2533654066b30dbf18af0f620b62b054cca35a1c9e3b998069de15178843eeeb',
    pwSalt: '6eb08942a92bca47d1924f46a6984eaa',
    pwHash:
      '11836f262421f372042d44088ae55ed07c8392a19c1faa5ac0f07753c248197d591b7d82fde6da262a51653a7876fbbf5c615a6e810e6e3bf7a38ebd1e6507b1',
  },
] as const;

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto
    .createHash('sha256')
    .update(
      `ark-algo-session-key:${process.env.ARK_LOGIN_ID || DEFAULT_ID_HASH}:${
        process.env.ARK_LOGIN_PASSWORD || DEFAULT_PW_HASH
      }`
    )
    .digest('hex');
const VIEWER_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours for watch-only viewers
const ADMIN_SESSION_TTL_MS = 400 * 24 * 60 * 60 * 1000; // 400 days rolling for Admin (persists until explicit logout)
const ADMIN_COOKIE_NAME = 'ark_admin_session';
const ADMIN_COOKIE_MAX_AGE_SEC = 400 * 24 * 60 * 60; // 400 days (browser max)

const revokedSessions = new Map<string, number>();
const loginAttempts = new Map<string, { count: number; windowStart: number }>();

interface ActiveSessionRecord {
  sessionId: string;
  publicKey: string; // short non-reversible hash for UI React key / isCurrent
  loginId: string;
  role: AuthRole;
  deviceType: 'phone' | 'tablet' | 'desktop';
  deviceLabel: string;
  os: string;
  browser: string;
  location: string;
  ipKey: string;
  startedAt: number;
  lastSeenAt: number;
}

const ACTIVE_SESSION_WINDOW_MS = 90 * 1000; // Consider active if seen within 90s
const activeSessions = new Map<string, ActiveSessionRecord>();
const geoCache = new Map<string, { location: string; expiresAt: number }>();
const geoInFlight = new Set<string>();

function shortSessionKey(sessionId: string): string {
  return crypto.createHash('sha256').update(`ark-vis:${sessionId}`).digest('hex').slice(0, 12);
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, maxLen);
}

function parseUserAgent(uaRaw: string): {
  deviceType: 'phone' | 'tablet' | 'desktop';
  deviceLabel: string;
  os: string;
  browser: string;
} {
  const ua = uaRaw || '';
  let os = 'Unknown OS';
  let deviceType: 'phone' | 'tablet' | 'desktop' = 'desktop';
  let deviceLabel = 'Computer';

  if (/iPhone/i.test(ua)) {
    os = 'iOS';
    deviceType = 'phone';
    deviceLabel = 'iPhone';
  } else if (/iPad/i.test(ua)) {
    os = 'iPadOS';
    deviceType = 'tablet';
    deviceLabel = 'iPad';
  } else if (/Android/i.test(ua)) {
    os = 'Android';
    if (/Mobile/i.test(ua)) {
      deviceType = 'phone';
      deviceLabel = 'Android Phone';
    } else {
      deviceType = 'tablet';
      deviceLabel = 'Android Tablet';
    }
  } else if (/Windows NT/i.test(ua)) {
    os = 'Windows';
    deviceType = 'desktop';
    deviceLabel = 'Windows PC';
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    os = 'macOS';
    deviceType = 'desktop';
    deviceLabel = 'Mac';
  } else if (/CrOS/i.test(ua)) {
    os = 'ChromeOS';
    deviceType = 'desktop';
    deviceLabel = 'Chromebook';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
    deviceType = 'desktop';
    deviceLabel = 'Linux PC';
  }

  let browser = 'Browser';
  if (/Edg\//i.test(ua) || /EdgA\//i.test(ua) || /EdgiOS\//i.test(ua)) browser = 'Edge';
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = 'Opera';
  else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/CriOS\//i.test(ua) || /Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/FxiOS\//i.test(ua) || /Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return { deviceType, deviceLabel, os, browser };
}

function extractClientIp(req: express.Request): string {
  const fwd = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim();
  const raw = fwd || String(req.ip || req.socket.remoteAddress || '').trim();
  return raw.startsWith('::ffff:') ? raw.slice(7) : raw;
}

function isPublicIp(ip: string): boolean {
  if (!ip) return false;
  // Reject IPv6 private/loopback/link-local
  if (ip.includes(':')) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::' || lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
      return false;
    }
    return /^[0-9a-f:]+$/i.test(ip) && ip.length <= 45;
  }
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b, c, d] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  if ([a, b, c, d].some((n) => n < 0 || n > 255)) return false;
  if (a === 10 || a === 127 || a === 0) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  return true;
}

function formatLocationFromHeaders(req: express.Request): string {
  const city = sanitizeText(
    req.headers['x-appengine-city'] || req.headers['cf-ipcity'] || req.headers['x-geo-city'],
    60
  );
  const region = sanitizeText(
    req.headers['x-appengine-region'] || req.headers['cf-region'] || req.headers['x-geo-region'],
    40
  );
  const country = sanitizeText(
    req.headers['x-appengine-country'] || req.headers['cf-ipcountry'] || req.headers['x-geo-country'],
    40
  );
  const parts = [city, region && region.toLowerCase() !== city.toLowerCase() ? region : '', country].filter(
    (p) => p && p !== 'ZZ' && p !== 'XX' && p !== 'unknown'
  );
  if (parts.length > 0) return parts.join(', ');
  return '';
}

function formatTimezoneFallback(tz: string): string {
  const cleaned = sanitizeText(tz, 60);
  if (!cleaned || !cleaned.includes('/')) return '';
  const pieces = cleaned.split('/');
  const city = pieces[pieces.length - 1].replace(/_/g, ' ').trim();
  return city ? `${city} (TZ)` : '';
}

async function resolveGeoIp(ip: string): Promise<void> {
  if (!isPublicIp(ip) || geoInFlight.has(ip)) return;
  const cached = geoCache.get(ip);
  if (cached && cached.expiresAt > Date.now()) return;
  geoInFlight.add(ip);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,city,region,country`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return;
    const data = (await resp.json()) as {
      success?: boolean;
      city?: string;
      region?: string;
      country?: string;
    };
    if (!data?.success) return;
    const parts = [
      sanitizeText(data.city, 50),
      sanitizeText(data.region, 40),
      sanitizeText(data.country, 50),
    ].filter((p, idx, arr) => p && arr.indexOf(p) === idx);
    const location = parts.join(', ');
    if (location) {
      if (geoCache.size > 500) {
        const now = Date.now();
        for (const [k, v] of geoCache.entries()) {
          if (v.expiresAt <= now) geoCache.delete(k);
        }
      }
      geoCache.set(ip, { location, expiresAt: Date.now() + 6 * 60 * 60 * 1000 });
      for (const rec of activeSessions.values()) {
        if (rec.ipKey === ip) {
          rec.location = location;
        }
      }
    }
  } catch {
    // ignore geo lookup errors silently
  } finally {
    geoInFlight.delete(ip);
  }
}

function pruneActiveSessions(now = Date.now()): void {
  for (const [sid, rec] of activeSessions.entries()) {
    if (now - rec.lastSeenAt > ACTIVE_SESSION_WINDOW_MS || revokedSessions.has(sid)) {
      activeSessions.delete(sid);
    }
  }
}

function touchActiveSession(
  req: express.Request,
  sessionId: string,
  loginId: string,
  role: AuthRole,
  clientMeta?: { timezone?: unknown; deviceHint?: unknown }
): void {
  const now = Date.now();
  pruneActiveSessions(now);
  const ip = extractClientIp(req);
  const ua = sanitizeText(req.headers['user-agent'], 300);
  const parsed = parseUserAgent(ua);
  const hint = sanitizeText(clientMeta?.deviceHint, 40);
  const deviceLabel = hint || parsed.deviceLabel;

  let location = formatLocationFromHeaders(req);
  if (!location && ip) {
    const cached = geoCache.get(ip);
    if (cached && cached.expiresAt > now) {
      location = cached.location;
    } else if (isPublicIp(ip)) {
      void resolveGeoIp(ip);
    }
  }
  const existing = activeSessions.get(sessionId);
  if (!location) {
    const tzLabel = formatTimezoneFallback(sanitizeText(clientMeta?.timezone, 60));
    if (existing?.location && !existing.location.startsWith('Resolving') && existing.location !== 'Local Network') {
      location = existing.location;
    } else if (tzLabel) {
      location = tzLabel;
    } else if (existing?.location) {
      location = existing.location;
    } else {
      location = isPublicIp(ip) ? 'Resolving location...' : 'Local Network';
    }
  }

  if (existing) {
    existing.lastSeenAt = now;
    existing.location = location;
    if (hint) existing.deviceLabel = hint;
    return;
  }

  if (activeSessions.size >= 200) {
    const oldestKey = activeSessions.keys().next().value;
    if (oldestKey) activeSessions.delete(oldestKey);
  }

  activeSessions.set(sessionId, {
    sessionId,
    publicKey: shortSessionKey(sessionId),
    loginId,
    role,
    deviceType: parsed.deviceType,
    deviceLabel,
    os: parsed.os,
    browser: parsed.browser,
    location,
    ipKey: ip,
    startedAt: now,
    lastSeenAt: now,
  });
}

function safeEqualHex(aHex: string, bHex: string): boolean {
  if (!/^[0-9a-f]+$/i.test(aHex) || !/^[0-9a-f]+$/i.test(bHex)) return false;
  const a = Buffer.from(aHex, 'hex');
  const b = Buffer.from(bHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function matchAccount(
  loginId: string,
  rawPassword: string,
  envId: string | undefined,
  envPw: string | undefined,
  fallbackIdSalt: string,
  fallbackIdHash: string,
  fallbackPwSalt: string,
  fallbackPwHash: string,
  envSaltTag: string
): boolean {
  const cleanEnvId = envId?.trim();
  if (cleanEnvId && envPw) {
    const idSalt = `ark-env-id-${envSaltTag}`;
    const pwSalt = `ark-env-pw-${envSaltTag}`;
    const expectedId = crypto.scryptSync(cleanEnvId.toLowerCase(), idSalt, 32).toString('hex');
    const actualId = crypto.scryptSync(loginId.toLowerCase(), idSalt, 32).toString('hex');
    const expectedPw = crypto.scryptSync(envPw, pwSalt, 64).toString('hex');
    const actualPw = crypto.scryptSync(rawPassword, pwSalt, 64).toString('hex');
    return safeEqualHex(actualId, expectedId) && safeEqualHex(actualPw, expectedPw);
  }
  const actualId = crypto.scryptSync(loginId.toLowerCase(), fallbackIdSalt, 32).toString('hex');
  const actualPw = crypto.scryptSync(rawPassword, fallbackPwSalt, 64).toString('hex');
  return safeEqualHex(actualId, fallbackIdHash) && safeEqualHex(actualPw, fallbackPwHash);
}

function verifyCredentials(rawLoginId: string, rawPassword: string): { role: AuthRole } | null {
  const loginId = rawLoginId.trim();
  if (!loginId || !rawPassword || loginId.length > 128 || rawPassword.length > 128) {
    return null;
  }

  const adminEnvId = process.env.ARK_LOGIN_ID?.trim();
  const adminEnvPw = process.env.ARK_LOGIN_PASSWORD;
  if (adminEnvId && adminEnvPw) {
    const idSalt = 'ark-env-id';
    const pwSalt = 'ark-env-pw';
    const expectedId = crypto.scryptSync(adminEnvId.toLowerCase(), idSalt, 32).toString('hex');
    const actualId = crypto.scryptSync(loginId.toLowerCase(), idSalt, 32).toString('hex');
    const expectedPw = crypto.scryptSync(adminEnvPw, pwSalt, 64).toString('hex');
    const actualPw = crypto.scryptSync(rawPassword, pwSalt, 64).toString('hex');
    if (safeEqualHex(actualId, expectedId) && safeEqualHex(actualPw, expectedPw)) {
      return { role: 'admin' };
    }
  } else {
    const actualId = crypto.scryptSync(loginId.toLowerCase(), DEFAULT_ID_SALT, 32).toString('hex');
    const actualPw = crypto.scryptSync(rawPassword, DEFAULT_PW_SALT, 64).toString('hex');
    if (safeEqualHex(actualId, DEFAULT_ID_HASH) && safeEqualHex(actualPw, DEFAULT_PW_HASH)) {
      return { role: 'admin' };
    }
  }

  for (let i = 0; i < DEFAULT_VIEWER_ACCOUNTS.length; i++) {
    const acc = DEFAULT_VIEWER_ACCOUNTS[i];
    if (
      matchAccount(
        loginId,
        rawPassword,
        process.env[acc.envIdKey],
        process.env[acc.envPwKey],
        acc.idSalt,
        acc.idHash,
        acc.pwSalt,
        acc.pwHash,
        `v${i + 1}`
      )
    ) {
      return { role: 'viewer' };
    }
  }

  return null;
}

function issueSessionToken(
  loginId: string,
  role: AuthRole
): { token: string; expiresAt: number } {
  const sessionId = crypto.randomBytes(16).toString('hex');
  const userHex = Buffer.from(loginId, 'utf8').toString('hex');
  const ttlMs = role === 'admin' ? ADMIN_SESSION_TTL_MS : VIEWER_SESSION_TTL_MS;
  const expiresAt = Date.now() + ttlMs;
  const payload = `${sessionId}.${userHex}.${role}.${expiresAt}`;
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('hex');
  const token = `${payload}.${sig}`;

  if (revokedSessions.size > 500) {
    const now = Date.now();
    for (const [sid, exp] of revokedSessions.entries()) {
      if (exp <= now) revokedSessions.delete(sid);
    }
  }

  return { token, expiresAt };
}

function renewSessionToken(
  sessionId: string,
  loginId: string,
  role: AuthRole
): { token: string; expiresAt: number } {
  const userHex = Buffer.from(loginId, 'utf8').toString('hex');
  const ttlMs = role === 'admin' ? ADMIN_SESSION_TTL_MS : VIEWER_SESSION_TTL_MS;
  const expiresAt = Date.now() + ttlMs;
  const payload = `${sessionId}.${userHex}.${role}.${expiresAt}`;
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('hex');
  return { token: `${payload}.${sig}`, expiresAt };
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

function setAdminSessionCookie(res: express.Response, token: string) {
  res.append(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(
      token
    )}; Path=/; Max-Age=${ADMIN_COOKIE_MAX_AGE_SEC}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearAdminSessionCookie(res: express.Response) {
  res.append(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function isSameOriginOrCustomHeader(req: express.Request): boolean {
  const xrw = req.headers['x-requested-with'];
  if (typeof xrw === 'string' && xrw.trim().length > 0) return true;
  const origin = req.headers.origin;
  if (!origin || typeof origin !== 'string') return false;
  let originHost = '';
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  const fwdHost = req.headers['x-forwarded-host'];
  const expectedHostRaw =
    (Array.isArray(fwdHost) ? fwdHost[0] : fwdHost)?.split(',')[0]?.trim() ||
    req.headers.host ||
    '';
  const expectedHost = expectedHostRaw.toLowerCase();
  return Boolean(expectedHost && originHost === expectedHost);
}

function verifyRawToken(token: string | undefined): {
  sessionId: string;
  session: { loginId: string; role: AuthRole; expiresAt: number };
} | null {
  if (!token) return null;
  const parts = token.trim().split('.');
  if (parts.length !== 5) return null;

  const [sessionId, userHex, roleStr, expStr, providedSig] = parts;
  const expiresAt = Number(expStr);
  if (
    !sessionId ||
    !userHex ||
    !/^[0-9a-f]+$/i.test(userHex) ||
    (roleStr !== 'admin' && roleStr !== 'viewer') ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= Date.now()
  ) {
    return null;
  }

  const revokedExp = revokedSessions.get(sessionId);
  if (revokedExp !== undefined) {
    return null;
  }

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${sessionId}.${userHex}.${roleStr}.${expStr}`)
    .digest('hex');

  if (!safeEqualHex(providedSig, expectedSig)) return null;

  const loginId = Buffer.from(userHex, 'hex').toString('utf8');
  return { sessionId, session: { loginId, role: roleStr, expiresAt } };
}

function parseAndVerifyBearer(authHeader: string | undefined): {
  sessionId: string;
  session: { loginId: string; role: AuthRole; expiresAt: number };
} | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return verifyRawToken(authHeader.slice(7));
}

function parseAndVerifyAdminCookie(req: express.Request): {
  sessionId: string;
  session: { loginId: string; role: AuthRole; expiresAt: number };
} | null {
  const cookies = parseCookies(req.headers.cookie);
  const verified = verifyRawToken(cookies[ADMIN_COOKIE_NAME]);
  if (!verified || verified.session.role !== 'admin') return null;
  return verified;
}

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.windowStart > windowMs) {
    loginAttempts.set(ip, { count: 1, windowStart: now });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

function clearLoginRateLimit(ip: string) {
  loginAttempts.delete(ip);
}

type AuthedRequest = express.Request & {
  authSession?: {
    sessionId: string;
    loginId: string;
    role: AuthRole;
    source: 'bearer' | 'cookie';
  };
};

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const bearerVerified = parseAndVerifyBearer(req.headers.authorization);
  const cookieVerified = bearerVerified ? null : parseAndVerifyAdminCookie(req);
  const verified = bearerVerified || cookieVerified;
  if (!verified) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const source: 'bearer' | 'cookie' = bearerVerified ? 'bearer' : 'cookie';
  const isMutation = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
  if (source === 'cookie' && isMutation && !isSameOriginOrCustomHeader(req)) {
    res.status(403).json({ error: 'Cross-origin request blocked.' });
    return;
  }
  (req as AuthedRequest).authSession = {
    sessionId: verified.sessionId,
    loginId: verified.session.loginId,
    role: verified.session.role,
    source,
  };
  touchActiveSession(req, verified.sessionId, verified.session.loginId, verified.session.role);
  next();
}

function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  requireAuth(req, res, () => {
    const role = (req as AuthedRequest).authSession?.role;
    if (role !== 'admin') {
      res.status(403).json({ error: 'Watch-only viewer account cannot modify settings or MT5 trades.' });
      return;
    }
    next();
  });
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_INTERVALS = new Set(['1m', '5m', '15m', '30m', '1h', '4h', '1d'] as const);
type Interval = '1m' | '5m' | '15m' | '30m' | '1h' | '4h' | '1d';

const ALLOWED_SYMBOLS = new Set([
  'XAUUSD',
  'XAGUSD',
  'XPTUSD',
  'COPPER',
  'EURUSD',
  'GBPUSD',
  'USDJPY',
  'USDCHF',
  'AUDUSD',
  'USDCAD',
  'WTIUSD',
  'BRENTUSD',
  'NATGAS',
  'BTCUSD',
  'ETHUSD',
  'BNBUSD',
  'SOLUSD',
  'XRPUSD',
  'DOGEUSD',
  'ADAUSD',
  'TRXUSD',
  'AVAXUSD',
  'LINKUSD',
] as const);

type ServerPairSymbol =
  | 'XAUUSD'
  | 'XAGUSD'
  | 'XPTUSD'
  | 'COPPER'
  | 'EURUSD'
  | 'GBPUSD'
  | 'USDJPY'
  | 'USDCHF'
  | 'AUDUSD'
  | 'USDCAD'
  | 'WTIUSD'
  | 'BRENTUSD'
  | 'NATGAS'
  | 'BTCUSD'
  | 'ETHUSD'
  | 'BNBUSD'
  | 'SOLUSD'
  | 'XRPUSD'
  | 'DOGEUSD'
  | 'ADAUSD'
  | 'TRXUSD'
  | 'AVAXUSD'
  | 'LINKUSD';

interface ServerPairConfig {
  id: ServerPairSymbol;
  label: string;
  swissquotePath?: string;
  binanceSymbol?: string;
  okxInstId?: string;
  decimals: number;
  defaultPrice: number;
  defaultSpread: number;
}

const PAIR_CONFIG: Record<ServerPairSymbol, ServerPairConfig> = {
  XAUUSD: { id: 'XAUUSD', label: 'XAU/USD', swissquotePath: 'XAU/USD', decimals: 2, defaultPrice: 3675.0, defaultSpread: 0.28 },
  XAGUSD: { id: 'XAGUSD', label: 'XAG/USD', swissquotePath: 'XAG/USD', decimals: 3, defaultPrice: 43.1, defaultSpread: 0.035 },
  XPTUSD: { id: 'XPTUSD', label: 'XPT/USD', decimals: 2, defaultPrice: 1315.0, defaultSpread: 0.85 },
  COPPER: { id: 'COPPER', label: 'COPPER', decimals: 4, defaultPrice: 5.47, defaultSpread: 0.003 },
  EURUSD: { id: 'EURUSD', label: 'EUR/USD', swissquotePath: 'EUR/USD', decimals: 5, defaultPrice: 1.07, defaultSpread: 0.00012 },
  GBPUSD: { id: 'GBPUSD', label: 'GBP/USD', swissquotePath: 'GBP/USD', decimals: 5, defaultPrice: 1.277, defaultSpread: 0.00015 },
  USDJPY: { id: 'USDJPY', label: 'USD/JPY', swissquotePath: 'USD/JPY', decimals: 3, defaultPrice: 161.64, defaultSpread: 0.016 },
  USDCHF: { id: 'USDCHF', label: 'USD/CHF', swissquotePath: 'USD/CHF', decimals: 5, defaultPrice: 0.87, defaultSpread: 0.00014 },
  AUDUSD: { id: 'AUDUSD', label: 'AUD/USD', swissquotePath: 'AUD/USD', decimals: 5, defaultPrice: 0.6435, defaultSpread: 0.00014 },
  USDCAD: { id: 'USDCAD', label: 'USD/CAD', swissquotePath: 'USD/CAD', decimals: 5, defaultPrice: 1.4445, defaultSpread: 0.00016 },
  WTIUSD: { id: 'WTIUSD', label: 'WTI/USD', decimals: 2, defaultPrice: 80.75, defaultSpread: 0.04 },
  BRENTUSD: { id: 'BRENTUSD', label: 'BRENT', decimals: 2, defaultPrice: 87.1, defaultSpread: 0.05 },
  NATGAS: { id: 'NATGAS', label: 'NATGAS', decimals: 3, defaultPrice: 3.598, defaultSpread: 0.005 },
  BTCUSD: { id: 'BTCUSD', label: 'BTC/USD', binanceSymbol: 'BTCUSDT', okxInstId: 'BTC-USDT', decimals: 2, defaultPrice: 47006.0, defaultSpread: 5.0 },
  ETHUSD: { id: 'ETHUSD', label: 'ETH/USD', binanceSymbol: 'ETHUSDT', okxInstId: 'ETH-USDT', decimals: 2, defaultPrice: 1565.5, defaultSpread: 0.4 },
  BNBUSD: { id: 'BNBUSD', label: 'BNB/USD', binanceSymbol: 'BNBUSDT', okxInstId: 'BNB-USDT', decimals: 2, defaultPrice: 452.8, defaultSpread: 0.15 },
  SOLUSD: { id: 'SOLUSD', label: 'SOL/USD', binanceSymbol: 'SOLUSDT', okxInstId: 'SOL-USDT', decimals: 2, defaultPrice: 59.51, defaultSpread: 0.04 },
  XRPUSD: { id: 'XRPUSD', label: 'XRP/USD', binanceSymbol: 'XRPUSDT', okxInstId: 'XRP-USDT', decimals: 4, defaultPrice: 0.7903, defaultSpread: 0.0005 },
  DOGEUSD: { id: 'DOGEUSD', label: 'DOGE/USD', binanceSymbol: 'DOGEUSDT', okxInstId: 'DOGE-USDT', decimals: 5, defaultPrice: 0.04976, defaultSpread: 0.00004 },
  ADAUSD: { id: 'ADAUSD', label: 'ADA/USD', binanceSymbol: 'ADAUSDT', okxInstId: 'ADA-USDT', decimals: 4, defaultPrice: 0.1344, defaultSpread: 0.0002 },
  TRXUSD: { id: 'TRXUSD', label: 'TRX/USD', binanceSymbol: 'TRXUSDT', okxInstId: 'TRX-USDT', decimals: 4, defaultPrice: 0.2814, defaultSpread: 0.0002 },
  AVAXUSD: { id: 'AVAXUSD', label: 'AVAX/USD', binanceSymbol: 'AVAXUSDT', okxInstId: 'AVAX-USDT', decimals: 3, defaultPrice: 6.162, defaultSpread: 0.008 },
  LINKUSD: { id: 'LINKUSD', label: 'LINK/USD', binanceSymbol: 'LINKUSDT', okxInstId: 'LINK-USDT', decimals: 3, defaultPrice: 8.074, defaultSpread: 0.008 },
};

const YAHOO_SYMBOL_MAP: Partial<Record<ServerPairSymbol, string>> = {
  XAUUSD: 'GC=F',
  XAGUSD: 'SI=F',
  XPTUSD: 'PL=F',
  COPPER: 'HG=F',
  EURUSD: 'EURUSD=X',
  GBPUSD: 'GBPUSD=X',
  USDJPY: 'JPY=X',
  USDCHF: 'CHF=X',
  AUDUSD: 'AUDUSD=X',
  USDCAD: 'CAD=X',
  WTIUSD: 'CL=F',
  BRENTUSD: 'BZ=F',
  NATGAS: 'NG=F',
  BTCUSD: 'BTC-USD',
  ETHUSD: 'ETH-USD',
  BNBUSD: 'BNB-USD',
  SOLUSD: 'SOL-USD',
  XRPUSD: 'XRP-USD',
  DOGEUSD: 'DOGE-USD',
  ADAUSD: 'ADA-USD',
  TRXUSD: 'TRX-USD',
  AVAXUSD: 'AVAX-USD',
  LINKUSD: 'LINK-USD',
};

function parseSymbolParam(raw: unknown): ServerPairSymbol {
  const s = String(raw ?? 'XAUUSD').toUpperCase().replace(/[^A-Z]/g, '');
  return ALLOWED_SYMBOLS.has(s as ServerPairSymbol) ? (s as ServerPairSymbol) : 'XAUUSD';
}

const INTERVAL_MS: Record<Interval, number> = {
  '1m': 60_000,
  '5m': 300_000,
  '15m': 900_000,
  '30m': 1_800_000,
  '1h': 3_600_000,
  '4h': 14_400_000,
  '1d': 86_400_000,
};

const OKX_BAR: Record<Interval, string> = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '30m': '30m',
  '1h': '1H',
  '4h': '4H',
  '1d': '1D',
};

const KRAKEN_INTERVAL: Record<Interval, number> = {
  '1m': 1,
  '5m': 5,
  '15m': 15,
  '30m': 30,
  '1h': 60,
  '4h': 240,
  '1d': 1440,
};

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface SpotQuote {
  symbol: ServerPairSymbol;
  bid: number;
  ask: number;
  price: number;
  spread: number;
  ts: number;
  source: string;
  isLive: boolean;
}

const RECOMMENDED_LIMIT: Record<Interval, number> = {
  '1m': 2880,
  '5m': 600,
  '15m': 400,
  '30m': 300,
  '1h': 300,
  '4h': 300,
  '1d': 300,
};

const candleCache = new Map<string, { expiresAt: number; payload: unknown }>();
const histCandleCache = new Map<string, { expiresAt: number; candles: Candle[] }>();
const lastGoodCandlesCache = new Map<string, { candles: Candle[]; provider: string; updatedAt: number }>();
const latestSpotCache = new Map<ServerPairSymbol, { expiresAt: number; quote: SpotQuote }>();

function roundPrice(n: number, decimals: number): number {
  return Number(n.toFixed(decimals));
}

// ============================================================================
// OANDA v20 REST MARKET DATA FEED (Server-Side Env Only — Zero Client Exposure)
// ============================================================================
const OANDA_SYMBOL_MAP: Partial<Record<ServerPairSymbol, string>> = {
  XAUUSD: 'XAU_USD',
  XAGUSD: 'XAG_USD',
  XPTUSD: 'XPT_USD',
  COPPER: 'XCU_USD',
  EURUSD: 'EUR_USD',
  GBPUSD: 'GBP_USD',
  USDJPY: 'USD_JPY',
  USDCHF: 'USD_CHF',
  AUDUSD: 'AUD_USD',
  USDCAD: 'USD_CAD',
  WTIUSD: 'WTICO_USD',
  BRENTUSD: 'BCO_USD',
  NATGAS: 'NATGAS_USD',
};

const OANDA_GRANULARITY: Record<Interval, string> = {
  '1m': 'M1',
  '5m': 'M5',
  '15m': 'M15',
  '30m': 'M30',
  '1h': 'H1',
  '4h': 'H4',
  '1d': 'D',
};

let oandaBackoffUntil = 0;
let oandaLastError: string | null = null;
let oandaResolvedEnv: 'practice' | 'live' | null = null;
let oandaDiscoveredAccountId: string | null = null;
let oandaAccountLookupBackoffUntil = 0;
let oandaLastKeyFingerprint: string | null = null;

function oandaBaseUrlFor(env: 'practice' | 'live'): string {
  return env === 'live' ? 'https://api-fxtrade.oanda.com' : 'https://api-fxpractice.oanda.com';
}

function readEnvTrimmed(names: string[]): string {
  for (const name of names) {
    const raw = process.env[name];
    if (typeof raw === 'string' && raw.trim()) {
      return raw.trim().replace(/^['"]|['"]$/g, '');
    }
  }
  return '';
}

function resetOandaStateIfKeyChanged(apiKey: string) {
  const fingerprint = apiKey ? crypto.createHash('sha256').update(apiKey).digest('hex').slice(0, 12) : '';
  if (oandaLastKeyFingerprint !== null && oandaLastKeyFingerprint !== fingerprint) {
    oandaBackoffUntil = 0;
    oandaLastError = null;
    oandaResolvedEnv = null;
    oandaDiscoveredAccountId = null;
    oandaAccountLookupBackoffUntil = 0;
  }
  oandaLastKeyFingerprint = fingerprint;
}

function getOandaEnvDiagnostics() {
  const apiKey = readEnvTrimmed([
    'OANDA_API_KEY',
    'OANDA_API_TOKEN',
    'OANDA_TOKEN',
    'OANDA_KEY',
    'OANDA_PRACTICE_TOKEN',
    'OANDA_LIVE_TOKEN',
  ]);
  const accountId = readEnvTrimmed(['OANDA_ACCOUNT_ID', 'OANDA_ACCOUNT', 'OANDA_ACCT_ID']);
  const accountIdFormatValid = Boolean(accountId && /^[0-9A-Za-z-]{6,40}$/.test(accountId));
  const rawEnv = readEnvTrimmed(['OANDA_ENV', 'OANDA_ENVIRONMENT']).toLowerCase();
  const hasExplicitEnv = rawEnv === 'live' || rawEnv === 'practice';
  const env: 'practice' | 'live' =
    rawEnv === 'live' ? 'live' : rawEnv === 'practice' ? 'practice' : oandaResolvedEnv ?? 'practice';
  resetOandaStateIfKeyChanged(apiKey);
  return {
    apiKey,
    accountId: accountIdFormatValid ? accountId : '',
    hasApiKey: Boolean(apiKey),
    hasAccountId: Boolean(accountId),
    accountIdFormatValid,
    hasExplicitEnv,
    env,
  };
}

function getOandaConfig(): {
  apiKey: string;
  accountId: string;
  env: 'practice' | 'live';
  hasExplicitEnv: boolean;
  baseUrl: string;
} | null {
  const d = getOandaEnvDiagnostics();
  if (!d.hasApiKey) return null;
  return {
    apiKey: d.apiKey,
    accountId: d.accountId || oandaDiscoveredAccountId || '',
    env: d.env,
    hasExplicitEnv: d.hasExplicitEnv,
    baseUrl: oandaBaseUrlFor(d.env),
  };
}

function isOandaAvailableFor(symbol: ServerPairSymbol): boolean {
  return Boolean(getOandaConfig() && OANDA_SYMBOL_MAP[symbol] && Date.now() >= oandaBackoffUntil);
}

async function oandaFetchWithEnvFallback(
  cfg: NonNullable<ReturnType<typeof getOandaConfig>>,
  pathAndQuery: string,
  timeoutMs: number
): Promise<{ res: Response; env: 'practice' | 'live'; baseUrl: string } | null> {
  const candidates: Array<'practice' | 'live'> = cfg.hasExplicitEnv
    ? [cfg.env]
    : cfg.env === 'live'
    ? ['live', 'practice']
    : ['practice', 'live'];

  let lastAuthRes: { res: Response; env: 'practice' | 'live'; baseUrl: string } | null = null;

  for (const envCandidate of candidates) {
    const baseUrl = oandaBaseUrlFor(envCandidate);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${baseUrl}${pathAndQuery}`, {
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          Accept: 'application/json',
          'Accept-Datetime-Format': 'RFC3339',
        },
      });
      clearTimeout(timer);
      if (res.ok) {
        if (!cfg.hasExplicitEnv) oandaResolvedEnv = envCandidate;
        return { res, env: envCandidate, baseUrl };
      }
      if (res.status === 401 || res.status === 403) {
        lastAuthRes = { res, env: envCandidate, baseUrl };
        continue;
      }
      return { res, env: envCandidate, baseUrl };
    } catch {
      clearTimeout(timer);
      if (envCandidate === candidates[candidates.length - 1]) {
        return null;
      }
    }
  }
  return lastAuthRes;
}

async function resolveOandaAccountId(
  cfg: NonNullable<ReturnType<typeof getOandaConfig>>
): Promise<string | null> {
  if (cfg.accountId) return cfg.accountId;
  if (oandaDiscoveredAccountId) return oandaDiscoveredAccountId;
  if (Date.now() < oandaAccountLookupBackoffUntil) return null;

  const result = await oandaFetchWithEnvFallback(cfg, '/v3/accounts', 3500);
  if (!result) {
    oandaAccountLookupBackoffUntil = Date.now() + 30_000;
    return null;
  }
  if (result.res.status === 401 || result.res.status === 403) {
    oandaBackoffUntil = Date.now() + 30_000;
    oandaLastError = `Auth failed (HTTP ${result.res.status})`;
    oandaAccountLookupBackoffUntil = Date.now() + 30_000;
    return null;
  }
  if (!result.res.ok) {
    oandaAccountLookupBackoffUntil = Date.now() + 30_000;
    return null;
  }
  try {
    const json = (await result.res.json()) as { accounts?: Array<{ id?: string }> };
    const id = json.accounts?.find((a) => typeof a?.id === 'string' && a.id.trim())?.id?.trim();
    if (id) {
      oandaDiscoveredAccountId = id;
      oandaLastError = null;
      return id;
    }
  } catch {
    // ignore malformed accounts JSON
  }
  oandaAccountLookupBackoffUntil = Date.now() + 60_000;
  return null;
}

async function fetchOandaSpot(symbol: ServerPairSymbol): Promise<SpotQuote | null> {
  const cfg = getOandaConfig();
  const instrument = OANDA_SYMBOL_MAP[symbol];
  if (!cfg || !instrument || Date.now() < oandaBackoffUntil) return null;

  const cached = latestSpotCache.get(symbol);
  if (cached && cached.expiresAt > Date.now() && cached.quote.source === 'OANDA') {
    return cached.quote;
  }

  const accountId = await resolveOandaAccountId(cfg);
  if (!accountId) return null;

  const pairCfg = PAIR_CONFIG[symbol];
  const d = pairCfg.decimals;
  const minSpread = Math.pow(10, -d);

  try {
    const result = await oandaFetchWithEnvFallback(
      cfg,
      `/v3/accounts/${encodeURIComponent(accountId)}/pricing?instruments=${encodeURIComponent(
        instrument
      )}`,
      3500
    );
    if (!result) {
      oandaLastError = 'Pricing request timed out';
      return null;
    }

    if (result.res.status === 401 || result.res.status === 403) {
      oandaBackoffUntil = Date.now() + 30_000;
      oandaLastError = `Auth failed (HTTP ${result.res.status})`;
      return null;
    }
    if (!result.res.ok) {
      oandaLastError = `Pricing HTTP ${result.res.status}`;
      return null;
    }

    const json = (await result.res.json()) as {
      prices?: Array<{
        instrument?: string;
        bids?: Array<{ price?: string }>;
        asks?: Array<{ price?: string }>;
        closeoutBid?: string;
        closeoutAsk?: string;
      }>;
    };
    const p = json.prices?.[0];
    const bidN = Number(p?.bids?.[0]?.price ?? p?.closeoutBid);
    const askN = Number(p?.asks?.[0]?.price ?? p?.closeoutAsk);
    if (!Number.isFinite(bidN) || !Number.isFinite(askN) || bidN <= 0 || askN <= 0) {
      return null;
    }

    oandaLastError = null;
    const bid = roundPrice(bidN, d);
    const ask = roundPrice(askN, d);
    const quote: SpotQuote = {
      symbol,
      bid,
      ask,
      price: roundPrice((bid + ask) / 2, d),
      spread: roundPrice(Math.max(minSpread, ask - bid), d),
      ts: Date.now(),
      source: 'OANDA',
      isLive: true,
    };
    latestSpotCache.set(symbol, { expiresAt: Date.now() + 800, quote });
    return quote;
  } catch {
    oandaLastError = 'Pricing parse error';
    return null;
  }
}

async function fetchOandaCandles(
  symbol: ServerPairSymbol,
  interval: Interval,
  limit: number,
  decimals: number
): Promise<Candle[] | null> {
  const cfg = getOandaConfig();
  const instrument = OANDA_SYMBOL_MAP[symbol];
  if (!cfg || !instrument || Date.now() < oandaBackoffUntil) return null;

  const granularity = OANDA_GRANULARITY[interval];
  const cappedLimit = Math.max(100, Math.min(10000, limit));
  const firstCount = Math.min(5000, cappedLimit);

  const fetchOneOandaPage = async (count: number, toIso?: string): Promise<Candle[] | null> => {
    const toParam = toIso ? `&to=${encodeURIComponent(toIso)}` : '';
    const pathAndQuery = `/v3/instruments/${encodeURIComponent(
      instrument
    )}/candles?granularity=${encodeURIComponent(granularity)}&count=${count}&price=M${toParam}`;
    try {
      const result = await oandaFetchWithEnvFallback(cfg, pathAndQuery, 8000);
      if (!result) {
        oandaLastError = 'Candles request timed out';
        return null;
      }

      if (result.res.status === 401 || result.res.status === 403) {
        oandaBackoffUntil = Date.now() + 30_000;
        oandaLastError = `Auth failed (HTTP ${result.res.status})`;
        return null;
      }
      if (!result.res.ok) {
        oandaLastError = `Candles HTTP ${result.res.status}`;
        return null;
      }

      const json = (await result.res.json()) as {
        candles?: Array<{
          time?: string;
          volume?: number;
          mid?: { o?: string; h?: string; l?: string; c?: string };
        }>;
      };
      if (!Array.isArray(json.candles) || json.candles.length === 0) return null;

      const parsed: Candle[] = [];
      for (const row of json.candles) {
        if (!row?.time || !row.mid) continue;
        const time = Date.parse(row.time);
        const open = Number(row.mid.o);
        const high = Number(row.mid.h);
        const low = Number(row.mid.l);
        const close = Number(row.mid.c);
        const volume = Number(row.volume ?? 0);
        if (!Number.isFinite(time) || !Number.isFinite(open) || !Number.isFinite(close)) continue;
        parsed.push({
          time,
          open: roundPrice(open, decimals),
          high: roundPrice(high, decimals),
          low: roundPrice(low, decimals),
          close: roundPrice(close, decimals),
          volume: Number.isFinite(volume) ? volume : 0,
        });
      }
      return parsed.sort((a, b) => a.time - b.time);
    } catch {
      oandaLastError = 'Candles parse error';
      return null;
    }
  };

  try {
    const firstBars = await fetchOneOandaPage(firstCount);
    if (!firstBars || firstBars.length < 30) return null;

    if (cappedLimit <= 5000 || firstBars.length < 4000) {
      oandaLastError = null;
      return firstBars.slice(-cappedLimit);
    }

    const histKey = `oanda:${instrument}:${interval}:${cappedLimit}`;
    const byTime = new Map<number, Candle>();
    for (const c of firstBars) byTime.set(c.time, c);
    const cachedHist = histCandleCache.get(histKey);
    if (cachedHist && cachedHist.expiresAt > Date.now() && cachedHist.candles.length > 0) {
      for (const c of cachedHist.candles) {
        if (!byTime.has(c.time)) byTime.set(c.time, c);
      }
    } else {
      const remaining = Math.min(5000, Math.max(100, cappedLimit - firstBars.length + 20));
      const oldestIso = new Date(firstBars[0].time - 1000).toISOString();
      const older = await fetchOneOandaPage(remaining, oldestIso);
      if (older && older.length > 0) {
        for (const c of older) {
          if (!byTime.has(c.time)) byTime.set(c.time, c);
        }
        histCandleCache.set(histKey, {
          expiresAt: Date.now() + 10 * 60_000,
          candles: older,
        });
      }
    }
    oandaLastError = null;
    const merged = [...byTime.values()].sort((a, b) => a.time - b.time);
    return merged.slice(-cappedLimit);
  } catch {
    return null;
  }
}

async function fetchSwissquoteSpot(symbol: ServerPairSymbol): Promise<SpotQuote | null> {
  const cfg = PAIR_CONFIG[symbol];
  if (!cfg.swissquotePath) return null;

  const cached = latestSpotCache.get(symbol);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.quote;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(
      `https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/${cfg.swissquotePath}`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;

    const data = (await res.json()) as Array<{
      spreadProfilePrices?: Array<{ spreadProfile?: string; bid?: number; ask?: number }>;
      ts?: number;
    }>;

    if (!Array.isArray(data) || data.length === 0) return null;
    const profiles = data[0]?.spreadProfilePrices ?? [];
    const elite =
      profiles.find((p) => p.spreadProfile === 'elite') ??
      profiles.find((p) => p.spreadProfile === 'prime') ??
      profiles.find((p) => p.spreadProfile === 'premium') ??
      profiles[0];

    if (!elite || !Number.isFinite(elite.bid) || !Number.isFinite(elite.ask)) return null;

    const d = cfg.decimals;
    const minSpread = Math.pow(10, -d);
    const bid = roundPrice(elite.bid!, d);
    const ask = roundPrice(elite.ask!, d);
    const price = roundPrice((bid + ask) / 2, d);
    const spread = roundPrice(Math.max(minSpread, ask - bid), d);
    const quote: SpotQuote = {
      symbol,
      bid,
      ask,
      price,
      spread,
      ts: Number.isFinite(data[0]?.ts) ? Number(data[0].ts) : Date.now(),
      source: `Swissquote Live Spot ${cfg.label}`,
      isLive: true,
    };
    latestSpotCache.set(symbol, { expiresAt: Date.now() + 900, quote });
    return quote;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function parseOkxRows(rows: string[][], decimals: number, volScale = 100): Candle[] {
  const out: Candle[] = [];
  for (const row of rows) {
    const time = Number(row[0]);
    const open = Number(row[1]);
    const high = Number(row[2]);
    const low = Number(row[3]);
    const close = Number(row[4]);
    const volume = Number(row[5]);
    if (
      !Number.isFinite(time) ||
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close)
    ) {
      continue;
    }
    out.push({
      time,
      open: roundPrice(open, decimals),
      high: roundPrice(high, decimals),
      low: roundPrice(low, decimals),
      close: roundPrice(close, decimals),
      volume: Math.max(1, Number((volume * volScale).toFixed(2))),
    });
  }
  return out;
}

async function fetchOkxPage(
  instId: string,
  bar: string,
  reqLimit: number,
  endpoint: 'candles' | 'history-candles',
  decimals: number,
  after?: string
): Promise<{ candles: Candle[]; oldestTs: string | null } | null> {
  const url = `https://www.okx.com/api/v5/market/${endpoint}?instId=${encodeURIComponent(
    instId
  )}&bar=${encodeURIComponent(bar)}&limit=${reqLimit}${
    after ? `&after=${encodeURIComponent(after)}` : ''
  }`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
      });
      clearTimeout(timer);
      if (!res.ok) continue;

      const json = (await res.json()) as { code?: string; data?: string[][] };
      if (!Array.isArray(json.data) || json.data.length === 0) return null;

      const parsed = parseOkxRows(json.data, decimals);
      const oldestTs = json.data[json.data.length - 1]?.[0] ?? null;
      return { candles: parsed, oldestTs };
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

async function fetchOkxCandles(
  interval: Interval,
  limit: number,
  instId: string,
  decimals: number
): Promise<Candle[] | null> {
  const bar = OKX_BAR[interval];
  const firstPageLimit = Math.min(300, limit);
  const firstPage = await fetchOkxPage(instId, bar, firstPageLimit, 'candles', decimals);
  if (!firstPage || firstPage.candles.length < 30) return null;

  if (limit <= 300) {
    return [...firstPage.candles].sort((a, b) => a.time - b.time);
  }

  const byTime = new Map<number, Candle>();
  for (const c of firstPage.candles) byTime.set(c.time, c);

  const histKey = `okx:${instId}:${interval}:${limit}`;
  const cachedHist = histCandleCache.get(histKey);

  if (cachedHist && cachedHist.expiresAt > Date.now() && cachedHist.candles.length > 0) {
    for (const c of cachedHist.candles) {
      if (!byTime.has(c.time)) byTime.set(c.time, c);
    }
  } else {
    const pagesNeeded = Math.min(30, Math.ceil(limit / 300));
    const deadlineMs = Date.now() + 18_000;
    let after = firstPage.oldestTs;
    const olderBars: Candle[] = [];

    for (let p = 1; p < pagesNeeded && after && byTime.size < limit; p++) {
      if (Date.now() > deadlineMs) break;
      const endpoint: 'candles' | 'history-candles' = p < 4 ? 'candles' : 'history-candles';
      const page = await fetchOkxPage(instId, bar, 300, endpoint, decimals, after);
      if (!page || page.candles.length === 0) break;

      let added = 0;
      for (const c of page.candles) {
        if (!byTime.has(c.time)) {
          byTime.set(c.time, c);
          olderBars.push(c);
          added++;
        }
      }
      if (!page.oldestTs || page.oldestTs === after || added === 0) break;
      after = page.oldestTs;
    }

    if (olderBars.length > 0) {
      histCandleCache.set(histKey, {
        expiresAt: Date.now() + 10 * 60_000,
        candles: olderBars,
      });
    }
  }

  const merged = [...byTime.values()].sort((a, b) => a.time - b.time);
  return merged.length >= 30 ? merged.slice(-limit) : null;
}

function parseBinanceRows(raw: unknown[], decimals: number): Candle[] {
  return raw
    .map((row) => {
      if (!Array.isArray(row) || row.length < 6) return null;
      const time = Number(row[0]);
      const open = Number(row[1]);
      const high = Number(row[2]);
      const low = Number(row[3]);
      const close = Number(row[4]);
      const volume = Number(row[5]);
      if (
        !Number.isFinite(time) ||
        !Number.isFinite(open) ||
        !Number.isFinite(high) ||
        !Number.isFinite(low) ||
        !Number.isFinite(close)
      ) {
        return null;
      }
      return {
        time,
        open: roundPrice(open, decimals),
        high: roundPrice(high, decimals),
        low: roundPrice(low, decimals),
        close: roundPrice(close, decimals),
        volume: Math.max(1, Number((volume * 100).toFixed(2))),
      };
    })
    .filter((c): c is Candle => c !== null);
}

async function fetchBinanceCandles(
  symbol: string,
  interval: Interval,
  limit: number,
  decimals: number,
  marketType: 'spot' | 'futures' = 'spot'
): Promise<Candle[] | null> {
  const hosts =
    marketType === 'futures'
      ? ['https://fapi.binance.com']
      : ['https://data-api.binance.vision', 'https://api.binance.com'];
  const klinesPath = marketType === 'futures' ? '/fapi/v1/klines' : '/api/v3/klines';

  for (const host of hosts) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const firstLimit = Math.min(1000, limit);
      const url = `${host}${klinesPath}?symbol=${encodeURIComponent(
        symbol
      )}&interval=${encodeURIComponent(interval)}&limit=${firstLimit}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
      });
      clearTimeout(timer);
      if (!res.ok) continue;

      const raw = (await res.json()) as unknown[];
      if (!Array.isArray(raw) || raw.length < 30) continue;

      const byTime = new Map<number, Candle>();
      const firstBars = parseBinanceRows(raw, decimals);
      for (const c of firstBars) byTime.set(c.time, c);

      if (limit > 1000 && firstBars.length > 0) {
        const histKey = `bin:${marketType}:${symbol}:${interval}:${limit}`;
        const cachedHist = histCandleCache.get(histKey);
        if (cachedHist && cachedHist.expiresAt > Date.now() && cachedHist.candles.length > 0) {
          for (const c of cachedHist.candles) {
            if (!byTime.has(c.time)) byTime.set(c.time, c);
          }
        } else {
          let endTime = firstBars[0].time - 1;
          const olderBars: Candle[] = [];
          const pages = Math.min(10, Math.ceil(limit / 1000));
          for (let p = 1; p < pages && byTime.size < limit; p++) {
            const pCtrl = new AbortController();
            const pTimer = setTimeout(() => pCtrl.abort(), 6500);
            try {
              const pUrl = `${host}${klinesPath}?symbol=${encodeURIComponent(
                symbol
              )}&interval=${encodeURIComponent(interval)}&limit=1000&endTime=${endTime}`;
              const pRes = await fetch(pUrl, {
                signal: pCtrl.signal,
                headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
              });
              clearTimeout(pTimer);
              if (!pRes.ok) break;
              const pRaw = (await pRes.json()) as unknown[];
              if (!Array.isArray(pRaw) || pRaw.length === 0) break;
              const parsed = parseBinanceRows(pRaw, decimals);
              if (parsed.length === 0) break;
              for (const c of parsed) {
                if (!byTime.has(c.time)) {
                  byTime.set(c.time, c);
                  olderBars.push(c);
                }
              }
              endTime = parsed[0].time - 1;
            } catch {
              clearTimeout(pTimer);
              break;
            }
          }
          if (olderBars.length > 0) {
            histCandleCache.set(histKey, {
              expiresAt: Date.now() + 10 * 60_000,
              candles: olderBars,
            });
          }
        }
      }

      const merged = [...byTime.values()].sort((a, b) => a.time - b.time);
      if (merged.length >= 30) return merged.slice(-limit);
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

async function fetchKrakenCandles(
  pair: string,
  interval: Interval,
  limit: number,
  decimals: number
): Promise<Candle[] | null> {
  const kInterval = KRAKEN_INTERVAL[interval];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(
      `https://api.kraken.com/0/public/OHLC?pair=${encodeURIComponent(pair)}&interval=${kInterval}`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      error?: string[];
      result?: Record<string, unknown>;
    };
    if (json.error && json.error.length > 0) return null;
    const keys = Object.keys(json.result ?? {}).filter((k) => k !== 'last');
    if (keys.length === 0) return null;
    const raw = json.result![keys[0]];
    if (!Array.isArray(raw) || raw.length < 30) return null;

    const out: Candle[] = [];
    for (const row of raw) {
      if (!Array.isArray(row) || row.length < 7) continue;
      const timeSec = Number(row[0]);
      const open = Number(row[1]);
      const high = Number(row[2]);
      const low = Number(row[3]);
      const close = Number(row[4]);
      const volume = Number(row[6]);
      if (
        !Number.isFinite(timeSec) ||
        !Number.isFinite(open) ||
        !Number.isFinite(high) ||
        !Number.isFinite(low) ||
        !Number.isFinite(close)
      ) {
        continue;
      }
      const rangeActivity = Math.max(10, Math.round(((high - low) / Math.max(0.0001, close)) * 1_800_000));
      out.push({
        time: timeSec * 1000,
        open: roundPrice(open, decimals),
        high: roundPrice(high, decimals),
        low: roundPrice(low, decimals),
        close: roundPrice(close, decimals),
        volume: volume > 0 ? Math.max(1, Number(volume.toFixed(2))) : rangeActivity,
      });
    }
    return out.length >= 30 ? out.slice(-limit) : null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function resample1hTo4h(candles1h: Candle[], decimals: number): Candle[] {
  const buckets = new Map<number, Candle[]>();
  const fourHoursMs = 4 * 3_600_000;
  for (const c of candles1h) {
    const bucketTime = Math.floor(c.time / fourHoursMs) * fourHoursMs;
    const arr = buckets.get(bucketTime) ?? [];
    arr.push(c);
    buckets.set(bucketTime, arr);
  }
  const out: Candle[] = [];
  for (const [bucketTime, arr] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
    out.push({
      time: bucketTime,
      open: roundPrice(arr[0].open, decimals),
      high: roundPrice(Math.max(...arr.map((x) => x.high)), decimals),
      low: roundPrice(Math.min(...arr.map((x) => x.low)), decimals),
      close: roundPrice(arr[arr.length - 1].close, decimals),
      volume: Number(arr.reduce((s, x) => s + x.volume, 0).toFixed(2)),
    });
  }
  return out;
}

async function fetchYahooCandles(
  yahooSymbol: string,
  interval: Interval,
  limit: number,
  decimals: number
): Promise<Candle[] | null> {
  const yInterval =
    interval === '4h' ? '1h' : interval;
  const yRange =
    interval === '1m'
      ? '7d'
      : interval === '5m'
      ? '60d'
      : interval === '15m' || interval === '30m'
      ? '60d'
      : interval === '1h' || interval === '4h'
      ? '1y'
      : '2y';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      yahooSymbol
    )}?interval=${encodeURIComponent(yInterval)}&range=${encodeURIComponent(yRange)}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
    });
    clearTimeout(timer);
    if (!res.ok) return null;

    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              open?: Array<number | null>;
              high?: Array<number | null>;
              low?: Array<number | null>;
              close?: Array<number | null>;
              volume?: Array<number | null>;
            }>;
          };
        }>;
      };
    };

    const result = json.chart?.result?.[0];
    const ts = result?.timestamp;
    const quote = result?.indicators?.quote?.[0];
    if (!ts || !quote || ts.length < 30) return null;

    const parsed: Candle[] = [];
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i];
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i];
      if (
        !Number.isFinite(t) ||
        o == null ||
        h == null ||
        l == null ||
        c == null ||
        !Number.isFinite(o) ||
        !Number.isFinite(h) ||
        !Number.isFinite(l) ||
        !Number.isFinite(c)
      ) {
        continue;
      }
      // OTC spot Forex on Yahoo reports 0 volume — synthesize proportional tick activity from bar volatility
      const syntheticVol = Math.max(
        10,
        Math.round((((h - l) + Math.abs(c - o) * 0.6) / Math.max(0.0001, c)) * 2_500_000)
      );
      parsed.push({
        time: t * 1000,
        open: roundPrice(o, decimals),
        high: roundPrice(h, decimals),
        low: roundPrice(l, decimals),
        close: roundPrice(c, decimals),
        volume: v != null && Number.isFinite(v) && v > 0 ? Math.max(1, Number(v.toFixed(2))) : syntheticVol,
      });
    }

    const finalBars = interval === '4h' ? resample1hTo4h(parsed, decimals) : parsed;
    return finalBars.length >= 30 ? finalBars.slice(-limit) : null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function fetchCandlesForSymbol(
  symbol: ServerPairSymbol,
  interval: Interval,
  limit: number
): Promise<{ candles: Candle[] | null; provider: string }> {
  const cfg = PAIR_CONFIG[symbol];
  const d = cfg.decimals;

  // Primary: OANDA v20 live candles (when OANDA_API_KEY + OANDA_ACCOUNT_ID are configured)
  if (isOandaAvailableFor(symbol)) {
    const oandaBars = await fetchOandaCandles(symbol, interval, limit, d);
    if (oandaBars) return { candles: oandaBars, provider: 'OANDA' };
  }

  // Crypto (Top 10) — OKX -> Binance -> Yahoo 24/7 live spot feeds
  if (cfg.binanceSymbol || cfg.okxInstId) {
    if (cfg.okxInstId) {
      const okxBars = await fetchOkxCandles(interval, limit, cfg.okxInstId, d);
      if (okxBars) return { candles: okxBars, provider: `OKX ${cfg.label}` };
    }
    if (cfg.binanceSymbol) {
      const binBars = await fetchBinanceCandles(cfg.binanceSymbol, interval, limit, d, 'spot');
      if (binBars) return { candles: binBars, provider: `Binance ${cfg.label}` };
    }
    const ySym = YAHOO_SYMBOL_MAP[symbol];
    if (ySym) {
      const yBars = await fetchYahooCandles(ySym, interval, limit, d);
      if (yBars) return { candles: yBars, provider: `Yahoo ${ySym}` };
    }
    return { candles: null, provider: 'Fallback' };
  }

  // Precious & Industrial Metals
  if (symbol === 'XAUUSD') {
    let bars = await fetchOkxCandles(interval, limit, 'XAUT-USDT', d);
    if (bars) return { candles: bars, provider: 'XAUT' };
    bars = await fetchOkxCandles(interval, limit, 'XAU-USDT-SWAP', d);
    if (bars) return { candles: bars, provider: 'XAU-SWAP' };
    bars = await fetchBinanceCandles('PAXGUSDT', interval, limit, d, 'spot');
    if (bars) return { candles: bars, provider: 'PAXG' };
    bars = await fetchYahooCandles('GC=F', interval, limit, d);
    if (bars) return { candles: bars, provider: 'COMEX GC=F' };
    return { candles: null, provider: 'Fallback' };
  }

  if (symbol === 'XAGUSD') {
    let bars = await fetchOkxCandles(interval, limit, 'XAG-USDT-SWAP', d);
    if (bars) return { candles: bars, provider: 'OKX XAG' };
    bars = await fetchBinanceCandles('XAGUSDT', interval, limit, d, 'futures');
    if (bars) return { candles: bars, provider: 'Binance XAG' };
    bars = await fetchYahooCandles('SI=F', interval, limit, d);
    if (bars) return { candles: bars, provider: 'COMEX SI=F' };
    return { candles: null, provider: 'Fallback' };
  }

  if (symbol === 'XPTUSD') {
    let bars = await fetchOkxCandles(interval, limit, 'XPT-USDT-SWAP', d);
    if (bars) return { candles: bars, provider: 'OKX XPT' };
    bars = await fetchYahooCandles('PL=F', interval, limit, d);
    if (bars) return { candles: bars, provider: 'NYMEX PL=F' };
    return { candles: null, provider: 'Fallback' };
  }

  if (symbol === 'COPPER') {
    const bars = await fetchYahooCandles('HG=F', interval, limit, d);
    if (bars) return { candles: bars, provider: 'COMEX HG=F' };
    return { candles: null, provider: 'Fallback' };
  }

  // 3. Energy (Oil & Natural Gas)
  if (symbol === 'WTIUSD') {
    let bars = await fetchOkxCandles(interval, limit, 'CL-USDT-SWAP', d);
    if (bars) return { candles: bars, provider: 'OKX WTI' };
    bars = await fetchYahooCandles('CL=F', interval, limit, d);
    if (bars) return { candles: bars, provider: 'NYMEX CL=F' };
    return { candles: null, provider: 'Fallback' };
  }

  if (symbol === 'BRENTUSD') {
    const bars = await fetchYahooCandles('BZ=F', interval, limit, d);
    if (bars) return { candles: bars, provider: 'ICE BZ=F' };
    return { candles: null, provider: 'Fallback' };
  }

  if (symbol === 'NATGAS') {
    const bars = await fetchYahooCandles('NG=F', interval, limit, d);
    if (bars) return { candles: bars, provider: 'NYMEX NG=F' };
    return { candles: null, provider: 'Fallback' };
  }

  // 4. Major Forex Currencies
  if (symbol === 'EURUSD') {
    const krakenBars = await fetchKrakenCandles('EURUSD', interval, limit, d);
    if (krakenBars) {
      if (limit > krakenBars.length && interval === '1m') {
        const binanceOlder = await fetchBinanceCandles('EURUSDT', '1m', limit, d, 'spot');
        if (binanceOlder) {
          const earliestKraken = krakenBars[0].time;
          const olderPrefix = binanceOlder.filter((b) => b.time < earliestKraken);
          return {
            candles: [...olderPrefix, ...krakenBars].slice(-limit),
            provider: 'Kraken+Binance EUR',
          };
        }
      }
      return { candles: krakenBars, provider: 'Kraken EURUSD' };
    }
    const binanceBars = await fetchBinanceCandles('EURUSDT', interval, limit, d, 'spot');
    if (binanceBars) return { candles: binanceBars, provider: 'Binance EUR' };
    if (interval !== '1m') {
      const yahooBars = await fetchYahooCandles('EURUSD=X', interval, limit, d);
      if (yahooBars) return { candles: yahooBars, provider: 'Yahoo EURUSD' };
    }
    return { candles: null, provider: 'Fallback' };
  }

  if (symbol === 'GBPUSD') {
    if (interval === '1m') {
      const krakenBars = await fetchKrakenCandles('GBPUSD', '1m', limit, d);
      if (krakenBars) return { candles: krakenBars, provider: 'Kraken GBPUSD' };
    }
    let bars = await fetchYahooCandles('GBPUSD=X', interval, limit, d);
    if (bars) return { candles: bars, provider: 'Yahoo GBPUSD' };
    bars = await fetchKrakenCandles('GBPUSD', interval, limit, d);
    if (bars) return { candles: bars, provider: 'Kraken GBPUSD' };
    return { candles: null, provider: 'Fallback' };
  }

  if (symbol === 'USDJPY') {
    const bars = await fetchYahooCandles('JPY=X', interval, limit, d);
    if (bars) return { candles: bars, provider: 'Yahoo USDJPY' };
    return { candles: null, provider: 'Fallback' };
  }

  if (symbol === 'AUDUSD') {
    if (interval === '1m') {
      const [yahooBars, krakenBars] = await Promise.all([
        fetchYahooCandles('AUDUSD=X', '1m', limit, d),
        fetchKrakenCandles('AUDUSD', '1m', 720, d),
      ]);
      if (yahooBars && krakenBars) {
        const byTime = new Map<number, Candle>();
        for (const c of yahooBars) byTime.set(c.time, c);
        for (const c of krakenBars) byTime.set(c.time, c);
        return {
          candles: [...byTime.values()].sort((a, b) => a.time - b.time).slice(-limit),
          provider: 'Kraken+Yahoo AUD',
        };
      }
      if (krakenBars) return { candles: krakenBars, provider: 'Kraken AUDUSD' };
      if (yahooBars) return { candles: yahooBars, provider: 'Yahoo AUDUSD' };
      return { candles: null, provider: 'Fallback' };
    }
    let bars = await fetchYahooCandles('AUDUSD=X', interval, limit, d);
    if (bars) return { candles: bars, provider: 'Yahoo AUDUSD' };
    bars = await fetchKrakenCandles('AUDUSD', interval, limit, d);
    if (bars) return { candles: bars, provider: 'Kraken AUDUSD' };
    return { candles: null, provider: 'Fallback' };
  }

  if (symbol === 'USDCAD') {
    if (interval === '1m') {
      const [yahooBars, krakenBars] = await Promise.all([
        fetchYahooCandles('CAD=X', '1m', limit, d),
        fetchKrakenCandles('USDCAD', '1m', 720, d),
      ]);
      if (yahooBars && krakenBars) {
        const byTime = new Map<number, Candle>();
        for (const c of yahooBars) byTime.set(c.time, c);
        for (const c of krakenBars) byTime.set(c.time, c);
        return {
          candles: [...byTime.values()].sort((a, b) => a.time - b.time).slice(-limit),
          provider: 'Kraken+Yahoo CAD',
        };
      }
      if (krakenBars) return { candles: krakenBars, provider: 'Kraken USDCAD' };
      if (yahooBars) return { candles: yahooBars, provider: 'Yahoo USDCAD' };
      return { candles: null, provider: 'Fallback' };
    }
    let bars = await fetchYahooCandles('CAD=X', interval, limit, d);
    if (bars) return { candles: bars, provider: 'Yahoo USDCAD' };
    bars = await fetchKrakenCandles('USDCAD', interval, limit, d);
    if (bars) return { candles: bars, provider: 'Kraken USDCAD' };
    return { candles: null, provider: 'Fallback' };
  }

  // USDCHF
  if (interval === '1m') {
    const [yahooBars, krakenBars] = await Promise.all([
      fetchYahooCandles('CHF=X', '1m', limit, d),
      fetchKrakenCandles('USDCHF', '1m', 720, d),
    ]);
    if (yahooBars && krakenBars) {
      const byTime = new Map<number, Candle>();
      for (const c of yahooBars) byTime.set(c.time, c);
      for (const c of krakenBars) byTime.set(c.time, c);
      const merged = [...byTime.values()].sort((a, b) => a.time - b.time).slice(-limit);
      return { candles: merged, provider: 'Kraken+Yahoo CHF' };
    }
    if (krakenBars) return { candles: krakenBars, provider: 'Kraken USDCHF' };
    if (yahooBars) return { candles: yahooBars, provider: 'Yahoo CHF=X' };
    return { candles: null, provider: 'Fallback' };
  }

  let bars = await fetchYahooCandles('CHF=X', interval, limit, d);
  if (bars) return { candles: bars, provider: 'Yahoo CHF=X' };
  bars = await fetchKrakenCandles('USDCHF', interval, limit, d);
  if (bars) return { candles: bars, provider: 'Kraken USDCHF' };
  return { candles: null, provider: 'Fallback' };
}

// Re-anchors proxy candles by a quantized spot basis so historical bars stop drifting tick-by-tick
function alignCandlesToSpot(candles: Candle[], spot: SpotQuote | null, decimals: number): Candle[] {
  if (!spot || candles.length === 0) return candles;
  const last = candles[candles.length - 1];
  const rawBasis = spot.price - last.close;
  if (!Number.isFinite(rawBasis) || Math.abs(rawBasis) > spot.price * 0.05) {
    return candles;
  }

  // Quantize basis offset to a coarse step (~$1 on Gold, ~0.05% scale) to eliminate micro-tick rewriting of past candles
  const coarseStep =
    decimals <= 2
      ? Math.max(0.5, Math.pow(10, -Math.max(0, decimals - 2))) // 1.00 on 2-dec XAUUSD
      : Math.max(Math.pow(10, -(decimals - 1)), spot.price * 0.0005);
  const basisOffset =
    Math.abs(rawBasis) < coarseStep * 0.5
      ? 0
      : roundPrice(Math.round(rawBasis / coarseStep) * coarseStep, decimals);

  return candles.map((c, idx) => {
    const o = basisOffset === 0 ? c.open : roundPrice(c.open + basisOffset, decimals);
    const h = basisOffset === 0 ? c.high : roundPrice(c.high + basisOffset, decimals);
    const l = basisOffset === 0 ? c.low : roundPrice(c.low + basisOffset, decimals);
    const cl =
      idx === candles.length - 1
        ? spot.price
        : basisOffset === 0
        ? c.close
        : roundPrice(c.close + basisOffset, decimals);
    return {
      ...c,
      open: o,
      high: Math.max(h, o, cl),
      low: Math.min(l, o, cl),
      close: cl,
    };
  });
}

function generateFallbackPairCandles(
  symbol: ServerPairSymbol,
  interval: Interval,
  limit: number,
  anchorPrice: number
): Candle[] {
  const cfg = PAIR_CONFIG[symbol];
  const step = INTERVAL_MS[interval];
  const now = Math.floor(Date.now() / step) * step;
  const startTime = now - (limit - 1) * step;

  let seed = 268451 + (step % 9973) + symbol.charCodeAt(0) * 131;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const baseStepPct =
    interval === '1m' ? 0.00032 :
    interval === '5m' ? 0.0006 :
    interval === '15m' ? 0.00095 :
    interval === '30m' ? 0.0013 :
    interval === '1h' ? 0.0019 :
    interval === '4h' ? 0.0034 : 0.006;

  const volScale = anchorPrice * baseStepPct;
  let price = anchorPrice;
  const candles: Candle[] = [];
  let regimeBias = 0.2;
  let regimeRemaining = 40;

  for (let i = 0; i < limit; i++) {
    if (regimeRemaining <= 0) {
      const r = rand();
      regimeBias = r < 0.45 ? 0.26 + rand() * 0.14 : r < 0.85 ? -(0.24 + rand() * 0.14) : 0.02;
      regimeRemaining = 24 + Math.floor(rand() * 24);
    }
    regimeRemaining--;

    const time = startTime + i * step;
    const open = price;
    const delta = (regimeBias + Math.sin(i * 0.34) * 0.2 + (rand() - 0.5) * 1.4) * volScale * 0.52;
    const close = roundPrice(open + delta, cfg.decimals);
    const high = roundPrice(Math.max(open, close) + rand() * volScale * 0.45, cfg.decimals);
    const low = roundPrice(Math.min(open, close) - rand() * volScale * 0.45, cfg.decimals);
    const volume = Number((500 + rand() * 1100).toFixed(2));
    candles.push({ time, open, high, low, close, volume });
    price = close;
  }

  return candles;
}

function summarizeMarket(symbol: ServerPairSymbol, candles: Candle[], spot: SpotQuote | null) {
  const cfg = PAIR_CONFIG[symbol];
  const d = cfg.decimals;
  const last = candles[candles.length - 1];
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const dayStartMs = dayStart.getTime();
  const refIdx = Math.max(
    0,
    candles.findIndex((c) => c.time >= dayStartMs)
  );
  const lookbackIdx = refIdx > 0 ? refIdx : Math.max(0, candles.length - 96);
  const ref = candles[lookbackIdx];

  let high24h = -Infinity;
  let low24h = Infinity;
  for (let i = lookbackIdx; i < candles.length; i++) {
    if (candles[i].high > high24h) high24h = candles[i].high;
    if (candles[i].low < low24h) low24h = candles[i].low;
  }

  const livePrice = spot ? spot.price : last.close;
  const halfSpread = cfg.defaultSpread / 2;
  const bid = spot ? spot.bid : roundPrice(livePrice - halfSpread, d);
  const ask = spot ? spot.ask : roundPrice(livePrice + halfSpread, d);
  const spread = spot ? spot.spread : cfg.defaultSpread;
  const change = roundPrice(livePrice - ref.open, d);
  const changePct = ref.open > 0 ? Number(((change / ref.open) * 100).toFixed(2)) : 0;

  return {
    price: livePrice,
    bid,
    ask,
    spread,
    change,
    changePct,
    high24h: roundPrice(Math.max(high24h, livePrice), d),
    low24h: roundPrice(Math.min(low24h, livePrice), d),
    updatedAt: spot ? spot.ts : Date.now(),
  };
}

async function fetchBinanceBookSpot(
  binanceSymbol: string,
  symbol: ServerPairSymbol,
  label: string
): Promise<SpotQuote | null> {
  const cfg = PAIR_CONFIG[symbol];
  const d = cfg.decimals;
  const minSpread = Math.pow(10, -d);
  for (const host of ['https://data-api.binance.vision', 'https://api.binance.com']) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2800);
    try {
      const res = await fetch(
        `${host}/api/v3/ticker/bookTicker?symbol=${encodeURIComponent(binanceSymbol)}`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (!res.ok) continue;
      const row = (await res.json()) as { bidPrice?: string; askPrice?: string };
      const bidN = Number(row.bidPrice);
      const askN = Number(row.askPrice);
      if (!Number.isFinite(bidN) || !Number.isFinite(askN)) continue;
      const bid = roundPrice(bidN, d);
      const ask = roundPrice(askN, d);
      const quote: SpotQuote = {
        symbol,
        bid,
        ask,
        price: roundPrice((bid + ask) / 2, d),
        spread: roundPrice(Math.max(minSpread, ask - bid), d),
        ts: Date.now(),
        source: label,
        isLive: true,
      };
      latestSpotCache.set(symbol, { expiresAt: Date.now() + 850, quote });
      return quote;
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

async function fetchOkxSpot(
  instId: string,
  symbol: ServerPairSymbol,
  label: string
): Promise<SpotQuote | null> {
  const cfg = PAIR_CONFIG[symbol];
  const d = cfg.decimals;
  const minSpread = Math.pow(10, -d);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2800);
  try {
    const res = await fetch(
      `https://www.okx.com/api/v5/market/ticker?instId=${encodeURIComponent(instId)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: Array<{ bidPx?: string; askPx?: string; last?: string; ts?: string }>;
    };
    const row = json.data?.[0];
    if (!row || !Number.isFinite(Number(row.last))) return null;
    const bid = roundPrice(Number(row.bidPx || row.last), d);
    const ask = roundPrice(Number(row.askPx || row.last), d);
    const price = roundPrice(Number(row.last), d);
    const quote: SpotQuote = {
      symbol,
      bid,
      ask,
      price,
      spread: roundPrice(Math.max(minSpread, ask - bid), d),
      ts: Number(row.ts) || Date.now(),
      source: label,
      isLive: true,
    };
    latestSpotCache.set(symbol, { expiresAt: Date.now() + 850, quote });
    return quote;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function fetchYahooSpot(
  yahooSym: string,
  symbol: ServerPairSymbol
): Promise<SpotQuote | null> {
  const cfg = PAIR_CONFIG[symbol];
  const d = cfg.decimals;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3200);
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSym)}?interval=1m&range=1d`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0' },
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: { regularMarketPrice?: number; regularMarketTime?: number };
        }>;
      };
    };
    const meta = json.chart?.result?.[0]?.meta;
    const rawPrice = meta?.regularMarketPrice;
    if (rawPrice == null || !Number.isFinite(rawPrice)) return null;
    const price = roundPrice(rawPrice, d);
    const halfSpread = cfg.defaultSpread / 2;
    const quote: SpotQuote = {
      symbol,
      bid: roundPrice(price - halfSpread, d),
      ask: roundPrice(price + halfSpread, d),
      price,
      spread: cfg.defaultSpread,
      ts: meta?.regularMarketTime ? meta.regularMarketTime * 1000 : Date.now(),
      source: `Live Spot (${yahooSym})`,
      isLive: true,
    };
    latestSpotCache.set(symbol, { expiresAt: Date.now() + 1800, quote });
    return quote;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function fetchLatestTick(symbol: ServerPairSymbol): Promise<SpotQuote> {
  const cached = latestSpotCache.get(symbol);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.quote;
  }

  // Primary: OANDA v20 live bid/ask pricing (when OANDA_API_KEY + OANDA_ACCOUNT_ID are configured)
  if (isOandaAvailableFor(symbol)) {
    const oandaSpot = await fetchOandaSpot(symbol);
    if (oandaSpot) return oandaSpot;
  }

  const sq = await fetchSwissquoteSpot(symbol);
  if (sq) return sq;

  const cfg = PAIR_CONFIG[symbol];
  const d = cfg.decimals;
  const minSpread = Math.pow(10, -d);

  // Crypto (Top 10) real-time 24/7 spot ticks
  if (cfg.binanceSymbol || cfg.okxInstId) {
    if (cfg.binanceSymbol) {
      const q = await fetchBinanceBookSpot(cfg.binanceSymbol, symbol, `Binance ${cfg.label}`);
      if (q) return q;
    }
    if (cfg.okxInstId) {
      const q = await fetchOkxSpot(cfg.okxInstId, symbol, `OKX ${cfg.label}`);
      if (q) return q;
    }
  }

  // Metals & WTI OKX perpetual spot ticks
  if (symbol === 'XAUUSD') {
    const q = await fetchOkxSpot('XAUT-USDT', symbol, 'Live Spot (OKX XAUT)');
    if (q) return q;
  } else if (symbol === 'XAGUSD') {
    const q = await fetchOkxSpot('XAG-USDT-SWAP', symbol, 'Live Spot (OKX XAG)');
    if (q) return q;
  } else if (symbol === 'XPTUSD') {
    const q = await fetchOkxSpot('XPT-USDT-SWAP', symbol, 'Live Spot (OKX XPT)');
    if (q) return q;
  } else if (symbol === 'WTIUSD') {
    const q = await fetchOkxSpot('CL-USDT-SWAP', symbol, 'Live Spot (OKX WTI)');
    if (q) return q;
  } else if (symbol === 'EURUSD') {
    const q = await fetchBinanceBookSpot('EURUSDT', symbol, 'Live Spot (Binance EUR/USD)');
    if (q) return q;
  } else if (symbol === 'USDCHF') {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch('https://api.kraken.com/0/public/Ticker?pair=USDCHF', {
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as {
          result?: { USDCHF?: { b?: string[]; a?: string[]; c?: string[] } };
        };
        const t = json.result?.USDCHF;
        const bidN = Number(t?.b?.[0] ?? t?.c?.[0]);
        const askN = Number(t?.a?.[0] ?? t?.c?.[0]);
        if (Number.isFinite(bidN) && Number.isFinite(askN)) {
          const bid = roundPrice(bidN, d);
          const ask = roundPrice(askN, d);
          const quote: SpotQuote = {
            symbol,
            bid,
            ask,
            price: roundPrice((bid + ask) / 2, d),
            spread: roundPrice(Math.max(minSpread, ask - bid), d),
            ts: Date.now(),
            source: 'Live Spot (Kraken USD/CHF)',
            isLive: true,
          };
          latestSpotCache.set(symbol, { expiresAt: Date.now() + 900, quote });
          return quote;
        }
      }
    } catch {
      clearTimeout(timer);
    }
  }

  // Yahoo live quote fallback for Copper, Brent, NatGas, and FX fallback
  const ySym = YAHOO_SYMBOL_MAP[symbol];
  if (ySym) {
    const ySpot = await fetchYahooSpot(ySym, symbol);
    if (ySpot) return ySpot;
  }

  return {
    symbol,
    bid: roundPrice(cfg.defaultPrice - cfg.defaultSpread / 2, d),
    ask: roundPrice(cfg.defaultPrice + cfg.defaultSpread / 2, d),
    price: cfg.defaultPrice,
    spread: cfg.defaultSpread,
    ts: Date.now(),
    source: 'Offline Fallback',
    isLive: false,
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  // Auth Endpoints (Server-Side Credential Verification + Persistent HttpOnly Admin Cookie)
  app.post('/api/auth/login', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkLoginRateLimit(ip)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }

    const body = req.body as { loginId?: unknown; password?: unknown } | undefined;
    const loginId = typeof body?.loginId === 'string' ? body.loginId.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    const verified = verifyCredentials(loginId, password);
    if (!verified) {
      res.status(401).json({ error: 'Invalid Login ID or Password.' });
      return;
    }

    clearLoginRateLimit(ip);
    const { token, expiresAt } = issueSessionToken(loginId, verified.role);
    if (verified.role === 'admin') {
      setAdminSessionCookie(res, token);
    } else {
      clearAdminSessionCookie(res);
    }
    res.json({
      token,
      expiresAt,
      user: { loginId, role: verified.role },
    });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = (req as AuthedRequest).authSession!;
    // Rolling renewal keeps Admin sessions active until explicit Logout
    const renewed =
      auth.role === 'admin'
        ? renewSessionToken(auth.sessionId, auth.loginId, 'admin')
        : null;
    if (renewed) {
      setAdminSessionCookie(res, renewed.token);
    }
    res.json({
      authenticated: true,
      token: renewed?.token,
      expiresAt: renewed?.expiresAt,
      user: { loginId: auth.loginId, role: auth.role },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const bearerVerified = parseAndVerifyBearer(req.headers.authorization);
    const cookieVerified = parseAndVerifyAdminCookie(req);
    if (!bearerVerified && cookieVerified && !isSameOriginOrCustomHeader(req)) {
      res.status(403).json({ error: 'Cross-origin logout blocked.' });
      return;
    }
    if (bearerVerified) {
      revokedSessions.set(bearerVerified.sessionId, bearerVerified.session.expiresAt);
      activeSessions.delete(bearerVerified.sessionId);
    }
    if (cookieVerified) {
      revokedSessions.set(cookieVerified.sessionId, cookieVerified.session.expiresAt);
      activeSessions.delete(cookieVerified.sessionId);
    }
    clearAdminSessionCookie(res);
    res.json({ ok: true });
  });

  // Live Active Sessions Presence (Admin + Viewer IDs — never exposes tokens or raw IPs)
  app.post('/api/auth/heartbeat', requireAuth, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = (req as AuthedRequest).authSession!;
    const body = req.body as { timezone?: unknown; deviceHint?: unknown } | undefined;
    touchActiveSession(req, auth.sessionId, auth.loginId, auth.role, body);
    pruneActiveSessions();
    res.json({ ok: true, count: activeSessions.size });
  });

  app.get('/api/auth/sessions', requireAuth, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = (req as AuthedRequest).authSession!;
    pruneActiveSessions();
    const list = Array.from(activeSessions.values())
      .sort((a, b) => {
        if (a.sessionId === auth.sessionId) return -1;
        if (b.sessionId === auth.sessionId) return 1;
        return b.lastSeenAt - a.lastSeenAt;
      })
      .map((s) => ({
        id: s.publicKey,
        loginId: s.loginId,
        role: s.role,
        deviceType: s.deviceType,
        deviceLabel: s.deviceLabel,
        os: s.os,
        browser: s.browser,
        location: s.location,
        startedAt: s.startedAt,
        lastSeenAt: s.lastSeenAt,
        isCurrent: s.sessionId === auth.sessionId,
      }));
    res.json({ count: list.length, sessions: list });
  });

  // Shared Server-Side Terminal Settings & Locked Outcomes (Admin writes, all authenticated roles read)
  interface SharedTerminalConfig {
    signalEngineMode: 'ark' | 'amb_zona' | 'ambi';
    engineEnabled?: { ark: boolean; amb_zona: boolean; ambi: boolean };
    emaExitMinBars: 0 | 3 | 5;
    manualRisk: { enabled: boolean; slUsd: number; tp1Usd: number; fullTpUsd: number; tp2Usd: number };
    ambZonaConfig?: Record<string, unknown>;
    ambZonaConfigVersion?: number;
    ambiConfig?: Record<string, unknown>;
    ambiConfigVersion?: number;
    coreConfig?: Record<string, unknown>;
    luxConfig?: Record<string, unknown>;
    updatedAt: number;
  }

  interface SharedLockedOutcome {
    outcome: 'WIN_TP2' | 'WIN_TP1' | 'LOSS';
    exitReasonType?: 'TP2' | 'TP1' | 'SL' | 'EMA_EXIT' | 'RSI_EXIT' | 'BE_EXIT' | 'MANUAL_CLOSE';
    exitPrice: number;
    exitTime: number;
    pnlPoints: number;
    outcomeReason: string;
    trailingSl?: number;
    trailStage?: number;
    trailLabel?: string;
    rulesVer?: string;
    cfgSig?: string;
  }
  const ARK_GOLD_RULES_VER = 'ark_manual_v1';

  const SHARED_TERMINAL_CONFIG_FILE = path.join(process.cwd(), '.cache', 'shared_terminal_config.json');

  function loadSharedTerminalConfigFromDisk(): SharedTerminalConfig | null {
    try {
      if (!fs.existsSync(SHARED_TERMINAL_CONFIG_FILE)) return null;
      const raw = JSON.parse(fs.readFileSync(SHARED_TERMINAL_CONFIG_FILE, 'utf8')) as SharedTerminalConfig;
      if (!raw || typeof raw !== 'object' || !raw.manualRisk) return null;
      return raw;
    } catch {
      return null;
    }
  }

  function saveSharedTerminalConfigToDisk(cfg: SharedTerminalConfig): void {
    try {
      const dir = path.dirname(SHARED_TERMINAL_CONFIG_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const tmpPath = `${SHARED_TERMINAL_CONFIG_FILE}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(cfg), 'utf8');
      fs.renameSync(tmpPath, SHARED_TERMINAL_CONFIG_FILE);
    } catch {
      // ignore disk persistence error
    }
  }

  let sharedTerminalConfig: SharedTerminalConfig | null = loadSharedTerminalConfigFromDisk();
  const sharedLockedOutcomes = new Map<string, SharedLockedOutcome>();

  const ALLOWED_LOCKED_OUTCOMES = new Set(['WIN_TP2', 'WIN_TP1', 'LOSS']);
  const ALLOWED_EXIT_REASONS = new Set(['TP2', 'TP1', 'SL', 'EMA_EXIT', 'RSI_EXIT', 'BE_EXIT', 'MANUAL_CLOSE']);

  app.get('/api/terminal/config', requireAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, config: sharedTerminalConfig });
  });

  app.post('/api/terminal/config', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid config payload.' });
      return;
    }
    const mode: 'ark' | 'amb_zona' | 'ambi' =
      body.signalEngineMode === 'ark'
        ? 'ark'
        : body.signalEngineMode === 'ambi'
        ? 'ambi'
        : 'amb_zona';
    const rawEma = Number(body.emaExitMinBars);
    const emaExitMinBars: 0 | 3 | 5 = rawEma === 0 ? 0 : rawEma === 5 ? 5 : 3;
    const rawRisk = (body.manualRisk && typeof body.manualRisk === 'object'
      ? body.manualRisk
      : {}) as Record<string, unknown>;
    const rawFullTp = Number(rawRisk.fullTpUsd ?? rawRisk.tp2Usd);
    const fullTpUsd = Number.isFinite(rawFullTp)
      ? Math.max(0.1, Math.min(100000, Math.round(rawFullTp * 100) / 100))
      : 10;
    const slUsd = Number.isFinite(Number(rawRisk.slUsd))
      ? Math.max(0.1, Math.min(50000, Math.round(Number(rawRisk.slUsd) * 100) / 100))
      : 4;
    const tp1Usd = Number.isFinite(Number(rawRisk.tp1Usd))
      ? Math.max(0.1, Math.min(50000, Math.round(Number(rawRisk.tp1Usd) * 100) / 100))
      : 7;
    const safeFullTpUsd = Math.max(tp1Usd, fullTpUsd);
    const manualRisk = {
      enabled: Boolean(rawRisk.enabled),
      slUsd,
      tp1Usd,
      fullTpUsd: safeFullTpUsd,
      tp2Usd: safeFullTpUsd,
    };

    const pickPlainObj = (v: unknown) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? (JSON.parse(JSON.stringify(v)) as Record<string, unknown>)
        : undefined;

    const rawEngineEnabled =
      body.engineEnabled && typeof body.engineEnabled === 'object'
        ? (body.engineEnabled as Record<string, unknown>)
        : null;
    const engineEnabled = rawEngineEnabled
      ? {
          ark: Boolean(rawEngineEnabled.ark),
          amb_zona: Boolean(rawEngineEnabled.amb_zona),
          ambi: Boolean(rawEngineEnabled.ambi),
        }
      : sharedTerminalConfig?.engineEnabled;

    const incomingUpdatedAt = Number(body.updatedAt);
    const validIncomingAt =
      Number.isFinite(incomingUpdatedAt) && incomingUpdatedAt > 1_700_000_000_000
        ? Math.min(Date.now() + 60_000, Math.round(incomingUpdatedAt))
        : Date.now();
    const isForcedSave = Boolean(body.force);

    // Protect newer saved settings against slow out-of-order retries
    if (
      sharedTerminalConfig &&
      !isForcedSave &&
      validIncomingAt < sharedTerminalConfig.updatedAt
    ) {
      res.json({
        ok: true,
        config: sharedTerminalConfig,
        ignoredStale: true,
        outcomesCleared: false,
      });
      return;
    }

    const updatedAt = sharedTerminalConfig
      ? Math.max(validIncomingAt, sharedTerminalConfig.updatedAt)
      : validIncomingAt;

    const coreConfigShape = (cfg: SharedTerminalConfig | null) =>
      cfg
        ? JSON.stringify({
            emaExitMinBars: cfg.emaExitMinBars,
            manualRisk: cfg.manualRisk,
            ambZonaConfig: cfg.ambZonaConfig,
            ambZonaConfigVersion: cfg.ambZonaConfigVersion,
            ambiConfig: cfg.ambiConfig,
            ambiConfigVersion: cfg.ambiConfigVersion,
            coreConfig: cfg.coreConfig,
            luxConfig: cfg.luxConfig,
          })
        : '';

    const prevSig = coreConfigShape(sharedTerminalConfig);

    sharedTerminalConfig = {
      signalEngineMode: mode,
      engineEnabled,
      emaExitMinBars,
      manualRisk,
      ambZonaConfig: pickPlainObj(body.ambZonaConfig),
      ambZonaConfigVersion:
        typeof body.ambZonaConfigVersion === 'number' && Number.isFinite(body.ambZonaConfigVersion)
          ? Math.trunc(body.ambZonaConfigVersion)
          : undefined,
      ambiConfig: pickPlainObj(body.ambiConfig),
      ambiConfigVersion:
        typeof body.ambiConfigVersion === 'number' && Number.isFinite(body.ambiConfigVersion)
          ? Math.trunc(body.ambiConfigVersion)
          : undefined,
      coreConfig: pickPlainObj(body.coreConfig),
      luxConfig: pickPlainObj(body.luxConfig),
      updatedAt,
    };

    const nextSig = coreConfigShape(sharedTerminalConfig);
    let outcomesCleared = false;
    if (prevSig && prevSig !== nextSig && sharedLockedOutcomes.size > 0) {
      sharedLockedOutcomes.clear();
      outcomesCleared = true;
    }

    saveSharedTerminalConfigToDisk(sharedTerminalConfig);
    res.json({ ok: true, config: sharedTerminalConfig, outcomesCleared });
  });

  app.get('/api/terminal/outcomes', requireAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const entries: Record<string, SharedLockedOutcome> = {};
    for (const [k, v] of sharedLockedOutcomes.entries()) {
      if (k.startsWith('ark:XAUUSD:') && v.rulesVer !== ARK_GOLD_RULES_VER) continue;
      entries[k] = v;
    }
    res.json({ ok: true, outcomes: entries });
  });

  app.post('/api/terminal/outcomes', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as { outcomes?: Record<string, unknown> } | undefined;
    if (!body || !body.outcomes || typeof body.outcomes !== 'object' || Array.isArray(body.outcomes)) {
      res.status(400).json({ error: 'Invalid outcomes payload.' });
      return;
    }
    let updated = 0;
    for (const [rawKey, rawVal] of Object.entries(body.outcomes)) {
      if (updated >= 100) break;
      const key = rawKey.trim().slice(0, 140);
      if (!key || !rawVal || typeof rawVal !== 'object') continue;
      const v = rawVal as Record<string, unknown>;
      const outcomeStr = String(v.outcome ?? '');
      if (!ALLOWED_LOCKED_OUTCOMES.has(outcomeStr)) continue;
      const exitPrice = Number(v.exitPrice);
      const exitTime = Number(v.exitTime);
      const pnlPoints = Number(v.pnlPoints);
      if (!Number.isFinite(exitPrice) || !Number.isFinite(exitTime) || !Number.isFinite(pnlPoints)) {
        continue;
      }
      const incomingRulesVer = typeof v.rulesVer === 'string' ? v.rulesVer.slice(0, 24) : undefined;
      const incomingCfgSig = typeof v.cfgSig === 'string' ? v.cfgSig.slice(0, 48) : undefined;
      if (key.startsWith('ark:XAUUSD:') && incomingRulesVer !== ARK_GOLD_RULES_VER) {
        continue;
      }
      const existing = sharedLockedOutcomes.get(key);
      const sameConfig = Boolean(
        existing &&
          existing.cfgSig &&
          incomingCfgSig &&
          existing.cfgSig === incomingCfgSig
      );
      if (sameConfig && existing?.outcome === 'WIN_TP2') continue;
      const reasonStr = String(v.exitReasonType ?? '');
      const rec: SharedLockedOutcome = {
        outcome: outcomeStr as SharedLockedOutcome['outcome'],
        exitReasonType: ALLOWED_EXIT_REASONS.has(reasonStr)
          ? (reasonStr as SharedLockedOutcome['exitReasonType'])
          : undefined,
        exitPrice,
        exitTime,
        pnlPoints,
        outcomeReason: String(v.outcomeReason ?? '').slice(0, 220),
        trailingSl: Number.isFinite(Number(v.trailingSl)) ? Number(v.trailingSl) : undefined,
        trailStage: Number.isFinite(Number(v.trailStage)) ? Number(v.trailStage) : undefined,
        trailLabel: typeof v.trailLabel === 'string' ? v.trailLabel.slice(0, 64) : undefined,
        rulesVer: key.startsWith('ark:XAUUSD:') ? ARK_GOLD_RULES_VER : incomingRulesVer,
        cfgSig: incomingCfgSig,
      };
      sharedLockedOutcomes.set(key, rec);
      updated++;
    }
    if (sharedLockedOutcomes.size > 400) {
      const keys = [...sharedLockedOutcomes.keys()];
      for (const oldKey of keys.slice(0, keys.length - 400)) {
        sharedLockedOutcomes.delete(oldKey);
      }
    }
    res.json({ ok: true, updated });
  });

  // Permanent Printed Signals Ledger (never deletes a printed SL/TP/active trade across feed switches or refreshes)
  const PRINTED_SIGNALS_FILE = path.join(process.cwd(), '.cache', 'printed_signals_ledger.json');
  const ALLOWED_PRINTED_ENGINES = new Set(['ark', 'amb_zona', 'ambi']);
  const ALLOWED_PRINTED_SIDES = new Set(['BUY', 'SELL']);
  const ALLOWED_PRINTED_OUTCOMES = new Set(['ACTIVE', 'WIN_TP1', 'WIN_TP2', 'WIN_TP3', 'LOSS']);

  interface ServerPrintedSignalRecord {
    key: string;
    engineMode: 'ark' | 'amb_zona' | 'ambi';
    pair: string;
    timeframe: string;
    printedAt: number;
    cfgSig?: string;
    signal: Record<string, unknown>;
  }

  function loadPrintedSignalsFromDisk(): Map<string, ServerPrintedSignalRecord> {
    const map = new Map<string, ServerPrintedSignalRecord>();
    try {
      if (!fs.existsSync(PRINTED_SIGNALS_FILE)) return map;
      const raw = JSON.parse(fs.readFileSync(PRINTED_SIGNALS_FILE, 'utf8')) as Record<string, ServerPrintedSignalRecord>;
      if (!raw || typeof raw !== 'object') return map;
      const cutoff = Date.now() - 35 * 86_400_000;
      for (const [k, rec] of Object.entries(raw)) {
        if (!rec || typeof rec !== 'object' || !rec.signal || typeof rec.signal !== 'object') continue;
        const rawT = Number(rec.signal.time);
        const tMs = rawT < 1e12 ? rawT * 1000 : rawT;
        if (Number.isFinite(tMs) && tMs >= cutoff) {
          map.set(k, rec);
        }
      }
    } catch {
      // ignore corrupt ledger file
    }
    return map;
  }

  let printedSignalsSaveTimer: ReturnType<typeof setTimeout> | null = null;
  function scheduleSavePrintedSignalsToDisk(): void {
    if (printedSignalsSaveTimer) return;
    printedSignalsSaveTimer = setTimeout(() => {
      printedSignalsSaveTimer = null;
      try {
        const dir = path.dirname(PRINTED_SIGNALS_FILE);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const obj: Record<string, ServerPrintedSignalRecord> = {};
        for (const [k, v] of sharedPrintedSignals.entries()) {
          obj[k] = v;
        }
        const tmpPath = `${PRINTED_SIGNALS_FILE}.tmp`;
        fs.writeFileSync(tmpPath, JSON.stringify(obj), 'utf8');
        fs.renameSync(tmpPath, PRINTED_SIGNALS_FILE);
      } catch {
        // ignore disk persistence error
      }
    }, 350);
  }

  const sharedPrintedSignals = loadPrintedSignalsFromDisk();

  app.get('/api/terminal/printed-signals', requireAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cutoff = Date.now() - 35 * 86_400_000;
    const records: Record<string, ServerPrintedSignalRecord> = {};
    for (const [k, rec] of sharedPrintedSignals.entries()) {
      const rawT = Number(rec.signal.time);
      const tMs = rawT < 1e12 ? rawT * 1000 : rawT;
      if (Number.isFinite(tMs) && tMs >= cutoff) {
        records[k] = rec;
      }
    }
    res.json({ ok: true, records });
  });

  app.post('/api/terminal/printed-signals', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as { records?: Record<string, unknown> } | undefined;
    if (!body || !body.records || typeof body.records !== 'object' || Array.isArray(body.records)) {
      res.status(400).json({ error: 'Invalid printed signals payload.' });
      return;
    }
    const cutoff = Date.now() - 35 * 86_400_000;
    let updated = 0;
    for (const [rawKey, rawVal] of Object.entries(body.records)) {
      if (updated >= 300) break;
      const key = rawKey.trim().slice(0, 160);
      if (!key || !rawVal || typeof rawVal !== 'object') continue;
      const v = rawVal as Record<string, unknown>;
      const engineMode = String(v.engineMode ?? '');
      const pair = String(v.pair ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
      const timeframe = String(v.timeframe ?? '').slice(0, 8);
      if (!ALLOWED_PRINTED_ENGINES.has(engineMode) || !pair || !ALLOWED_INTERVALS.has(timeframe as Interval)) {
        continue;
      }
      const sigRaw = v.signal;
      if (!sigRaw || typeof sigRaw !== 'object' || Array.isArray(sigRaw)) continue;
      const sig = sigRaw as Record<string, unknown>;
      const side = String(sig.side ?? '');
      const outcome = String(sig.outcome ?? '');
      const rawT = Number(sig.time);
      const tMs = Number.isFinite(rawT) ? (rawT < 1e12 ? Math.round(rawT * 1000) : Math.round(rawT)) : 0;
      const entry = Number(sig.entry);
      const stopLoss = Number(sig.stopLoss);
      const tp1 = Number(sig.tp1);
      const tp2 = Number(sig.tp2);
      if (
        !ALLOWED_PRINTED_SIDES.has(side) ||
        !ALLOWED_PRINTED_OUTCOMES.has(outcome) ||
        tMs < cutoff ||
        !Number.isFinite(entry) ||
        !Number.isFinite(stopLoss) ||
        !Number.isFinite(tp1) ||
        !Number.isFinite(tp2)
      ) {
        continue;
      }
      const cleanSignal: Record<string, unknown> = {
        ...sig,
        time: tMs,
        entry,
        stopLoss,
        tp1,
        tp2,
        entryReason: String(sig.entryReason ?? '').slice(0, 260),
        outcomeReason: String(sig.outcomeReason ?? '').slice(0, 260),
      };
      delete cleanSignal.analysis;

      const cfgSig = typeof v.cfgSig === 'string' ? v.cfgSig.slice(0, 48) : undefined;
      const incomingPrintedAt = Number.isFinite(Number(v.printedAt)) ? Number(v.printedAt) : Date.now();
      const existing = sharedPrintedSignals.get(key);
      if (existing) {
        const sameCfg = Boolean(existing.cfgSig && cfgSig && existing.cfgSig === cfgSig);
        const existingClosed = String(existing.signal.outcome ?? '') !== 'ACTIVE';
        const incomingClosed = outcome !== 'ACTIVE';
        // Never downgrade a closed printed trade back to ACTIVE under same config
        if (sameCfg && existingClosed && !incomingClosed) continue;
        if (sameCfg && existing.signal.outcome === 'WIN_TP2' && outcome !== 'WIN_TP2') continue;
        if (
          sameCfg &&
          existing.signal.outcome === outcome &&
          existing.signal.exitPrice === cleanSignal.exitPrice &&
          existing.signal.exitReasonType === cleanSignal.exitReasonType &&
          existing.signal.pnlPoints === cleanSignal.pnlPoints &&
          existing.signal.entry === cleanSignal.entry &&
          existing.signal.stopLoss === cleanSignal.stopLoss &&
          existing.signal.tp1 === cleanSignal.tp1 &&
          existing.signal.tp2 === cleanSignal.tp2
        ) {
          continue;
        }
        sharedPrintedSignals.set(key, {
          key,
          engineMode: engineMode as ServerPrintedSignalRecord['engineMode'],
          pair,
          timeframe,
          printedAt: Math.min(existing.printedAt || incomingPrintedAt, incomingPrintedAt),
          cfgSig,
          signal: cleanSignal,
        });
      } else {
        sharedPrintedSignals.set(key, {
          key,
          engineMode: engineMode as ServerPrintedSignalRecord['engineMode'],
          pair,
          timeframe,
          printedAt: incomingPrintedAt,
          cfgSig,
          signal: cleanSignal,
        });
      }
      updated++;
    }

    if (sharedPrintedSignals.size > 1500) {
      const sorted = [...sharedPrintedSignals.entries()].sort((a, b) => {
        const ta = Number(a[1].signal.time) || 0;
        const tb = Number(b[1].signal.time) || 0;
        return tb - ta;
      });
      sharedPrintedSignals.clear();
      for (const [k, v] of sorted.slice(0, 1500)) {
        sharedPrintedSignals.set(k, v);
      }
    }

    if (updated > 0) {
      scheduleSavePrintedSignalsToDisk();
    }
    res.json({ ok: true, updated, total: sharedPrintedSignals.size });
  });

  // Unified Multi-Pair Candles Handler (XAUUSD, XAGUSD, EURUSD, USDCHF)
  const handleCandlesRequest = async (req: express.Request, res: express.Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const symbol = parseSymbolParam(req.query.symbol);
    const cfg = PAIR_CONFIG[symbol];

    const rawInterval = String(req.query.interval ?? '5m');
    if (!ALLOWED_INTERVALS.has(rawInterval as Interval)) {
      res.status(400).json({ error: 'Invalid interval parameter.' });
      return;
    }
    const interval = rawInterval as Interval;

    const rawLimit = String(req.query.limit ?? '');
    const parsedLimit = Number.parseInt(rawLimit, 10);
    const limit = Number.isFinite(parsedLimit)
      ? Math.max(100, Math.min(10000, parsedLimit))
      : RECOMMENDED_LIMIT[interval];
    const realOnly = req.query.realOnly === '1' || req.query.realOnly === 'true';

    const cacheKey = `${symbol}:${interval}:${limit}`;
    const cached = candleCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    const [tickQuote, fetched] = await Promise.all([
      isOandaAvailableFor(symbol)
        ? fetchLatestTick(symbol)
        : cfg.swissquotePath
        ? fetchSwissquoteSpot(symbol)
        : fetchLatestTick(symbol),
      fetchCandlesForSymbol(symbol, interval, limit),
    ]);
    const spotQuote = tickQuote && tickQuote.isLive ? tickQuote : null;

    let rawCandles = fetched.candles;
    let candleProvider = fetched.provider;
    const staleKey = `${symbol}:${interval}`;

    const staleGood = lastGoodCandlesCache.get(staleKey);
    const keepPrimaryXaut =
      symbol === 'XAUUSD' &&
      staleGood &&
      staleGood.provider === 'XAUT' &&
      Date.now() - staleGood.updatedAt < 5 * 60_000 &&
      candleProvider !== 'XAUT' &&
      candleProvider !== 'OANDA';

    if (keepPrimaryXaut && staleGood) {
      rawCandles = staleGood.candles;
      candleProvider = staleGood.provider;
    } else if (rawCandles && rawCandles.length >= 30) {
      lastGoodCandlesCache.set(staleKey, {
        candles: rawCandles,
        provider: candleProvider,
        updatedAt: Date.now(),
      });
    } else if (staleGood && Date.now() - staleGood.updatedAt < 10 * 60_000) {
      rawCandles = staleGood.candles;
      candleProvider = staleGood.provider;
    }

    if (!rawCandles && realOnly) {
      res.status(502).json({
        error: `Real ${cfg.label} ${interval} candles are temporarily unavailable from trusted exchanges.`,
      });
      return;
    }

    const isLive = Boolean(rawCandles);
    const candles = rawCandles
      ? alignCandlesToSpot(rawCandles, spotQuote, cfg.decimals)
      : generateFallbackPairCandles(symbol, interval, limit, spotQuote?.price ?? cfg.defaultPrice);

    const source = rawCandles
      ? spotQuote
        ? spotQuote.source === 'OANDA'
          ? `LIVE OANDA ${cfg.label} (${candleProvider})`
          : cfg.swissquotePath
          ? `LIVE Spot ${cfg.label} (Swissquote + ${candleProvider})`
          : `LIVE ${cfg.label} (${spotQuote.source} + ${candleProvider})`
        : `LIVE ${cfg.label} (${candleProvider})`
      : 'Offline Fallback (No Live Candles)';

    const payload = {
      symbol,
      interval,
      isLive,
      source,
      summary: summarizeMarket(symbol, candles, spotQuote),
      candles,
    };

    if (rawCandles) {
      candleCache.set(cacheKey, {
        expiresAt: Date.now() + (interval === '1m' ? 3_000 : 6_000),
        payload,
      });
    }

    res.json(payload);
  };

  const handleTickRequest = async (req: express.Request, res: express.Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const symbol = parseSymbolParam(req.query.symbol);
    const tick = await fetchLatestTick(symbol);
    res.json(tick);
  };

  const handleStreamRequest = (req: express.Request, res: express.Response) => {
    const symbol = parseSymbolParam(req.query.symbol);
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;

    const pushTick = async () => {
      if (closed) return;
      try {
        const tick = await fetchLatestTick(symbol);
        if (!closed) {
          res.write(`data: ${JSON.stringify(tick)}\n\n`);
        }
      } catch {
        // Keep stream alive on transient upstream hiccup
      }
    };

    void pushTick();
    const timer = setInterval(() => {
      void pushTick();
    }, 1200);

    req.on('close', () => {
      closed = true;
      clearInterval(timer);
    });
  };

  // ==========================================================================
  // DUKASCOPY 1-YEAR HISTORICAL XAU/USD FEED (jetta.dukascopy.com JSON)
  // Cached in memory + local .cache/ directory for instant repeat reads
  // ==========================================================================
  type DukascopyInterval = '5m' | '15m' | '1h' | '4h' | '1d';
  const DUKASCOPY_VALID_INTERVALS = new Set<DukascopyInterval>(['5m', '15m', '1h', '4h', '1d']);
  const DUKASCOPY_CACHE_DIR = path.join(process.cwd(), '.cache');
  const DUKASCOPY_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
  const DUKASCOPY_HEADERS = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    Referer: 'https://www.dukascopy.com/',
    Origin: 'https://www.dukascopy.com',
    Accept: 'application/json',
  };

  interface DukascopyCachePayload {
    ok: true;
    symbol: 'XAUUSD';
    interval: DukascopyInterval;
    provider: string;
    candles: Candle[];
    count: number;
    dateFrom: string | null;
    dateTo: string | null;
    daysFetched: number;
    updatedAt: number;
  }

  const dukascopyMemCache = new Map<string, DukascopyCachePayload>();
  const dukascopyInflight = new Map<string, Promise<DukascopyCachePayload>>();

  function ensureCacheDir(): void {
    try {
      fs.mkdirSync(DUKASCOPY_CACHE_DIR, { recursive: true });
    } catch {
      // ignore if read-only filesystem
    }
  }

  function decodeDukascopyDelta(raw: unknown): Candle[] {
    if (!raw || typeof raw !== 'object') return [];
    const j = raw as {
      timestamp?: number;
      multiplier?: number;
      shift?: number;
      open?: number;
      high?: number;
      low?: number;
      close?: number;
      times?: number[];
      opens?: number[];
      highs?: number[];
      lows?: number[];
      closes?: number[];
      volumes?: number[];
    };
    if (
      typeof j.timestamp !== 'number' ||
      typeof j.multiplier !== 'number' ||
      typeof j.shift !== 'number' ||
      typeof j.open !== 'number' ||
      typeof j.high !== 'number' ||
      typeof j.low !== 'number' ||
      typeof j.close !== 'number' ||
      !Array.isArray(j.times) ||
      !Array.isArray(j.opens) ||
      !Array.isArray(j.highs) ||
      !Array.isArray(j.lows) ||
      !Array.isArray(j.closes) ||
      !Array.isArray(j.volumes)
    ) {
      return [];
    }

    const len = Math.min(
      j.times.length,
      j.opens.length,
      j.highs.length,
      j.lows.length,
      j.closes.length,
      j.volumes.length
    );
    const out: Candle[] = new Array(len);
    let t = j.timestamp;
    let o = j.open;
    let h = j.high;
    let l = j.low;
    let c = j.close;
    const mult = j.multiplier;
    const shift = j.shift;

    for (let i = 0; i < len; i++) {
      t += j.times[i] * shift;
      o += j.opens[i] * mult;
      h += j.highs[i] * mult;
      l += j.lows[i] * mult;
      c += j.closes[i] * mult;
      const open = Math.round(o * 1000) / 1000;
      const close = Math.round(c * 1000) / 1000;
      const high = Math.max(Math.round(h * 1000) / 1000, open, close);
      const low = Math.min(Math.round(l * 1000) / 1000, open, close);
      const vol = Number.isFinite(j.volumes[i]) ? Math.max(0, j.volumes[i]) : 0;
      out[i] = {
        time: Math.floor(t / 1000),
        open,
        high,
        low,
        close,
        volume: Math.round(vol * 10000) / 10000,
      };
    }
    return out;
  }

  function aggregateCandlesBySec(bars: Candle[], bucketSec: number): Candle[] {
    if (bars.length === 0) return [];
    const sorted = bars.slice().sort((a, b) => a.time - b.time);
    const out: Candle[] = [];
    let curBucket = -1;
    let cur: Candle | null = null;

    for (const b of sorted) {
      if (!Number.isFinite(b.time) || !Number.isFinite(b.open) || !Number.isFinite(b.close)) continue;
      const bucket = Math.floor(b.time / bucketSec) * bucketSec;
      if (bucket !== curBucket || !cur) {
        if (cur) out.push(cur);
        curBucket = bucket;
        cur = {
          time: bucket,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
          volume: b.volume,
        };
      } else {
        if (b.high > cur.high) cur.high = b.high;
        if (b.low < cur.low) cur.low = b.low;
        cur.close = b.close;
        cur.volume = Math.round((cur.volume + b.volume) * 10000) / 10000;
      }
    }
    if (cur) out.push(cur);
    return out;
  }

  async function fetchDukascopyJson(url: string, timeoutMs = 8000): Promise<Candle[]> {
    try {
      const res = await fetch(url, {
        headers: DUKASCOPY_HEADERS,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) return [];
      const json = await res.json();
      return decodeDukascopyDelta(json);
    } catch {
      return [];
    }
  }

  function getDukascopyCachePath(key: string): string {
    return path.join(DUKASCOPY_CACHE_DIR, `dukascopy_xauusd_1y_${key}.json`);
  }

  function readDukascopyCache(key: string): DukascopyCachePayload | null {
    const now = Date.now();
    const mem = dukascopyMemCache.get(key);
    if (mem && now - mem.updatedAt < DUKASCOPY_CACHE_TTL_MS && mem.candles.length > 0) {
      return mem;
    }
    try {
      const filePath = getDukascopyCachePath(key);
      if (fs.existsSync(filePath)) {
        const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as DukascopyCachePayload;
        if (raw && raw.ok && Array.isArray(raw.candles) && raw.candles.length > 0) {
          if (now - raw.updatedAt < DUKASCOPY_CACHE_TTL_MS) {
            dukascopyMemCache.set(key, raw);
            return raw;
          }
        }
      }
    } catch {
      // ignore corrupted cache
    }
    return null;
  }

  function writeDukascopyCache(key: string, payload: DukascopyCachePayload): void {
    dukascopyMemCache.set(key, payload);
    try {
      ensureCacheDir();
      fs.writeFileSync(getDukascopyCachePath(key), JSON.stringify(payload), 'utf8');
    } catch {
      // ignore write error
    }
  }

  function dedupeSortCandles(bars: Candle[], cutoffSec: number): Candle[] {
    const byTime = new Map<number, Candle>();
    for (const b of bars) {
      if (b.time >= cutoffSec && Number.isFinite(b.close) && b.close > 0) {
        byTime.set(b.time, b);
      }
    }
    return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
  }

  async function runWithConcurrency<T, R>(
    items: T[],
    concurrency: number,
    worker: (item: T) => Promise<R>
  ): Promise<R[]> {
    const results: R[] = new Array(items.length);
    let idx = 0;
    const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (idx < items.length) {
        const current = idx++;
        results[current] = await worker(items[current]);
      }
    });
    await Promise.all(runners);
    return results;
  }

  function listWeekdaysBetween(startDate: Date, endDate: Date): { y: number; m: string; d: string }[] {
    const days: { y: number; m: string; d: string }[] = [];
    const cur = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate()));
    const stop = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate()));
    while (cur < stop) {
      const dow = cur.getUTCDay();
      if (dow !== 0 && dow !== 6) {
        days.push({
          y: cur.getUTCFullYear(),
          m: String(cur.getUTCMonth() + 1).padStart(2, '0'),
          d: String(cur.getUTCDate()).padStart(2, '0'),
        });
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    return days;
  }

  function listCompletedMonthsBack(now: Date, monthsCount: number): { y: number; m: string }[] {
    const out: { y: number; m: string }[] = [];
    const baseYear = now.getUTCFullYear();
    const baseMonth = now.getUTCMonth(); // 0-indexed current month (incomplete)
    for (let i = monthsCount; i >= 1; i--) {
      const d = new Date(Date.UTC(baseYear, baseMonth - i, 1));
      out.push({ y: d.getUTCFullYear(), m: String(d.getUTCMonth() + 1).padStart(2, '0') });
    }
    return out;
  }

  function buildDukascopyPayload(
    interval: DukascopyInterval,
    rawCandles: Candle[],
    cutoffSec: number,
    provider: string,
    daysFetched: number
  ): DukascopyCachePayload {
    const candles = dedupeSortCandles(rawCandles, cutoffSec);
    return {
      ok: true,
      symbol: 'XAUUSD',
      interval,
      provider,
      candles,
      count: candles.length,
      dateFrom: candles.length > 0 ? new Date(candles[0].time * 1000).toISOString() : null,
      dateTo: candles.length > 0 ? new Date(candles[candles.length - 1].time * 1000).toISOString() : null,
      daysFetched,
      updatedAt: Date.now(),
    };
  }

  async function fetchDukascopy1Year(interval: DukascopyInterval, forceRefresh = false): Promise<DukascopyCachePayload> {
    if (!forceRefresh) {
      const cached = readDukascopyCache(interval);
      if (cached) return cached;
    }

    const existingPromise = dukascopyInflight.get(interval);
    if (existingPromise) return existingPromise;

    const job = (async (): Promise<DukascopyCachePayload> => {
      const now = new Date();
      const cutoffDate = new Date(now.getTime() - 366 * 86_400_000);
      const cutoffSec = Math.floor(cutoffDate.getTime() / 1000);
      const curMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

      // Higher timeframes (1h / 4h / 1d): use Dukascopy completed monthly hour files + current month minute files
      if (interval === '1h' || interval === '4h' || interval === '1d') {
        const months = listCompletedMonthsBack(now, 12);
        const curMonthDays = listWeekdaysBetween(curMonthStart, now);

        const [monthChunks, curDayMinuteChunks] = await Promise.all([
          runWithConcurrency(months, 6, ({ y, m }) =>
            fetchDukascopyJson(`https://jetta.dukascopy.com/v1/candles/hour/XAU-USD/BID/${y}/${m}`)
          ),
          runWithConcurrency(curMonthDays, 6, async ({ y, m, d }) => {
            const m1 = await fetchDukascopyJson(
              `https://jetta.dukascopy.com/v1/candles/minute/XAU-USD/BID/${y}/${m}/${d}`
            );
            return m1.length > 0 ? aggregateCandlesBySec(m1, 3600) : [];
          }),
        ]);

        const hourlyMerged = dedupeSortCandles(
          [...monthChunks.flat(), ...curDayMinuteChunks.flat()],
          cutoffSec
        );
        const bucketSec = interval === '1d' ? 86_400 : interval === '4h' ? 14_400 : 3600;
        const aggregated =
          interval === '1h' ? hourlyMerged : aggregateCandlesBySec(hourlyMerged, bucketSec);
        const uniqueDays = new Set(hourlyMerged.map((c) => Math.floor(c.time / 86_400))).size;
        const payload = buildDukascopyPayload(
          interval,
          aggregated,
          cutoffSec,
          'Dukascopy XAU/USD',
          uniqueDays
        );
        if (payload.candles.length > 0) writeDukascopyCache(interval, payload);
        return payload;
      }

      // 5m / 15m: build 1-year 5m series once from Dukascopy daily minute JSONs, derive 15m directly
      let fiveMinPayload = !forceRefresh ? readDukascopyCache('5m') : null;
      if (!fiveMinPayload) {
        const days = listWeekdaysBetween(cutoffDate, now);
        const dayChunks = await runWithConcurrency(days, 12, async ({ y, m, d }) => {
          const m1 = await fetchDukascopyJson(
            `https://jetta.dukascopy.com/v1/candles/minute/XAU-USD/BID/${y}/${m}/${d}`,
            7000
          );
          return m1.length > 0 ? aggregateCandlesBySec(m1, 300) : [];
        });
        const merged5m = dedupeSortCandles(dayChunks.flat(), cutoffSec);
        const daysFetched = dayChunks.filter((arr) => arr.length > 0).length;
        fiveMinPayload = buildDukascopyPayload(
          '5m',
          merged5m,
          cutoffSec,
          'Dukascopy XAU/USD',
          daysFetched
        );
        if (fiveMinPayload.candles.length > 0) {
          writeDukascopyCache('5m', fiveMinPayload);
        }
      }

      if (interval === '5m') return fiveMinPayload;

      const derived15m = aggregateCandlesBySec(fiveMinPayload.candles, 900);
      const payload15m = buildDukascopyPayload(
        '15m',
        derived15m,
        cutoffSec,
        fiveMinPayload.provider,
        fiveMinPayload.daysFetched
      );
      if (payload15m.candles.length > 0) writeDukascopyCache('15m', payload15m);
      return payload15m;
    })().finally(() => {
      dukascopyInflight.delete(interval);
    });

    dukascopyInflight.set(interval, job);
    return job;
  }

  async function fetchDukascopy5mRecent(daysBack: number, forceRefresh = false): Promise<DukascopyCachePayload> {
    const safeDays = Math.max(7, Math.min(65, Math.round(daysBack)));
    const cacheKey = `5m_${safeDays}d`;

    // Reuse full 1-year 5m cache instantaneously when available
    if (!forceRefresh) {
      const full5m = readDukascopyCache('5m');
      if (full5m && full5m.candles.length > 0) {
        const cutoffSec = Math.floor((Date.now() - safeDays * 86_400_000) / 1000);
        const sliced = dedupeSortCandles(full5m.candles, cutoffSec);
        if (sliced.length >= 30) {
          const uniqueDays = new Set(sliced.map((c) => Math.floor(c.time / 86_400))).size;
          return buildDukascopyPayload('5m', sliced, cutoffSec, full5m.provider, uniqueDays);
        }
      }
      const cached = readDukascopyCache(cacheKey);
      if (cached) return cached;
    }

    const existingPromise = dukascopyInflight.get(cacheKey);
    if (existingPromise) return existingPromise;

    const job = (async (): Promise<DukascopyCachePayload> => {
      const now = new Date();
      const cutoffDate = new Date(now.getTime() - safeDays * 86_400_000);
      const cutoffSec = Math.floor(cutoffDate.getTime() / 1000);
      const days = listWeekdaysBetween(cutoffDate, now);
      const dayChunks = await runWithConcurrency(days, 10, async ({ y, m, d }) => {
        const m1 = await fetchDukascopyJson(
          `https://jetta.dukascopy.com/v1/candles/minute/XAU-USD/BID/${y}/${m}/${d}`,
          7000
        );
        return m1.length > 0 ? aggregateCandlesBySec(m1, 300) : [];
      });
      const merged5m = dedupeSortCandles(dayChunks.flat(), cutoffSec);
      const daysFetched = dayChunks.filter((arr) => arr.length > 0).length;
      const payload = buildDukascopyPayload(
        '5m',
        merged5m,
        cutoffSec,
        'Dukascopy XAU/USD',
        daysFetched
      );
      if (payload.candles.length > 0) {
        writeDukascopyCache(cacheKey, payload);
      }
      return payload;
    })().finally(() => {
      dukascopyInflight.delete(cacheKey);
    });

    dukascopyInflight.set(cacheKey, job);
    return job;
  }

  app.get('/api/market/dukascopy-1y', requireAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(410).json({
      ok: false,
      error: 'Dukascopy feed is disabled. Use trusted real-candle feeds via /api/market/candles?realOnly=1.',
    });
  });

  app.get('/api/market/candles', requireAuth, handleCandlesRequest);
  app.get('/api/market/tick', requireAuth, handleTickRequest);
  app.get('/api/market/stream', requireAuth, handleStreamRequest);
  app.get('/api/market/feed-status', requireAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const cfg = getOandaConfig();
    const diag = getOandaEnvDiagnostics();
    res.json({
      oandaConfigured: Boolean(cfg),
      oandaActive: Boolean(cfg && Date.now() >= oandaBackoffUntil && !oandaLastError),
      oandaEnv: diag.env,
      oandaResolvedEnv,
      oandaHasExplicitEnv: diag.hasExplicitEnv,
      oandaError: oandaLastError,
      hasApiKey: diag.hasApiKey,
      hasAccountId: diag.hasAccountId,
      accountIdFormatValid: diag.accountIdFormatValid,
      accountAutoDiscovered: Boolean(oandaDiscoveredAccountId),
    });
  });

  // Backwards-compatible aliases
  app.get('/api/xauusd/candles', requireAuth, handleCandlesRequest);
  app.get('/api/xauusd/tick', requireAuth, handleTickRequest);
  app.get('/api/xauusd/stream', requireAuth, handleStreamRequest);

  // ==========================================================================
  // MT5 LIVE AUTO-TRADE BRIDGE (Authenticated Desktop MQL5 EA Webhook Queue)
  // ==========================================================================
  type Mt5CommandStatus =
    | 'QUEUED'
    | 'CLAIMED'
    | 'EXECUTED'
    | 'MODIFIED'
    | 'CLOSED'
    | 'FAILED'
    | 'SKIPPED'
    | 'DRY_RUN_OK';

  interface Mt5LivePosition {
    ticket: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    volume: number;
    openPrice: number;
    currentPrice: number;
    sl: number;
    tp: number;
    profit: number;
    swap: number;
    comment: string;
    openTime: number;
    beStage: number;
  }

  interface Mt5LivePendingOrder {
    ticket: string;
    symbol: string;
    orderType: 'BUY_LIMIT' | 'BUY_STOP' | 'SELL_LIMIT' | 'SELL_STOP';
    volume: number;
    price: number;
    sl: number;
    tp: number;
    expiresAt: number | null;
    comment: string;
  }

  interface Mt5ExecutionRules {
    samePricePendingEnabled: boolean;
    pendingExpiryMinutes: number;
    samePriceToleranceUsd: number;
    cancelAtTpPct: number;
    beSyncEnabled: boolean;
    beStage1TriggerUsd: number;
    beStage1LockUsd: number;
    beStage2TriggerUsd: number;
    beStage2LockPct: number;
    beStage3TriggerUsd: number;
    beStage3LockPct: number;
  }

  interface Mt5QueuedCommand {
    commandId: string;
    signalId: string;
    targetAccountId: string; // 'master' or dedicated account id
    targetAccountLabel: string;
    claimedBy?: string[]; // For master token shared by multiple EAs
    peerAcks?: Record<
      string,
      {
        status: Mt5CommandStatus;
        ticket?: string;
        filledPrice?: number;
        error?: string;
        updatedAt: number;
      }
    >;
    action: 'OPEN' | 'CLOSE' | 'MODIFY_SL' | 'CANCEL_ORDER';
    symbol: ServerPairSymbol | 'ALL';
    brokerSymbol: string;
    side: 'BUY' | 'SELL';
    timeframe: Interval;
    lotSize: number;
    entry: number;
    stopLoss: number;
    takeProfit: number;
    tpMode: 'tp1' | 'tp2';
    engine: string;
    targetTicket?: string;
    closeReason?: string;
    trailStage?: number;
    trailLabel?: string;
    dryRun: boolean;
    status: Mt5CommandStatus;
    ticket?: string;
    filledPrice?: number;
    error?: string;
    createdAt: number;
    updatedAt: number;
    expiresAt: number;
  }

  interface Mt5AccountRecord {
    id: string;
    label: string;
    tokenHash: string;
    enabled: boolean;
    lotSize: number;
    tpMode: 'tp1' | 'tp2';
    maxDailyTrades: number;
    symbolPrefix: string;
    symbolSuffix: string;
    dailyKey: string;
    dailyQueuedCount: number;
    connectedSince: number | null;
    lastSeenAt: number | null;
    lastPollGapMs: number | null;
    accountLabel: string;
    currency: string;
    balance: number | null;
    equity: number | null;
    freeMargin: number | null;
    floatingProfit: number | null;
    openPositions: number | null;
    positions: Mt5LivePosition[];
    pendingOrders: Mt5LivePendingOrder[];
    telemetryAt: number | null;
    lastAckStatus: Mt5CommandStatus | null;
    lastAckAt: number | null;
    lastAckMessage: string;
    createdAt: number;
  }

  interface Mt5SharedPeerState {
    peerKey: string;
    accountLabel: string;
    currency: string;
    connectedSince: number | null;
    lastSeenAt: number;
    lastPollGapMs: number | null;
    balance: number | null;
    equity: number | null;
    freeMargin: number | null;
    floatingProfit: number | null;
    openPositions: number | null;
    positions: Mt5LivePosition[];
    pendingOrders: Mt5LivePendingOrder[];
    telemetryAt: number | null;
    lastAckStatus: Mt5CommandStatus | null;
    lastAckAt: number | null;
    lastAckMessage: string;
  }

  type Mt5BridgeState = 'READY' | 'PAUSED' | 'LIMIT_REACHED' | 'OFFLINE' | 'NO_TOKEN';

  const MT5_COMMAND_TTL_MS = 5 * 60 * 1000; // Allow all connected EAs & 2-5 min pending window before expiry
  const MT5_HEARTBEAT_STALE_MS = 20_000;
  const MT5_MAX_DEDICATED_ACCOUNTS = 12;
  const MT5_RULES_FILE = path.join(DUKASCOPY_CACHE_DIR, 'mt5_execution_rules.json');
  const DEFAULT_MT5_EXECUTION_RULES: Mt5ExecutionRules = {
    samePricePendingEnabled: true,
    pendingExpiryMinutes: 5,
    samePriceToleranceUsd: 0.35,
    cancelAtTpPct: 75,
    beSyncEnabled: true,
    beStage1TriggerUsd: 1.5,
    beStage1LockUsd: 0.35,
    beStage2TriggerUsd: 3.0,
    beStage2LockPct: 55,
    beStage3TriggerUsd: 5.5,
    beStage3LockPct: 75,
  };

  function clampRuleNum(val: unknown, fallback: number, min: number, max: number, decimals = 2): number {
    const n = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(n)) return fallback;
    const clamped = Math.max(min, Math.min(max, n));
    const f = Math.pow(10, decimals);
    return Math.round(clamped * f) / f;
  }

  function sanitizeMt5ExecRules(raw: unknown): Mt5ExecutionRules {
    const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const s1Trig = clampRuleNum(src.beStage1TriggerUsd, DEFAULT_MT5_EXECUTION_RULES.beStage1TriggerUsd, 0.5, 10, 2);
    const s1Lock = clampRuleNum(src.beStage1LockUsd, DEFAULT_MT5_EXECUTION_RULES.beStage1LockUsd, 0.05, Math.max(0.1, s1Trig - 0.1), 2);
    const s2Trig = clampRuleNum(src.beStage2TriggerUsd, DEFAULT_MT5_EXECUTION_RULES.beStage2TriggerUsd, Math.max(s1Trig + 0.5, 1.5), 20, 2);
    const s3Trig = clampRuleNum(src.beStage3TriggerUsd, DEFAULT_MT5_EXECUTION_RULES.beStage3TriggerUsd, Math.max(s2Trig + 0.5, 3), 40, 2);
    const s2Pct = clampRuleNum(src.beStage2LockPct, DEFAULT_MT5_EXECUTION_RULES.beStage2LockPct, 25, 85, 0);
    const s3Pct = clampRuleNum(src.beStage3LockPct, DEFAULT_MT5_EXECUTION_RULES.beStage3LockPct, Math.max(s2Pct + 5, 40), 95, 0);
    return {
      samePricePendingEnabled:
        typeof src.samePricePendingEnabled === 'boolean'
          ? src.samePricePendingEnabled
          : DEFAULT_MT5_EXECUTION_RULES.samePricePendingEnabled,
      pendingExpiryMinutes: Math.round(
        clampRuleNum(src.pendingExpiryMinutes, DEFAULT_MT5_EXECUTION_RULES.pendingExpiryMinutes, 2, 5, 0)
      ),
      samePriceToleranceUsd: clampRuleNum(
        src.samePriceToleranceUsd,
        DEFAULT_MT5_EXECUTION_RULES.samePriceToleranceUsd,
        0.05,
        3.0,
        2
      ),
      cancelAtTpPct: Math.round(
        clampRuleNum(src.cancelAtTpPct, DEFAULT_MT5_EXECUTION_RULES.cancelAtTpPct, 30, 95, 0)
      ),
      beSyncEnabled:
        typeof src.beSyncEnabled === 'boolean' ? src.beSyncEnabled : DEFAULT_MT5_EXECUTION_RULES.beSyncEnabled,
      beStage1TriggerUsd: s1Trig,
      beStage1LockUsd: s1Lock,
      beStage2TriggerUsd: s2Trig,
      beStage2LockPct: s2Pct,
      beStage3TriggerUsd: s3Trig,
      beStage3LockPct: s3Pct,
    };
  }

  function loadPersistedMt5ExecRules(): Mt5ExecutionRules {
    try {
      if (fs.existsSync(MT5_RULES_FILE)) {
        return sanitizeMt5ExecRules(JSON.parse(fs.readFileSync(MT5_RULES_FILE, 'utf8')));
      }
    } catch {
      // ignore corrupted file
    }
    return sanitizeMt5ExecRules(DEFAULT_MT5_EXECUTION_RULES);
  }

  function persistMt5ExecRules(rules: Mt5ExecutionRules): void {
    try {
      ensureCacheDir();
      fs.writeFileSync(MT5_RULES_FILE, JSON.stringify(rules), 'utf8');
    } catch {
      // ignore write error
    }
  }

  function sanitizeMt5PositionsList(raw: unknown): Mt5LivePosition[] {
    if (!Array.isArray(raw)) return [];
    const out: Mt5LivePosition[] = [];
    for (const item of raw.slice(0, 60)) {
      if (!item || typeof item !== 'object') continue;
      const o = item as Record<string, unknown>;
      const ticket = String(o.ticket ?? '').replace(/[^0-9A-Za-z\-]/g, '').slice(0, 32);
      const symbol = String(o.symbol ?? '').replace(/[^A-Za-z0-9._\-]/g, '').slice(0, 20);
      const side = o.side === 'SELL' ? 'SELL' : o.side === 'BUY' ? 'BUY' : null;
      const volume = Number(o.volume);
      const openPrice = Number(o.openPrice);
      const currentPrice = Number(o.currentPrice);
      const sl = Number(o.sl ?? 0);
      const tp = Number(o.tp ?? 0);
      const profit = Number(o.profit ?? 0);
      const swap = Number(o.swap ?? 0);
      const openTime = Number(o.openTime ?? 0);
      const beStage = Math.max(0, Math.min(5, Number.parseInt(String(o.beStage ?? 0), 10) || 0));
      if (!ticket || !symbol || !side || !Number.isFinite(volume) || volume <= 0 || !Number.isFinite(openPrice)) continue;
      out.push({
        ticket,
        symbol,
        side,
        volume: Math.round(volume * 1000) / 1000,
        openPrice,
        currentPrice: Number.isFinite(currentPrice) && currentPrice > 0 ? currentPrice : openPrice,
        sl: Number.isFinite(sl) && sl > 0 ? sl : 0,
        tp: Number.isFinite(tp) && tp > 0 ? tp : 0,
        profit: Number.isFinite(profit) ? Math.round(profit * 100) / 100 : 0,
        swap: Number.isFinite(swap) ? Math.round(swap * 100) / 100 : 0,
        comment: String(o.comment ?? '').replace(/[^\w\s.\-+:/]/g, '').slice(0, 40),
        openTime: Number.isFinite(openTime) && openTime > 0 ? Math.round(openTime) : 0,
        beStage,
      });
    }
    return out;
  }

  function sanitizeMt5PendingList(raw: unknown): Mt5LivePendingOrder[] {
    if (!Array.isArray(raw)) return [];
    const allowed = new Set(['BUY_LIMIT', 'BUY_STOP', 'SELL_LIMIT', 'SELL_STOP']);
    const out: Mt5LivePendingOrder[] = [];
    for (const item of raw.slice(0, 40)) {
      if (!item || typeof item !== 'object') continue;
      const o = item as Record<string, unknown>;
      const ticket = String(o.ticket ?? '').replace(/[^0-9A-Za-z\-]/g, '').slice(0, 32);
      const symbol = String(o.symbol ?? '').replace(/[^A-Za-z0-9._\-]/g, '').slice(0, 20);
      const orderType = String(o.orderType ?? '').toUpperCase();
      const volume = Number(o.volume);
      const price = Number(o.price);
      const sl = Number(o.sl ?? 0);
      const tp = Number(o.tp ?? 0);
      const exp = Number(o.expiresAt ?? 0);
      if (!ticket || !symbol || !allowed.has(orderType) || !Number.isFinite(volume) || volume <= 0 || !Number.isFinite(price) || price <= 0) {
        continue;
      }
      out.push({
        ticket,
        symbol,
        orderType: orderType as Mt5LivePendingOrder['orderType'],
        volume: Math.round(volume * 1000) / 1000,
        price,
        sl: Number.isFinite(sl) && sl > 0 ? sl : 0,
        tp: Number.isFinite(tp) && tp > 0 ? tp : 0,
        expiresAt: Number.isFinite(exp) && exp > 0 ? Math.round(exp) : null,
        comment: String(o.comment ?? '').replace(/[^\w\s.\-+:/]/g, '').slice(0, 40),
      });
    }
    return out;
  }

  interface Mt5TradingWindowConfig {
    enabled: boolean;
    startIst: string;
    endIst: string;
    sessions: {
      asian: boolean;
      london: boolean;
      ny: boolean;
    };
  }

  const MT5_TRADING_WINDOW_FILE = path.join(DUKASCOPY_CACHE_DIR, 'mt5_trading_window.json');
  const DEFAULT_MT5_TRADING_WINDOW: Mt5TradingWindowConfig = {
    enabled: true,
    startIst: '06:00',
    endIst: '18:30',
    sessions: {
      asian: true,
      london: true,
      ny: true,
    },
  };

  function isValidMt5HHMM(value: unknown): value is string {
    return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  }

  function sanitizeMt5TradingWindow(raw: unknown): Mt5TradingWindowConfig {
    if (!raw || typeof raw !== 'object') {
      return {
        ...DEFAULT_MT5_TRADING_WINDOW,
        sessions: { ...DEFAULT_MT5_TRADING_WINDOW.sessions },
      };
    }
    const obj = raw as Partial<Mt5TradingWindowConfig>;
    const sess = (obj.sessions ?? {}) as Partial<Mt5TradingWindowConfig['sessions']>;
    return {
      enabled: typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_MT5_TRADING_WINDOW.enabled,
      startIst: isValidMt5HHMM(obj.startIst) ? obj.startIst : DEFAULT_MT5_TRADING_WINDOW.startIst,
      endIst: isValidMt5HHMM(obj.endIst) ? obj.endIst : DEFAULT_MT5_TRADING_WINDOW.endIst,
      sessions: {
        asian: typeof sess.asian === 'boolean' ? sess.asian : true,
        london: typeof sess.london === 'boolean' ? sess.london : true,
        ny: typeof sess.ny === 'boolean' ? sess.ny : true,
      },
    };
  }

  function loadPersistedMt5TradingWindow(): Mt5TradingWindowConfig {
    try {
      if (fs.existsSync(MT5_TRADING_WINDOW_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(MT5_TRADING_WINDOW_FILE, 'utf8'));
        return sanitizeMt5TradingWindow(parsed);
      }
    } catch {
      // ignore corrupted file
    }
    return sanitizeMt5TradingWindow(DEFAULT_MT5_TRADING_WINDOW);
  }

  function persistMt5TradingWindow(win: Mt5TradingWindowConfig): void {
    try {
      ensureCacheDir();
      fs.writeFileSync(MT5_TRADING_WINDOW_FILE, JSON.stringify(win), 'utf8');
    } catch {
      // ignore write error
    }
  }

  function getServerTzMinutes(ms: number, timeZone: string): number {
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

  function evaluateMt5TradingWindow(nowMs = Date.now()): {
    open: boolean;
    reason: string;
    currentIst: string;
    activeSessions: ('asian' | 'london' | 'ny')[];
  } {
    const win = mt5Config.tradingWindow;
    const istDate = new Date(nowMs + 330 * 60_000);
    const istMin = istDate.getUTCHours() * 60 + istDate.getUTCMinutes();
    const currentIst = `${String(istDate.getUTCHours()).padStart(2, '0')}:${String(
      istDate.getUTCMinutes()
    ).padStart(2, '0')}`;

    const activeSessions: ('asian' | 'london' | 'ny')[] = [];
    const tokyoMin = getServerTzMinutes(nowMs, 'Asia/Tokyo');
    if (tokyoMin >= 9 * 60 && tokyoMin < 18 * 60) activeSessions.push('asian');
    const londonMin = getServerTzMinutes(nowMs, 'Europe/London');
    if (londonMin >= 8 * 60 && londonMin < 17 * 60) activeSessions.push('london');
    const nyMin = getServerTzMinutes(nowMs, 'America/New_York');
    if (nyMin >= 9 * 60 && nyMin < 17 * 60) activeSessions.push('ny');

    const allOn = win.sessions.asian && win.sessions.london && win.sessions.ny;
    const noneOn = !win.sessions.asian && !win.sessions.london && !win.sessions.ny;
    if (noneOn) {
      return {
        open: false,
        reason: 'All MT5 sessions (Asian/London/NY) are OFF.',
        currentIst,
        activeSessions,
      };
    }

    if (win.enabled) {
      const [sh, sm] = win.startIst.split(':').map(Number);
      const [eh, em] = win.endIst.split(':').map(Number);
      const startMin = (sh % 24) * 60 + (sm % 60);
      const endMin = (eh % 24) * 60 + (em % 60);
      const inTime =
        startMin === endMin
          ? true
          : startMin < endMin
          ? istMin >= startMin && istMin < endMin
          : istMin >= startMin || istMin < endMin;
      if (!inTime) {
        return {
          open: false,
          reason: `Outside MT5 window ${win.startIst}–${win.endIst} IST (now ${currentIst} IST).`,
          currentIst,
          activeSessions,
        };
      }
    }

    if (!allOn && !activeSessions.some((id) => win.sessions[id])) {
      const allowed = (['asian', 'london', 'ny'] as const)
        .filter((k) => win.sessions[k])
        .map((k) => (k === 'asian' ? 'Asian' : k === 'london' ? 'London' : 'NY'))
        .join('/');
      return {
        open: false,
        reason: `Waiting for ${allowed} session.`,
        currentIst,
        activeSessions,
      };
    }

    return { open: true, reason: '', currentIst, activeSessions };
  }

  const mt5Config = {
    enabled: false,
    lotSize: 0.01,
    tpMode: 'tp2' as 'tp1' | 'tp2',
    maxDailyTrades: 5,
    symbolPrefix: '',
    symbolSuffix: '',
    tradingWindow: loadPersistedMt5TradingWindow(),
    executionRules: loadPersistedMt5ExecRules(),
  };

  let mt5SessionTokenHash: string | null = null;
  const mt5AuthAttempts = new Map<string, { count: number; windowStart: number }>();
  const mt5Heartbeat: {
    connectedSince: number | null;
    lastSeenAt: number | null;
    lastPollGapMs: number | null;
    accountLabel: string;
    currency: string;
    balance: number | null;
    equity: number | null;
    freeMargin: number | null;
    floatingProfit: number | null;
    openPositions: number | null;
    positions: Mt5LivePosition[];
    pendingOrders: Mt5LivePendingOrder[];
    telemetryAt: number | null;
    lastAckStatus: Mt5CommandStatus | null;
    lastAckAt: number | null;
    lastAckMessage: string;
  } = {
    connectedSince: null,
    lastSeenAt: null,
    lastPollGapMs: null,
    accountLabel: '',
    currency: 'USD',
    balance: null,
    equity: null,
    freeMargin: null,
    floatingProfit: null,
    openPositions: null,
    positions: [],
    pendingOrders: [],
    telemetryAt: null,
    lastAckStatus: null,
    lastAckAt: null,
    lastAckMessage: '',
  };

  const mt5Accounts: Mt5AccountRecord[] = [];
  const mt5SharedPeers = new Map<string, Mt5SharedPeerState>();
  const mt5SeenSignals = new Set<string>();
  const mt5Commands: Mt5QueuedCommand[] = [];
  let mt5DailyKey = '';
  let mt5DailyQueuedCount = 0;

  // 24/7 Headless Server-Side Auto-Engine state (runs even when all browsers are closed)
  const serverAutoState: {
    available: boolean;
    running: boolean;
    lastScanAt: number | null;
    lastSource: string;
    lastError: string | null;
    scansCount: number;
  } = {
    available: false,
    running: false,
    lastScanAt: null,
    lastSource: '',
    lastError: null,
    scansCount: 0,
  };
  const serverAutoSeenIds = new Map<string, string>();
  const serverAutoOpenedKeys = new Set<string>();
  const serverAutoLastTrailSl = new Map<string, number>();
  const serverAutoMtfCache: {
    m15?: { at: number; bars: Candle[]; provider: string };
    h1?: { at: number; bars: Candle[] };
    h4?: { at: number; bars: Candle[] };
  } = {};

  function getEffectiveEngineEnabled(): { ark: boolean; amb_zona: boolean; ambi: boolean } {
    if (sharedTerminalConfig?.engineEnabled) {
      return {
        ark: Boolean(sharedTerminalConfig.engineEnabled.ark),
        amb_zona: Boolean(sharedTerminalConfig.engineEnabled.amb_zona),
        ambi: Boolean(sharedTerminalConfig.engineEnabled.ambi),
      };
    }
    // Safe calibrated default matching terminal before Admin explicitly toggles
    return { ark: false, amb_zona: false, ambi: true };
  }

  type Mt5AuthedRequest = express.Request & {
    mt5Auth?: {
      kind: 'master' | 'account';
      accountId: string;
      accountLabel: string;
    };
  };

  function getMt5IstDayKey(ts = Date.now()): string {
    const shifted = new Date(ts + 5.5 * 60 * 60 * 1000);
    return shifted.toISOString().slice(0, 10);
  }

  function rollMt5DailyCounter() {
    const key = getMt5IstDayKey();
    if (mt5DailyKey !== key) {
      mt5DailyKey = key;
      mt5DailyQueuedCount = 0;
    }
    for (const acc of mt5Accounts) {
      if (acc.dailyKey !== key) {
        acc.dailyKey = key;
        acc.dailyQueuedCount = 0;
      }
    }
  }

  function sha256Hex(value: string): string {
    return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
  }

  function sanitizeEaLabel(raw: unknown, fallback = 'MT5 Account'): string {
    if (typeof raw !== 'string') return fallback;
    const cleaned = raw.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 40);
    return cleaned || fallback;
  }

  function getActiveMt5TokenInfo(): { hash: string | null; source: 'env' | 'session' | 'none' } {
    const envTok = process.env.MT5_BRIDGE_TOKEN?.trim();
    if (envTok) {
      return { hash: sha256Hex(envTok), source: 'env' };
    }
    if (mt5SessionTokenHash) {
      return { hash: mt5SessionTokenHash, source: 'session' };
    }
    return { hash: null, source: 'none' };
  }

  function hasAnyMt5BridgeToken(): boolean {
    return Boolean(getActiveMt5TokenInfo().hash) || mt5Accounts.length > 0;
  }

  function checkMt5AuthRateLimit(ip: string): boolean {
    const now = Date.now();
    const entry = mt5AuthAttempts.get(ip);
    if (!entry || now - entry.windowStart > 5 * 60 * 1000) {
      mt5AuthAttempts.set(ip, { count: 1, windowStart: now });
      return true;
    }
    if (entry.count >= 20) return false;
    entry.count += 1;
    return true;
  }

  function requireMt5Token(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) {
    res.setHeader('Cache-Control', 'no-store');
    const masterInfo = getActiveMt5TokenInfo();
    if (!masterInfo.hash && mt5Accounts.length === 0) {
      res.status(401).json({ ok: false, error: 'MT5 bridge token not configured.' });
      return;
    }
    const headerTok = String(req.headers['x-mt5-token'] ?? '').trim();
    const authHdr = String(req.headers.authorization ?? '').trim();
    const bearerTok = authHdr.startsWith('Bearer ') ? authHdr.slice(7).trim() : '';
    const candidate = headerTok || bearerTok;
    if (!candidate || candidate.length > 256) {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      if (!checkMt5AuthRateLimit(ip)) {
        res.status(429).json({ ok: false, error: 'Too many failed attempts.' });
        return;
      }
      res.status(401).json({ ok: false, error: 'Missing MT5 bridge token.' });
      return;
    }
    const candidateHash = sha256Hex(candidate);

    if (masterInfo.hash && safeEqualHex(candidateHash, masterInfo.hash)) {
      (req as Mt5AuthedRequest).mt5Auth = {
        kind: 'master',
        accountId: 'master',
        accountLabel: 'Master Bridge',
      };
      next();
      return;
    }

    let matchedAccount: Mt5AccountRecord | null = null;
    for (const acc of mt5Accounts) {
      if (safeEqualHex(candidateHash, acc.tokenHash)) {
        matchedAccount = acc;
      }
    }

    if (matchedAccount) {
      (req as Mt5AuthedRequest).mt5Auth = {
        kind: 'account',
        accountId: matchedAccount.id,
        accountLabel: matchedAccount.label,
      };
      next();
      return;
    }

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkMt5AuthRateLimit(ip)) {
      res.status(429).json({ ok: false, error: 'Too many failed attempts.' });
      return;
    }
    res.status(401).json({ ok: false, error: 'Invalid MT5 bridge token.' });
  }

  function isMt5SuccessStatus(s: Mt5CommandStatus): boolean {
    return s === 'EXECUTED' || s === 'MODIFIED' || s === 'CLOSED' || s === 'DRY_RUN_OK';
  }

  function pruneExpiredMt5Commands() {
    const now = Date.now();
    for (const cmd of mt5Commands) {
      if ((cmd.status === 'QUEUED' || cmd.status === 'CLAIMED') && cmd.expiresAt <= now) {
        const acks = cmd.peerAcks ? Object.values(cmd.peerAcks) : [];
        const anySuccess = acks.find((a) => isMt5SuccessStatus(a.status));
        if (anySuccess) {
          cmd.status = anySuccess.status;
          cmd.updatedAt = now;
        } else if (cmd.status === 'CLAIMED' && cmd.targetAccountId === 'master' && cmd.claimedBy && cmd.claimedBy.length > 0) {
          cmd.status = 'SKIPPED';
          cmd.error = 'Expired waiting for EA confirmation.';
          cmd.updatedAt = now;
        } else {
          cmd.status = 'SKIPPED';
          cmd.error = 'Expired before MT5 EA executed (stale signal guard).';
          cmd.updatedAt = now;
        }
      }
    }
    if (mt5Commands.length > 200) {
      mt5Commands.splice(200);
    }
  }

  function sanitizeBrokerAffix(raw: unknown): string {
    if (typeof raw !== 'string') return '';
    return raw.trim().replace(/[^A-Za-z0-9._-]/g, '').slice(0, 10);
  }

  function resolveSafeServerUrl(req: express.Request): string {
    const envUrl = process.env.APP_URL?.trim();
    if (envUrl) {
      try {
        const parsed = new URL(envUrl);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return parsed.origin.replace(/[^A-Za-z0-9.:/\-]/g, '');
        }
      } catch {
        // fall through to request headers
      }
    }
    const protoRaw = String(req.headers['x-forwarded-proto'] ?? req.protocol ?? 'https').split(',')[0].trim();
    const proto = protoRaw === 'http' ? 'http' : 'https';
    const hostRaw = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').split(',')[0].trim();
    const safeHost = /^[A-Za-z0-9.\-:]+$/.test(hostRaw) ? hostRaw : 'localhost:3000';
    return `${proto}://${safeHost}`;
  }

  function computeEaReadiness(
    connected: boolean,
    masterEnabled: boolean,
    accountEnabled: boolean,
    dailyCount: number,
    maxDaily: number,
    hasToken: boolean
  ): { state: Mt5BridgeState; reason: string } {
    if (!hasToken) {
      return { state: 'NO_TOKEN', reason: 'Token generate karein aur EA me paste karein.' };
    }
    if (!connected) {
      return { state: 'OFFLINE', reason: 'Offline — MT5 EA aur Algo Trading check karein.' };
    }
    if (!masterEnabled) {
      return { state: 'PAUSED', reason: 'Online hai, par Master Auto-Trade OFF hai — trade nahi jayegi.' };
    }
    if (!accountEnabled) {
      return { state: 'PAUSED', reason: 'Online hai, par yeh account Paused hai — trade nahi jayegi.' };
    }
    if (dailyCount >= maxDaily) {
      return { state: 'LIMIT_REACHED', reason: `Online hai, par aaj ki limit (${dailyCount}/${maxDaily}) full hai.` };
    }
    return { state: 'READY', reason: 'Connected & Ready — trade milegi to turant jayegi.' };
  }

  function getActiveTargetsForDispatch(specificTargetId?: string): Array<{
    id: string;
    label: string;
    kind: 'master' | 'account';
    enabled: boolean;
    lotSize: number;
    tpMode: 'tp1' | 'tp2';
    maxDailyTrades: number;
    symbolPrefix: string;
    symbolSuffix: string;
    dailyQueuedCount: number;
    incrementDaily: () => void;
  }> {
    const targets: Array<{
      id: string;
      label: string;
      kind: 'master' | 'account';
      enabled: boolean;
      lotSize: number;
      tpMode: 'tp1' | 'tp2';
      maxDailyTrades: number;
      symbolPrefix: string;
      symbolSuffix: string;
      dailyQueuedCount: number;
      incrementDaily: () => void;
    }> = [];

    const includeMaster =
      Boolean(getActiveMt5TokenInfo().hash) &&
      (!specificTargetId || specificTargetId === 'ALL' || specificTargetId === 'master');
    if (includeMaster) {
      targets.push({
        id: 'master',
        label: mt5Heartbeat.accountLabel || 'Master Bridge',
        kind: 'master',
        enabled: true,
        lotSize: mt5Config.lotSize,
        tpMode: mt5Config.tpMode,
        maxDailyTrades: mt5Config.maxDailyTrades,
        symbolPrefix: mt5Config.symbolPrefix,
        symbolSuffix: mt5Config.symbolSuffix,
        dailyQueuedCount: mt5DailyQueuedCount,
        incrementDaily: () => {
          mt5DailyQueuedCount += 1;
        },
      });
    }

    for (const acc of mt5Accounts) {
      if (specificTargetId && specificTargetId !== 'ALL' && specificTargetId !== acc.id) continue;
      targets.push({
        id: acc.id,
        label: acc.label,
        kind: 'account',
        enabled: acc.enabled,
        lotSize: acc.lotSize,
        tpMode: acc.tpMode,
        maxDailyTrades: acc.maxDailyTrades,
        symbolPrefix: acc.symbolPrefix,
        symbolSuffix: acc.symbolSuffix,
        dailyQueuedCount: acc.dailyQueuedCount,
        incrementDaily: () => {
          acc.dailyQueuedCount += 1;
        },
      });
    }
    return targets;
  }

  function buildMt5StatusPayload(req: express.Request) {
    rollMt5DailyCounter();
    pruneExpiredMt5Commands();
    const tokInfo = getActiveMt5TokenInfo();
    const now = Date.now();

    // Prune very stale shared peers (keep up to 24h so Admin sees recently disconnected terminals)
    for (const [key, peer] of mt5SharedPeers.entries()) {
      if (now - peer.lastSeenAt > 24 * 60 * 60 * 1000) {
        mt5SharedPeers.delete(key);
      } else if (now - peer.lastSeenAt > MT5_HEARTBEAT_STALE_MS) {
        peer.connectedSince = null;
      }
    }
    if (mt5Heartbeat.lastSeenAt && now - mt5Heartbeat.lastSeenAt > MT5_HEARTBEAT_STALE_MS) {
      mt5Heartbeat.connectedSince = null;
    }

    const accountsView: Array<{
      id: string;
      kind: 'master' | 'account';
      label: string;
      accountLabel: string;
      currency: string;
      enabled: boolean;
      lotSize: number;
      tpMode: 'tp1' | 'tp2';
      maxDailyTrades: number;
      symbolPrefix: string;
      symbolSuffix: string;
      connected: boolean;
      connectedSince: number | null;
      lastSeenAt: number | null;
      lastPollGapMs: number | null;
      balance: number | null;
      equity: number | null;
      freeMargin: number | null;
      floatingProfit: number | null;
      openPositions: number | null;
      positions: Mt5LivePosition[];
      pendingOrders: Mt5LivePendingOrder[];
      telemetryAt: number | null;
      dailyQueuedCount: number;
      pendingCount: number;
      lastAckStatus: Mt5CommandStatus | null;
      lastAckAt: number | null;
      lastAckMessage: string;
      bridgeState: Mt5BridgeState;
      bridgeReason: string;
    }> = [];

    const masterPeers = Array.from(mt5SharedPeers.values()).sort((a, b) => b.lastSeenAt - a.lastSeenAt);
    const masterPendingCount = mt5Commands.filter(
      (c) => c.targetAccountId === 'master' && (c.status === 'QUEUED' || c.status === 'CLAIMED')
    ).length;

    if (tokInfo.hash) {
      if (masterPeers.length > 0) {
        for (const peer of masterPeers) {
          const peerConnected = now - peer.lastSeenAt <= MT5_HEARTBEAT_STALE_MS;
          const readiness = computeEaReadiness(
            peerConnected,
            mt5Config.enabled,
            true,
            mt5DailyQueuedCount,
            mt5Config.maxDailyTrades,
            true
          );
          accountsView.push({
            id: `master:${peer.peerKey}`,
            kind: 'master',
            label: peer.accountLabel || 'Master EA',
            accountLabel: peer.accountLabel || 'Master EA',
            currency: peer.currency || 'USD',
            enabled: true,
            lotSize: mt5Config.lotSize,
            tpMode: mt5Config.tpMode,
            maxDailyTrades: mt5Config.maxDailyTrades,
            symbolPrefix: mt5Config.symbolPrefix,
            symbolSuffix: mt5Config.symbolSuffix,
            connected: peerConnected,
            connectedSince: peerConnected ? peer.connectedSince : null,
            lastSeenAt: peer.lastSeenAt,
            lastPollGapMs: peer.lastPollGapMs,
            balance: peer.balance,
            equity: peer.equity,
            freeMargin: peer.freeMargin,
            floatingProfit: peer.floatingProfit,
            openPositions: peer.openPositions,
            positions: peerConnected ? peer.positions : [],
            pendingOrders: peerConnected ? peer.pendingOrders : [],
            telemetryAt: peer.telemetryAt,
            dailyQueuedCount: mt5DailyQueuedCount,
            pendingCount: masterPendingCount,
            lastAckStatus: peer.lastAckStatus,
            lastAckAt: peer.lastAckAt,
            lastAckMessage: peer.lastAckMessage,
            bridgeState: readiness.state,
            bridgeReason: readiness.reason,
          });
        }
      } else {
        const masterConnected = Boolean(
          mt5Heartbeat.lastSeenAt && now - mt5Heartbeat.lastSeenAt <= MT5_HEARTBEAT_STALE_MS
        );
        const readiness = computeEaReadiness(
          masterConnected,
          mt5Config.enabled,
          true,
          mt5DailyQueuedCount,
          mt5Config.maxDailyTrades,
          true
        );
        accountsView.push({
          id: 'master',
          kind: 'master',
          label: mt5Heartbeat.accountLabel || 'Master Bridge EA',
          accountLabel: mt5Heartbeat.accountLabel || '',
          currency: mt5Heartbeat.currency || 'USD',
          enabled: true,
          lotSize: mt5Config.lotSize,
          tpMode: mt5Config.tpMode,
          maxDailyTrades: mt5Config.maxDailyTrades,
          symbolPrefix: mt5Config.symbolPrefix,
          symbolSuffix: mt5Config.symbolSuffix,
          connected: masterConnected,
          connectedSince: masterConnected ? mt5Heartbeat.connectedSince : null,
          lastSeenAt: mt5Heartbeat.lastSeenAt,
          lastPollGapMs: mt5Heartbeat.lastPollGapMs,
          balance: mt5Heartbeat.balance,
          equity: mt5Heartbeat.equity,
          freeMargin: mt5Heartbeat.freeMargin,
          floatingProfit: mt5Heartbeat.floatingProfit,
          openPositions: mt5Heartbeat.openPositions,
          positions: masterConnected ? mt5Heartbeat.positions : [],
          pendingOrders: masterConnected ? mt5Heartbeat.pendingOrders : [],
          telemetryAt: mt5Heartbeat.telemetryAt,
          dailyQueuedCount: mt5DailyQueuedCount,
          pendingCount: masterPendingCount,
          lastAckStatus: mt5Heartbeat.lastAckStatus,
          lastAckAt: mt5Heartbeat.lastAckAt,
          lastAckMessage: mt5Heartbeat.lastAckMessage,
          bridgeState: readiness.state,
          bridgeReason: readiness.reason,
        });
      }
    }

    for (const acc of mt5Accounts) {
      if (acc.lastSeenAt && now - acc.lastSeenAt > MT5_HEARTBEAT_STALE_MS) {
        acc.connectedSince = null;
      }
      const accConnected = Boolean(
        acc.lastSeenAt && now - acc.lastSeenAt <= MT5_HEARTBEAT_STALE_MS
      );
      const readiness = computeEaReadiness(
        accConnected,
        mt5Config.enabled,
        acc.enabled,
        acc.dailyQueuedCount,
        acc.maxDailyTrades,
        true
      );
      const accPending = mt5Commands.filter(
        (c) => c.targetAccountId === acc.id && (c.status === 'QUEUED' || c.status === 'CLAIMED')
      ).length;
      accountsView.push({
        id: acc.id,
        kind: 'account',
        label: acc.label,
        accountLabel: acc.accountLabel,
        currency: acc.currency || 'USD',
        enabled: acc.enabled,
        lotSize: acc.lotSize,
        tpMode: acc.tpMode,
        maxDailyTrades: acc.maxDailyTrades,
        symbolPrefix: acc.symbolPrefix,
        symbolSuffix: acc.symbolSuffix,
        connected: accConnected,
        connectedSince: accConnected ? acc.connectedSince : null,
        lastSeenAt: acc.lastSeenAt,
        lastPollGapMs: acc.lastPollGapMs,
        balance: acc.balance,
        equity: acc.equity,
        freeMargin: acc.freeMargin,
        floatingProfit: acc.floatingProfit,
        openPositions: acc.openPositions,
        positions: accConnected ? acc.positions : [],
        pendingOrders: accConnected ? acc.pendingOrders : [],
        telemetryAt: acc.telemetryAt,
        dailyQueuedCount: acc.dailyQueuedCount,
        pendingCount: accPending,
        lastAckStatus: acc.lastAckStatus,
        lastAckAt: acc.lastAckAt,
        lastAckMessage: acc.lastAckMessage,
        bridgeState: readiness.state,
        bridgeReason: readiness.reason,
      });
    }

    const onlineAccounts = accountsView.filter((a) => a.connected);
    const readyAccounts = accountsView.filter((a) => a.bridgeState === 'READY');
    const totalOpenPositions = onlineAccounts.reduce(
      (sum, a) => sum + (typeof a.openPositions === 'number' ? a.openPositions : 0),
      0
    );
    const mostRecentSeen = accountsView.reduce<number | null>(
      (max, a) => (a.lastSeenAt && (!max || a.lastSeenAt > max) ? a.lastSeenAt : max),
      null
    );
    const connected = onlineAccounts.length > 0;
    const pendingCount = mt5Commands.filter(
      (c) => c.status === 'QUEUED' || c.status === 'CLAIMED'
    ).length;

    let bridgeState: Mt5BridgeState = 'OFFLINE';
    let bridgeVerdict = 'Koi MT5 EA online nahi hai — trade abhi nahi jayegi.';
    if (!hasAnyMt5BridgeToken()) {
      bridgeState = 'NO_TOKEN';
      bridgeVerdict = 'Token banayein ya "+ Add EA Account" se account jodein.';
    } else if (readyAccounts.length > 0) {
      bridgeState = 'READY';
      bridgeVerdict =
        readyAccounts.length === 1
          ? 'Bridge ekadam sahi chal raha hai — trade milegi to 1 connected EA par jayegi.'
          : `Bridge ekadam sahi chal raha hai — trade milegi to ${readyAccounts.length} connected EAs par ek sath jayegi.`;
    } else if (onlineAccounts.length > 0 && !mt5Config.enabled) {
      bridgeState = 'PAUSED';
      bridgeVerdict = `${onlineAccounts.length} EA online hai, par Auto-Trade OFF hai — trade bhejne ke liye ON karein.`;
    } else if (onlineAccounts.length > 0 && onlineAccounts.every((a) => !a.enabled)) {
      bridgeState = 'PAUSED';
      bridgeVerdict = `${onlineAccounts.length} EA online hai, par sab accounts Paused hain.`;
    } else if (onlineAccounts.length > 0) {
      bridgeState = 'LIMIT_REACHED';
      bridgeVerdict = 'Online EAs ki aaj ki daily trade limit full ho chuki hai.';
    }

    const tradingWindowStatus = evaluateMt5TradingWindow(now);
    if (bridgeState === 'READY' && !tradingWindowStatus.open) {
      bridgeState = 'PAUSED';
      bridgeVerdict = `Window paused: ${tradingWindowStatus.reason}`;
    }

    return {
      ok: true,
      config: {
        ...mt5Config,
        tradingWindow: {
          ...mt5Config.tradingWindow,
          sessions: { ...mt5Config.tradingWindow.sessions },
        },
        executionRules: { ...mt5Config.executionRules },
      },
      tradingWindowStatus,
      tokenConfigured: hasAnyMt5BridgeToken(),
      masterTokenConfigured: Boolean(tokInfo.hash),
      tokenSource: tokInfo.source,
      onlineEaCount: onlineAccounts.length,
      readyEaCount: readyAccounts.length,
      totalEaCount: accountsView.length,
      totalOpenPositions,
      bridgeReady: readyAccounts.length > 0,
      bridgeState,
      bridgeVerdict,
      serverAutoEngine: {
        available: serverAutoState.available,
        running: serverAutoState.running,
        lastScanAt: serverAutoState.lastScanAt,
        lastSource: serverAutoState.lastSource,
        lastError: serverAutoState.lastError,
        scansCount: serverAutoState.scansCount,
        trackedOpenCount: serverAutoOpenedKeys.size,
        activeEngines: getEffectiveEngineEnabled(),
      },
      heartbeat: {
        connected,
        lastSeenAt: mostRecentSeen,
        accountLabel:
          onlineAccounts.length > 1
            ? `${onlineAccounts.length} EAs Online`
            : onlineAccounts[0]?.accountLabel || mt5Heartbeat.accountLabel,
        balance: onlineAccounts.length === 1 ? onlineAccounts[0].balance : mt5Heartbeat.balance,
        openPositions: connected ? totalOpenPositions : mt5Heartbeat.openPositions,
      },
      accounts: accountsView,
      serverUrl: resolveSafeServerUrl(req),
      dailyQueuedCount: mt5DailyQueuedCount,
      pendingCount,
      logs: mt5Commands.slice(0, 30).map((c) => ({
        commandId: c.commandId,
        signalId: c.signalId,
        targetAccountId: c.targetAccountId,
        targetAccountLabel: c.targetAccountLabel,
        action: c.action,
        symbol: c.symbol,
        brokerSymbol: c.brokerSymbol,
        side: c.side,
        timeframe: c.timeframe,
        lotSize: c.lotSize,
        entry: c.entry,
        stopLoss: c.stopLoss,
        takeProfit: c.takeProfit,
        tpMode: c.tpMode,
        engine: c.engine,
        closeReason: c.closeReason,
        targetTicket: c.targetTicket,
        trailStage: c.trailStage,
        trailLabel: c.trailLabel,
        dryRun: c.dryRun,
        status: c.status,
        ticket: c.ticket,
        filledPrice: c.filledPrice,
        error: c.error,
        deliveredCount: c.peerAcks
          ? Object.values(c.peerAcks).filter((a) => isMt5SuccessStatus(a.status)).length
          : isMt5SuccessStatus(c.status)
          ? 1
          : 0,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
    };
  }

  function buildMt5EaSource(serverUrl: string): string {
    const cleanUrl = /^https?:\/\/[A-Za-z0-9.\-:]+$/.test(serverUrl)
      ? serverUrl
      : 'https://your-app-url.run.app';
    return `//+------------------------------------------------------------------+
//|                                          ArkAlgo_MT5_Bridge.mq5  |
//|   Ark Algo v3.00 — Same-Price Pending + Synced 3-Stage BE+       |
//+------------------------------------------------------------------+
#property copyright "Ark Algo"
#property version   "3.00"
#property strict

#include <Trade\\Trade.mqh>

input string InpServerUrl             = "${cleanUrl}"; // Ark Algo Server URL (no trailing slash)
input string InpBridgeToken           = "";            // Paste Bridge Token from MT5 Bridge panel
input int    InpPollMs                = 250;           // Fast order poll interval in ms (150-5000)
input int    InpTelemetryMs           = 1500;          // Live account & positions sync interval (ms)
input double InpDefaultLot            = 0.01;          // Fallback lot size if server sends 0
input int    InpMaxSpreadPoints       = 80;            // Max allowed spread in points (0 = disabled)
input int    InpSlippagePoints        = 30;            // Max slippage deviation in points
input bool   InpSingleTradePerSymbol  = true;          // Block 2nd open trade on same symbol
input bool   InpFillRelativeSLTP      = true;          // Anchor SL/TP distance to fill price for MARKET orders
input bool   InpSamePricePending      = true;          // Fallback: place PENDING at exact entry if drifted
input int    InpPendingExpiryMinutes  = 5;             // Pending order wait window (2-5 min, auto-cancel)
input double InpEntryTolUsd           = 0.35;          // Direct market tolerance vs signal entry ($)
input double InpCancelAtTpPct         = 75.0;          // Cancel waiting order if price reached X% of TP
input bool   InpLocalBeSync           = true;          // Backup 3-Stage Smart BE+ inside MT5 (synced with panel)
input long   InpMagicNumber           = 20261219;      // Magic number for Ark Algo trades
input string InpSymbolPrefix          = "";            // Optional broker symbol prefix
input string InpSymbolSuffix          = "";            // Optional broker symbol suffix (e.g. m)

#define MAX_VTRAIL 16
#define MAX_HOLD   12
#define MAX_PEND   16
#define MAX_PEAK   32

CTrade   g_trade;
string   g_seenIds[200];
int      g_seenPtr = 0;
datetime g_lastAuthWarn = 0;
datetime g_lastAllowWarn = 0;
ulong    g_lastTelemetryMs = 0;

// Dynamic synced rules from Ark Algo panel (updated every poll automatically)
bool     g_ruleSamePrice   = true;
int      g_ruleExpirySec   = 300;
double   g_ruleEntryTolUsd = 0.35;
double   g_ruleCancelTpPct = 75.0;
bool     g_ruleBeEnabled   = true;
double   g_ruleBeS1Trig    = 1.50;
double   g_ruleBeS1Lock    = 0.35;
double   g_ruleBeS2Trig    = 3.00;
double   g_ruleBeS2Pct     = 55.0;
double   g_ruleBeS3Trig    = 5.50;
double   g_ruleBeS3Pct     = 75.0;

// Virtual trailing SL guard (protects trades inside broker stops/freeze level)
bool     g_vtActive[MAX_VTRAIL];
string   g_vtSym[MAX_VTRAIL];
string   g_vtSide[MAX_VTRAIL];
double   g_vtSl[MAX_VTRAIL];
datetime g_vtLastModTry[MAX_VTRAIL];

// Per-ticket peak price & BE stage tracker for synced local 3-Stage Smart BE+
ulong    g_peakTicket[MAX_PEAK];
double   g_peakPrice[MAX_PEAK];
int      g_peakStage[MAX_PEAK];
datetime g_peakLastModTry[MAX_PEAK];

// Active real MT5 Pending Orders tracked for strict 2-5 min expiry & TP/SL auto-cancel
bool     g_pendActive[MAX_PEND];
ulong    g_pendTicket[MAX_PEND];
string   g_pendCmdId[MAX_PEND];
string   g_pendSym[MAX_PEND];
string   g_pendSide[MAX_PEND];
double   g_pendEntry[MAX_PEND];
double   g_pendSl[MAX_PEND];
double   g_pendTp[MAX_PEND];
datetime g_pendExpireAt[MAX_PEND];

// In-memory exact-price watcher fallback (only when entry is inside broker stops level)
bool     g_holdActive[MAX_HOLD];
string   g_holdCmdId[MAX_HOLD];
string   g_holdSigId[MAX_HOLD];
string   g_holdSym[MAX_HOLD];
string   g_holdSide[MAX_HOLD];
string   g_holdTf[MAX_HOLD];
string   g_holdEngine[MAX_HOLD];
double   g_holdLot[MAX_HOLD];
double   g_holdEntry[MAX_HOLD];
double   g_holdSl[MAX_HOLD];
double   g_holdTp[MAX_HOLD];
datetime g_holdExpireAt[MAX_HOLD];

string TrimSlash(string s)
{
   while(StringLen(s) > 0 && StringSubstr(s, StringLen(s) - 1, 1) == "/")
      s = StringSubstr(s, 0, StringLen(s) - 1);
   return s;
}

bool AlreadySeen(string id)
{
   if(StringLen(id) == 0) return false;
   for(int i = 0; i < 200; i++)
      if(g_seenIds[i] == id) return true;
   return false;
}

void MarkSeen(string id)
{
   if(StringLen(id) == 0) return;
   g_seenIds[g_seenPtr] = id;
   g_seenPtr = (g_seenPtr + 1) % 200;
}

string JsonGetRaw(string json, string key)
{
   string needle = "\\"" + key + "\\":";
   int pos = StringFind(json, needle);
   if(pos < 0) return "";
   pos += StringLen(needle);
   while(pos < StringLen(json) && (StringSubstr(json, pos, 1) == " " || StringSubstr(json, pos, 1) == "\\t"))
      pos++;
   if(pos >= StringLen(json)) return "";
   if(StringSubstr(json, pos, 1) == "\\"")
   {
      int start = pos + 1;
      int end = start;
      while(end < StringLen(json))
      {
         string ch = StringSubstr(json, end, 1);
         if(ch == "\\\\" && end + 1 < StringLen(json)) { end += 2; continue; }
         if(ch == "\\"") break;
         end++;
      }
      return StringSubstr(json, start, end - start);
   }
   int end = pos;
   while(end < StringLen(json))
   {
      string ch = StringSubstr(json, end, 1);
      if(ch == "," || ch == "}" || ch == "]" || ch == " " || ch == "\\r" || ch == "\\n")
         break;
      end++;
   }
   return StringSubstr(json, pos, end - pos);
}

string JsonEscape(string s)
{
   StringReplace(s, "\\\\", "\\\\\\\\");
   StringReplace(s, "\\"", "'");
   StringReplace(s, "\\r", " ");
   StringReplace(s, "\\n", " ");
   return s;
}

string UrlEncodeBasic(string s)
{
   StringReplace(s, " ", "%20");
   StringReplace(s, "#", "%23");
   StringReplace(s, "&", "%26");
   StringReplace(s, "+", "%2B");
   return s;
}

void SyncRulesFromJson(string json)
{
   string sp = JsonGetRaw(json, "samePricePending");
   if(sp == "true")  g_ruleSamePrice = true;
   if(sp == "false") g_ruleSamePrice = false;

   string expStr = JsonGetRaw(json, "pendingExpiryMinutes");
   if(StringLen(expStr) > 0)
   {
      int mins = (int)StringToInteger(expStr);
      if(mins >= 2 && mins <= 5) g_ruleExpirySec = mins * 60;
   }

   string tolStr = JsonGetRaw(json, "entryTolUsd");
   if(StringLen(tolStr) > 0)
   {
      double tol = StringToDouble(tolStr);
      if(tol >= 0.05 && tol <= 3.0) g_ruleEntryTolUsd = tol;
   }

   string tpStr = JsonGetRaw(json, "cancelAtTpPct");
   if(StringLen(tpStr) > 0)
   {
      double pct = StringToDouble(tpStr);
      if(pct >= 30.0 && pct <= 95.0) g_ruleCancelTpPct = pct;
   }

   string beStr = JsonGetRaw(json, "beSyncEnabled");
   if(beStr == "true")  g_ruleBeEnabled = true;
   if(beStr == "false") g_ruleBeEnabled = false;

   string v = "";
   v = JsonGetRaw(json, "beS1Trig"); if(StringLen(v) > 0) { double d = StringToDouble(v); if(d >= 0.5 && d <= 10.0) g_ruleBeS1Trig = d; }
   v = JsonGetRaw(json, "beS1Lock"); if(StringLen(v) > 0) { double d = StringToDouble(v); if(d >= 0.05 && d < g_ruleBeS1Trig) g_ruleBeS1Lock = d; }
   v = JsonGetRaw(json, "beS2Trig"); if(StringLen(v) > 0) { double d = StringToDouble(v); if(d >= 1.5 && d <= 20.0) g_ruleBeS2Trig = d; }
   v = JsonGetRaw(json, "beS2Pct");  if(StringLen(v) > 0) { double d = StringToDouble(v); if(d >= 25.0 && d <= 85.0) g_ruleBeS2Pct = d; }
   v = JsonGetRaw(json, "beS3Trig"); if(StringLen(v) > 0) { double d = StringToDouble(v); if(d >= 3.0 && d <= 40.0) g_ruleBeS3Trig = d; }
   v = JsonGetRaw(json, "beS3Pct");  if(StringLen(v) > 0) { double d = StringToDouble(v); if(d >= 40.0 && d <= 95.0) g_ruleBeS3Pct = d; }
}

double NormalizeLot(string sym, double requested)
{
   double minLot  = SymbolInfoDouble(sym, SYMBOL_VOLUME_MIN);
   double maxLot  = SymbolInfoDouble(sym, SYMBOL_VOLUME_MAX);
   double stepLot = SymbolInfoDouble(sym, SYMBOL_VOLUME_STEP);
   if(stepLot <= 0) stepLot = 0.01;
   double lot = requested > 0 ? requested : InpDefaultLot;
   lot = MathFloor(lot / stepLot + 0.0000001) * stepLot;
   if(lot < minLot) lot = minLot;
   if(lot > maxLot) lot = maxLot;
   int lotDigits = (stepLot < 0.01) ? 3 : (stepLot < 0.1 ? 2 : 1);
   return NormalizeDouble(lot, lotDigits);
}

int CountOpenArkPositions()
{
   int count = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket > 0 && PositionGetInteger(POSITION_MAGIC) == InpMagicNumber)
         count++;
   }
   return count;
}

int CountOpenArkPositionsForSymbol(string sym)
{
   int count = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket > 0 &&
         PositionGetInteger(POSITION_MAGIC) == InpMagicNumber &&
         PositionGetString(POSITION_SYMBOL) == sym)
         count++;
   }
   return count;
}

int CountOpenArkPositionsForSide(string sym, string side)
{
   int count = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;
      if(PositionGetString(POSITION_SYMBOL) != sym) continue;
      long posType = PositionGetInteger(POSITION_TYPE);
      if(side == "BUY" && posType != POSITION_TYPE_BUY) continue;
      if(side == "SELL" && posType != POSITION_TYPE_SELL) continue;
      count++;
   }
   return count;
}

int CountArkPendingForSymbol(string sym)
{
   int count = 0;
   for(int i = OrdersTotal() - 1; i >= 0; i--)
   {
      ulong ticket = OrderGetTicket(i);
      if(ticket == 0) continue;
      if(OrderGetInteger(ORDER_MAGIC) != InpMagicNumber) continue;
      if(OrderGetString(ORDER_SYMBOL) == sym) count++;
   }
   return count;
}

int FindPeakSlot(ulong ticket, double entryPrice, string side)
{
   int freeIdx = -1;
   for(int i = 0; i < MAX_PEAK; i++)
   {
      if(g_peakTicket[i] == ticket) return i;
      if(g_peakTicket[i] == 0 && freeIdx < 0) freeIdx = i;
   }
   if(freeIdx < 0) freeIdx = 0;
   g_peakTicket[freeIdx] = ticket;
   g_peakPrice[freeIdx] = entryPrice;
   g_peakStage[freeIdx] = 0;
   g_peakLastModTry[freeIdx] = 0;
   return freeIdx;
}

int GetPeakStageForTicket(ulong ticket)
{
   for(int i = 0; i < MAX_PEAK; i++)
      if(g_peakTicket[i] == ticket) return g_peakStage[i];
   return 0;
}

void PrunePeakSlots()
{
   for(int i = 0; i < MAX_PEAK; i++)
   {
      if(g_peakTicket[i] == 0) continue;
      if(!PositionSelectByTicket(g_peakTicket[i]))
      {
         g_peakTicket[i] = 0;
         g_peakPrice[i] = 0;
         g_peakStage[i] = 0;
         g_peakLastModTry[i] = 0;
      }
   }
}

double UsdMoveToPriceDist(string sym, double usdAt001)
{
   double tickVal = SymbolInfoDouble(sym, SYMBOL_TRADE_TICK_VALUE);
   double tickSz  = SymbolInfoDouble(sym, SYMBOL_TRADE_TICK_SIZE);
   if(tickVal > 0 && tickSz > 0)
   {
      double perPointUsd001 = tickVal * 0.01;
      if(perPointUsd001 > 0) return (usdAt001 / perPointUsd001) * tickSz;
   }
   return usdAt001;
}

double PriceDistToUsd001(string sym, double priceDist)
{
   double tickVal = SymbolInfoDouble(sym, SYMBOL_TRADE_TICK_VALUE);
   double tickSz  = SymbolInfoDouble(sym, SYMBOL_TRADE_TICK_SIZE);
   if(tickVal > 0 && tickSz > 0)
      return (priceDist / tickSz) * tickVal * 0.01;
   return priceDist;
}

void ClearVirtualTrail(string targetSym, string side)
{
   for(int k = 0; k < MAX_VTRAIL; k++)
   {
      if(!g_vtActive[k]) continue;
      bool symMatch = (targetSym == "ALL" || g_vtSym[k] == targetSym);
      bool sideMatch = (side == "ANY" || g_vtSide[k] == side);
      if(symMatch && sideMatch)
      {
         g_vtActive[k] = false;
         g_vtSym[k] = "";
         g_vtSide[k] = "";
         g_vtSl[k] = 0;
         g_vtLastModTry[k] = 0;
      }
   }
}

bool SetVirtualTrail(string sym, string side, double newSl)
{
   if(newSl <= 0 || (side != "BUY" && side != "SELL")) return false;
   int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
   double point = SymbolInfoDouble(sym, SYMBOL_POINT);
   double normSl = NormalizeDouble(newSl, digits);
   int slot = -1;
   int freeSlot = -1;
   for(int k = 0; k < MAX_VTRAIL; k++)
   {
      if(g_vtActive[k] && g_vtSym[k] == sym && g_vtSide[k] == side) { slot = k; break; }
      if(!g_vtActive[k] && freeSlot < 0) freeSlot = k;
   }
   if(slot >= 0)
   {
      if(side == "BUY" && normSl <= g_vtSl[slot] + point * 0.5) return false;
      if(side == "SELL" && normSl >= g_vtSl[slot] - point * 0.5) return false;
      g_vtSl[slot] = normSl;
      g_vtLastModTry[slot] = 0;
      return true;
   }
   if(freeSlot < 0) freeSlot = 0;
   g_vtActive[freeSlot] = true;
   g_vtSym[freeSlot] = sym;
   g_vtSide[freeSlot] = side;
   g_vtSl[freeSlot] = normSl;
   g_vtLastModTry[freeSlot] = 0;
   return true;
}

// Local 3-Stage Smart BE+ backup synced directly with panel thresholds
void CheckLocalSmartBe()
{
   if(!g_ruleBeEnabled) return;
   PrunePeakSlots();
   datetime now = TimeCurrent();

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;

      string sym = PositionGetString(POSITION_SYMBOL);
      if(!SymbolSelect(sym, true)) continue;
      long posType = PositionGetInteger(POSITION_TYPE);
      bool isBuy = (posType == POSITION_TYPE_BUY);
      string side = isBuy ? "BUY" : "SELL";
      double entry = PositionGetDouble(POSITION_PRICE_OPEN);
      double curSl = PositionGetDouble(POSITION_SL);
      double curTp = PositionGetDouble(POSITION_TP);
      double bid = SymbolInfoDouble(sym, SYMBOL_BID);
      double ask = SymbolInfoDouble(sym, SYMBOL_ASK);
      double livePx = isBuy ? bid : ask;
      if(livePx <= 0 || entry <= 0) continue;

      int slot = FindPeakSlot(ticket, entry, side);
      if(isBuy && livePx > g_peakPrice[slot]) g_peakPrice[slot] = livePx;
      if(!isBuy && livePx < g_peakPrice[slot]) g_peakPrice[slot] = livePx;

      double peakDist = isBuy ? (g_peakPrice[slot] - entry) : (entry - g_peakPrice[slot]);
      if(peakDist <= 0) continue;
      double peakUsd = PriceDistToUsd001(sym, peakDist);

      int targetStage = 0;
      double lockUsd = 0.0;
      if(peakUsd >= g_ruleBeS3Trig)
      {
         targetStage = 3;
         lockUsd = peakUsd * (g_ruleBeS3Pct / 100.0);
      }
      else if(peakUsd >= g_ruleBeS2Trig)
      {
         targetStage = 2;
         lockUsd = MathMax(g_ruleBeS2Trig * (g_ruleBeS2Pct / 100.0), peakUsd * (g_ruleBeS2Pct / 100.0));
      }
      else if(peakUsd >= g_ruleBeS1Trig)
      {
         targetStage = 1;
         double trailGap = MathMax(0.25, g_ruleBeS1Trig - g_ruleBeS1Lock + 0.10);
         lockUsd = MathMax(g_ruleBeS1Lock, peakUsd - trailGap);
      }
      if(targetStage <= 0 || lockUsd <= 0) continue;

      int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
      double point = SymbolInfoDouble(sym, SYMBOL_POINT);
      double lockDist = UsdMoveToPriceDist(sym, lockUsd);
      double targetSl = NormalizeDouble(isBuy ? (entry + lockDist) : (entry - lockDist), digits);

      bool betterThanBroker = (curSl <= 0) || (isBuy ? (targetSl > curSl + point * 0.5) : (targetSl < curSl - point * 0.5));
      if(!betterThanBroker)
      {
         if(targetStage > g_peakStage[slot]) g_peakStage[slot] = targetStage;
         continue;
      }

      if(targetStage > g_peakStage[slot]) g_peakStage[slot] = targetStage;
      SetVirtualTrail(sym, side, targetSl);

      if(now - g_peakLastModTry[slot] < 1) continue;
      long stopsLevel = SymbolInfoInteger(sym, SYMBOL_TRADE_STOPS_LEVEL);
      long freezeLevel = SymbolInfoInteger(sym, SYMBOL_TRADE_FREEZE_LEVEL);
      double minDist = (double)MathMax(stopsLevel, freezeLevel) * point;
      bool canMod = isBuy ? (targetSl < bid - minDist) : (targetSl > ask + minDist);
      if(!canMod) continue;

      g_peakLastModTry[slot] = now;
      g_trade.SetExpertMagicNumber(InpMagicNumber);
      if(g_trade.PositionModify(ticket, targetSl, curTp))
      {
         Print("ArkAlgo BE+ Stage ", targetStage, " SYNCED ", sym, " ", side, " SL -> ", DoubleToString(targetSl, digits), " ticket=", ticket);
      }
   }
}

void CheckVirtualTrails()
{
   datetime now = TimeCurrent();
   for(int k = 0; k < MAX_VTRAIL; k++)
   {
      if(!g_vtActive[k]) continue;
      string sym = g_vtSym[k];
      string side = g_vtSide[k];
      double targetSl = g_vtSl[k];
      if(CountOpenArkPositionsForSide(sym, side) == 0)
      {
         g_vtActive[k] = false; g_vtSym[k] = ""; g_vtSide[k] = ""; g_vtSl[k] = 0; g_vtLastModTry[k] = 0;
         continue;
      }
      if(!SymbolSelect(sym, true)) continue;
      int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
      double point = SymbolInfoDouble(sym, SYMBOL_POINT);
      long stopsLevel = SymbolInfoInteger(sym, SYMBOL_TRADE_STOPS_LEVEL);
      long freezeLevel = SymbolInfoInteger(sym, SYMBOL_TRADE_FREEZE_LEVEL);
      double minDist = (double)MathMax(stopsLevel, freezeLevel) * point;
      double ask = SymbolInfoDouble(sym, SYMBOL_ASK);
      double bid = SymbolInfoDouble(sym, SYMBOL_BID);
      if(ask <= 0 || bid <= 0) continue;

      bool hitVirtualStop = (side == "BUY") ? (bid <= targetSl) : (ask >= targetSl);
      g_trade.SetExpertMagicNumber(InpMagicNumber);
      g_trade.SetDeviationInPoints(InpSlippagePoints);
      g_trade.SetTypeFillingBySymbol(sym);

      if(hitVirtualStop)
      {
         int remaining = 0;
         for(int i = PositionsTotal() - 1; i >= 0; i--)
         {
            ulong ticket = PositionGetTicket(i);
            if(ticket == 0 || PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;
            if(PositionGetString(POSITION_SYMBOL) != sym) continue;
            long posType = PositionGetInteger(POSITION_TYPE);
            if(side == "BUY" && posType != POSITION_TYPE_BUY) continue;
            if(side == "SELL" && posType != POSITION_TYPE_SELL) continue;
            if(g_trade.PositionClose(ticket, InpSlippagePoints))
               Print("ArkAlgo VIRTUAL BE+ CLOSE ", sym, " ", side, " @ ", DoubleToString(g_trade.ResultPrice(), digits), " ticket=", ticket);
            else
               remaining++;
         }
         if(remaining == 0)
         {
            g_vtActive[k] = false; g_vtSym[k] = ""; g_vtSide[k] = ""; g_vtSl[k] = 0; g_vtLastModTry[k] = 0;
         }
         continue;
      }

      if(now - g_vtLastModTry[k] < 1) continue;
      bool canModify = (side == "BUY") ? (targetSl < bid - minDist) : (targetSl > ask + minDist);
      if(!canModify) continue;
      g_vtLastModTry[k] = now;
      for(int i = PositionsTotal() - 1; i >= 0; i--)
      {
         ulong ticket = PositionGetTicket(i);
         if(ticket == 0 || PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;
         if(PositionGetString(POSITION_SYMBOL) != sym) continue;
         long posType = PositionGetInteger(POSITION_TYPE);
         if(side == "BUY" && posType != POSITION_TYPE_BUY) continue;
         if(side == "SELL" && posType != POSITION_TYPE_SELL) continue;
         double curSl = PositionGetDouble(POSITION_SL);
         double curTp = PositionGetDouble(POSITION_TP);
         if(side == "BUY" && curSl > 0 && targetSl <= curSl + point * 0.5) continue;
         if(side == "SELL" && curSl > 0 && targetSl >= curSl - point * 0.5) continue;
         g_trade.PositionModify(ticket, targetSl, curTp);
      }
   }
}

void ClearPendSlot(int idx)
{
   if(idx < 0 || idx >= MAX_PEND) return;
   g_pendActive[idx] = false;
   g_pendTicket[idx] = 0;
   g_pendCmdId[idx] = "";
   g_pendSym[idx] = "";
   g_pendSide[idx] = "";
   g_pendEntry[idx] = 0;
   g_pendSl[idx] = 0;
   g_pendTp[idx] = 0;
   g_pendExpireAt[idx] = 0;
}

datetime GetTrackedPendingExpiry(ulong ticket)
{
   for(int i = 0; i < MAX_PEND; i++)
      if(g_pendActive[i] && g_pendTicket[i] == ticket) return g_pendExpireAt[i];
   return 0;
}

void TrackPendingOrder(ulong ticket, string cmdId, string sym, string side, double entry, double sl, double tp, int expirySec)
{
   int slot = -1;
   for(int i = 0; i < MAX_PEND; i++)
   {
      if(g_pendActive[i] && g_pendTicket[i] == ticket) { slot = i; break; }
      if(!g_pendActive[i] && slot < 0) slot = i;
   }
   if(slot < 0) slot = 0;
   g_pendActive[slot] = true;
   g_pendTicket[slot] = ticket;
   g_pendCmdId[slot] = cmdId;
   g_pendSym[slot] = sym;
   g_pendSide[slot] = side;
   g_pendEntry[slot] = entry;
   g_pendSl[slot] = sl;
   g_pendTp[slot] = tp;
   g_pendExpireAt[slot] = TimeCurrent() + MathMax(120, MathMin(300, expirySec));
}

void CancelPendingOrdersForSymbol(string targetSym, string reason)
{
   g_trade.SetExpertMagicNumber(InpMagicNumber);
   for(int i = OrdersTotal() - 1; i >= 0; i--)
   {
      ulong ticket = OrderGetTicket(i);
      if(ticket == 0 || OrderGetInteger(ORDER_MAGIC) != InpMagicNumber) continue;
      string ordSym = OrderGetString(ORDER_SYMBOL);
      if(targetSym != "ALL" && ordSym != targetSym) continue;
      g_trade.OrderDelete(ticket);
      Print("ArkAlgo PENDING CANCELLED ", ordSym, " ticket=", ticket, " (", reason, ")");
   }
   for(int p = 0; p < MAX_PEND; p++)
   {
      if(!g_pendActive[p]) continue;
      if(targetSym == "ALL" || g_pendSym[p] == targetSym)
      {
         SendAck(g_pendCmdId[p], "SKIPPED", (string)g_pendTicket[p], 0, "Pending cancelled: " + reason);
         ClearPendSlot(p);
      }
   }
}

void CheckPendingOrders()
{
   datetime now = TimeCurrent();
   g_trade.SetExpertMagicNumber(InpMagicNumber);
   for(int p = 0; p < MAX_PEND; p++)
   {
      if(!g_pendActive[p]) continue;
      ulong ticket = g_pendTicket[p];
      if(!OrderSelect(ticket))
      {
         // Either filled into a position or deleted externally
         ClearPendSlot(p);
         continue;
      }
      string sym = g_pendSym[p];
      string side = g_pendSide[p];
      double entryRef = g_pendEntry[p];
      double slRaw = g_pendSl[p];
      double tpRaw = g_pendTp[p];

      if(now >= g_pendExpireAt[p])
      {
         g_trade.OrderDelete(ticket);
         SendAck(g_pendCmdId[p], "SKIPPED", (string)ticket, 0, "Pending expired (" + IntegerToString(g_ruleExpirySec / 60) + " min) without fill.");
         Print("ArkAlgo PENDING EXPIRED ", sym, " ticket=", ticket);
         ClearPendSlot(p);
         continue;
      }

      if(!SymbolSelect(sym, true)) continue;
      double ask = SymbolInfoDouble(sym, SYMBOL_ASK);
      double bid = SymbolInfoDouble(sym, SYMBOL_BID);
      if(ask <= 0 || bid <= 0) continue;
      double livePx = (side == "BUY") ? ask : bid;

      double tpDist = MathAbs(tpRaw - entryRef);
      if(g_ruleCancelTpPct > 0 && tpDist > 0)
      {
         double progPct = ((side == "BUY") ? (livePx - entryRef) / tpDist : (entryRef - livePx) / tpDist) * 100.0;
         if(progPct >= g_ruleCancelTpPct)
         {
            g_trade.OrderDelete(ticket);
            SendAck(g_pendCmdId[p], "SKIPPED", (string)ticket, livePx, "Pending cancelled: ran past " + DoubleToString(g_ruleCancelTpPct, 0) + "% of TP.");
            Print("ArkAlgo PENDING CANCELLED (TP RUN) ", sym, " ticket=", ticket);
            ClearPendSlot(p);
            continue;
         }
      }

      bool slCross = (side == "BUY") ? (bid <= slRaw) : (ask >= slRaw);
      if(slCross)
      {
         g_trade.OrderDelete(ticket);
         SendAck(g_pendCmdId[p], "SKIPPED", (string)ticket, livePx, "Pending cancelled: price crossed SL.");
         Print("ArkAlgo PENDING CANCELLED (SL) ", sym, " ticket=", ticket);
         ClearPendSlot(p);
         continue;
      }
   }
}

void CloseArkPositions(string targetSym, ulong targetTicket, string &lastTicketOut, double &lastPriceOut, int &closedCountOut, string &lastErrOut)
{
   closedCountOut = 0;
   lastTicketOut = "";
   lastPriceOut = 0;
   lastErrOut = "";
   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePoints);

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;
      if(targetTicket > 0 && ticket != targetTicket) continue;
      string posSym = PositionGetString(POSITION_SYMBOL);
      if(targetTicket == 0 && targetSym != "ALL" && posSym != targetSym) continue;

      g_trade.SetTypeFillingBySymbol(posSym);
      if(g_trade.PositionClose(ticket, InpSlippagePoints))
      {
         closedCountOut++;
         lastTicketOut = (string)ticket;
         lastPriceOut = g_trade.ResultPrice();
      }
      else
      {
         lastErrOut = g_trade.ResultRetcodeDescription();
      }
   }
}

void ModifyArkPositionSl(string targetSym, string side, double newSlRaw, string &lastTicketOut, double &appliedSlOut, int &modifiedCountOut, bool &blockedByStopsOut, string &lastErrOut)
{
   modifiedCountOut = 0;
   blockedByStopsOut = false;
   lastTicketOut = "";
   appliedSlOut = 0;
   lastErrOut = "";
   if(newSlRaw <= 0 || !SymbolSelect(targetSym, true))
   {
      lastErrOut = "Invalid SL or symbol not in Market Watch: " + targetSym;
      return;
   }
   int digits = (int)SymbolInfoInteger(targetSym, SYMBOL_DIGITS);
   double point = SymbolInfoDouble(targetSym, SYMBOL_POINT);
   long stopsLevel = SymbolInfoInteger(targetSym, SYMBOL_TRADE_STOPS_LEVEL);
   long freezeLevel = SymbolInfoInteger(targetSym, SYMBOL_TRADE_FREEZE_LEVEL);
   double minDist = (double)MathMax(stopsLevel, freezeLevel) * point;
   double ask = SymbolInfoDouble(targetSym, SYMBOL_ASK);
   double bid = SymbolInfoDouble(targetSym, SYMBOL_BID);
   double newSl = NormalizeDouble(newSlRaw, digits);

   g_trade.SetExpertMagicNumber(InpMagicNumber);
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0 || PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;
      if(PositionGetString(POSITION_SYMBOL) != targetSym) continue;
      long posType = PositionGetInteger(POSITION_TYPE);
      if(side == "BUY" && posType != POSITION_TYPE_BUY) continue;
      if(side == "SELL" && posType != POSITION_TYPE_SELL) continue;
      double curSl = PositionGetDouble(POSITION_SL);
      double curTp = PositionGetDouble(POSITION_TP);
      if(posType == POSITION_TYPE_BUY)
      {
         if(curSl > 0 && newSl <= curSl + point * 0.5) continue;
         if(newSl >= bid - minDist) { blockedByStopsOut = true; lastErrOut = "Trail SL too close to Bid (stops level)."; continue; }
      }
      else
      {
         if(curSl > 0 && newSl >= curSl - point * 0.5) continue;
         if(newSl <= ask + minDist) { blockedByStopsOut = true; lastErrOut = "Trail SL too close to Ask (stops level)."; continue; }
      }
      if(g_trade.PositionModify(ticket, newSl, curTp))
      {
         modifiedCountOut++;
         lastTicketOut = (string)ticket;
         appliedSlOut = newSl;
      }
      else
      {
         blockedByStopsOut = true;
         lastErrOut = g_trade.ResultRetcodeDescription();
      }
   }
}

string GetAccountLabel()
{
   return AccountInfoString(ACCOUNT_COMPANY) + " #" + IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN));
}

void SendAck(string cmdId, string status, string ticket, double filledPrice, string errMsg)
{
   if(StringLen(cmdId) == 0) return;
   string url = TrimSlash(InpServerUrl) + "/api/mt5/ack";
   string accLabel = GetAccountLabel();
   string body = "{\\"commandId\\":\\"" + JsonEscape(cmdId) +
                 "\\",\\"account\\":\\"" + JsonEscape(accLabel) +
                 "\\",\\"status\\":\\"" + JsonEscape(status) +
                 "\\",\\"ticket\\":\\"" + JsonEscape(ticket) +
                 "\\",\\"filledPrice\\":" + DoubleToString(filledPrice, 6) +
                 ",\\"error\\":\\"" + JsonEscape(errMsg) + "\\"}";
   char post[];
   char result[];
   string resHeaders = "";
   int len = StringToCharArray(body, post, 0, StringLen(body));
   if(len > 0) ArrayResize(post, len);
   string headers = "Content-Type: application/json\\r\\nX-MT5-Token: " + InpBridgeToken + "\\r\\n";
   ResetLastError();
   WebRequest("POST", url, headers, 4000, post, result, resHeaders);
}

void SendTelemetry()
{
   if(StringLen(InpBridgeToken) == 0 || StringLen(InpServerUrl) == 0) return;
   ulong nowTick = GetTickCount64();
   int interval = MathMax(800, MathMin(10000, InpTelemetryMs));
   if(nowTick - g_lastTelemetryMs < (ulong)interval) return;
   g_lastTelemetryMs = nowTick;

   string accLabel = GetAccountLabel();
   string currency = AccountInfoString(ACCOUNT_CURRENCY);
   double balance  = AccountInfoDouble(ACCOUNT_BALANCE);
   double equity   = AccountInfoDouble(ACCOUNT_EQUITY);
   double freeMgn  = AccountInfoDouble(ACCOUNT_MARGIN_FREE);
   double floatPnl = AccountInfoDouble(ACCOUNT_PROFIT);

   string posJson = "[";
   int pCount = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;
      string sym = PositionGetString(POSITION_SYMBOL);
      int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
      if(digits <= 0) digits = 2;
      string side = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_BUY) ? "BUY" : "SELL";
      double vol  = PositionGetDouble(POSITION_VOLUME);
      double open = PositionGetDouble(POSITION_PRICE_OPEN);
      double cur  = PositionGetDouble(POSITION_PRICE_CURRENT);
      double sl   = PositionGetDouble(POSITION_SL);
      double tp   = PositionGetDouble(POSITION_TP);
      double pnl  = PositionGetDouble(POSITION_PROFIT);
      double swp  = PositionGetDouble(POSITION_SWAP);
      string cmt  = PositionGetString(POSITION_COMMENT);
      long oTime  = (long)PositionGetInteger(POSITION_TIME) * 1000;
      int beStage = GetPeakStageForTicket(ticket);

      if(pCount > 0) posJson += ",";
      posJson += "{\\"ticket\\":\\"" + (string)ticket +
                 "\\",\\"symbol\\":\\"" + JsonEscape(sym) +
                 "\\",\\"side\\":\\"" + side +
                 "\\",\\"volume\\":" + DoubleToString(vol, 2) +
                 ",\\"openPrice\\":" + DoubleToString(open, digits) +
                 ",\\"currentPrice\\":" + DoubleToString(cur, digits) +
                 ",\\"sl\\":" + DoubleToString(sl, digits) +
                 ",\\"tp\\":" + DoubleToString(tp, digits) +
                 ",\\"profit\\":" + DoubleToString(pnl, 2) +
                 ",\\"swap\\":" + DoubleToString(swp, 2) +
                 ",\\"openTime\\":" + IntegerToString(oTime) +
                 ",\\"beStage\\":" + IntegerToString(beStage) +
                 ",\\"comment\\":\\"" + JsonEscape(cmt) + "\\"}";
      pCount++;
   }
   posJson += "]";

   string ordJson = "[";
   int oCount = 0;
   datetime nowTime = TimeCurrent();
   for(int i = OrdersTotal() - 1; i >= 0; i--)
   {
      ulong ticket = OrderGetTicket(i);
      if(ticket == 0) continue;
      if(OrderGetInteger(ORDER_MAGIC) != InpMagicNumber) continue;
      long ot = OrderGetInteger(ORDER_TYPE);
      string typeStr = "";
      if(ot == ORDER_TYPE_BUY_LIMIT) typeStr = "BUY_LIMIT";
      else if(ot == ORDER_TYPE_BUY_STOP) typeStr = "BUY_STOP";
      else if(ot == ORDER_TYPE_SELL_LIMIT) typeStr = "SELL_LIMIT";
      else if(ot == ORDER_TYPE_SELL_STOP) typeStr = "SELL_STOP";
      else continue;

      string sym = OrderGetString(ORDER_SYMBOL);
      int digits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
      if(digits <= 0) digits = 2;
      double vol = OrderGetDouble(ORDER_VOLUME_CURRENT);
      double px  = OrderGetDouble(ORDER_PRICE_OPEN);
      double sl  = OrderGetDouble(ORDER_SL);
      double tp  = OrderGetDouble(ORDER_TP);
      string cmt = OrderGetString(ORDER_COMMENT);
      datetime trExp = GetTrackedPendingExpiry(ticket);
      int remSec = (trExp > 0) ? (int)MathMax(0, trExp - nowTime) : -1;

      if(oCount > 0) ordJson += ",";
      ordJson += "{\\"ticket\\":\\"" + (string)ticket +
                 "\\",\\"symbol\\":\\"" + JsonEscape(sym) +
                 "\\",\\"orderType\\":\\"" + typeStr +
                 "\\",\\"volume\\":" + DoubleToString(vol, 2) +
                 ",\\"price\\":" + DoubleToString(px, digits) +
                 ",\\"sl\\":" + DoubleToString(sl, digits) +
                 ",\\"tp\\":" + DoubleToString(tp, digits) +
                 ",\\"remainingSec\\":" + IntegerToString(remSec) +
                 ",\\"comment\\":\\"" + JsonEscape(cmt) + "\\"}";
      oCount++;
   }
   ordJson += "]";

   string body = "{\\"account\\":\\"" + JsonEscape(accLabel) +
                 "\\",\\"currency\\":\\"" + JsonEscape(currency) +
                 "\\",\\"balance\\":" + DoubleToString(balance, 2) +
                 ",\\"equity\\":" + DoubleToString(equity, 2) +
                 ",\\"freeMargin\\":" + DoubleToString(freeMgn, 2) +
                 ",\\"floatingProfit\\":" + DoubleToString(floatPnl, 2) +
                 ",\\"openPositions\\":" + IntegerToString(pCount) +
                 ",\\"positions\\":" + posJson +
                 ",\\"pendingOrders\\":" + ordJson + "}";

   char post[];
   char result[];
   string resHeaders = "";
   int len = StringToCharArray(body, post, 0, StringLen(body));
   if(len > 0) ArrayResize(post, len);
   string url = TrimSlash(InpServerUrl) + "/api/mt5/telemetry";
   string headers = "Content-Type: application/json\\r\\nX-MT5-Token: " + InpBridgeToken + "\\r\\n";
   ResetLastError();
   WebRequest("POST", url, headers, 3000, post, result, resHeaders);
}

void ClearHoldSlot(int idx)
{
   if(idx < 0 || idx >= MAX_HOLD) return;
   g_holdActive[idx] = false; g_holdCmdId[idx] = ""; g_holdSigId[idx] = ""; g_holdSym[idx] = "";
   g_holdSide[idx] = ""; g_holdTf[idx] = ""; g_holdEngine[idx] = "";
   g_holdLot[idx] = 0; g_holdEntry[idx] = 0; g_holdSl[idx] = 0; g_holdTp[idx] = 0; g_holdExpireAt[idx] = 0;
}

void CancelHoldOrders(string targetSym, string reason)
{
   for(int h = 0; h < MAX_HOLD; h++)
   {
      if(!g_holdActive[h]) continue;
      if(targetSym == "ALL" || g_holdSym[h] == targetSym)
      {
         SendAck(g_holdCmdId[h], "SKIPPED", "", 0, "Watcher cancelled: " + reason);
         ClearHoldSlot(h);
      }
   }
}

void QueueHoldOrder(string cmdId, string sigId, string mt5Sym, string side, string tf,
                    string engineName, double lotReq, double entryRef, double slRaw, double tpRaw)
{
   int slot = -1;
   for(int h = 0; h < MAX_HOLD; h++)
   {
      if(g_holdActive[h] && g_holdSym[h] == mt5Sym) { slot = h; break; }
      if(!g_holdActive[h] && slot < 0) slot = h;
   }
   if(slot < 0) slot = 0;
   if(g_holdActive[slot])
      SendAck(g_holdCmdId[slot], "SKIPPED", "", 0, "Replaced by newer signal.");

   int holdSec = MathMax(120, MathMin(300, g_ruleExpirySec));
   g_holdActive[slot] = true; g_holdCmdId[slot] = cmdId; g_holdSigId[slot] = sigId;
   g_holdSym[slot] = mt5Sym; g_holdSide[slot] = side; g_holdTf[slot] = tf; g_holdEngine[slot] = engineName;
   g_holdLot[slot] = lotReq; g_holdEntry[slot] = entryRef; g_holdSl[slot] = slRaw; g_holdTp[slot] = tpRaw;
   g_holdExpireAt[slot] = TimeCurrent() + holdSec;
   Print("ArkAlgo EXACT-PRICE WATCHER ARMED ", side, " ", mt5Sym, " entry=", entryRef, " wait=", holdSec, "s");
}

bool TryPlaceMarketOrder(string cmdId, string mt5Sym, string side, string tf, string engineName, double lotReq,
                         double entryRef, double slRaw, double tpRaw, bool sendSkipAck)
{
   int spreadPts = (int)SymbolInfoInteger(mt5Sym, SYMBOL_SPREAD);
   if(InpMaxSpreadPoints > 0 && spreadPts > InpMaxSpreadPoints)
   {
      if(sendSkipAck)
         SendAck(cmdId, "SKIPPED", "", 0, "Spread too high: " + IntegerToString(spreadPts) + " pts");
      return false;
   }
   if(InpSingleTradePerSymbol && CountOpenArkPositionsForSymbol(mt5Sym) > 0)
   {
      SendAck(cmdId, "SKIPPED", "", 0, "Open position already exists on " + mt5Sym);
      return true;
   }
   int digits = (int)SymbolInfoInteger(mt5Sym, SYMBOL_DIGITS);
   double point = SymbolInfoDouble(mt5Sym, SYMBOL_POINT);
   long stopsLevel = SymbolInfoInteger(mt5Sym, SYMBOL_TRADE_STOPS_LEVEL);
   double minDist = (double)stopsLevel * point;
   double ask = SymbolInfoDouble(mt5Sym, SYMBOL_ASK);
   double bid = SymbolInfoDouble(mt5Sym, SYMBOL_BID);
   double livePx = (side == "BUY") ? ask : bid;

   double sl = NormalizeDouble(slRaw, digits);
   double tp = NormalizeDouble(tpRaw, digits);
   if(InpFillRelativeSLTP && entryRef > 0)
   {
      double slDist = MathAbs(entryRef - slRaw);
      double tpDist = MathAbs(tpRaw - entryRef);
      if(slDist > 0 && tpDist > 0)
      {
         sl = NormalizeDouble((side == "BUY") ? (livePx - slDist) : (livePx + slDist), digits);
         tp = NormalizeDouble((side == "BUY") ? (livePx + tpDist) : (livePx - tpDist), digits);
      }
   }

   double lot = NormalizeLot(mt5Sym, lotReq);
   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePoints);
   g_trade.SetTypeFillingBySymbol(mt5Sym);

   string comment = engineName + " " + tf;
   if(StringLen(comment) > 31) comment = StringSubstr(comment, 0, 31);
   bool ok = false;
   if(side == "BUY")
   {
      if(ask <= sl + minDist || ask >= tp - minDist) { SendAck(cmdId, "SKIPPED", "", ask, "Ask already past SL/TP safety zone."); return true; }
      ok = g_trade.Buy(lot, mt5Sym, ask, sl, tp, comment);
   }
   else
   {
      if(bid >= sl - minDist || bid <= tp + minDist) { SendAck(cmdId, "SKIPPED", "", bid, "Bid already past SL/TP safety zone."); return true; }
      ok = g_trade.Sell(lot, mt5Sym, bid, sl, tp, comment);
   }

   if(ok)
   {
      ulong tk = g_trade.ResultOrder();
      double fp = g_trade.ResultPrice();
      Print("ArkAlgo MARKET TRADED [", engineName, "] ", side, " ", mt5Sym, " lot=", lot, " #", tk, " @ ", fp);
      SendAck(cmdId, "EXECUTED", (string)tk, fp, "MARKET FILL");
      return true;
   }
   SendAck(cmdId, "FAILED", "", 0, g_trade.ResultRetcodeDescription());
   return true;
}

void PlaceSamePricePendingOrWatch(string cmdId, string sigId, string mt5Sym, string side, string tf,
                                  string engineName, double lotReq, double entryRef, double slRaw, double tpRaw)
{
   int digits = (int)SymbolInfoInteger(mt5Sym, SYMBOL_DIGITS);
   double point = SymbolInfoDouble(mt5Sym, SYMBOL_POINT);
   long stopsLevel = SymbolInfoInteger(mt5Sym, SYMBOL_TRADE_STOPS_LEVEL);
   double minDist = (double)MathMax(stopsLevel, 2) * point;
   double ask = SymbolInfoDouble(mt5Sym, SYMBOL_ASK);
   double bid = SymbolInfoDouble(mt5Sym, SYMBOL_BID);
   double entry = NormalizeDouble(entryRef, digits);
   double sl = NormalizeDouble(slRaw, digits);
   double tp = NormalizeDouble(tpRaw, digits);
   double lot = NormalizeLot(mt5Sym, lotReq);
   int expirySec = MathMax(120, MathMin(300, g_ruleExpirySec));
   datetime expTime = TimeCurrent() + expirySec;

   // Cancel any previous pending/watcher on the same symbol before arming the new exact-price order
   CancelPendingOrdersForSymbol(mt5Sym, "Replaced by newer signal");
   CancelHoldOrders(mt5Sym, "Replaced by newer signal");

   string comment = engineName + " " + tf + " PEND";
   if(StringLen(comment) > 31) comment = StringSubstr(comment, 0, 31);

   g_trade.SetExpertMagicNumber(InpMagicNumber);
   g_trade.SetDeviationInPoints(InpSlippagePoints);
   g_trade.SetTypeFillingBySymbol(mt5Sym);

   bool canPlace = false;
   bool ok = false;
   string pType = "";

   if(side == "BUY")
   {
      if(entry < ask && (ask - entry) > minDist)
      {
         canPlace = true; pType = "BUY_LIMIT";
         ok = g_trade.BuyLimit(lot, entry, mt5Sym, sl, tp, ORDER_TIME_SPECIFIED, expTime, comment);
         if(!ok && g_trade.ResultRetcode() == 10022)
            ok = g_trade.BuyLimit(lot, entry, mt5Sym, sl, tp, ORDER_TIME_GTC, 0, comment);
      }
      else if(entry > ask && (entry - ask) > minDist)
      {
         canPlace = true; pType = "BUY_STOP";
         ok = g_trade.BuyStop(lot, entry, mt5Sym, sl, tp, ORDER_TIME_SPECIFIED, expTime, comment);
         if(!ok && g_trade.ResultRetcode() == 10022)
            ok = g_trade.BuyStop(lot, entry, mt5Sym, sl, tp, ORDER_TIME_GTC, 0, comment);
      }
   }
   else
   {
      if(entry > bid && (entry - bid) > minDist)
      {
         canPlace = true; pType = "SELL_LIMIT";
         ok = g_trade.SellLimit(lot, entry, mt5Sym, sl, tp, ORDER_TIME_SPECIFIED, expTime, comment);
         if(!ok && g_trade.ResultRetcode() == 10022)
            ok = g_trade.SellLimit(lot, entry, mt5Sym, sl, tp, ORDER_TIME_GTC, 0, comment);
      }
      else if(entry < bid && (bid - entry) > minDist)
      {
         canPlace = true; pType = "SELL_STOP";
         ok = g_trade.SellStop(lot, entry, mt5Sym, sl, tp, ORDER_TIME_SPECIFIED, expTime, comment);
         if(!ok && g_trade.ResultRetcode() == 10022)
            ok = g_trade.SellStop(lot, entry, mt5Sym, sl, tp, ORDER_TIME_GTC, 0, comment);
      }
   }

   if(canPlace && ok)
   {
      ulong tk = g_trade.ResultOrder();
      TrackPendingOrder(tk, cmdId, mt5Sym, side, entry, sl, tp, expirySec);
      string note = pType + " @ " + DoubleToString(entry, digits) + " (" + IntegerToString(expirySec / 60) + "m expiry)";
      Print("ArkAlgo PENDING PLACED ", note, " ticket=", tk);
      SendAck(cmdId, "EXECUTED", (string)tk, entry, note);
      return;
   }

   // Fallback to exact-price local watcher (inside broker stops level or pending rejected)
   QueueHoldOrder(cmdId, sigId, mt5Sym, side, tf, engineName, lotReq, entry, sl, tp);
}

void CheckHoldOrders()
{
   datetime now = TimeCurrent();
   for(int h = 0; h < MAX_HOLD; h++)
   {
      if(!g_holdActive[h]) continue;
      string sym = g_holdSym[h];
      if(now >= g_holdExpireAt[h])
      {
         SendAck(g_holdCmdId[h], "SKIPPED", "", 0, "Exact-price wait expired without fill.");
         ClearHoldSlot(h);
         continue;
      }
      if(!SymbolSelect(sym, true)) continue;
      if(InpSingleTradePerSymbol && CountOpenArkPositionsForSymbol(sym) > 0)
      {
         SendAck(g_holdCmdId[h], "SKIPPED", "", 0, "Open position already exists on " + sym);
         ClearHoldSlot(h);
         continue;
      }
      double ask = SymbolInfoDouble(sym, SYMBOL_ASK);
      double bid = SymbolInfoDouble(sym, SYMBOL_BID);
      if(ask <= 0 || bid <= 0) continue;
      string side = g_holdSide[h];
      double entryRef = g_holdEntry[h];
      double slRaw = g_holdSl[h];
      double tpRaw = g_holdTp[h];
      double livePx = (side == "BUY") ? ask : bid;
      double tpDist = MathAbs(tpRaw - entryRef);
      if(g_ruleCancelTpPct > 0 && tpDist > 0)
      {
         double prog = (side == "BUY") ? (livePx - entryRef) / tpDist : (entryRef - livePx) / tpDist;
         if(prog * 100.0 >= g_ruleCancelTpPct)
         {
            SendAck(g_holdCmdId[h], "SKIPPED", "", livePx, "Cancelled: price ran past " + DoubleToString(g_ruleCancelTpPct, 0) + "% of TP.");
            ClearHoldSlot(h);
            continue;
         }
      }
      bool slInvalid = (side == "BUY") ? (bid <= slRaw) : (ask >= slRaw);
      if(slInvalid)
      {
         SendAck(g_holdCmdId[h], "SKIPPED", "", livePx, "Cancelled: price crossed SL.");
         ClearHoldSlot(h);
         continue;
      }
      bool inZone = MathAbs(livePx - entryRef) <= g_ruleEntryTolUsd;
      if(inZone)
      {
         if(TryPlaceMarketOrder(g_holdCmdId[h], sym, side, g_holdTf[h], g_holdEngine[h], g_holdLot[h], entryRef, slRaw, tpRaw, false))
            ClearHoldSlot(h);
      }
   }
}

void ExecuteCommand(string json)
{
   string cmdId       = JsonGetRaw(json, "commandId");
   string signalId    = JsonGetRaw(json, "signalId");
   string action      = JsonGetRaw(json, "action");
   string closeReason = JsonGetRaw(json, "closeReason");
   string targetTkStr = JsonGetRaw(json, "targetTicket");
   string dryStr      = JsonGetRaw(json, "dryRun");
   if(StringLen(cmdId) == 0) return;
   if(AlreadySeen(cmdId)) { SendAck(cmdId, "SKIPPED", "", 0, "Duplicate command ignored."); return; }
   MarkSeen(cmdId);

   if(action == "CANCEL_ORDER")
   {
      ulong tk = (StringLen(targetTkStr) > 0) ? (ulong)StringToInteger(targetTkStr) : 0;
      if(tk > 0)
      {
         g_trade.SetExpertMagicNumber(InpMagicNumber);
         if(g_trade.OrderDelete(tk))
         {
            for(int p = 0; p < MAX_PEND; p++) if(g_pendActive[p] && g_pendTicket[p] == tk) ClearPendSlot(p);
            SendAck(cmdId, "CLOSED", (string)tk, 0, "Pending order cancelled");
         }
         else
         {
            SendAck(cmdId, "FAILED", (string)tk, 0, g_trade.ResultRetcodeDescription());
         }
      }
      else
      {
         string baseSym = JsonGetRaw(json, "symbol");
         string sym = (baseSym == "ALL") ? "ALL" : (InpSymbolPrefix + baseSym + InpSymbolSuffix);
         CancelPendingOrdersForSymbol(sym, closeReason);
         CancelHoldOrders(sym, closeReason);
         SendAck(cmdId, "CLOSED", "", 0, "Pending orders cancelled");
      }
      return;
   }

   if(action == "CLOSE")
   {
      ulong tk = (StringLen(targetTkStr) > 0) ? (ulong)StringToInteger(targetTkStr) : 0;
      string baseCloseSym = JsonGetRaw(json, "symbol");
      string targetSym = (baseCloseSym == "ALL") ? "ALL" : (InpSymbolPrefix + baseCloseSym + InpSymbolSuffix);
      if(tk == 0)
      {
         CancelPendingOrdersForSymbol(targetSym, "CLOSE received (" + closeReason + ")");
         CancelHoldOrders(targetSym, "CLOSE received (" + closeReason + ")");
         ClearVirtualTrail(targetSym, "ANY");
      }
      string lastTicket = ""; double lastPrice = 0; int closedCount = 0; string lastErr = "";
      CloseArkPositions(targetSym, tk, lastTicket, lastPrice, closedCount, lastErr);
      if(closedCount > 0)
         SendAck(cmdId, "CLOSED", lastTicket, lastPrice, "Closed " + IntegerToString(closedCount) + " pos (" + closeReason + ")");
      else if(StringLen(lastErr) > 0)
         SendAck(cmdId, "FAILED", "", 0, lastErr);
      else
         SendAck(cmdId, "SKIPPED", "", 0, "No open position found.");
      return;
   }

   if(action == "MODIFY_SL")
   {
      string baseModSym = JsonGetRaw(json, "symbol");
      string modSide    = JsonGetRaw(json, "side");
      double modSlRaw   = StringToDouble(JsonGetRaw(json, "stopLoss"));
      string modLabel   = JsonGetRaw(json, "trailLabel");
      string mt5ModSym  = InpSymbolPrefix + baseModSym + InpSymbolSuffix;
      int modDigits     = (int)SymbolInfoInteger(mt5ModSym, SYMBOL_DIGITS);
      string lastTicket = ""; double appliedSl = 0; int modCount = 0; bool blockedStops = false; string lastErr = "";
      bool armedVirtual = false;
      if(CountOpenArkPositionsForSide(mt5ModSym, modSide) > 0)
         armedVirtual = SetVirtualTrail(mt5ModSym, modSide, modSlRaw);
      ModifyArkPositionSl(mt5ModSym, modSide, modSlRaw, lastTicket, appliedSl, modCount, blockedStops, lastErr);
      if(modCount > 0)
         SendAck(cmdId, "MODIFIED", lastTicket, appliedSl, "BE+/Trail SL -> " + DoubleToString(appliedSl, modDigits) + (StringLen(modLabel) > 0 ? " (" + modLabel + ")" : ""));
      else if(armedVirtual && blockedStops)
      {
         double normTarget = NormalizeDouble(modSlRaw, modDigits);
         CheckVirtualTrails();
         SendAck(cmdId, "MODIFIED", "", normTarget, "BE+ guard armed @ " + DoubleToString(normTarget, modDigits));
      }
      else
         SendAck(cmdId, "SKIPPED", "", 0, StringLen(lastErr) > 0 ? lastErr : "No eligible pos or SL already tighter.");
      return;
   }

   if(AlreadySeen(signalId)) { SendAck(cmdId, "SKIPPED", "", 0, "Duplicate signal ignored."); return; }
   if(dryStr == "true")
   {
      Print("ArkAlgo MT5 Bridge v3.00 TEST PING OK!");
      Alert("ArkAlgo MT5 Bridge v3.00 Connected!");
      SendAck(cmdId, "DRY_RUN_OK", "", 0, "v3.00 OK");
      return;
   }
   MarkSeen(signalId);

   string baseSym    = JsonGetRaw(json, "symbol");
   string side       = JsonGetRaw(json, "side");
   string engineName = JsonGetRaw(json, "engine");
   double lotReq     = StringToDouble(JsonGetRaw(json, "lotSize"));
   double entryRef   = StringToDouble(JsonGetRaw(json, "entry"));
   double slRaw      = StringToDouble(JsonGetRaw(json, "stopLoss"));
   double tpRaw      = StringToDouble(JsonGetRaw(json, "takeProfit"));
   string tf         = JsonGetRaw(json, "timeframe");

   string mt5Sym = InpSymbolPrefix + baseSym + InpSymbolSuffix;
   if(!SymbolSelect(mt5Sym, true)) { SendAck(cmdId, "FAILED", "", 0, "Symbol not found: " + mt5Sym); return; }
   if(InpSingleTradePerSymbol && CountOpenArkPositionsForSymbol(mt5Sym) > 0)
   {
      SendAck(cmdId, "SKIPPED", "", 0, "Open position already exists on " + mt5Sym);
      return;
   }
   if(slRaw <= 0 || tpRaw <= 0) { SendAck(cmdId, "SKIPPED", "", 0, "Missing SL/TP on signal."); return; }

   double ask = SymbolInfoDouble(mt5Sym, SYMBOL_ASK);
   double bid = SymbolInfoDouble(mt5Sym, SYMBOL_BID);
   double livePx = (side == "BUY") ? ask : bid;

   if(g_ruleSamePrice && entryRef > 0)
   {
      bool slCross = (side == "BUY") ? (bid <= slRaw) : (ask >= slRaw);
      if(slCross) { SendAck(cmdId, "SKIPPED", "", livePx, "Price already crossed SL."); return; }

      double tpDist = MathAbs(tpRaw - entryRef);
      if(g_ruleCancelTpPct > 0 && tpDist > 0)
      {
         double progPct = ((side == "BUY") ? (livePx - entryRef) / tpDist : (entryRef - livePx) / tpDist) * 100.0;
         if(progPct >= g_ruleCancelTpPct)
         {
            SendAck(cmdId, "SKIPPED", "", livePx, "Skipped: price already ran " + DoubleToString(progPct, 0) + "% toward TP.");
            return;
         }
      }

      double drift = MathAbs(livePx - entryRef);
      if(drift > g_ruleEntryTolUsd)
      {
         PlaceSamePricePendingOrWatch(cmdId, signalId, mt5Sym, side, tf, engineName, lotReq, entryRef, slRaw, tpRaw);
         return;
      }
   }

   TryPlaceMarketOrder(cmdId, mt5Sym, side, tf, engineName, lotReq, entryRef, slRaw, tpRaw, true);
}

void PollServer()
{
   if(StringLen(InpBridgeToken) == 0 || StringLen(InpServerUrl) == 0) return;

   string accLabel = UrlEncodeBasic(GetAccountLabel());
   string balStr   = DoubleToString(AccountInfoDouble(ACCOUNT_BALANCE), 2);
   string eqStr    = DoubleToString(AccountInfoDouble(ACCOUNT_EQUITY), 2);
   string pnlStr   = DoubleToString(AccountInfoDouble(ACCOUNT_PROFIT), 2);
   string openStr  = IntegerToString(CountOpenArkPositions());
   string url = TrimSlash(InpServerUrl) + "/api/mt5/poll?account=" + accLabel +
                "&balance=" + balStr + "&equity=" + eqStr + "&floatingProfit=" + pnlStr + "&openPositions=" + openStr;

   char emptyPost[];
   ArrayResize(emptyPost, 0);
   char result[];
   string resHeaders = "";
   string headers = "X-MT5-Token: " + InpBridgeToken + "\\r\\n";

   ResetLastError();
   int code = WebRequest("GET", url, headers, 2500, emptyPost, result, resHeaders);
   if(code == -1)
   {
      int err = GetLastError();
      if(err == 4014 && TimeCurrent() - g_lastAllowWarn > 60)
      {
         g_lastAllowWarn = TimeCurrent();
         Print("ArkAlgo: Add ", TrimSlash(InpServerUrl), " in MT5 Tools -> Options -> Expert Advisors -> Allow WebRequest");
      }
      return;
   }
   if(code == 401)
   {
      if(TimeCurrent() - g_lastAuthWarn > 60)
      {
         g_lastAuthWarn = TimeCurrent();
         Print("ArkAlgo: Invalid InpBridgeToken (HTTP 401). Copy the active token from Ark Algo -> MT5 Bridge.");
      }
      return;
   }
   if(code != 200) return;

   string resp = CharArrayToString(result, 0, ArraySize(result));
   SyncRulesFromJson(resp);
   if(StringFind(resp, "\\"command\\":null") >= 0) return;
   if(StringFind(resp, "\\"commandId\\":") >= 0)
      ExecuteCommand(resp);
}

int OnInit()
{
   g_ruleSamePrice   = InpSamePricePending;
   g_ruleExpirySec   = MathMax(2, MathMin(5, InpPendingExpiryMinutes)) * 60;
   g_ruleEntryTolUsd = MathMax(0.05, MathMin(3.0, InpEntryTolUsd));
   g_ruleCancelTpPct = MathMax(30.0, MathMin(95.0, InpCancelAtTpPct));
   g_ruleBeEnabled   = InpLocalBeSync;

   for(int k = 0; k < MAX_VTRAIL; k++) { g_vtActive[k] = false; g_vtSym[k] = ""; g_vtSide[k] = ""; g_vtSl[k] = 0; g_vtLastModTry[k] = 0; }
   for(int h = 0; h < MAX_HOLD; h++) ClearHoldSlot(h);
   for(int p = 0; p < MAX_PEND; p++) ClearPendSlot(p);
   for(int pk = 0; pk < MAX_PEAK; pk++) { g_peakTicket[pk] = 0; g_peakPrice[pk] = 0; g_peakStage[pk] = 0; g_peakLastModTry[pk] = 0; }

   int pollMs = MathMax(150, MathMin(5000, InpPollMs));
   EventSetMillisecondTimer(pollMs);
   Print("ArkAlgo MT5 Bridge v3.00 READY | poll=", pollMs, "ms | SamePrice=", (g_ruleSamePrice ? "ON" : "OFF"),
         " | Expiry=", g_ruleExpirySec / 60, "m | Local 3-Stage BE+=", (g_ruleBeEnabled ? "ON" : "OFF"));
   return(INIT_SUCCEEDED);
}

void OnDeinit(const int reason) { EventKillTimer(); }

void OnTick()
{
   CheckPendingOrders();
   CheckHoldOrders();
   CheckLocalSmartBe();
   CheckVirtualTrails();
}

void OnTimer()
{
   CheckPendingOrders();
   CheckHoldOrders();
   CheckLocalSmartBe();
   CheckVirtualTrails();
   PollServer();
   SendTelemetry();
}
//+------------------------------------------------------------------+
`;
  }

  // Viewer-safe aggregate EA status (authenticated Admin or Viewer — online/running/total counts ONLY; zero broker names, balances, settings, tokens, or IPs)
  app.get('/api/mt5/summary', requireAuth, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const tokInfo = getActiveMt5TokenInfo();
    const now = Date.now();

    for (const [key, peer] of mt5SharedPeers.entries()) {
      if (now - peer.lastSeenAt > 24 * 60 * 60 * 1000) {
        mt5SharedPeers.delete(key);
      } else if (now - peer.lastSeenAt > MT5_HEARTBEAT_STALE_MS) {
        peer.connectedSince = null;
      }
    }
    if (mt5Heartbeat.lastSeenAt && now - mt5Heartbeat.lastSeenAt > MT5_HEARTBEAT_STALE_MS) {
      mt5Heartbeat.connectedSince = null;
    }

    let totalEa = 0;
    let onlineEa = 0;
    let enabledEa = 0;
    let runningEa = 0;

    if (tokInfo.hash) {
      const masterPeers = Array.from(mt5SharedPeers.values());
      if (masterPeers.length > 0) {
        for (const peer of masterPeers) {
          totalEa += 1;
          const isOnline = now - peer.lastSeenAt <= MT5_HEARTBEAT_STALE_MS;
          if (isOnline) onlineEa += 1;
          if (mt5Config.enabled) {
            enabledEa += 1;
            if (isOnline) runningEa += 1;
          }
        }
      } else {
        totalEa += 1;
        const isOnline = Boolean(
          mt5Heartbeat.lastSeenAt && now - mt5Heartbeat.lastSeenAt <= MT5_HEARTBEAT_STALE_MS
        );
        if (isOnline) onlineEa += 1;
        if (mt5Config.enabled) {
          enabledEa += 1;
          if (isOnline) runningEa += 1;
        }
      }
    }

    for (const acc of mt5Accounts) {
      if (acc.lastSeenAt && now - acc.lastSeenAt > MT5_HEARTBEAT_STALE_MS) {
        acc.connectedSince = null;
      }
      totalEa += 1;
      const isOnline = Boolean(
        acc.lastSeenAt && now - acc.lastSeenAt <= MT5_HEARTBEAT_STALE_MS
      );
      if (isOnline) onlineEa += 1;
      if (mt5Config.enabled && acc.enabled) {
        enabledEa += 1;
        if (isOnline) runningEa += 1;
      }
    }

    res.json({
      ok: true,
      totalEa,
      onlineEa,
      enabledEa,
      runningEa,
      autoTradeEnabled: mt5Config.enabled,
      tradingWindow: {
        ...mt5Config.tradingWindow,
        sessions: { ...mt5Config.tradingWindow.sessions },
      },
      tradingWindowStatus: evaluateMt5TradingWindow(now),
      updatedAt: now,
    });
  });

  // UI Routes (require Ark Algo terminal Bearer session)
  app.get('/api/mt5/status', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(buildMt5StatusPayload(req));
  });

  app.post('/api/mt5/config', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'Invalid settings payload.' });
      return;
    }

    if (typeof body.enabled === 'boolean') {
      mt5Config.enabled = body.enabled;
    }
    if (body.lotSize !== undefined) {
      const lot = Number(body.lotSize);
      if (!Number.isFinite(lot) || lot < 0.01 || lot > 10) {
        res.status(400).json({ ok: false, error: 'Lot size must be between 0.01 and 10.00.' });
        return;
      }
      mt5Config.lotSize = Math.round(lot * 100) / 100;
    }
    if (body.tpMode === 'tp1' || body.tpMode === 'tp2') {
      mt5Config.tpMode = body.tpMode;
    }
    if (body.maxDailyTrades !== undefined) {
      const maxD = Number.parseInt(String(body.maxDailyTrades), 10);
      if (!Number.isFinite(maxD) || maxD < 1 || maxD > 50) {
        res.status(400).json({ ok: false, error: 'Max daily trades must be between 1 and 50.' });
        return;
      }
      mt5Config.maxDailyTrades = maxD;
    }
    if (body.symbolPrefix !== undefined) {
      mt5Config.symbolPrefix = sanitizeBrokerAffix(body.symbolPrefix);
    }
    if (body.symbolSuffix !== undefined) {
      mt5Config.symbolSuffix = sanitizeBrokerAffix(body.symbolSuffix);
    }
    if (body.tradingWindow !== undefined) {
      if (!body.tradingWindow || typeof body.tradingWindow !== 'object') {
        res.status(400).json({ ok: false, error: 'Invalid tradingWindow payload.' });
        return;
      }
      const rawWin = body.tradingWindow as Record<string, unknown>;
      if (rawWin.startIst !== undefined && !isValidMt5HHMM(rawWin.startIst)) {
        res.status(400).json({ ok: false, error: 'Start time must be HH:MM (24-hour IST).' });
        return;
      }
      if (rawWin.endIst !== undefined && !isValidMt5HHMM(rawWin.endIst)) {
        res.status(400).json({ ok: false, error: 'End time must be HH:MM (24-hour IST).' });
        return;
      }
      mt5Config.tradingWindow = sanitizeMt5TradingWindow({
        ...mt5Config.tradingWindow,
        ...rawWin,
        sessions: {
          ...mt5Config.tradingWindow.sessions,
          ...(rawWin.sessions && typeof rawWin.sessions === 'object' ? rawWin.sessions : {}),
        },
      });
      persistMt5TradingWindow(mt5Config.tradingWindow);
    }
    if (body.executionRules !== undefined) {
      if (!body.executionRules || typeof body.executionRules !== 'object') {
        res.status(400).json({ ok: false, error: 'Invalid executionRules payload.' });
        return;
      }
      mt5Config.executionRules = sanitizeMt5ExecRules({
        ...mt5Config.executionRules,
        ...(body.executionRules as Record<string, unknown>),
      });
      persistMt5ExecRules(mt5Config.executionRules);
    }

    res.json(buildMt5StatusPayload(req));
  });

  app.post('/api/mt5/token/rotate', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (process.env.MT5_BRIDGE_TOKEN?.trim()) {
      res.status(409).json({
        ok: false,
        error: 'MT5_BRIDGE_TOKEN is managed in Settings → Secrets. Update it there to rotate.',
      });
      return;
    }
    const rawToken = crypto.randomBytes(24).toString('hex');
    mt5SessionTokenHash = sha256Hex(rawToken);
    res.json({
      ok: true,
      token: rawToken,
      status: buildMt5StatusPayload(req),
    });
  });

  // Dedicated Multi-EA Account CRUD Routes (Admin only)
  app.post('/api/mt5/accounts', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    rollMt5DailyCounter();
    if (mt5Accounts.length >= MT5_MAX_DEDICATED_ACCOUNTS) {
      res.status(400).json({ ok: false, error: `Maximum ${MT5_MAX_DEDICATED_ACCOUNTS} dedicated EA accounts allowed.` });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const label = sanitizeEaLabel(body?.label, `MT5 Account ${mt5Accounts.length + 1}`);
    const lotRaw = body?.lotSize !== undefined ? Number(body.lotSize) : mt5Config.lotSize;
    if (!Number.isFinite(lotRaw) || lotRaw < 0.01 || lotRaw > 10) {
      res.status(400).json({ ok: false, error: 'Lot size must be between 0.01 and 10.00.' });
      return;
    }
    const maxDailyRaw =
      body?.maxDailyTrades !== undefined
        ? Number.parseInt(String(body.maxDailyTrades), 10)
        : mt5Config.maxDailyTrades;
    if (!Number.isFinite(maxDailyRaw) || maxDailyRaw < 1 || maxDailyRaw > 50) {
      res.status(400).json({ ok: false, error: 'Max daily trades must be between 1 and 50.' });
      return;
    }
    const tpMode: 'tp1' | 'tp2' = body?.tpMode === 'tp1' ? 'tp1' : body?.tpMode === 'tp2' ? 'tp2' : mt5Config.tpMode;
    const rawToken = crypto.randomBytes(24).toString('hex');
    const id = `ea_${crypto.randomBytes(6).toString('hex')}`;
    const record: Mt5AccountRecord = {
      id,
      label,
      tokenHash: sha256Hex(rawToken),
      enabled: true,
      lotSize: Math.round(lotRaw * 100) / 100,
      tpMode,
      maxDailyTrades: maxDailyRaw,
      symbolPrefix: sanitizeBrokerAffix(body?.symbolPrefix ?? mt5Config.symbolPrefix),
      symbolSuffix: sanitizeBrokerAffix(body?.symbolSuffix ?? mt5Config.symbolSuffix),
      dailyKey: getMt5IstDayKey(),
      dailyQueuedCount: 0,
      connectedSince: null,
      lastSeenAt: null,
      lastPollGapMs: null,
      accountLabel: '',
      currency: 'USD',
      balance: null,
      equity: null,
      freeMargin: null,
      floatingProfit: null,
      openPositions: null,
      positions: [],
      pendingOrders: [],
      telemetryAt: null,
      lastAckStatus: null,
      lastAckAt: null,
      lastAckMessage: '',
      createdAt: Date.now(),
    };
    mt5Accounts.push(record);
    res.json({
      ok: true,
      accountId: id,
      label,
      token: rawToken,
      status: buildMt5StatusPayload(req),
    });
  });

  app.patch('/api/mt5/accounts/:id', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const id = String(req.params.id ?? '').trim();
    const acc = mt5Accounts.find((a) => a.id === id);
    if (!acc) {
      res.status(404).json({ ok: false, error: 'EA account not found.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'Invalid update payload.' });
      return;
    }
    if (body.label !== undefined) {
      acc.label = sanitizeEaLabel(body.label, acc.label);
    }
    if (typeof body.enabled === 'boolean') {
      acc.enabled = body.enabled;
    }
    if (body.lotSize !== undefined) {
      const lot = Number(body.lotSize);
      if (!Number.isFinite(lot) || lot < 0.01 || lot > 10) {
        res.status(400).json({ ok: false, error: 'Lot size must be between 0.01 and 10.00.' });
        return;
      }
      acc.lotSize = Math.round(lot * 100) / 100;
    }
    if (body.tpMode === 'tp1' || body.tpMode === 'tp2') {
      acc.tpMode = body.tpMode;
    }
    if (body.maxDailyTrades !== undefined) {
      const maxD = Number.parseInt(String(body.maxDailyTrades), 10);
      if (!Number.isFinite(maxD) || maxD < 1 || maxD > 50) {
        res.status(400).json({ ok: false, error: 'Max daily trades must be between 1 and 50.' });
        return;
      }
      acc.maxDailyTrades = maxD;
    }
    if (body.symbolPrefix !== undefined) {
      acc.symbolPrefix = sanitizeBrokerAffix(body.symbolPrefix);
    }
    if (body.symbolSuffix !== undefined) {
      acc.symbolSuffix = sanitizeBrokerAffix(body.symbolSuffix);
    }
    res.json(buildMt5StatusPayload(req));
  });

  app.post('/api/mt5/accounts/:id/rotate-token', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const id = String(req.params.id ?? '').trim();
    const acc = mt5Accounts.find((a) => a.id === id);
    if (!acc) {
      res.status(404).json({ ok: false, error: 'EA account not found.' });
      return;
    }
    const rawToken = crypto.randomBytes(24).toString('hex');
    acc.tokenHash = sha256Hex(rawToken);
    res.json({
      ok: true,
      accountId: acc.id,
      label: acc.label,
      token: rawToken,
      status: buildMt5StatusPayload(req),
    });
  });

  app.delete('/api/mt5/accounts/:id', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const id = String(req.params.id ?? '').trim();
    const idx = mt5Accounts.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'EA account not found.' });
      return;
    }
    mt5Accounts.splice(idx, 1);
    res.json(buildMt5StatusPayload(req));
  });

  app.post('/api/mt5/test', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!hasAnyMt5BridgeToken()) {
      res.status(400).json({ ok: false, error: 'Generate a bridge token or add an EA account first.' });
      return;
    }
    const body = req.body as { targetAccountId?: unknown } | undefined;
    const rawTarget = typeof body?.targetAccountId === 'string' ? body.targetAccountId.trim() : 'ALL';
    const normalizedTarget = rawTarget.startsWith('master:') ? 'master' : rawTarget || 'ALL';
    const targets = getActiveTargetsForDispatch(normalizedTarget);
    if (targets.length === 0) {
      res.status(400).json({ ok: false, error: 'No matching EA target found.' });
      return;
    }
    const now = Date.now();
    for (const target of targets) {
      const cmd: Mt5QueuedCommand = {
        commandId: `test_${crypto.randomBytes(6).toString('hex')}`,
        signalId: `dry_${target.id}_${now}`,
        targetAccountId: target.id,
        targetAccountLabel: target.label,
        claimedBy: target.id === 'master' ? [] : undefined,
        action: 'OPEN',
        symbol: 'XAUUSD',
        brokerSymbol: `${target.symbolPrefix}XAUUSD${target.symbolSuffix}`,
        side: 'BUY',
        timeframe: '5m',
        lotSize: target.lotSize,
        entry: 1,
        stopLoss: 0.5,
        takeProfit: 2,
        tpMode: target.tpMode,
        engine: 'TEST',
        dryRun: true,
        status: 'QUEUED',
        createdAt: now,
        updatedAt: now,
        expiresAt: now + 2 * 60 * 1000,
      };
      mt5Commands.unshift(cmd);
    }
    pruneExpiredMt5Commands();
    res.json(buildMt5StatusPayload(req));
  });

  // Shared internal dispatch helpers used by both HTTP routes and the 24/7 headless server engine
  function queueMt5SignalInternal(params: {
    signalId: string;
    symbol: ServerPairSymbol;
    side: 'BUY' | 'SELL';
    timeframe: Interval;
    entry: number;
    stopLoss: number;
    tp1: number;
    tp2: number;
    engine: string;
  }):
    | { ok: true; queued: false; reason: string }
    | { ok: true; queued: true; commandIds: string[] }
    | { ok: false; status: 400; error: string } {
    rollMt5DailyCounter();
    pruneExpiredMt5Commands();

    if (!mt5Config.enabled) {
      return { ok: true, queued: false, reason: 'MT5 Auto-Trade is OFF.' };
    }
    if (!hasAnyMt5BridgeToken()) {
      return { ok: true, queued: false, reason: 'MT5 bridge token not generated.' };
    }

    // Respect manual IST trading window & session toggles (default 06:00–18:30 IST)
    const windowCheck = evaluateMt5TradingWindow(Date.now());
    if (!windowCheck.open) {
      return { ok: true, queued: false, reason: windowCheck.reason };
    }

    const { signalId, symbol, side, timeframe, entry, stopLoss, tp1, tp2, engine } = params;
    if (
      !/^[A-Za-z0-9:_\-.]{3,140}$/.test(signalId) ||
      !ALLOWED_SYMBOLS.has(symbol) ||
      (side !== 'BUY' && side !== 'SELL') ||
      !ALLOWED_INTERVALS.has(timeframe) ||
      !Number.isFinite(entry) || entry <= 0 ||
      !Number.isFinite(stopLoss) || stopLoss <= 0 ||
      !Number.isFinite(tp1) || tp1 <= 0 ||
      !Number.isFinite(tp2) || tp2 <= 0
    ) {
      return { ok: false, status: 400, error: 'Invalid signal payload.' };
    }

    const validGeometry =
      side === 'BUY'
        ? stopLoss < entry && tp1 > entry && tp2 >= tp1
        : stopLoss > entry && tp1 < entry && tp2 <= tp1;
    if (!validGeometry) {
      return { ok: false, status: 400, error: 'Signal SL/TP geometry is invalid for side.' };
    }

    if (mt5SeenSignals.has(signalId)) {
      return { ok: true, queued: false, reason: 'Duplicate signal already processed.' };
    }

    const cfg = PAIR_CONFIG[symbol];
    const now = Date.now();
    const targets = getActiveTargetsForDispatch('ALL').filter(
      (t) => t.enabled && t.dailyQueuedCount < t.maxDailyTrades
    );

    if (targets.length === 0) {
      return {
        ok: true,
        queued: false,
        reason: 'No enabled EA account with remaining daily quota.',
      };
    }

    const commandIds: string[] = [];
    for (const target of targets) {
      const tpRaw = target.tpMode === 'tp1' ? tp1 : tp2;
      const commandId = `cmd_${crypto.randomBytes(6).toString('hex')}`;
      const cmd: Mt5QueuedCommand = {
        commandId,
        signalId,
        targetAccountId: target.id,
        targetAccountLabel: target.label,
        claimedBy: target.id === 'master' ? [] : undefined,
        action: 'OPEN',
        symbol,
        brokerSymbol: `${target.symbolPrefix}${symbol}${target.symbolSuffix}`,
        side,
        timeframe,
        lotSize: target.lotSize,
        entry: roundPrice(entry, cfg.decimals),
        stopLoss: roundPrice(stopLoss, cfg.decimals),
        takeProfit: roundPrice(tpRaw, cfg.decimals),
        tpMode: target.tpMode,
        engine: engine.slice(0, 24).replace(/[^A-Za-z0-9_\-. ]/g, '').trim() || 'ARK ALGO',
        dryRun: false,
        status: 'QUEUED',
        createdAt: now,
        updatedAt: now,
        expiresAt: now + MT5_COMMAND_TTL_MS,
      };
      target.incrementDaily();
      mt5Commands.unshift(cmd);
      commandIds.push(commandId);
    }

    mt5SeenSignals.add(signalId);
    if (mt5SeenSignals.size > 500) {
      const first = mt5SeenSignals.values().next().value;
      if (first) mt5SeenSignals.delete(first);
    }
    return { ok: true, queued: true, commandIds };
  }

  function queueMt5CloseInternal(params: {
    signalId?: string;
    symbol: ServerPairSymbol | 'ALL';
    timeframe: Interval;
    reason: string;
    closeAll: boolean;
    targetAccountId?: string;
  }):
    | { ok: true; queued: false; reason: string }
    | { ok: true; queued: true; commandIds: string[] }
    | { ok: false; status: 400; error: string } {
    pruneExpiredMt5Commands();
    if (!hasAnyMt5BridgeToken()) {
      return { ok: false, status: 400, error: 'MT5 bridge token not generated.' };
    }
    if (!params.closeAll && !mt5Config.enabled) {
      return { ok: true, queued: false, reason: 'MT5 Auto-Trade is OFF.' };
    }
    if (!params.closeAll && !ALLOWED_SYMBOLS.has(params.symbol as ServerPairSymbol)) {
      return { ok: false, status: 400, error: 'Invalid close symbol.' };
    }

    const rawTarget = typeof params.targetAccountId === 'string' ? params.targetAccountId.trim() : 'ALL';
    const normalizedTarget = rawTarget.startsWith('master:') ? 'master' : rawTarget || 'ALL';
    const targets = getActiveTargetsForDispatch(normalizedTarget).filter((t) => params.closeAll || t.enabled);
    if (targets.length === 0) {
      return { ok: true, queued: false, reason: 'No enabled EA targets.' };
    }

    const reasonRaw = params.reason.trim().slice(0, 40).replace(/[^A-Za-z0-9_.\- ]/g, '');
    const safeTf: Interval = ALLOWED_INTERVALS.has(params.timeframe) ? params.timeframe : '5m';
    const rawSigId = typeof params.signalId === 'string' ? params.signalId.trim() : '';
    const baseSigId = params.closeAll
      ? `close_all_${Date.now()}`
      : /^[A-Za-z0-9:_\-.]{3,140}$/.test(rawSigId)
      ? rawSigId
      : `close_${params.symbol}_${Date.now()}`;
    const dedupeKey = params.closeAll ? baseSigId : `close:${baseSigId}`;

    if (!params.closeAll && mt5SeenSignals.has(dedupeKey)) {
      return { ok: true, queued: false, reason: 'Close already queued for this signal.' };
    }

    // Purge any stale queued MODIFY_SL commands so CLOSE executes immediately on the next EA poll
    for (let idx = mt5Commands.length - 1; idx >= 0; idx--) {
      const existing = mt5Commands[idx];
      if (existing.action !== 'MODIFY_SL' || existing.status !== 'QUEUED') continue;
      if (params.closeAll || (baseSigId && existing.signalId === baseSigId)) {
        mt5Commands.splice(idx, 1);
      }
    }
    if (params.closeAll) {
      serverAutoLastTrailSl.clear();
    } else if (baseSigId) {
      serverAutoLastTrailSl.delete(baseSigId);
    }

    const now = Date.now();
    const commandIds: string[] = [];
    for (const target of targets) {
      const commandId = `cls_${crypto.randomBytes(6).toString('hex')}`;
      const cmd: Mt5QueuedCommand = {
        commandId,
        signalId: dedupeKey,
        targetAccountId: target.id,
        targetAccountLabel: target.label,
        claimedBy: target.id === 'master' ? [] : undefined,
        action: 'CLOSE',
        symbol: params.symbol,
        brokerSymbol:
          params.symbol === 'ALL' ? 'ALL' : `${target.symbolPrefix}${params.symbol}${target.symbolSuffix}`,
        side: 'SELL',
        timeframe: safeTf,
        lotSize: 0,
        entry: 0,
        stopLoss: 0,
        takeProfit: 0,
        tpMode: target.tpMode,
        engine: params.closeAll ? 'MANUAL' : 'EXIT_SYNC',
        closeReason: reasonRaw || 'APP_EXIT',
        dryRun: false,
        status: 'QUEUED',
        createdAt: now,
        updatedAt: now,
        expiresAt: now + MT5_COMMAND_TTL_MS,
      };
      mt5Commands.unshift(cmd);
      commandIds.push(commandId);
    }

    if (!params.closeAll) {
      mt5SeenSignals.add(dedupeKey);
      if (mt5SeenSignals.size > 500) {
        const first = mt5SeenSignals.values().next().value;
        if (first) mt5SeenSignals.delete(first);
      }
    }
    return { ok: true, queued: true, commandIds };
  }

  function queueMt5TrailInternal(params: {
    signalId: string;
    symbol: ServerPairSymbol;
    side: 'BUY' | 'SELL';
    timeframe: Interval;
    stopLoss: number;
    takeProfit: number;
    trailStage: number;
    trailLabel: string;
  }):
    | { ok: true; queued: false; reason: string }
    | { ok: true; queued: true; commandIds: string[] }
    | { ok: false; status: 400; error: string } {
    pruneExpiredMt5Commands();
    if (!mt5Config.enabled) {
      return { ok: true, queued: false, reason: 'MT5 Auto-Trade is OFF.' };
    }
    if (!hasAnyMt5BridgeToken()) {
      return { ok: true, queued: false, reason: 'MT5 bridge token not generated.' };
    }

    const { signalId, symbol, side, timeframe, stopLoss, takeProfit } = params;
    const trailStage = Number.isFinite(params.trailStage)
      ? Math.max(0, Math.min(10, Math.trunc(params.trailStage)))
      : 0;
    const trailLabel = params.trailLabel.trim().slice(0, 32).replace(/[^A-Za-z0-9_.\-+% ]/g, '');
    if (
      !/^[A-Za-z0-9:_\-.]{3,140}$/.test(signalId) ||
      !ALLOWED_SYMBOLS.has(symbol) ||
      (side !== 'BUY' && side !== 'SELL') ||
      !ALLOWED_INTERVALS.has(timeframe) ||
      !Number.isFinite(stopLoss) || stopLoss <= 0 ||
      !Number.isFinite(takeProfit) || takeProfit < 0
    ) {
      return { ok: false, status: 400, error: 'Invalid trail payload.' };
    }

    if (mt5SeenSignals.has(`close:${signalId}`)) {
      return { ok: true, queued: false, reason: 'Signal already closed.' };
    }

    const cfg = PAIR_CONFIG[symbol];
    const roundedSl = roundPrice(stopLoss, cfg.decimals);
    const roundedTp = takeProfit > 0 ? roundPrice(takeProfit, cfg.decimals) : 0;

    // Strictly monotonic shared trail guard across browser + 24/7 server
    const prevSharedSl = serverAutoLastTrailSl.get(signalId);
    if (prevSharedSl !== undefined) {
      const better =
        side === 'BUY' ? roundedSl > prevSharedSl + 1e-6 : roundedSl < prevSharedSl - 1e-6;
      if (!better) {
        return { ok: true, queued: false, reason: 'SL already trailed to same or better price.' };
      }
    }

    const targets = getActiveTargetsForDispatch('ALL').filter((t) => t.enabled);
    if (targets.length === 0) {
      return { ok: true, queued: false, reason: 'No enabled EA targets.' };
    }

    const now = Date.now();
    const commandIds: string[] = [];
    for (const target of targets) {
      for (let idx = mt5Commands.length - 1; idx >= 0; idx--) {
        const existing = mt5Commands[idx];
        if (
          existing.action === 'MODIFY_SL' &&
          existing.targetAccountId === target.id &&
          existing.signalId === signalId &&
          existing.status === 'QUEUED'
        ) {
          mt5Commands.splice(idx, 1);
        }
      }
      const commandId = `trl_${crypto.randomBytes(6).toString('hex')}`;
      const cmd: Mt5QueuedCommand = {
        commandId,
        signalId,
        targetAccountId: target.id,
        targetAccountLabel: target.label,
        claimedBy: target.id === 'master' ? [] : undefined,
        action: 'MODIFY_SL',
        symbol,
        brokerSymbol: `${target.symbolPrefix}${symbol}${target.symbolSuffix}`,
        side,
        timeframe,
        lotSize: 0,
        entry: 0,
        stopLoss: roundedSl,
        takeProfit: roundedTp,
        tpMode: target.tpMode,
        engine: 'SMART_TRAIL',
        trailStage,
        trailLabel: trailLabel || 'Smart Trail',
        dryRun: false,
        status: 'QUEUED',
        createdAt: now,
        updatedAt: now,
        expiresAt: now + MT5_COMMAND_TTL_MS,
      };
      mt5Commands.unshift(cmd);
      commandIds.push(commandId);
    }
    serverAutoLastTrailSl.set(signalId, roundedSl);
    pruneExpiredMt5Commands();
    return { ok: true, queued: true, commandIds };
  }

  app.post('/api/mt5/signal', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as Record<string, unknown> | undefined;
    const signalId = typeof body?.signalId === 'string' ? body.signalId.trim() : '';
    const symbolRaw = String(body?.symbol ?? '').toUpperCase() as ServerPairSymbol;
    const side = body?.side === 'BUY' || body?.side === 'SELL' ? body.side : ('INVALID' as 'BUY');
    const tfRaw = String(body?.timeframe ?? '') as Interval;
    const engine = typeof body?.engine === 'string' ? body.engine : 'ARK';
    const resolvedMode: 'ark' | 'amb_zona' | 'ambi' | null = signalId.startsWith('ambi:')
      ? 'ambi'
      : signalId.startsWith('amb_zona:')
      ? 'amb_zona'
      : signalId.startsWith('ark:')
      ? 'ark'
      : /amb-?2\.0|macd/i.test(engine)
      ? 'amb_zona'
      : /\bamb\b|ambi/i.test(engine)
      ? 'ambi'
      : /ark/i.test(engine)
      ? 'ark'
      : null;
    if (resolvedMode) {
      const enabledMap = getEffectiveEngineEnabled();
      if (!enabledMap[resolvedMode]) {
        res.json({
          ok: true,
          queued: false,
          reason: `${engine} indicator is OFF — recorded only, not sent to MT5.`,
        });
        return;
      }
    }

    const result = queueMt5SignalInternal({
      signalId,
      symbol: symbolRaw,
      side,
      timeframe: tfRaw,
      entry: Number(body?.entry),
      stopLoss: Number(body?.stopLoss),
      tp1: Number(body?.tp1),
      tp2: Number(body?.tp2),
      engine,
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    if (!result.queued) {
      res.json({ ok: true, queued: false, reason: result.reason });
      return;
    }
    serverAutoOpenedKeys.add(signalId);
    res.json({
      ok: true,
      queued: true,
      queuedCount: result.commandIds.length,
      commandId: result.commandIds[0],
      commandIds: result.commandIds,
      status: buildMt5StatusPayload(req),
    });
  });

  app.post('/api/mt5/close', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as Record<string, unknown> | undefined;
    const closeAll = Boolean(body?.closeAll);
    const symbolRaw = (closeAll ? 'ALL' : String(body?.symbol ?? '').toUpperCase()) as ServerPairSymbol | 'ALL';
    const rawSigId = typeof body?.signalId === 'string' ? body.signalId.trim() : undefined;
    const reasonRaw = typeof body?.reason === 'string'
      ? body.reason
      : closeAll
      ? 'MANUAL_CLOSE_ALL'
      : 'APP_EXIT';
    const result = queueMt5CloseInternal({
      signalId: rawSigId,
      symbol: symbolRaw,
      timeframe: String(body?.timeframe ?? '5m') as Interval,
      reason: reasonRaw,
      closeAll,
      targetAccountId: typeof body?.targetAccountId === 'string' ? body.targetAccountId : 'ALL',
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    if (!result.queued) {
      res.json({ ok: true, queued: false, reason: result.reason });
      return;
    }
    if (closeAll) {
      serverAutoOpenedKeys.clear();
      serverAutoLastTrailSl.clear();
    } else if (rawSigId) {
      serverAutoOpenedKeys.delete(rawSigId);
      serverAutoLastTrailSl.delete(rawSigId);
    }
    res.json({
      ok: true,
      queued: true,
      queuedCount: result.commandIds.length,
      commandId: result.commandIds[0],
      status: buildMt5StatusPayload(req),
    });
  });

  // v2.1: Queue Smart Trailing SL update across all enabled EA accounts
  app.post('/api/mt5/trail', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as Record<string, unknown> | undefined;
    const result = queueMt5TrailInternal({
      signalId: typeof body?.signalId === 'string' ? body.signalId.trim() : '',
      symbol: String(body?.symbol ?? '').toUpperCase() as ServerPairSymbol,
      side: body?.side === 'BUY' || body?.side === 'SELL' ? body.side : ('INVALID' as 'BUY'),
      timeframe: String(body?.timeframe ?? '') as Interval,
      stopLoss: Number(body?.stopLoss),
      takeProfit: Number(body?.takeProfit ?? 0),
      trailStage: Number(body?.trailStage ?? 0),
      trailLabel: typeof body?.trailLabel === 'string' ? body.trailLabel : 'Smart Trail',
    });
    if (!result.ok) {
      res.status(result.status).json({ ok: false, error: result.error });
      return;
    }
    if (!result.queued) {
      res.json({ ok: true, queued: false, reason: result.reason });
      return;
    }
    res.json({
      ok: true,
      queued: true,
      queuedCount: result.commandIds.length,
      commandId: result.commandIds[0],
      status: buildMt5StatusPayload(req),
    });
  });

  // 24/7 Headless Server-Side Auto-Engine Loop (scans XAUUSD even when browser is completely closed)
  const SERVER_BAR_MS: Record<'1m' | '5m' | '15m', number> = {
    '1m': 60_000,
    '5m': 300_000,
    '15m': 900_000,
  };

  let serverAutoEvaluator:
    | ((input: {
        pair: 'XAUUSD';
        candlesByTf: Partial<Record<Interval, Candle[]>>;
        config?: SharedTerminalConfig | null;
      }) => Array<{
        mode: 'ark' | 'amb_zona' | 'ambi';
        tf: '1m' | '5m' | '15m';
        engineTag: string;
        barsCount: number;
        signals: Array<{
          id: string;
          index: number;
          time: number;
          side: 'BUY' | 'SELL';
          entry: number;
          stopLoss: number;
          tp1: number;
          tp2: number;
          outcome: string;
          exitReasonType?: string;
          trailingSl?: number;
          trailStage?: number;
          trailLabel?: string;
          analysis?: {
            verdict: 'SAFE' | 'CAUTION' | 'DANGER';
            verdictLabel: string;
            momentumVerdict?: 'REAL_TRADE' | 'FAKE_MOMENTUM' | 'MIXED_CAUTION';
          };
        }>;
      }>)
    | null = null;
  let serverClampVerifyMs: ((v: unknown) => number) | null = null;
  let serverEvalVerifyTick:
    | ((input: {
        side: 'BUY' | 'SELL';
        signalEntry: number;
        stopLoss: number;
        tp1: number;
        initialPrice: number;
        currentPrice: number;
        initialSpread?: number | null;
        currentSpread?: number | null;
        elapsedMs: number;
        targetVerifyMs: number;
        initialAnalysis?: {
          verdict: 'SAFE' | 'CAUTION' | 'DANGER';
          verdictLabel: string;
          momentumVerdict?: 'REAL_TRADE' | 'FAKE_MOMENTUM' | 'MIXED_CAUTION';
        } | null;
      }) => { status: 'VERIFYING' | 'APPROVED' | 'BLOCKED'; reason: string | null; elapsedMs: number })
    | null = null;
  const serverPendingVerifyKeys = new Set<string>();
  let serverAutoBusy = false;
  let serverAutoPendingRerun = false;

  async function verifyAndQueueServerSignal(params: {
    dedupeKey: string;
    mode: 'ark' | 'amb_zona';
    tf: '1m' | '5m' | '15m';
    engineName: string;
    side: 'BUY' | 'SELL';
    entry: number;
    stopLoss: number;
    tp1: number;
    tp2: number;
    targetVerifyMs: number;
    analysis?: {
      verdict: 'SAFE' | 'CAUTION' | 'DANGER';
      verdictLabel: string;
      momentumVerdict?: 'REAL_TRADE' | 'FAKE_MOMENTUM' | 'MIXED_CAUTION';
    };
  }) {
    const { dedupeKey, mode, tf, engineName, side, entry, stopLoss, tp1, tp2, targetVerifyMs, analysis } = params;
    if (serverPendingVerifyKeys.has(dedupeKey) || serverAutoOpenedKeys.has(dedupeKey)) return;
    serverPendingVerifyKeys.add(dedupeKey);
    try {
      const startedAt = Date.now();
      let initialPrice = entry;
      let initialSpread: number | null = null;
      try {
        const q0 = await fetchLatestTick('XAUUSD');
        if (q0 && Number.isFinite(q0.price) && q0.price > 0) initialPrice = q0.price;
        if (q0 && Number.isFinite(q0.spread) && q0.spread >= 0) initialSpread = q0.spread;
      } catch {
        // Fallback to candle entry if quote lookup fails transiently
      }

      const evalTick = serverEvalVerifyTick;
      if (!evalTick) {
        const openRes = queueMt5SignalInternal({
          signalId: dedupeKey,
          symbol: 'XAUUSD',
          side,
          timeframe: tf,
          entry,
          stopLoss,
          tp1,
          tp2,
          engine: engineName,
        });
        if (openRes.ok && openRes.queued) serverAutoOpenedKeys.add(dedupeKey);
        return;
      }

      const stepMs = 250;
      while (true) {
        const elapsedMs = Date.now() - startedAt;
        let currentPrice = initialPrice;
        let currentSpread = initialSpread;
        if (elapsedMs > 0) {
          try {
            const q = await fetchLatestTick('XAUUSD');
            if (q && Number.isFinite(q.price) && q.price > 0) currentPrice = q.price;
            if (q && Number.isFinite(q.spread) && q.spread >= 0) currentSpread = q.spread;
          } catch {
            // Keep prior quote if transient fetch error occurs
          }
        }

        const verdict = evalTick({
          side,
          signalEntry: entry,
          stopLoss,
          tp1,
          initialPrice,
          currentPrice,
          initialSpread,
          currentSpread,
          elapsedMs,
          targetVerifyMs,
          initialAnalysis: analysis ?? null,
        });

        if (verdict.status === 'BLOCKED') {
          console.log(`[ServerAuto] FakeTradeFilter BLOCKED ${engineName} ${tf} ${side} ${dedupeKey} (${verdict.elapsedMs}ms): ${verdict.reason}`);
          return;
        }
        if (verdict.status === 'APPROVED') {
          if (!getEffectiveEngineEnabled()[mode]) return;
          const openRes = queueMt5SignalInternal({
            signalId: dedupeKey,
            symbol: 'XAUUSD',
            side,
            timeframe: tf,
            entry,
            stopLoss,
            tp1,
            tp2,
            engine: engineName,
          });
          if (openRes.ok && openRes.queued) {
            serverAutoOpenedKeys.add(dedupeKey);
            console.log(`[ServerAuto] Verified (${verdict.elapsedMs}ms) & Queued ${engineName} ${tf} ${side} ${dedupeKey}`);
          }
          return;
        }

        const remaining = Math.max(50, Math.min(stepMs, targetVerifyMs - (Date.now() - startedAt)));
        await new Promise((resolve) => setTimeout(resolve, remaining));
      }
    } finally {
      serverPendingVerifyKeys.delete(dedupeKey);
    }
  }

  async function runServerAutoTick(priority = false) {
    if (!serverAutoEvaluator) return;
    if (serverAutoBusy) {
      if (priority) serverAutoPendingRerun = true;
      return;
    }
    serverAutoBusy = true;
    try {
      const nowMs = Date.now();
      const crossedM5Boundary =
        !serverAutoMtfCache.m15 ||
        Math.floor(nowMs / 300_000) !== Math.floor(serverAutoMtfCache.m15.at / 300_000);
      const crossedM15Boundary =
        !serverAutoMtfCache.m15 ||
        Math.floor(nowMs / 900_000) !== Math.floor(serverAutoMtfCache.m15.at / 900_000) ||
        crossedM5Boundary ||
        nowMs - serverAutoMtfCache.m15.at >= 10_000;
      const [r1, r5, r15] = await Promise.all([
        fetchCandlesForSymbol('XAUUSD', '1m', 1500),
        fetchCandlesForSymbol('XAUUSD', '5m', 1200),
        crossedM15Boundary
          ? fetchCandlesForSymbol('XAUUSD', '15m', 1000)
          : Promise.resolve({
              candles: serverAutoMtfCache.m15!.bars,
              provider: serverAutoMtfCache.m15!.provider,
            }),
      ]);
      if (crossedM15Boundary && r15.candles && r15.candles.length >= 40) {
        serverAutoMtfCache.m15 = { at: nowMs, bars: r15.candles, provider: r15.provider };
      }
      // Refresh slower 1h & 4h MTF candles in background so they NEVER delay 5m/15m trade timing
      if (!serverAutoMtfCache.h1 || nowMs - serverAutoMtfCache.h1.at >= 60_000) {
        void fetchCandlesForSymbol('XAUUSD', '1h', 500)
          .then((rh1) => {
            if (rh1.candles && rh1.candles.length >= 20) {
              serverAutoMtfCache.h1 = { at: Date.now(), bars: rh1.candles };
            }
          })
          .catch(() => {});
      }
      if (!serverAutoMtfCache.h4 || nowMs - serverAutoMtfCache.h4.at >= 60_000) {
        void fetchCandlesForSymbol('XAUUSD', '4h', 300)
          .then((rh4) => {
            if (rh4.candles && rh4.candles.length >= 20) {
              serverAutoMtfCache.h4 = { at: Date.now(), bars: rh4.candles };
            }
          })
          .catch(() => {});
      }

      const candlesByTf: Partial<Record<Interval, Candle[]>> = {};
      if (r1.candles && r1.candles.length >= 40) candlesByTf['1m'] = r1.candles;
      if (r5.candles && r5.candles.length >= 40) candlesByTf['5m'] = r5.candles;
      if (r15.candles && r15.candles.length >= 40) candlesByTf['15m'] = r15.candles;
      if (serverAutoMtfCache.h1) candlesByTf['1h'] = serverAutoMtfCache.h1.bars;
      if (serverAutoMtfCache.h4) candlesByTf['4h'] = serverAutoMtfCache.h4.bars;

      serverAutoState.lastScanAt = nowMs;
      serverAutoState.lastSource = r5.provider || r1.provider || '';
      serverAutoState.scansCount += 1;

      if (!candlesByTf['1m'] && !candlesByTf['5m'] && !candlesByTf['15m']) {
        serverAutoState.lastError = 'No live candle feed available';
        return;
      }
      serverAutoState.lastError = null;

      const feeds = serverAutoEvaluator({
        pair: 'XAUUSD',
        candlesByTf,
        config: sharedTerminalConfig,
      });

      const activeEngines = getEffectiveEngineEnabled();
      const istDayKey = getMt5IstDayKey(nowMs);

      for (const feed of feeds) {
        if (feed.signals.length === 0) continue;

        // 1. 24/7 Exit & Trailing SL management for any open trade tracked by server
        for (const sig of feed.signals) {
          const dedupeKey = `${feed.mode}:XAUUSD:${feed.tf}:${sig.id}`;
          if (!serverAutoOpenedKeys.has(dedupeKey)) continue;
          if (sig.outcome !== 'ACTIVE') {
            const exitReason =
              sig.exitReasonType === 'EMA_EXIT' ||
              sig.exitReasonType === 'RSI_EXIT' ||
              sig.exitReasonType === 'BE_EXIT'
                ? sig.exitReasonType
                : sig.outcome === 'WIN_TP2'
                ? 'TP2'
                : sig.outcome === 'LOSS'
                ? 'SL'
                : 'TRAIL_PROFIT';
            const closeRes = queueMt5CloseInternal({
              signalId: dedupeKey,
              symbol: 'XAUUSD',
              timeframe: feed.tf,
              reason: exitReason,
              closeAll: false,
            });
            if (closeRes.ok) {
              serverAutoOpenedKeys.delete(dedupeKey);
              serverAutoLastTrailSl.delete(dedupeKey);
            }
          } else if (
            (sig.trailStage ?? 0) >= 1 &&
            typeof sig.trailingSl === 'number' &&
            Number.isFinite(sig.trailingSl) &&
            sig.trailingSl > 0 &&
            (sig.side === 'BUY'
              ? sig.trailingSl > sig.stopLoss
              : sig.trailingSl < sig.stopLoss)
          ) {
            const prevTrail = serverAutoLastTrailSl.get(dedupeKey);
            const movedFavorably =
              prevTrail === undefined ||
              (sig.side === 'BUY'
                ? sig.trailingSl - prevTrail >= 0.05
                : prevTrail - sig.trailingSl >= 0.05);
            if (movedFavorably) {
              queueMt5TrailInternal({
                signalId: dedupeKey,
                symbol: 'XAUUSD',
                side: sig.side,
                timeframe: feed.tf,
                stopLoss: sig.trailingSl,
                takeProfit: mt5Config.tpMode === 'tp1' ? sig.tp1 : sig.tp2,
                trailStage: sig.trailStage ?? 1,
                trailLabel: sig.trailLabel ?? 'BE Trail ON',
              });
            }
          }
        }

        // 2. Seed latest signal on first scan after restart (never fire old historical trades)
        const scope = `${feed.mode}:XAUUSD:${feed.tf}`;
        const latest = feed.signals[feed.signals.length - 1];
        const prevId = serverAutoSeenIds.get(scope);
        if (prevId === undefined) {
          serverAutoSeenIds.set(scope, latest.id);
          continue;
        }
        if (prevId === latest.id) continue;

        const sigOpenMs = latest.time < 1e11 ? latest.time * 1000 : latest.time;
        const barMs = SERVER_BAR_MS[feed.tf] ?? 300_000;
        const sigCloseMs = sigOpenMs + barMs;
        // Wait for exact candle close so entry/SL/TP match closed-bar signal prices (no premature mid-bar drift)
        if (nowMs - sigCloseMs < 0) continue;

        serverAutoSeenIds.set(scope, latest.id);

        // Respect Admin's independent ON/OFF switch for each indicator
        if (!activeEngines[feed.mode]) continue;
        if (latest.outcome !== 'ACTIVE') continue;

        const isFresh =
          latest.index >= Math.max(0, feed.barsCount - 2) &&
          getMt5IstDayKey(sigCloseMs) === istDayKey &&
          nowMs - sigCloseMs <= Math.min(Math.max(barMs, 180_000), 300_000);
        if (!isFresh) continue;

        const dedupeKey = `${feed.mode}:XAUUSD:${feed.tf}:${latest.id}`;
        const engineName =
          feed.mode === 'ambi'
            ? 'AMB'
            : feed.mode === 'amb_zona'
            ? 'AMB-2.0'
            : 'ARK ALGO';

        if ((feed.mode === 'ark' || feed.mode === 'amb_zona') && serverClampVerifyMs && serverEvalVerifyTick) {
          const coreCfg = sharedTerminalConfig?.coreConfig as Record<string, unknown> | undefined;
          const ambCfg = sharedTerminalConfig?.ambZonaConfig as Record<string, unknown> | undefined;
          const filterEnabled =
            feed.mode === 'ark'
              ? coreCfg?.fakeTradeFilterEnabled !== false
              : ambCfg?.useFakeTradeFilter !== false;
          const targetVerifyMs = serverClampVerifyMs(
            feed.mode === 'ark' ? coreCfg?.preTradeVerifyMs : ambCfg?.preTradeVerifyMs
          );
          if (filterEnabled && targetVerifyMs > 0) {
            void verifyAndQueueServerSignal({
              dedupeKey,
              mode: feed.mode,
              tf: feed.tf,
              engineName,
              side: latest.side,
              entry: latest.entry,
              stopLoss: latest.stopLoss,
              tp1: latest.tp1,
              tp2: latest.tp2,
              targetVerifyMs,
              analysis: latest.analysis,
            });
            continue;
          }
        }

        const openRes = queueMt5SignalInternal({
          signalId: dedupeKey,
          symbol: 'XAUUSD',
          side: latest.side,
          timeframe: feed.tf,
          entry: latest.entry,
          stopLoss: latest.stopLoss,
          tp1: latest.tp1,
          tp2: latest.tp2,
          engine: engineName,
        });
        if (openRes.ok && openRes.queued) {
          serverAutoOpenedKeys.add(dedupeKey);
          console.log(`[ServerAuto] Queued ${engineName} ${feed.tf} ${latest.side} ${dedupeKey}`);
        }
      }
    } catch (err) {
      serverAutoState.lastError = err instanceof Error ? err.message.slice(0, 120) : 'Scan error';
    } finally {
      serverAutoBusy = false;
      if (serverAutoPendingRerun) {
        serverAutoPendingRerun = false;
        setImmediate(() => {
          void runServerAutoTick(false);
        });
      }
    }
  }

  async function initServerAutoEngine() {
    try {
      const modulePath = './server-auto-engine.mjs';
      const mod = (await import(modulePath)) as {
        evaluateServerAutoStreams?: typeof serverAutoEvaluator;
        clampPreTradeVerifyMs?: typeof serverClampVerifyMs;
        evaluateLiveVerificationTick?: typeof serverEvalVerifyTick;
      };
      if (typeof mod.evaluateServerAutoStreams === 'function') {
        serverAutoEvaluator = mod.evaluateServerAutoStreams;
        serverClampVerifyMs =
          typeof mod.clampPreTradeVerifyMs === 'function' ? mod.clampPreTradeVerifyMs : null;
        serverEvalVerifyTick =
          typeof mod.evaluateLiveVerificationTick === 'function'
            ? mod.evaluateLiveVerificationTick
            : null;
        serverAutoState.available = true;
        serverAutoState.running = true;
        setTimeout(() => {
          void runServerAutoTick();
        }, 1500);
        // Ultra-fast 1s scan loop aligned tightly to candle boundaries
        setInterval(() => {
          void runServerAutoTick();
        }, 1_000);
        // Exact 5m/15m candle-close burst trigger (+50ms after bar close)
        const scheduleNextBarCloseScan = () => {
          const now = Date.now();
          const next5mClose = (Math.floor(now / 300_000) + 1) * 300_000 + 50;
          const waitMs = Math.max(100, next5mClose - now);
          setTimeout(() => {
            void runServerAutoTick(true);
            scheduleNextBarCloseScan();
          }, waitMs);
        };
        scheduleNextBarCloseScan();
        console.log('[ServerAuto] 24/7 headless signal engine enabled (1s poll + exact 5m/15m close sync +50ms).');
      }
    } catch (err) {
      serverAutoState.available = false;
      serverAutoState.running = false;
      serverAutoState.lastError = 'Engine bundle missing — run npm run build';
      console.warn('[ServerAuto] Bundle not loaded:', err instanceof Error ? err.message : err);
    }
  }

  app.get('/api/mt5/ea-download', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="ArkAlgo_MT5_Bridge.mq5"');
    res.send(buildMt5EaSource(resolveSafeServerUrl(req)));
  });

  // Desktop MT5 EA Polling & Ack Endpoints (protected by Master or Per-Account MT5 Bridge Token)
  app.get('/api/mt5/poll', requireMt5Token, (req, res) => {
    pruneExpiredMt5Commands();
    const now = Date.now();
    const mt5Auth = (req as Mt5AuthedRequest).mt5Auth!;
    const accQuery =
      typeof req.query.account === 'string'
        ? req.query.account.slice(0, 64).replace(/[^\w\s#.\-]/g, '').trim()
        : '';
    const balRaw = Number(req.query.balance);
    const validBal = Number.isFinite(balRaw) && balRaw >= 0 && balRaw < 1_000_000_000
      ? Math.round(balRaw * 100) / 100
      : null;
    const openPosRaw = Number.parseInt(String(req.query.openPositions ?? ''), 10);
    const validOpenPos = Number.isFinite(openPosRaw) && openPosRaw >= 0 && openPosRaw < 1000
      ? openPosRaw
      : null;

    let peerKey = 'default';
    if (mt5Auth.kind === 'master') {
      const prevSeen = mt5Heartbeat.lastSeenAt;
      if (!prevSeen || now - prevSeen > MT5_HEARTBEAT_STALE_MS || !mt5Heartbeat.connectedSince) {
        mt5Heartbeat.connectedSince = now;
        mt5Heartbeat.lastPollGapMs = null;
      } else {
        mt5Heartbeat.lastPollGapMs = Math.max(0, now - prevSeen);
      }
      mt5Heartbeat.lastSeenAt = now;
      if (accQuery) mt5Heartbeat.accountLabel = accQuery;
      if (validBal !== null) mt5Heartbeat.balance = validBal;
      if (validOpenPos !== null) mt5Heartbeat.openPositions = validOpenPos;

      const eaIdQuery =
        typeof req.query.eaId === 'string'
          ? req.query.eaId.slice(0, 64).replace(/[^\w\s#.\-:]/g, '').trim()
          : '';
      peerKey = (eaIdQuery || accQuery || 'master-ea').toLowerCase().slice(0, 64);
      const existingPeer = mt5SharedPeers.get(peerKey);
      if (existingPeer) {
        const peerWasStale = now - existingPeer.lastSeenAt > MT5_HEARTBEAT_STALE_MS;
        existingPeer.lastPollGapMs = peerWasStale ? null : Math.max(0, now - existingPeer.lastSeenAt);
        if (peerWasStale || !existingPeer.connectedSince) existingPeer.connectedSince = now;
        existingPeer.lastSeenAt = now;
        if (accQuery) existingPeer.accountLabel = accQuery;
        if (validBal !== null) existingPeer.balance = validBal;
        if (validOpenPos !== null) existingPeer.openPositions = validOpenPos;
      } else {
        if (mt5SharedPeers.size >= 50) {
          const oldestKey = mt5SharedPeers.keys().next().value;
          if (oldestKey) mt5SharedPeers.delete(oldestKey);
        }
        mt5SharedPeers.set(peerKey, {
          peerKey,
          accountLabel: accQuery || 'Master EA',
          currency: 'USD',
          connectedSince: now,
          lastSeenAt: now,
          lastPollGapMs: null,
          balance: validBal,
          equity: null,
          freeMargin: null,
          floatingProfit: null,
          openPositions: validOpenPos,
          positions: [],
          pendingOrders: [],
          telemetryAt: null,
          lastAckStatus: null,
          lastAckAt: null,
          lastAckMessage: '',
        });
      }
    } else {
      const acc = mt5Accounts.find((a) => a.id === mt5Auth.accountId);
      if (acc) {
        const prevSeen = acc.lastSeenAt;
        if (!prevSeen || now - prevSeen > MT5_HEARTBEAT_STALE_MS || !acc.connectedSince) {
          acc.connectedSince = now;
          acc.lastPollGapMs = null;
        } else {
          acc.lastPollGapMs = Math.max(0, now - prevSeen);
        }
        acc.lastSeenAt = now;
        if (accQuery) acc.accountLabel = accQuery;
        if (validBal !== null) acc.balance = validBal;
        if (validOpenPos !== null) acc.openPositions = validOpenPos;
      }
    }

    // Find oldest eligible command for this exact EA
    let nextCmd: Mt5QueuedCommand | undefined;
    if (mt5Auth.kind === 'master') {
      // BROADCAST FIX: Deliver every non-expired master command ONCE to EVERY connected EA,
      // even after EA #1 has already executed & ACK'd it!
      nextCmd = [...mt5Commands].reverse().find((c) => {
        if (c.targetAccountId !== 'master') return false;
        if (c.expiresAt <= now) return false;
        const claimed = c.claimedBy ?? [];
        return !claimed.includes(peerKey);
      });
      if (nextCmd) {
        if (!nextCmd.claimedBy) nextCmd.claimedBy = [];
        nextCmd.claimedBy.push(peerKey);
        if (nextCmd.status === 'QUEUED') {
          nextCmd.status = 'CLAIMED';
        }
        nextCmd.updatedAt = now;
      }
    } else {
      nextCmd = [...mt5Commands].reverse().find(
        (c) => c.targetAccountId === mt5Auth.accountId && c.status === 'QUEUED'
      );
      if (nextCmd) {
        nextCmd.status = 'CLAIMED';
        nextCmd.updatedAt = now;
      }
    }

    const r = mt5Config.executionRules;
    const syncedRules = {
      samePricePending: r.samePricePendingEnabled,
      pendingExpiryMinutes: r.pendingExpiryMinutes,
      entryTolUsd: r.samePriceToleranceUsd,
      cancelAtTpPct: r.cancelAtTpPct,
      beSyncEnabled: r.beSyncEnabled,
      beS1Trig: r.beStage1TriggerUsd,
      beS1Lock: r.beStage1LockUsd,
      beS2Trig: r.beStage2TriggerUsd,
      beS2Pct: r.beStage2LockPct,
      beS3Trig: r.beStage3TriggerUsd,
      beS3Pct: r.beStage3LockPct,
    };

    const eqRaw = Number(req.query.equity);
    const fltRaw = Number(req.query.floatingProfit);
    if (mt5Auth.kind === 'master') {
      if (Number.isFinite(eqRaw) && eqRaw >= 0 && eqRaw < 1_000_000_000) mt5Heartbeat.equity = Math.round(eqRaw * 100) / 100;
      if (Number.isFinite(fltRaw) && Math.abs(fltRaw) < 1_000_000_000) mt5Heartbeat.floatingProfit = Math.round(fltRaw * 100) / 100;
      const peer = mt5SharedPeers.get(peerKey);
      if (peer) {
        if (Number.isFinite(eqRaw) && eqRaw >= 0 && eqRaw < 1_000_000_000) peer.equity = Math.round(eqRaw * 100) / 100;
        if (Number.isFinite(fltRaw) && Math.abs(fltRaw) < 1_000_000_000) peer.floatingProfit = Math.round(fltRaw * 100) / 100;
      }
    } else {
      const acc = mt5Accounts.find((a) => a.id === mt5Auth.accountId);
      if (acc) {
        if (Number.isFinite(eqRaw) && eqRaw >= 0 && eqRaw < 1_000_000_000) acc.equity = Math.round(eqRaw * 100) / 100;
        if (Number.isFinite(fltRaw) && Math.abs(fltRaw) < 1_000_000_000) acc.floatingProfit = Math.round(fltRaw * 100) / 100;
      }
    }

    if (!nextCmd) {
      res.json({ ok: true, ...syncedRules, command: null });
      return;
    }

    res.json({
      ok: true,
      ...syncedRules,
      command: {
        commandId: nextCmd.commandId,
        signalId: nextCmd.signalId,
        action: nextCmd.action,
        engine: nextCmd.engine,
        targetTicket: nextCmd.targetTicket ?? '',
        closeReason: nextCmd.closeReason ?? '',
        trailStage: nextCmd.trailStage ?? 0,
        trailLabel: nextCmd.trailLabel ?? '',
        symbol: nextCmd.symbol,
        side: nextCmd.side,
        timeframe: nextCmd.timeframe,
        lotSize: nextCmd.lotSize,
        entry: nextCmd.entry,
        stopLoss: nextCmd.stopLoss,
        takeProfit: nextCmd.takeProfit,
        dryRun: nextCmd.dryRun,
      },
    });
  });

  // Live full MT5 account telemetry (equity, free margin, floating P/L, open positions & waiting pending orders)
  app.post('/api/mt5/telemetry', requireMt5Token, (req, res) => {
    const now = Date.now();
    const mt5Auth = (req as Mt5AuthedRequest).mt5Auth!;
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'Invalid telemetry payload.' });
      return;
    }

    const accLabel =
      typeof body.account === 'string'
        ? body.account.slice(0, 64).replace(/[^\w\s#.\-]/g, '').trim()
        : '';
    const currency =
      typeof body.currency === 'string'
        ? body.currency.slice(0, 8).replace(/[^A-Za-z]/g, '').toUpperCase() || 'USD'
        : 'USD';
    const balNum = Number(body.balance);
    const eqNum = Number(body.equity);
    const fmNum = Number(body.freeMargin);
    const fpNum = Number(body.floatingProfit);
    const validBal = Number.isFinite(balNum) && balNum >= 0 && balNum < 1_000_000_000 ? Math.round(balNum * 100) / 100 : null;
    const validEq = Number.isFinite(eqNum) && eqNum >= 0 && eqNum < 1_000_000_000 ? Math.round(eqNum * 100) / 100 : null;
    const validFm = Number.isFinite(fmNum) && fmNum >= 0 && fmNum < 1_000_000_000 ? Math.round(fmNum * 100) / 100 : null;
    const validFp = Number.isFinite(fpNum) && Math.abs(fpNum) < 1_000_000_000 ? Math.round(fpNum * 100) / 100 : null;
    const positions = sanitizeMt5PositionsList(body.positions);

    // Convert broker remainingSec -> accurate UTC epoch expiresAt for exact live countdown in UI
    const rawOrders = Array.isArray(body.pendingOrders) ? body.pendingOrders.slice(0, 40) : [];
    const normalizedOrders = rawOrders.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const o = item as Record<string, unknown>;
      const rem = Number(o.remainingSec);
      return {
        ...o,
        expiresAt: Number.isFinite(rem) && rem >= 0 ? now + Math.round(rem) * 1000 : null,
      };
    });
    const pendingOrders = sanitizeMt5PendingList(normalizedOrders);

    if (mt5Auth.kind === 'master') {
      mt5Heartbeat.lastSeenAt = now;
      if (!mt5Heartbeat.connectedSince) mt5Heartbeat.connectedSince = now;
      if (accLabel) mt5Heartbeat.accountLabel = accLabel;
      mt5Heartbeat.currency = currency;
      if (validBal !== null) mt5Heartbeat.balance = validBal;
      if (validEq !== null) mt5Heartbeat.equity = validEq;
      if (validFm !== null) mt5Heartbeat.freeMargin = validFm;
      if (validFp !== null) mt5Heartbeat.floatingProfit = validFp;
      mt5Heartbeat.openPositions = positions.length;
      mt5Heartbeat.positions = positions;
      mt5Heartbeat.pendingOrders = pendingOrders;
      mt5Heartbeat.telemetryAt = now;

      const peerKey = (accLabel || 'master-ea').toLowerCase().slice(0, 64);
      const existingPeer = mt5SharedPeers.get(peerKey);
      if (existingPeer) {
        existingPeer.lastSeenAt = now;
        if (!existingPeer.connectedSince) existingPeer.connectedSince = now;
        if (accLabel) existingPeer.accountLabel = accLabel;
        existingPeer.currency = currency;
        if (validBal !== null) existingPeer.balance = validBal;
        if (validEq !== null) existingPeer.equity = validEq;
        if (validFm !== null) existingPeer.freeMargin = validFm;
        if (validFp !== null) existingPeer.floatingProfit = validFp;
        existingPeer.openPositions = positions.length;
        existingPeer.positions = positions;
        existingPeer.pendingOrders = pendingOrders;
        existingPeer.telemetryAt = now;
      } else {
        mt5SharedPeers.set(peerKey, {
          peerKey,
          accountLabel: accLabel || 'Master EA',
          currency,
          connectedSince: now,
          lastSeenAt: now,
          lastPollGapMs: null,
          balance: validBal,
          equity: validEq,
          freeMargin: validFm,
          floatingProfit: validFp,
          openPositions: positions.length,
          positions,
          pendingOrders,
          telemetryAt: now,
          lastAckStatus: null,
          lastAckAt: null,
          lastAckMessage: '',
        });
      }
    } else {
      const acc = mt5Accounts.find((a) => a.id === mt5Auth.accountId);
      if (acc) {
        acc.lastSeenAt = now;
        if (!acc.connectedSince) acc.connectedSince = now;
        if (accLabel) acc.accountLabel = accLabel;
        acc.currency = currency;
        if (validBal !== null) acc.balance = validBal;
        if (validEq !== null) acc.equity = validEq;
        if (validFm !== null) acc.freeMargin = validFm;
        if (validFp !== null) acc.floatingProfit = validFp;
        acc.openPositions = positions.length;
        acc.positions = positions;
        acc.pendingOrders = pendingOrders;
        acc.telemetryAt = now;
      }
    }

    res.json({ ok: true });
  });

  // 1-tap close single running MT5 position OR cancel single waiting pending order
  app.post('/api/mt5/close-ticket', requireAdmin, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    pruneExpiredMt5Commands();
    if (!hasAnyMt5BridgeToken()) {
      res.status(400).json({ ok: false, error: 'MT5 bridge token not generated.' });
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const ticket = String(body?.ticket ?? '').trim();
    const kind = body?.kind === 'pending' ? 'CANCEL_ORDER' : 'CLOSE';
    const rawTarget = typeof body?.targetAccountId === 'string' ? body.targetAccountId.trim() : 'ALL';
    const normalizedTarget = rawTarget.startsWith('master:') ? 'master' : rawTarget || 'ALL';

    if (!/^[0-9]{1,24}$/.test(ticket)) {
      res.status(400).json({ ok: false, error: 'Invalid ticket number.' });
      return;
    }

    const targets = getActiveTargetsForDispatch(normalizedTarget);
    if (targets.length === 0) {
      res.status(400).json({ ok: false, error: 'No matching EA account found.' });
      return;
    }

    const now = Date.now();
    const commandIds: string[] = [];
    for (const target of targets) {
      const commandId = `tkt_${crypto.randomBytes(6).toString('hex')}`;
      const cmd: Mt5QueuedCommand = {
        commandId,
        signalId: `${kind === 'CANCEL_ORDER' ? 'cancel' : 'close'}_tkt_${ticket}`,
        targetAccountId: target.id,
        targetAccountLabel: target.label,
        claimedBy: target.id === 'master' ? [] : undefined,
        action: kind,
        symbol: 'ALL',
        brokerSymbol: 'ALL',
        side: 'SELL',
        timeframe: '5m',
        lotSize: 0,
        entry: 0,
        stopLoss: 0,
        takeProfit: 0,
        tpMode: target.tpMode,
        engine: 'MANUAL',
        targetTicket: ticket,
        closeReason: kind === 'CANCEL_ORDER' ? 'MANUAL_CANCEL' : 'MANUAL_CLOSE',
        dryRun: false,
        status: 'QUEUED',
        createdAt: now,
        updatedAt: now,
        expiresAt: now + MT5_COMMAND_TTL_MS,
      };
      mt5Commands.unshift(cmd);
      commandIds.push(commandId);
    }

    res.json({
      ok: true,
      queued: true,
      commandId: commandIds[0],
      status: buildMt5StatusPayload(req),
    });
  });

  app.post('/api/mt5/ack', requireMt5Token, (req, res) => {
    const mt5Auth = (req as Mt5AuthedRequest).mt5Auth!;
    const body = req.body as Record<string, unknown> | undefined;
    const commandId = typeof body?.commandId === 'string' ? body.commandId.trim() : '';
    const statusRaw = String(body?.status ?? '');
    const allowedAck = new Set<Mt5CommandStatus>([
      'EXECUTED',
      'MODIFIED',
      'CLOSED',
      'FAILED',
      'SKIPPED',
      'DRY_RUN_OK',
    ]);
    if (!commandId || !allowedAck.has(statusRaw as Mt5CommandStatus)) {
      res.status(400).json({ ok: false, error: 'Invalid ack payload.' });
      return;
    }

    const cmd = mt5Commands.find((c) => c.commandId === commandId);
    if (!cmd) {
      res.status(404).json({ ok: false, error: 'Command not found.' });
      return;
    }

    // Ensure one EA account cannot forge ACKs for another account's command
    if (cmd.targetAccountId !== mt5Auth.accountId) {
      res.status(403).json({ ok: false, error: 'Command does not belong to this EA account.' });
      return;
    }

    const now = Date.now();
    const ackStatus = statusRaw as Mt5CommandStatus;
    const ticketClean =
      typeof body?.ticket === 'string' && body.ticket.trim()
        ? body.ticket.trim().replace(/[^0-9A-Za-z\-]/g, '').slice(0, 32)
        : undefined;
    const filledNum = Number(body?.filledPrice);
    const filledClean = Number.isFinite(filledNum) && filledNum > 0 ? filledNum : undefined;
    const errClean =
      typeof body?.error === 'string' && body.error.trim()
        ? body.error.trim().slice(0, 180)
        : undefined;

    const ackMsg = ticketClean
      ? `#${ticketClean}`
      : errClean
      ? errClean.slice(0, 80)
      : statusRaw;

    if (mt5Auth.kind === 'master') {
      const bodyAcc =
        typeof body?.account === 'string'
          ? body.account.slice(0, 64).replace(/[^\w\s#.\-]/g, '').trim()
          : '';
      const bodyEaId =
        typeof body?.eaId === 'string'
          ? body.eaId.slice(0, 64).replace(/[^\w\s#.\-:]/g, '').trim()
          : '';
      const peerKey =
        (bodyEaId || bodyAcc).toLowerCase().slice(0, 64) ||
        cmd.claimedBy?.[cmd.claimedBy.length - 1] ||
        'master-ea';

      if (!cmd.peerAcks) cmd.peerAcks = {};
      cmd.peerAcks[peerKey] = {
        status: ackStatus,
        ticket: ticketClean,
        filledPrice: filledClean,
        error: errClean,
        updatedAt: now,
      };

      // Keep overall command status as success if ANY peer succeeded (don't let one SKIP/FAIL hide other fills)
      const prevIsSuccess = isMt5SuccessStatus(cmd.status);
      const nextIsSuccess = isMt5SuccessStatus(ackStatus);
      if (!prevIsSuccess || nextIsSuccess) {
        cmd.status = ackStatus;
        if (ticketClean) cmd.ticket = ticketClean;
        if (filledClean !== undefined) cmd.filledPrice = filledClean;
        if (errClean) cmd.error = errClean;
      }
      cmd.updatedAt = now;

      mt5Heartbeat.lastAckStatus = ackStatus;
      mt5Heartbeat.lastAckAt = now;
      mt5Heartbeat.lastAckMessage = ackMsg;
      const peer = mt5SharedPeers.get(peerKey);
      if (peer) {
        peer.lastAckStatus = ackStatus;
        peer.lastAckAt = now;
        peer.lastAckMessage = ackMsg;
      }
    } else {
      cmd.status = ackStatus;
      cmd.updatedAt = now;
      if (ticketClean) cmd.ticket = ticketClean;
      if (filledClean !== undefined) cmd.filledPrice = filledClean;
      if (errClean) cmd.error = errClean;

      const acc = mt5Accounts.find((a) => a.id === mt5Auth.accountId);
      if (acc) {
        acc.lastAckStatus = cmd.status;
        acc.lastAckAt = now;
        acc.lastAckMessage = ackMsg;
      }
    }

    res.json({ ok: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ark Algo live server listening on http://0.0.0.0:${PORT}`);
    void initServerAutoEngine();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
