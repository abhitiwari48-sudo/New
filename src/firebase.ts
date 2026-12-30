import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { ForexSubGroup, PairSymbol, PriceAlert, SignalEngineMode, Timeframe } from './types/trading';
import type { FontId, SkinId } from './engine/skins';

const app = initializeApp(firebaseConfig);
function createFirestoreDb() {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}
export const db = createFirestoreDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    // Default-deny rules return permission-denied, which confirms the backend is reachable.
    if (code === 'permission-denied') return;
    if (
      error instanceof Error &&
      (error.message.includes('the client is offline') || code === 'unavailable')
    ) {
      console.warn(
        'Firestore backend is temporarily unreachable; continuing in local mode until reconnected.'
      );
    }
  }
}
void testConnection();

export type LowerPaneModePref = 'dual_pro' | 'lux_matrix' | 'hidden';

export interface CloudUserPreferences {
  loginId?: string;
  pair: PairSymbol;
  timeframe: Timeframe;
  forexSubGroup: ForexSubGroup;
  signalEngineMode: SignalEngineMode;
  arkAlgoOn: boolean;
  soundEnabled: boolean;
  skinId: SkinId;
  fontId: FontId;
  lotSize: number;
  cleanPriceMode: boolean;
  lowerMode: LowerPaneModePref;
}

const VALID_TFS = new Set<Timeframe>(['1m', '5m', '15m', '30m', '1h', '4h', '1d']);
const VALID_SUBGROUPS = new Set<ForexSubGroup>(['all', 'Metal', 'Forex', 'Energy', 'Crypto']);
const VALID_ENGINES = new Set<SignalEngineMode>(['ark', 'amb_zona', 'ambi']);
const VALID_LOWER = new Set<LowerPaneModePref>(['dual_pro', 'lux_matrix', 'hidden']);

function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128) || 'item_1';
}

function sanitizePair(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
  return clean.length >= 3 ? clean : 'XAUUSD';
}

function sanitizeSkinOrFont(raw: string, fallback: string): string {
  const clean = raw.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32);
  return clean.length >= 1 ? clean : fallback;
}

export async function loadUserPreferencesFromCloud(
  uid: string
): Promise<Partial<CloudUserPreferences> | null> {
  const safeUid = sanitizeDocId(uid);
  const path = `users/${safeUid}/settings/preferences`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid, 'settings', 'preferences'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      loginId: typeof d.loginId === 'string' ? d.loginId.slice(0, 64) : undefined,
      pair: typeof d.pair === 'string' ? (sanitizePair(d.pair) as PairSymbol) : undefined,
      timeframe: VALID_TFS.has(d.timeframe) ? (d.timeframe as Timeframe) : undefined,
      forexSubGroup: VALID_SUBGROUPS.has(d.forexSubGroup)
        ? (d.forexSubGroup as ForexSubGroup)
        : undefined,
      signalEngineMode: VALID_ENGINES.has(d.signalEngineMode)
        ? (d.signalEngineMode as SignalEngineMode)
        : undefined,
      arkAlgoOn: typeof d.arkAlgoOn === 'boolean' ? d.arkAlgoOn : undefined,
      soundEnabled: typeof d.soundEnabled === 'boolean' ? d.soundEnabled : undefined,
      skinId:
        typeof d.skinId === 'string'
          ? (sanitizeSkinOrFont(d.skinId, 'desi_brutal') as SkinId)
          : undefined,
      fontId:
        typeof d.fontId === 'string'
          ? (sanitizeSkinOrFont(d.fontId, 'bricolage') as FontId)
          : undefined,
      lotSize:
        typeof d.lotSize === 'number' && Number.isFinite(d.lotSize)
          ? Math.max(0.01, Math.min(100, d.lotSize))
          : undefined,
      cleanPriceMode: typeof d.cleanPriceMode === 'boolean' ? d.cleanPriceMode : undefined,
      lowerMode: VALID_LOWER.has(d.lowerMode)
        ? (d.lowerMode as LowerPaneModePref)
        : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserPreferencesToCloud(
  uid: string,
  prefs: CloudUserPreferences
): Promise<void> {
  const safeUid = sanitizeDocId(uid);
  const path = `users/${safeUid}/settings/preferences`;
  const payload: Record<string, unknown> = {
    ownerId: safeUid,
    pair: sanitizePair(prefs.pair),
    timeframe: VALID_TFS.has(prefs.timeframe) ? prefs.timeframe : '5m',
    forexSubGroup: VALID_SUBGROUPS.has(prefs.forexSubGroup) ? prefs.forexSubGroup : 'all',
    signalEngineMode: VALID_ENGINES.has(prefs.signalEngineMode)
      ? prefs.signalEngineMode
      : 'amb_zona',
    arkAlgoOn: Boolean(prefs.arkAlgoOn),
    soundEnabled: Boolean(prefs.soundEnabled),
    skinId: sanitizeSkinOrFont(prefs.skinId, 'desi_brutal'),
    fontId: sanitizeSkinOrFont(prefs.fontId, 'bricolage'),
    lotSize: Math.max(0.01, Math.min(100, Number.isFinite(prefs.lotSize) ? prefs.lotSize : 0.01)),
    cleanPriceMode: Boolean(prefs.cleanPriceMode),
    lowerMode: VALID_LOWER.has(prefs.lowerMode) ? prefs.lowerMode : 'dual_pro',
    updatedAt: serverTimestamp(),
  };
  if (prefs.loginId && prefs.loginId.trim()) {
    payload.loginId = prefs.loginId.trim().slice(0, 64);
  }
  try {
    await setDoc(doc(db, 'users', safeUid, 'settings', 'preferences'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserAlertsFromCloud(uid: string): Promise<PriceAlert[]> {
  const safeUid = sanitizeDocId(uid);
  const path = `users/${safeUid}/alerts`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'alerts'),
      where('ownerId', '==', safeUid),
      limit(50)
    );
    const snap = await getDocs(q);
    const out: PriceAlert[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (
        typeof d.pair === 'string' &&
        typeof d.targetPrice === 'number' &&
        d.targetPrice > 0 &&
        (d.condition === 'above' || d.condition === 'below')
      ) {
        out.push({
          id: docSnap.id,
          pair: sanitizePair(d.pair) as PairSymbol,
          targetPrice: d.targetPrice,
          condition: d.condition,
          note: typeof d.note === 'string' ? d.note.slice(0, 140) : '',
          active: Boolean(d.active),
          repeat: false,
          createdAt: Date.now(),
          triggeredAt: null,
          triggeredPrice: null,
        });
      }
    });
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncAlertToCloud(
  uid: string,
  alert: PriceAlert,
  isNew: boolean
): Promise<void> {
  const safeUid = sanitizeDocId(uid);
  const safeAlertId = sanitizeDocId(alert.id);
  const path = `users/${safeUid}/alerts/${safeAlertId}`;
  const price = Number(alert.targetPrice);
  if (!Number.isFinite(price) || price <= 0 || price >= 100000000) return;
  const payload: Record<string, unknown> = {
    ownerId: safeUid,
    pair: sanitizePair(alert.pair ?? 'XAUUSD'),
    targetPrice: price,
    condition: alert.condition === 'below' ? 'below' : 'above',
    note: typeof alert.note === 'string' ? alert.note.slice(0, 140) : '',
    active: Boolean(alert.active),
    updatedAt: serverTimestamp(),
  };
  if (isNew) {
    payload.createdAt = serverTimestamp();
  }
  try {
    await setDoc(doc(db, 'users', safeUid, 'alerts', safeAlertId), payload, {
      merge: !isNew,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAlertFromCloud(uid: string, alertId: string): Promise<void> {
  const safeUid = sanitizeDocId(uid);
  const safeAlertId = sanitizeDocId(alertId);
  const path = `users/${safeUid}/alerts/${safeAlertId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'alerts', safeAlertId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
