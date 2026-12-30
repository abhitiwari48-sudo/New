import React, { startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Bot,
  Check,
  Palette,
  Power,
  RefreshCw,
  Settings,
  Type,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import type {
  AmbiConfig,
  Candle,
  CoreIndicatorConfig,
  ForexSubGroup,
  LiveTick,
  LuxAlgoConfig,
  M1AmbZonaConfig,
  ManualRiskConfig,
  MarketResponse,
  PairSymbol,
  PriceAlert,
  PriceAlertTriggerEvent,
  SignalEngineMode,
  SlSettingDiagnostic,
  Timeframe,
  TradeSignal,
  WorkspaceTab,
} from './types/trading';
import {
  CRYPTO_PAIR_ORDER,
  DEFAULT_LOT_SIZE,
  DEFAULT_MANUAL_RISK_CONFIG,
  FOREX_CURRENCY_ORDER,
  FOREX_ENERGY_ORDER,
  FOREX_METAL_ORDER,
  formatPairMove,
  formatPairPrice,
  getPairSpec,
  getPairsForSection,
  PAIR_ORDER,
  PAIR_SPECS,
  roundForPair,
  sanitizeLotSize,
  sanitizeManualRiskConfig,
} from './config/pairs';
import {
  CORE_PRESETS,
  countActiveLuxModules,
  DEFAULT_LUX_ALGO_CONFIG,
  LUX_PRESETS,
} from './engine/presets';
import {
  FONTS,
  SKIN_LIST,
  SKINS,
  type FontId,
  type SkinId,
} from './engine/skins';
import { computeCoreIndicators } from './engine/coreIndicators';
import { computeLuxAlgoSuite } from './engine/luxAlgoEngine';
import {
  computeM1AmbZonaPivot,
  DEFAULT_M1_AMB_ZONA_CONFIG,
} from './engine/m1AmbZonaPivot';
import { computeAmbiEngine, DEFAULT_AMBI_CONFIG } from './engine/ambiEngine';
import { generateSignalsAndBacktest, summarizeBacktestStats } from './engine/signalEngine';
import { analyzeSignal5000, diagnoseSlSettingsTrap } from './engine/signalAnalyzer';
import {
  clampPreTradeVerifyMs,
  evaluateLiveVerificationTick,
  type PreTradeVerifyRecord,
} from './engine/fakeTradeFilter';
import {
  makePrintedSignalKey,
  mergeIncomingIntoLedger,
  mergeSignalsWithPrintedLedger,
  prunePrintedSignalsLedger,
  type PrintedSignalsLedger,
} from './utils/printedSignalsLedger';
import { ProGoldChart, type LowerPaneMode } from './components/ProGoldChart';
import { SignalSidebar } from './components/SignalSidebar';
import { DailySignalRecord } from './components/DailySignalRecord';
import { SignalPopupToast } from './components/SignalPopupToast';
import { PriceAlertsDrawer } from './components/PriceAlertsDrawer';
import { PriceAlertPopupToast } from './components/PriceAlertPopupToast';
import { IndicatorsSettingsView } from './components/IndicatorsSettingsView';
import { LuxAlgoDrawer } from './components/LuxAlgoDrawer';
import { M1AmbZonaDrawer } from './components/M1AmbZonaDrawer';
import { AmbiDrawer } from './components/AmbiDrawer';
import { ArkAlgoLogo } from './components/ArkAlgoLogo';
import { LiveSessionClock } from './components/LiveSessionClock';
import { FeaturesMenu } from './components/FeaturesMenu';
import { LoginScreen, type UserRole } from './components/LoginScreen';
import {
  type DensityMode,
  type RefreshMode,
} from './components/RefreshPanelModal';
import {
  ActiveSessionsModal,
  type ActiveSessionInfo,
} from './components/ActiveSessionsModal';

import {
  TradeSignalPopupModal,
  type UnifiedSignalPopupItem,
} from './components/TradeSignalPopupModal';
import { WeeklyMonthlyReportModal } from './components/WeeklyMonthlyReportModal';
import {
  Mt5AutoTradeModal,
  type Mt5StatusPayload,
} from './components/Mt5AutoTradeModal';
import { Mt5RobotQuickPopup } from './components/Mt5RobotQuickPopup';
import {
  WatchPanelOverview,
  type WatchEaSummary,
} from './components/WatchPanelOverview';
import { CloudSyncModal } from './components/CloudSyncModal';
import {
  auth,
  deleteAlertFromCloud,
  googleProvider,
  loadUserAlertsFromCloud,
  loadUserPreferencesFromCloud,
  saveUserPreferencesToCloud,
  syncAlertToCloud,
  type CloudUserPreferences,
} from './firebase';
import {
  getIstDayKey,
  getYesterdayIstDayKey,
  normalizeTimestampMs,
  useLiveNow,
} from './utils/timeAgo';
import {
  fetchDirectBrowserMarket,
  fetchDirectBrowserTick,
} from './engine/directMarketFallback';
import {
  formatEngineToggleFeedback,
  getEngineStatusSummary,
  toggleAllEngines,
  toggleSingleEngine,
  type EngineToggleFeedback,
} from './utils/indicatorToggles';
import {
  THIRTY_DAYS_5M_BARS,
  computeEngineConfigSignature,
  isLockedOutcomeValidForConfig,
} from './utils/outcomeLockSignature';

const EMPTY_CANDLES: Candle[] = [];
const EMPTY_SIGNALS: TradeSignal[] = [];

const TIMEFRAME_BAR_MS: Record<Timeframe, number> = {
  '1m': 60_000,
  '5m': 5 * 60_000,
  '15m': 15 * 60_000,
  '30m': 30 * 60_000,
  '1h': 60 * 60_000,
  '4h': 4 * 60 * 60_000,
  '1d': 24 * 60 * 60_000,
};
const FEED_LIMIT_BY_TF: Record<Timeframe, number> = {
  '1m': 2880,
  '5m': 600,
  '15m': 400,
  '30m': 300,
  '1h': 300,
  '4h': 300,
  '1d': 300,
};

const STORAGE_PAIR_KEY = 'ark_algo_selected_pair_v1';
const STORAGE_CORE_LEGACY_KEY = 'ark_algo_core_config_v9';
const STORAGE_CORE_KEY = 'ark_algo_core_config_v10';
const STORAGE_ADX16_MIGRATED_KEY = 'ark_algo_adx16_migrated_v1';
const STORAGE_LUX_KEY = 'ark_algo_lux_config_v4';
const STORAGE_ENGINE_MODE_KEY = 'ark_algo_signal_engine_mode_v2';
const STORAGE_ENGINE_ENABLED_KEY = 'ark_algo_engine_enabled_v1';
const STORAGE_AMB_CONFIG_KEY = 'ark_algo_macd_scalp_v64_config_v5';
const AMB_ZONA_CONFIG_VERSION = 5;
const STORAGE_AMBI_CONFIG_KEY = 'ark_algo_ambi_config_v5';
const AMBI_CONFIG_VERSION = 5;
const STORAGE_SIGNAL_SEEN_KEY = 'ark_algo_signal_seen_v2';
const STORAGE_SKIN_KEY = 'ark_algo_skin_v2';
const STORAGE_FONT_KEY = 'ark_algo_font_v1';
const STORAGE_BOKU_MIGRATED_KEY = 'ark_algo_boku_default_v1';
const LOCKED_GLOBAL_SKIN_ID: SkinId = 'boku_editorial';
const STORAGE_ALERTS_KEY = 'ark_algo_price_alerts_v1';
const STORAGE_LOT_KEY = 'ark_algo_lot_size_v1';
const STORAGE_MANUAL_RISK_KEY = 'ark_algo_manual_risk_v4';
const ARK_GOLD_RULES_VER = 'ark_manual_v1';
const STORAGE_TIMEFRAME_KEY = 'ark_algo_timeframe_v1';
const DEFAULT_TIMEFRAME: Timeframe = '5m';
const STORAGE_TF_5M_MIGRATED_KEY = 'ark_algo_tf_5m_default_v1';
const STORAGE_SUBGROUP_KEY = 'ark_algo_forex_subgroup_v1';
const STORAGE_SOUND_KEY = 'ark_algo_sound_enabled_v1';
const STORAGE_CLEAN_CHART_KEY = 'ark_algo_clean_price_mode_v1';
const STORAGE_LOWER_MODE_KEY = 'ark_algo_lower_pane_mode_v1';
const STORAGE_EMA_EXIT_KEY = 'ark_algo_ema_exit_min_bars_v1';
const STORAGE_MANUAL_CLOSED_KEY = 'ark_algo_manual_closed_v1';
const STORAGE_LOCKED_OUTCOMES_KEY = 'ark_algo_locked_outcomes_v1';
const STORAGE_PRINTED_SIGNALS_KEY = 'ark_algo_printed_signals_v1';
const STORAGE_LOCAL_CONFIG_UPDATED_KEY = 'ark_algo_config_updated_at_v1';
const STORAGE_MT5_OPEN_KEYS = 'ark_algo_mt5_open_keys_v1';
const STORAGE_USER_PREFS_PREFIX = 'ark_algo_user_prefs_';

interface LockedOutcomeRecord {
  outcome: Exclude<TradeSignal['outcome'], 'ACTIVE'>;
  exitReasonType?: TradeSignal['exitReasonType'];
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

const VALID_TIMEFRAMES_LIST: Timeframe[] = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'];
const VALID_SUBGROUPS_LIST: ForexSubGroup[] = ['all', 'Metal', 'Forex', 'Energy', 'Crypto'];
const VALID_LOWER_MODES_LIST: LowerPaneMode[] = ['dual_pro', 'lux_matrix', 'hidden'];
const VALID_EMA_EXIT_BARS: readonly (0 | 3 | 5)[] = [3, 5, 0];

function sanitizeEmaExitBars(raw: unknown): 0 | 3 | 5 {
  const num = Number(raw);
  if (num === 0 || num === 5 || num === 3) return num;
  return 3;
}

function tfStringToInterval(tfStr: string): Timeframe | null {
  const clean = tfStr.trim().toUpperCase();
  if (clean === '1' || clean === '1M') return '1m';
  if (clean === '5' || clean === '5M') return '5m';
  if (clean === '15' || clean === '15M') return '15m';
  if (clean === '30' || clean === '30M') return '30m';
  if (clean === '60' || clean === '1H') return '1h';
  if (clean === '240' || clean === '4H') return '4h';
  if (clean === 'D' || clean === '1D') return '1d';
  return null;
}

function userPrefsKey(loginId: string): string {
  const safe = loginId.trim().toLowerCase().replace(/[^a-z0-9_\-]/g, '_').slice(0, 64);
  return `${STORAGE_USER_PREFS_PREFIX}${safe || 'default'}`;
}

interface LocalUserSnapshot extends CloudUserPreferences {
  luxConfig?: LuxAlgoConfig;
  coreConfig?: CoreIndicatorConfig;
  ambZonaConfig?: M1AmbZonaConfig;
  ambZonaConfigVersion?: number;
  ambiConfig?: AmbiConfig;
  ambiConfigVersion?: number;
  manualRisk?: ManualRiskConfig;
  priceAlerts?: PriceAlert[];
  emaExitMinBars?: 0 | 3 | 5;
}

function loadSeenMap(key: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function loadStoredAlerts(): PriceAlert[] {
  try {
    const raw = localStorage.getItem(STORAGE_ALERTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function playAlertTone(side: 'BUY' | 'SELL') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(side === 'BUY' ? 880 : 520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(side === 'BUY' ? 1174 : 392, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Ignore audio context restrictions before user gesture
  }
}

function playPriceAlertChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [784, 1046.5, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * 0.11;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

export default function App() {
  // In-memory session token & role (never persisted to localStorage / sessionStorage).
  // Persistent Admin sessions are restored automatically from an HttpOnly server cookie until explicit Logout.
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authLoginId, setAuthLoginId] = useState<string | null>(null);
  const [authRole, setAuthRole] = useState<UserRole>('viewer');
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const isViewer = authRole === 'viewer';
  const authRoleRef = useRef<UserRole>('viewer');
  authRoleRef.current = authRole;
  const refreshSessionPromiseRef = useRef<Promise<string | 'unauth' | 'error'> | null>(null);
  const intentionalLogoutRef = useRef<boolean>(false);

  const [pair, setPair] = useState<PairSymbol>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PAIR_KEY) as PairSymbol | null;
      return saved && saved in PAIR_SPECS ? saved : 'XAUUSD';
    } catch {
      return 'XAUUSD';
    }
  });
  const activeSpec = useMemo(() => getPairSpec(pair), [pair]);
  const [forexSubGroup, setForexSubGroup] = useState<ForexSubGroup>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SUBGROUP_KEY) as ForexSubGroup | null;
      return saved && saved !== 'all' && VALID_SUBGROUPS_LIST.includes(saved)
        ? saved
        : getPairSpec(pair).category;
    } catch {
      return getPairSpec(pair).category;
    }
  });
  const effectiveSubGroup: ForexSubGroup =
    forexSubGroup === 'all' ? activeSpec.category : forexSubGroup;

  const selectPair = useCallback((nextPair: PairSymbol) => {
    setPair(nextPair);
  }, []);

  const handleForexSubGroupChange = useCallback(
    (sub: ForexSubGroup) => {
      setForexSubGroup(sub);
      if (sub !== 'all' && activeSpec.category !== sub) {
        const firstInGroup = getPairsForSection('forex', sub)[0];
        if (firstInGroup) selectPair(firstInGroup);
      }
    },
    [activeSpec.category, selectPair]
  );

  const visiblePairs = useMemo(
    () => getPairsForSection('forex', effectiveSubGroup),
    [effectiveSubGroup]
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('terminal');
  const [timeframe, setTimeframe] = useState<Timeframe>(() => {
    try {
      const migrated = localStorage.getItem(STORAGE_TF_5M_MIGRATED_KEY);
      if (!migrated) {
        localStorage.setItem(STORAGE_TF_5M_MIGRATED_KEY, '1');
        localStorage.setItem(STORAGE_TIMEFRAME_KEY, DEFAULT_TIMEFRAME);
        return DEFAULT_TIMEFRAME;
      }
      return DEFAULT_TIMEFRAME;
    } catch {
      return DEFAULT_TIMEFRAME;
    }
  });
  const [cleanPriceMode, setCleanPriceMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_CLEAN_CHART_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [lowerMode, setLowerMode] = useState<LowerPaneMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LOWER_MODE_KEY) as LowerPaneMode | null;
      return saved && VALID_LOWER_MODES_LIST.includes(saved) ? saved : 'dual_pro';
    } catch {
      return 'dual_pro';
    }
  });
  const [emaExitMinBars, setEmaExitMinBars] = useState<0 | 3 | 5>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_EMA_EXIT_KEY);
      if (saved === null) return 3;
      return sanitizeEmaExitBars(saved);
    } catch {
      return 3;
    }
  });
  const cycleEmaExitMinBars = useCallback(() => {
    if (authRoleRef.current !== 'admin') return;
    setEmaExitMinBars((prev) => {
      const idx = VALID_EMA_EXIT_BARS.indexOf(prev);
      return VALID_EMA_EXIT_BARS[(idx + 1) % VALID_EMA_EXIT_BARS.length];
    });
  }, []);
  const [alertsDrawerOpen, setAlertsDrawerOpen] = useState(false);
  const [luxDrawerOpen, setLuxDrawerOpen] = useState(false);
  const [ambDrawerOpen, setAmbDrawerOpen] = useState(false);
  const [ambiDrawerOpen, setAmbiDrawerOpen] = useState(false);
  const [weeklyMonthlyOpen, setWeeklyMonthlyOpen] = useState(false);
  const [themesModalOpen, setThemesModalOpen] = useState(false);
  const [mt5ModalOpen, setMt5ModalOpen] = useState(false);
  const [terminalClosingAll, setTerminalClosingAll] = useState(false);
  const [terminalConfirmCloseAll, setTerminalConfirmCloseAll] = useState(false);
  const [terminalCloseNotice, setTerminalCloseNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const terminalConfirmTimerRef = useRef<number | null>(null);
  const [manualClosedMap, setManualClosedMap] = useState<
    Record<string, { exitPrice: number; exitTime: number }>
  >(() => {
    try {
      const raw = localStorage.getItem(STORAGE_MANUAL_CLOSED_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  const [lockedOutcomesMap, setLockedOutcomesMap] = useState<Record<string, LockedOutcomeRecord>>(
    () => {
      try {
        const raw = localStorage.getItem(STORAGE_LOCKED_OUTCOMES_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return {};
        const cleaned: Record<string, LockedOutcomeRecord> = {};
        let dropped = false;
        for (const [k, rec] of Object.entries(parsed as Record<string, LockedOutcomeRecord>)) {
          if (k.startsWith('ark:XAUUSD:') && rec?.rulesVer !== ARK_GOLD_RULES_VER) {
            dropped = true;
            continue;
          }
          cleaned[k] = rec;
        }
        if (dropped) {
          try {
            localStorage.setItem(STORAGE_LOCKED_OUTCOMES_KEY, JSON.stringify(cleaned));
          } catch {
            // ignore storage errors
          }
        }
        return cleaned;
      } catch {
        return {};
      }
    }
  );
  const lockedOutcomesRef = useRef<Record<string, LockedOutcomeRecord>>(lockedOutcomesMap);
  lockedOutcomesRef.current = lockedOutcomesMap;
  const [printedSignalsMap, setPrintedSignalsMap] = useState<PrintedSignalsLedger>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PRINTED_SIGNALS_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return {};
      return prunePrintedSignalsLedger(parsed as PrintedSignalsLedger);
    } catch {
      return {};
    }
  });
  const printedSignalsRef = useRef<PrintedSignalsLedger>(printedSignalsMap);
  printedSignalsRef.current = printedSignalsMap;
  const lastPrintedSyncSentRef = useRef<string>('');
  const localConfigUpdatedAtRef = useRef<number>((() => {
    try {
      const raw = Number(localStorage.getItem(STORAGE_LOCAL_CONFIG_UPDATED_KEY) ?? '0');
      return Number.isFinite(raw) && raw > 0 ? raw : 0;
    } catch {
      return 0;
    }
  })());
  const activeSignalsSnapshotRef = useRef<TradeSignal[]>([]);
  const livePriceSnapshotRef = useRef<number | null>(null);
  const liveSpreadSnapshotRef = useRef<number | null>(null);
  const coreConfigRef = useRef<CoreIndicatorConfig | null>(null);
  const ambZonaConfigRef = useRef<M1AmbZonaConfig | null>(null);
  const verifyTimersRef = useRef<Map<string, number>>(new Map());
  const [preTradeVerifyStatus, setPreTradeVerifyStatus] = useState<PreTradeVerifyRecord | null>(null);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudSyncState, setCloudSyncState] = useState<'idle' | 'syncing' | 'saved' | 'error'>('idle');
  const [cloudLastSyncedAt, setCloudLastSyncedAt] = useState<number | null>(null);
  const [cloudErrorMsg, setCloudErrorMsg] = useState<string | null>(null);
  const [mt5Status, setMt5Status] = useState<Mt5StatusPayload | null>(null);
  const [featuresMenuOpen, setFeaturesMenuOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SOUND_KEY);
      return saved === 'false' ? false : true;
    } catch {
      return true;
    }
  });
  const hydratedCloudUidRef = useRef<string | null>(null);
  const lastSavedPrefJsonRef = useRef<string>('');
  const cloudAlertIdsRef = useRef<Set<string>>(new Set());
  const skipNextLoginSnapshotRef = useRef<boolean>(false);
  const authTokenRef = useRef<string | null>(null);
  const mt5EnabledRef = useRef(false);
  const mt5SentKeysRef = useRef<Set<string>>(new Set());
  const mt5ClosedKeysRef = useRef<Set<string>>(new Set());
  const mt5OpenedSignalsRef = useRef<Map<string, { symbol: PairSymbol; timeframe: Timeframe }>>(
    (() => {
      try {
        const raw = localStorage.getItem(STORAGE_MT5_OPEN_KEYS);
        if (!raw) return new Map();
        const parsed = JSON.parse(raw) as Record<string, { symbol: PairSymbol; timeframe: Timeframe }>;
        return new Map(Object.entries(parsed));
      } catch {
        return new Map();
      }
    })()
  );
  const prevSignalOutcomesRef = useRef<Map<string, TradeSignal['outcome']>>(new Map());
  const mt5TrailedSlRef = useRef<Map<string, { sl: number; stage: number }>>(new Map());
  authTokenRef.current = authToken;
  mt5EnabledRef.current = Boolean(mt5Status?.config.enabled);

  const [signalEngineMode, setSignalEngineMode] = useState<SignalEngineMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ENGINE_MODE_KEY);
      return saved === 'ark'
        ? 'ark'
        : saved === 'ambi'
        ? 'ambi'
        : 'amb_zona';
    } catch {
      return 'amb_zona';
    }
  });
  const deferredSignalEngineMode = useDeferredValue(signalEngineMode);
  const viewerManuallySelectedEngineRef = useRef<boolean>(false);
  const handleViewerSelectEngine = useCallback((mode: SignalEngineMode) => {
    viewerManuallySelectedEngineRef.current = true;
    setSignalEngineMode(mode);
  }, []);
  const [engineEnabled, setEngineEnabled] = useState<Record<SignalEngineMode, boolean>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_ENGINE_ENABLED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Record<SignalEngineMode, boolean>>;
        return {
          ark: Boolean(parsed.ark),
          amb_zona: Boolean(parsed.amb_zona),
          ambi: Boolean(parsed.ambi),
        };
      }
      const saved = localStorage.getItem(STORAGE_ENGINE_MODE_KEY);
      const initial: SignalEngineMode =
        saved === 'ark'
          ? 'ark'
          : saved === 'ambi'
          ? 'ambi'
          : 'amb_zona';
      return {
        ark: initial === 'ark',
        amb_zona: initial === 'amb_zona',
        ambi: initial === 'ambi',
      };
    } catch {
      return { ark: false, amb_zona: false, ambi: true };
    }
  });
  const engineEnabledRef = useRef<Record<SignalEngineMode, boolean>>(engineEnabled);
  engineEnabledRef.current = engineEnabled;
  const [engineToggleFeedback, setEngineToggleFeedback] = useState<EngineToggleFeedback | null>(null);
  const engineToggleFeedbackSeqRef = useRef(0);
  const engineToggleFeedbackTimerRef = useRef<number | null>(null);
  const engineFocusTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (engineToggleFeedbackTimerRef.current !== null) {
        window.clearTimeout(engineToggleFeedbackTimerRef.current);
      }
      if (engineFocusTimerRef.current !== null) {
        window.clearTimeout(engineFocusTimerRef.current);
      }
    };
  }, []);
  const [bgCandlesStore, setBgCandlesStore] = useState<{
    pair: PairSymbol;
    byTf: Partial<Record<Timeframe, Candle[]>>;
  }>({ pair: 'XAUUSD', byTf: {} });
  const bgSeenIdsRef = useRef<Record<string, string>>({});
  const [coreConfig, setCoreConfig] = useState<CoreIndicatorConfig>(() => {
    const base = CORE_PRESETS.gold_sniper.config;
    const loaded = loadStored<CoreIndicatorConfig>(
      STORAGE_CORE_KEY,
      loadStored<CoreIndicatorConfig>(STORAGE_CORE_LEGACY_KEY, base)
    );
    try {
      if (localStorage.getItem(STORAGE_ADX16_MIGRATED_KEY) !== '1') {
        const migrated: CoreIndicatorConfig =
          loaded.adxMinThreshold === 18 ? { ...loaded, adxMinThreshold: 16 } : loaded;
        localStorage.setItem(STORAGE_ADX16_MIGRATED_KEY, '1');
        localStorage.setItem(STORAGE_CORE_KEY, JSON.stringify(migrated));
        return migrated;
      }
    } catch {
      // ignore storage errors
    }
    return loaded;
  });
  const [luxConfig, setLuxConfig] = useState<LuxAlgoConfig>(() =>
    loadStored(STORAGE_LUX_KEY, DEFAULT_LUX_ALGO_CONFIG)
  );
  const [ambZonaConfig, setAmbZonaConfig] = useState<M1AmbZonaConfig>(() => {
    try {
      const rawV5 = localStorage.getItem(STORAGE_AMB_CONFIG_KEY);
      if (rawV5) {
        return { ...DEFAULT_M1_AMB_ZONA_CONFIG, ...JSON.parse(rawV5) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_M1_AMB_ZONA_CONFIG;
  });
  const [ambiConfig, setAmbiConfig] = useState<AmbiConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_AMBI_CONFIG_KEY);
      if (raw) {
        return { ...DEFAULT_AMBI_CONFIG, ...JSON.parse(raw) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_AMBI_CONFIG;
  });
  const [ambiMtfStore, setAmbiMtfStore] = useState<{
    pair: PairSymbol;
    byTf: Partial<Record<Timeframe, Candle[]>>;
  }>({ pair: 'XAUUSD', byTf: {} });
  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>(loadStoredAlerts);
  const [triggeredAlertPopup, setTriggeredAlertPopup] = useState<PriceAlertTriggerEvent | null>(null);
  const [lotSize, setLotSizeState] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_LOT_KEY));
      return saved > 0 ? sanitizeLotSize(saved) : DEFAULT_LOT_SIZE;
    } catch {
      return DEFAULT_LOT_SIZE;
    }
  });
  const setLotSize = useCallback((nextLot: number) => {
    if (authRoleRef.current !== 'admin') return;
    const clean = sanitizeLotSize(nextLot);
    setLotSizeState(clean);
    try {
      localStorage.setItem(STORAGE_LOT_KEY, String(clean));
    } catch {
      // ignore storage errors
    }
  }, []);

  const [manualRisk, setManualRiskState] = useState<ManualRiskConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_MANUAL_RISK_KEY);
      return raw ? sanitizeManualRiskConfig(JSON.parse(raw)) : { ...DEFAULT_MANUAL_RISK_CONFIG };
    } catch {
      return { ...DEFAULT_MANUAL_RISK_CONFIG };
    }
  });
  const setManualRisk = useCallback((next: ManualRiskConfig) => {
    if (authRoleRef.current !== 'admin') return;
    const clean = sanitizeManualRiskConfig(next);
    setManualRiskState(clean);
    try {
      localStorage.setItem(STORAGE_MANUAL_RISK_KEY, JSON.stringify(clean));
    } catch {
      // ignore storage errors
    }
  }, []);

  const [market, setMarket] = useState<MarketResponse | null>(null);
  const [streamConnected, setStreamConnected] = useState(false);
  const [tickFlash, setTickFlash] = useState<'up' | 'down' | null>(null);
  const [lastTickTime, setLastTickTime] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSignalId, setSelectedSignalId] = useState<string | null>(null);
  const [popupSignal, setPopupSignal] = useState<TradeSignal | null>(null);
  const [isFreshPopupSignal, setIsFreshPopupSignal] = useState(false);
  const [dismissedPopupSignalId, setDismissedPopupSignalId] = useState<string | null>(null);
  const [floatingPopups, setFloatingPopups] = useState<UnifiedSignalPopupItem[]>([]);
  const [popupEmptyNotice, setPopupEmptyNotice] = useState<string | null>(null);
  const liveNowMs = useLiveNow(10000);
  const currentIstDayKey = getIstDayKey(liveNowMs);
  const yesterdayIstDayKey = getYesterdayIstDayKey(liveNowMs);
  const [skinId, setSkinId] = useState<SkinId>(() => {
    try {
      const migrated = localStorage.getItem(STORAGE_BOKU_MIGRATED_KEY);
      if (!migrated) {
        localStorage.setItem(STORAGE_BOKU_MIGRATED_KEY, '1');
        localStorage.setItem(STORAGE_SKIN_KEY, LOCKED_GLOBAL_SKIN_ID);
        return LOCKED_GLOBAL_SKIN_ID;
      }
      const saved = localStorage.getItem(STORAGE_SKIN_KEY) as SkinId | null;
      return saved && SKINS[saved] ? saved : LOCKED_GLOBAL_SKIN_ID;
    } catch {
      return LOCKED_GLOBAL_SKIN_ID;
    }
  });
  const [fontId, setFontId] = useState<FontId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_FONT_KEY) as FontId | null;
      return saved && FONTS[saved] ? saved : 'fintech_clean';
    } catch {
      return 'fintech_clean';
    }
  });
  const activeSkin = SKINS[skinId];

  const [activeSessionsOpen, setActiveSessionsOpen] = useState(false);
  const [activeSessions, setActiveSessions] = useState<ActiveSessionInfo[]>([]);
  const [activeSessionsCount, setActiveSessionsCount] = useState<number>(1);
  const [activeSessionsLoading, setActiveSessionsLoading] = useState(false);
  const [activeSessionsError, setActiveSessionsError] = useState<string | null>(null);
  const [refreshMode, setRefreshMode] = useState<RefreshMode>(() => {
    try {
      const saved = localStorage.getItem('ark_algo_refresh_mode');
      return saved === '60' || saved === '90' || saved === '120' || saved === 'auto'
        ? saved
        : '120';
    } catch {
      return '120';
    }
  });
  const [densityMode, setDensityMode] = useState<DensityMode>(() => {
    try {
      const saved = localStorage.getItem('ark_algo_density_mode');
      return saved === 'compact' || saved === 'comfortable' || saved === 'auto'
        ? saved
        : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [smoothGestures, setSmoothGestures] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('ark_algo_smooth_gestures');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });

  const prevAlertCheckPriceRef = useRef<number | null>(null);
  const signalSeenMapRef = useRef<Record<string, number>>(loadSeenMap(STORAGE_SIGNAL_SEEN_KEY));
  const initialSignalsLoadedRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    document.documentElement.setAttribute('data-perf', refreshMode);
    try {
      localStorage.setItem('ark_algo_refresh_mode', refreshMode);
    } catch {
      // ignore storage errors
    }
  }, [refreshMode]);

  useEffect(() => {
    document.documentElement.setAttribute('data-density', densityMode);
    try {
      localStorage.setItem('ark_algo_density_mode', densityMode);
    } catch {
      // ignore storage errors
    }
  }, [densityMode]);

  useEffect(() => {
    try {
      localStorage.setItem('ark_algo_smooth_gestures', smoothGestures ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [smoothGestures]);

  const sendPresenceHeartbeat = useCallback(async () => {
    const token = authTokenRef.current;
    if (!token) return;
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      const res = await fetch('/api/auth/heartbeat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ timezone }),
      });
      if (res.ok) {
        const data = (await res.json()) as { count?: number };
        if (typeof data.count === 'number' && data.count >= 1) {
          setActiveSessionsCount(data.count);
        }
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  const fetchActiveSessions = useCallback(async () => {
    const token = authTokenRef.current;
    if (!token) return;
    setActiveSessionsLoading(true);
    setActiveSessionsError(null);
    try {
      const res = await fetch('/api/auth/sessions', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setActiveSessionsError('Could not load active users.');
        return;
      }
      const data = (await res.json()) as { count?: number; sessions?: ActiveSessionInfo[] };
      const list = Array.isArray(data.sessions) ? data.sessions : [];
      setActiveSessions(list);
      setActiveSessionsCount(typeof data.count === 'number' ? data.count : list.length);
    } catch {
      setActiveSessionsError('Unable to reach server.');
    } finally {
      setActiveSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authToken) {
      setActiveSessions([]);
      setActiveSessionsCount(0);
      setActiveSessionsOpen(false);
      return;
    }
    void sendPresenceHeartbeat();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void sendPresenceHeartbeat();
      }
    }, 25000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void sendPresenceHeartbeat();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [authToken, sendPresenceHeartbeat]);


  useEffect(() => {
    if (!activeSessionsOpen || !authToken) return;
    void fetchActiveSessions();
    const timer = window.setInterval(() => {
      void fetchActiveSessions();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [activeSessionsOpen, authToken, fetchActiveSessions]);

  useEffect(() => {
    document.documentElement.setAttribute('data-skin', skinId);
    if (activeSkin.isLight) {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
    try {
      localStorage.setItem(STORAGE_SKIN_KEY, skinId);
    } catch {
      // ignore storage errors
    }
  }, [skinId, activeSkin.isLight]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font', fontId);
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_FONT_KEY, fontId);
    } catch {
      // ignore storage errors
    }
  }, [fontId]);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(priceAlerts));
    } catch {
      // ignore storage errors
    }
  }, [priceAlerts]);

  // Sync MT5 Auto-Trade Bridge status once signed in as admin
  useEffect(() => {
    if (!authToken || isViewer) {
      setMt5Status(null);
      return;
    }
    let cancelled = false;
    const loadMt5 = async () => {
      try {
        const res = await fetch('/api/mt5/status', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as Mt5StatusPayload;
        if (!cancelled && data.ok) setMt5Status(data);
      } catch {
        // Ignore transient failure
      }
    };
    void loadMt5();
    const id = window.setInterval(() => {
      void loadMt5();
    }, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [authToken, isViewer]);

  // Viewer-safe aggregate EA count/online polling (admin uses full /api/mt5/status)
  const [watchEaSummary, setWatchEaSummary] = useState<WatchEaSummary | null>(null);
  const [watchEaLoading, setWatchEaLoading] = useState(false);

  const refreshWatchEaSummary = useCallback(async () => {
    if (!authToken) return;
    setWatchEaLoading(true);
    try {
      const res = await fetch('/api/mt5/summary', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as WatchEaSummary;
      if (data?.ok) setWatchEaSummary(data);
    } catch {
      // ignore transient error
    } finally {
      setWatchEaLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (!authToken || !isViewer) {
      setWatchEaSummary(null);
      return;
    }
    void refreshWatchEaSummary();
    const id = window.setInterval(() => {
      void refreshWatchEaSummary();
    }, 10000);
    return () => window.clearInterval(id);
  }, [authToken, isViewer, refreshWatchEaSummary]);

  const persistMt5OpenedKeys = useCallback(() => {
    try {
      const obj: Record<string, { symbol: PairSymbol; timeframe: Timeframe }> = {};
      mt5OpenedSignalsRef.current.forEach((val, key) => {
        obj[key] = val;
      });
      localStorage.setItem(STORAGE_MT5_OPEN_KEYS, JSON.stringify(obj));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const timers = verifyTimersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearInterval(timerId));
      timers.clear();
    };
  }, []);

  const dispatchFreshSignalToMt5 = useCallback(
    (sig: TradeSignal, p: PairSymbol, tf: Timeframe, engineMode: SignalEngineMode) => {
      if (authRoleRef.current !== 'admin' || !mt5EnabledRef.current || !authTokenRef.current) return;
      // Strict gate: OFF indicators only record silently — never send orders to MT5
      if (!engineEnabledRef.current[engineMode]) return;
      // 24-hour MT5 auto-trade dispatch enabled (no IST time-window restriction)
      const dedupeKey = `${engineMode}:${p}:${tf}:${sig.id}`;
      if (mt5SentKeysRef.current.has(dedupeKey)) return;
      mt5SentKeysRef.current.add(dedupeKey);

      const sendOrderNow = () => {
        if (authRoleRef.current !== 'admin' || !mt5EnabledRef.current || !authTokenRef.current) return;
        if (!engineEnabledRef.current[engineMode]) return;
        mt5OpenedSignalsRef.current.set(dedupeKey, { symbol: p, timeframe: tf });
        persistMt5OpenedKeys();
        void fetch('/api/mt5/signal', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authTokenRef.current}`,
          },
          body: JSON.stringify({
            signalId: dedupeKey,
            symbol: p,
            side: sig.side,
            timeframe: tf,
            entry: sig.entry,
            stopLoss: sig.stopLoss,
            tp1: sig.tp1,
            tp2: sig.tp2,
            engine:
              engineMode === 'ambi'
                ? 'AMB'
                : engineMode === 'amb_zona'
                ? 'AMB-2.0'
                : 'ARK ALGO',
          }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data: { status?: Mt5StatusPayload } | null) => {
            if (data?.status?.ok) setMt5Status(data.status);
          })
          .catch(() => {
            // Allow retry only if network failed
            mt5SentKeysRef.current.delete(dedupeKey);
            mt5OpenedSignalsRef.current.delete(dedupeKey);
            persistMt5OpenedKeys();
          });
      };

      // Millisecond-level pre-trade logic verification (0–5000ms) for Ark Algo & AMB-2.0
      if (engineMode === 'ark' || engineMode === 'amb_zona') {
        const filterEnabled =
          engineMode === 'ark'
            ? coreConfigRef.current?.fakeTradeFilterEnabled !== false
            : ambZonaConfigRef.current?.useFakeTradeFilter !== false;
        const targetVerifyMs = clampPreTradeVerifyMs(
          engineMode === 'ark'
            ? coreConfigRef.current?.preTradeVerifyMs
            : ambZonaConfigRef.current?.preTradeVerifyMs
        );

        if (filterEnabled) {
          const initialPrice = livePriceSnapshotRef.current ?? sig.entry;
          const initialSpread = liveSpreadSnapshotRef.current;
          const instantCheck = evaluateLiveVerificationTick({
            side: sig.side,
            signalEntry: sig.entry,
            stopLoss: sig.stopLoss,
            tp1: sig.tp1,
            initialPrice,
            currentPrice: initialPrice,
            initialSpread,
            currentSpread: initialSpread,
            elapsedMs: 0,
            targetVerifyMs,
            initialAnalysis: sig.analysis ?? null,
          });
          if (instantCheck.status === 'BLOCKED') {
            setPreTradeVerifyStatus({
              key: dedupeKey,
              engineMode,
              pair: p,
              timeframe: tf,
              side: sig.side,
              status: 'BLOCKED',
              elapsedMs: 0,
              targetVerifyMs,
              reason: instantCheck.reason,
              updatedAt: Date.now(),
            });
            return;
          }
          if (targetVerifyMs > 0) {
            const startedAt = Date.now();
            setPreTradeVerifyStatus({
              key: dedupeKey,
              engineMode,
              pair: p,
              timeframe: tf,
              side: sig.side,
              status: 'VERIFYING',
              elapsedMs: 0,
              targetVerifyMs,
              reason: null,
              updatedAt: startedAt,
            });
            const prevTimer = verifyTimersRef.current.get(dedupeKey);
            if (prevTimer) window.clearInterval(prevTimer);
            const intervalId = window.setInterval(() => {
              const elapsedMs = Date.now() - startedAt;
              const check = evaluateLiveVerificationTick({
                side: sig.side,
                signalEntry: sig.entry,
                stopLoss: sig.stopLoss,
                tp1: sig.tp1,
                initialPrice,
                currentPrice: livePriceSnapshotRef.current ?? initialPrice,
                initialSpread,
                currentSpread: liveSpreadSnapshotRef.current,
                elapsedMs,
                targetVerifyMs,
                initialAnalysis: sig.analysis ?? null,
              });
              if (check.status === 'BLOCKED') {
                window.clearInterval(intervalId);
                verifyTimersRef.current.delete(dedupeKey);
                setPreTradeVerifyStatus({
                  key: dedupeKey,
                  engineMode,
                  pair: p,
                  timeframe: tf,
                  side: sig.side,
                  status: 'BLOCKED',
                  elapsedMs: check.elapsedMs,
                  targetVerifyMs,
                  reason: check.reason,
                  updatedAt: Date.now(),
                });
                return;
              }
              if (check.status === 'APPROVED') {
                window.clearInterval(intervalId);
                verifyTimersRef.current.delete(dedupeKey);
                setPreTradeVerifyStatus({
                  key: dedupeKey,
                  engineMode,
                  pair: p,
                  timeframe: tf,
                  side: sig.side,
                  status: 'APPROVED',
                  elapsedMs: check.elapsedMs,
                  targetVerifyMs,
                  reason: null,
                  updatedAt: Date.now(),
                });
                sendOrderNow();
                return;
              }
              setPreTradeVerifyStatus({
                key: dedupeKey,
                engineMode,
                pair: p,
                timeframe: tf,
                side: sig.side,
                status: 'VERIFYING',
                elapsedMs: check.elapsedMs,
                targetVerifyMs,
                reason: null,
                updatedAt: Date.now(),
              });
            }, 150);
            verifyTimersRef.current.set(dedupeKey, intervalId);
            return;
          }
          setPreTradeVerifyStatus({
            key: dedupeKey,
            engineMode,
            pair: p,
            timeframe: tf,
            side: sig.side,
            status: 'APPROVED',
            elapsedMs: sig.analysis?.elapsedMs ?? 0,
            targetVerifyMs: 0,
            reason: null,
            updatedAt: Date.now(),
          });
        }
      }

      sendOrderNow();
    },
    [persistMt5OpenedKeys]
  );

  const dispatchExitToMt5 = useCallback(
    (sig: TradeSignal, p: PairSymbol, tf: Timeframe, engineMode: SignalEngineMode, reason: string) => {
      if (authRoleRef.current !== 'admin' || !mt5EnabledRef.current || !authTokenRef.current) return;
      const dedupeKey = `${engineMode}:${p}:${tf}:${sig.id}`;
      if (mt5ClosedKeysRef.current.has(dedupeKey)) return;
      mt5ClosedKeysRef.current.add(dedupeKey);
      mt5OpenedSignalsRef.current.delete(dedupeKey);
      persistMt5OpenedKeys();
      void fetch('/api/mt5/close', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authTokenRef.current}`,
        },
        body: JSON.stringify({
          signalId: dedupeKey,
          symbol: p,
          timeframe: tf,
          reason,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { status?: Mt5StatusPayload } | null) => {
          if (data?.status?.ok) setMt5Status(data.status);
        })
        .catch(() => {
          mt5ClosedKeysRef.current.delete(dedupeKey);
        });
    },
    [persistMt5OpenedKeys]
  );

  const persistLockedOutcomes = useCallback((entries: Record<string, LockedOutcomeRecord>) => {
    const keys = Object.keys(entries);
    if (keys.length === 0) return;
    setLockedOutcomesMap((prev) => {
      let changed = false;
      const next: Record<string, LockedOutcomeRecord> = { ...prev };
      for (const [k, rawRec] of Object.entries(entries)) {
        const rec: LockedOutcomeRecord = k.startsWith('ark:XAUUSD:')
          ? { ...rawRec, rulesVer: ARK_GOLD_RULES_VER }
          : rawRec;
        const existing = next[k];
        const sameConfig =
          Boolean(existing) &&
          Boolean(existing.cfgSig) &&
          Boolean(rec.cfgSig) &&
          existing.cfgSig === rec.cfgSig;
        // Never downgrade a locked TP2 (Full TP) outcome under the SAME manual config
        if (sameConfig && existing.outcome === 'WIN_TP2') continue;
        if (
          !existing ||
          !sameConfig ||
          existing.outcome !== rec.outcome ||
          existing.exitPrice !== rec.exitPrice ||
          existing.rulesVer !== rec.rulesVer ||
          (existing.exitReasonType !== rec.exitReasonType && rec.exitReasonType === 'BE_EXIT')
        ) {
          next[k] = rec;
          changed = true;
        }
      }
      if (!changed) return prev;
      const allKeys = Object.keys(next);
      if (allKeys.length > 320) {
        for (const oldKey of allKeys.slice(0, allKeys.length - 320)) {
          delete next[oldKey];
        }
      }
      try {
        localStorage.setItem(STORAGE_LOCKED_OUTCOMES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      if (authRoleRef.current === 'admin' && authTokenRef.current) {
        void fetch('/api/terminal/outcomes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authTokenRef.current}`,
          },
          body: JSON.stringify({ outcomes: entries }),
        }).catch(() => {
          // ignore transient sync failure
        });
      }
      return next;
    });
  }, []);

  const dispatchTrailToMt5 = useCallback(
    (
      sig: TradeSignal,
      p: PairSymbol,
      tf: Timeframe,
      engineMode: SignalEngineMode,
      newSl: number,
      trailStage: number,
      trailLabel: string
    ) => {
      if (authRoleRef.current !== 'admin' || !mt5EnabledRef.current || !authTokenRef.current) return;
      if (!Number.isFinite(newSl) || newSl <= 0) return;
      const dedupeKey = `${engineMode}:${p}:${tf}:${sig.id}`;
      if (mt5ClosedKeysRef.current.has(dedupeKey)) return;

      const prev = mt5TrailedSlRef.current.get(dedupeKey);
      const isBuy = sig.side === 'BUY';
      const tp1Dist = Math.abs(sig.tp1 - sig.entry);
      const minStep =
        engineMode === 'ambi' || engineMode === 'amb_zona' || engineMode === 'ark'
          ? p === 'XAUUSD'
            ? 0.05
            : tp1Dist > 0
            ? tp1Dist * 0.04
            : 0
          : tp1Dist > 0
          ? tp1Dist * 0.08
          : 0;

      if (prev) {
        const movedFavorably = isBuy ? newSl > prev.sl : newSl < prev.sl;
        const stepLargeEnough = Math.abs(newSl - prev.sl) >= minStep;
        const stageUp = trailStage > prev.stage;
        if (!movedFavorably || (!stepLargeEnough && !stageUp)) return;
      } else {
        // Skip sending initial unmodified SL before any smart trail stage activates
        const betterThanInitial = isBuy ? newSl > sig.stopLoss : newSl < sig.stopLoss;
        if (!betterThanInitial && trailStage <= 0) return;
      }

      mt5TrailedSlRef.current.set(dedupeKey, { sl: newSl, stage: trailStage });
      void fetch('/api/mt5/trail', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authTokenRef.current}`,
        },
        body: JSON.stringify({
          signalId: dedupeKey,
          symbol: p,
          side: sig.side,
          timeframe: tf,
          stopLoss: newSl,
          takeProfit: mt5Status?.config.tpMode === 'tp1' ? sig.tp1 : sig.tp2,
          trailStage,
          trailLabel,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { status?: Mt5StatusPayload } | null) => {
          if (data?.status?.ok) setMt5Status(data.status);
        })
        .catch(() => {
          if (prev) mt5TrailedSlRef.current.set(dedupeKey, prev);
          else mt5TrailedSlRef.current.delete(dedupeKey);
        });
    },
    [mt5Status?.config.tpMode]
  );

  const handleCloseAllFromTerminal = useCallback(async () => {
    if (!authToken || authRoleRef.current !== 'admin') return;
    if (!terminalConfirmCloseAll) {
      setTerminalConfirmCloseAll(true);
      if (terminalConfirmTimerRef.current) window.clearTimeout(terminalConfirmTimerRef.current);
      terminalConfirmTimerRef.current = window.setTimeout(() => {
        setTerminalConfirmCloseAll(false);
      }, 4500);
      return;
    }
    if (terminalConfirmTimerRef.current) window.clearTimeout(terminalConfirmTimerRef.current);
    setTerminalConfirmCloseAll(false);
    setTerminalClosingAll(true);
    setTerminalCloseNotice(null);

    // 1. Force-close all active trades inside the app terminal immediately
    const nowMs = Date.now();
    const exitRefPrice = livePriceSnapshotRef.current;
    const activeNow = activeSignalsSnapshotRef.current.filter((s) => s.outcome === 'ACTIVE');
    let appClosedCount = 0;
    if (activeNow.length > 0) {
      setManualClosedMap((prev) => {
        const next = { ...prev };
        for (const sig of activeNow) {
          const key = `${signalEngineMode}:${pair}:${timeframe}:${sig.id}`;
          const closePx =
            exitRefPrice && Number.isFinite(exitRefPrice) && exitRefPrice > 0
              ? roundForPair(exitRefPrice, activeSpec)
              : sig.entry;
          next[key] = { exitPrice: closePx, exitTime: nowMs };
          appClosedCount += 1;
        }
        try {
          const keys = Object.keys(next);
          if (keys.length > 300) {
            for (const oldKey of keys.slice(0, keys.length - 300)) {
              delete next[oldKey];
            }
          }
          localStorage.setItem(STORAGE_MANUAL_CLOSED_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
      appClosedCount = activeNow.length;
    }
    // Clear floating popups so UI reflects closed state cleanly
    setFloatingPopups([]);
    setPopupSignal(null);

    // 2. Also send CLOSE ALL command to MT5 bridge (never pops open the MT5 modal!)
    if (!mt5Status?.tokenConfigured) {
      setTerminalCloseNotice({
        kind: 'ok',
        text:
          appClosedCount > 0
            ? `App ke ${appClosedCount} trade close ho gaye! (MT5 bridge abhi is URL par linked nahi hai)`
            : 'App mein koi open trade nahi tha. (MT5 bridge abhi is URL par linked nahi hai)',
      });
      setTerminalClosingAll(false);
      return;
    }

    try {
      const res = await fetch('/api/mt5/close', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ closeAll: true, symbol: 'ALL', reason: 'MANUAL_CLOSE_ALL' }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        status?: Mt5StatusPayload;
      };
      if (!res.ok || !data.ok) {
        setTerminalCloseNotice({
          kind: 'err',
          text:
            appClosedCount > 0
              ? `App ke ${appClosedCount} trade close ho gaye, par MT5 command fail hua: ${data.error || 'Try again'}`
              : data.error || 'Could not send Close All to MT5.',
        });
      } else {
        if (data.status?.ok) setMt5Status(data.status);
        setTerminalCloseNotice({
          kind: 'ok',
          text:
            appClosedCount > 0
              ? `App ke ${appClosedCount} trade close ho gaye + MT5 EA par bhi Close All bhej diya gaya!`
              : 'Close All MT5 EA par bhej diya gaya! Open trades ~2s mein close ho jayengi.',
        });
      }
    } catch {
      setTerminalCloseNotice({
        kind: 'err',
        text:
          appClosedCount > 0
            ? `App ke ${appClosedCount} trade close ho gaye, par MT5 network error aaya.`
            : 'Network error while sending Close All.',
      });
    } finally {
      setTerminalClosingAll(false);
    }
  }, [
    authToken,
    mt5Status?.tokenConfigured,
    terminalConfirmCloseAll,
    signalEngineMode,
    pair,
    timeframe,
    activeSpec,
  ]);


  // Automatic Daily Reset when IST date rolls over at 12:00 AM IST
  const prevIstDayKeyRef = useRef<string>(currentIstDayKey);
  useEffect(() => {
    if (prevIstDayKeyRef.current !== currentIstDayKey) {
      prevIstDayKeyRef.current = currentIstDayKey;
      dismissedFloatingKeysRef.current.clear();
      poppedLiveKeysRef.current.clear();
      setPopupSignal(null);
      setIsFreshPopupSignal(false);
      setDismissedPopupSignalId(null);
      setFloatingPopups([]);
      setPopupEmptyNotice(null);
    }
  }, [currentIstDayKey]);

  // Price Alert CRUD Handlers
  const handleAddPriceAlert = (
    draft: Omit<PriceAlert, 'id' | 'createdAt' | 'triggeredAt' | 'triggeredPrice'>
  ) => {
    const next: PriceAlert = {
      ...draft,
      pair: draft.pair ?? pair,
      id: `pa_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
      triggeredAt: null,
      triggeredPrice: null,
    };
    setPriceAlerts((prev) => [next, ...prev]);
    if (firebaseUser?.emailVerified) {
      cloudAlertIdsRef.current.add(next.id);
      void syncAlertToCloud(firebaseUser.uid, next, true).catch(() => {
        cloudAlertIdsRef.current.delete(next.id);
        setCloudSyncState('error');
        setCloudErrorMsg('Alert could not be saved to cloud.');
      });
    }
  };

  const handleTogglePriceAlert = (id: string) => {
    let updated: PriceAlert | null = null;
    setPriceAlerts((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        updated = { ...a, active: !a.active };
        return updated;
      })
    );
    if (updated && firebaseUser?.emailVerified) {
      const isNew = !cloudAlertIdsRef.current.has(id);
      cloudAlertIdsRef.current.add(id);
      void syncAlertToCloud(firebaseUser.uid, updated, isNew).catch(() => {
        if (isNew) cloudAlertIdsRef.current.delete(id);
        setCloudSyncState('error');
      });
    }
  };

  const handleRearmPriceAlert = (id: string) => {
    let updated: PriceAlert | null = null;
    setPriceAlerts((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a;
        updated = { ...a, active: true, triggeredAt: null, triggeredPrice: null };
        return updated;
      })
    );
    if (updated && firebaseUser?.emailVerified) {
      const isNew = !cloudAlertIdsRef.current.has(id);
      cloudAlertIdsRef.current.add(id);
      void syncAlertToCloud(firebaseUser.uid, updated, isNew).catch(() => {
        if (isNew) cloudAlertIdsRef.current.delete(id);
        setCloudSyncState('error');
      });
    }
  };

  const handleDeletePriceAlert = (id: string) => {
    setPriceAlerts((prev) => prev.filter((a) => a.id !== id));
    if (firebaseUser?.emailVerified) {
      cloudAlertIdsRef.current.delete(id);
      void deleteAlertFromCloud(firebaseUser.uid, id).catch(() => {
        setCloudSyncState('error');
      });
    }
  };

  const handleClearTriggeredAlerts = () => {
    const removedIds: string[] = [];
    setPriceAlerts((prev) =>
      prev.filter((a) => {
        const shouldRemove =
          (a.pair ?? 'XAUUSD') === pair && !a.active && a.triggeredAt !== null;
        if (shouldRemove) removedIds.push(a.id);
        return !shouldRemove;
      })
    );
    if (firebaseUser?.emailVerified && removedIds.length > 0) {
      for (const id of removedIds) {
        cloudAlertIdsRef.current.delete(id);
        void deleteAlertFromCloud(firebaseUser.uid, id).catch(() => {
          setCloudSyncState('error');
        });
      }
    }
  };

  const lastKnownSignalIdRef = useRef<string | null>(null);
  const lastKnownMainByTfRef = useRef<Record<string, string>>({});
  const dismissedFloatingKeysRef = useRef<Set<string>>(new Set());
  const poppedLiveKeysRef = useRef<Set<string>>(new Set());
  const timeframeRef = useRef<Timeframe>(timeframe);
  const pairRef = useRef<PairSymbol>(pair);
  const prevTickPriceRef = useRef<number | null>(null);
  const chartSectionRef = useRef<HTMLDivElement>(null);
  const fetchSeqRef = useRef<number>(0);
  const fetchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_PAIR_KEY, pair);
    } catch {
      // ignore storage errors
    }
  }, [pair]);

  const configEffectsMountedRef = useRef<boolean>(false);
  const stampLocalConfigEdit = useCallback(() => {
    if (!configEffectsMountedRef.current || authRoleRef.current !== 'admin') return;
    const now = Date.now();
    if (now > localConfigUpdatedAtRef.current) {
      localConfigUpdatedAtRef.current = now;
      try {
        localStorage.setItem(STORAGE_LOCAL_CONFIG_UPDATED_KEY, String(now));
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_CORE_KEY, JSON.stringify(coreConfig));
    } catch {
      // Ignore storage quota errors
    }
    stampLocalConfigEdit();
  }, [coreConfig, stampLocalConfigEdit]);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_LUX_KEY, JSON.stringify(luxConfig));
    } catch {
      // Ignore storage quota errors
    }
    stampLocalConfigEdit();
  }, [luxConfig, stampLocalConfigEdit]);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_ENGINE_MODE_KEY, signalEngineMode);
    } catch {
      // Ignore storage quota errors
    }
    stampLocalConfigEdit();
  }, [signalEngineMode, stampLocalConfigEdit]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ENGINE_ENABLED_KEY, JSON.stringify(engineEnabled));
    } catch {
      // ignore storage errors
    }
    stampLocalConfigEdit();
  }, [engineEnabled, stampLocalConfigEdit]);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_AMB_CONFIG_KEY, JSON.stringify(ambZonaConfig));
    } catch {
      // Ignore storage quota errors
    }
    stampLocalConfigEdit();
  }, [ambZonaConfig, stampLocalConfigEdit]);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_AMBI_CONFIG_KEY, JSON.stringify(ambiConfig));
    } catch {
      // Ignore storage quota errors
    }
    stampLocalConfigEdit();
  }, [ambiConfig, stampLocalConfigEdit]);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_MANUAL_RISK_KEY, JSON.stringify(manualRisk));
    } catch {
      // Ignore storage quota errors
    }
    stampLocalConfigEdit();
  }, [manualRisk, stampLocalConfigEdit]);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_TIMEFRAME_KEY, timeframe);
    } catch {
      // Ignore storage quota errors
    }
  }, [timeframe]);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_SUBGROUP_KEY, forexSubGroup);
    } catch {
      // Ignore storage quota errors
    }
  }, [forexSubGroup]);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_SOUND_KEY, String(soundEnabled));
    } catch {
      // Ignore storage quota errors
    }
  }, [soundEnabled]);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_CLEAN_CHART_KEY, String(cleanPriceMode));
    } catch {
      // Ignore storage quota errors
    }
  }, [cleanPriceMode]);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_LOWER_MODE_KEY, lowerMode);
    } catch {
      // Ignore storage quota errors
    }
  }, [lowerMode]);

  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    try {
      localStorage.setItem(STORAGE_EMA_EXIT_KEY, String(emaExitMinBars));
    } catch {
      // Ignore storage quota errors
    }
    stampLocalConfigEdit();
  }, [emaExitMinBars, stampLocalConfigEdit]);

  useEffect(() => {
    configEffectsMountedRef.current = true;
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAlertsDrawerOpen(false);
        setLuxDrawerOpen(false);
        setAmbDrawerOpen(false);
        setAmbiDrawerOpen(false);
        setFeaturesMenuOpen(false);
        setThemesModalOpen(false);
        setCloudModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleAuthenticated = useCallback((token: string, loginId: string, role: UserRole) => {
    authRoleRef.current = role;
    viewerManuallySelectedEngineRef.current = false;
    skipNextLoginSnapshotRef.current = true;
    setActiveTab('terminal');
    setAlertsDrawerOpen(false);
    setLuxDrawerOpen(false);
    setAmbDrawerOpen(false);
    setAmbiDrawerOpen(false);
    setThemesModalOpen(false);
    setMt5ModalOpen(false);
    setCloudModalOpen(false);
    setTimeframe(DEFAULT_TIMEFRAME);
    if (role === 'admin') {
      try {
        const raw = localStorage.getItem(userPrefsKey(loginId));
        if (raw) {
          const snap = JSON.parse(raw) as Partial<LocalUserSnapshot>;
          if (snap.pair && snap.pair in PAIR_SPECS) setPair(snap.pair);
          if (snap.forexSubGroup && VALID_SUBGROUPS_LIST.includes(snap.forexSubGroup)) {
            setForexSubGroup(snap.forexSubGroup);
          }
          if (
            snap.signalEngineMode === 'ark' ||
            snap.signalEngineMode === 'amb_zona' ||
            snap.signalEngineMode === 'ambi'
          ) {
            setSignalEngineMode(snap.signalEngineMode);
          }
          if (snap.luxConfig && typeof snap.luxConfig === 'object') {
            setLuxConfig({ ...DEFAULT_LUX_ALGO_CONFIG, ...snap.luxConfig });
          } else if (typeof snap.arkAlgoOn === 'boolean') {
            setLuxConfig(snap.arkAlgoOn ? DEFAULT_LUX_ALGO_CONFIG : LUX_PRESETS.all_off.config);
          }
          if (snap.coreConfig && typeof snap.coreConfig === 'object') {
            setCoreConfig({ ...CORE_PRESETS.gold_sniper.config, ...snap.coreConfig });
          }
          if (
            snap.ambZonaConfig &&
            typeof snap.ambZonaConfig === 'object' &&
            snap.ambZonaConfigVersion === AMB_ZONA_CONFIG_VERSION
          ) {
            setAmbZonaConfig({ ...DEFAULT_M1_AMB_ZONA_CONFIG, ...snap.ambZonaConfig });
          }
          if (
            snap.ambiConfig &&
            typeof snap.ambiConfig === 'object' &&
            snap.ambiConfigVersion === AMBI_CONFIG_VERSION
          ) {
            setAmbiConfig({ ...DEFAULT_AMBI_CONFIG, ...snap.ambiConfig });
          }
          if (snap.manualRisk && typeof snap.manualRisk === 'object') {
            setManualRisk(snap.manualRisk);
          }
          if (typeof snap.soundEnabled === 'boolean') setSoundEnabled(snap.soundEnabled);
          if (snap.skinId && SKINS[snap.skinId]) setSkinId(snap.skinId);
          if (snap.fontId && FONTS[snap.fontId]) setFontId(snap.fontId);
          if (typeof snap.lotSize === 'number' && snap.lotSize > 0) {
            setLotSize(snap.lotSize);
          }
          if (typeof snap.cleanPriceMode === 'boolean') {
            setCleanPriceMode(snap.cleanPriceMode);
          }
          if (snap.lowerMode && VALID_LOWER_MODES_LIST.includes(snap.lowerMode)) {
            setLowerMode(snap.lowerMode);
          }
          if (snap.emaExitMinBars !== undefined) {
            setEmaExitMinBars(sanitizeEmaExitBars(snap.emaExitMinBars));
          }
          if (Array.isArray(snap.priceAlerts)) {
            setPriceAlerts(snap.priceAlerts);
          }
        }
      } catch {
        // Ignore corrupt per-user snapshot
      }
    }
    intentionalLogoutRef.current = false;
    setAuthRole(role);
    setAuthToken(token);
    setAuthLoginId(loginId);
    setAuthChecking(false);
    setError(null);
  }, [setLotSize, setManualRisk]);

  const tryRefreshSession = useCallback(async (): Promise<string | 'unauth' | 'error'> => {
    if (intentionalLogoutRef.current) return 'unauth';
    if (refreshSessionPromiseRef.current) return refreshSessionPromiseRef.current;

    const p = (async (): Promise<string | 'unauth' | 'error'> => {
      try {
        const res = await fetch('/api/auth/me', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { 'X-Requested-With': 'ArkAlgo' },
        });
        if (res.status === 401 || res.status === 403) {
          return 'unauth';
        }
        if (!res.ok) {
          return 'error';
        }
        const data = (await res.json().catch(() => ({}))) as {
          authenticated?: boolean;
          token?: string;
          user?: { loginId?: string; role?: UserRole };
        };
        if (!data.authenticated || !data.token || !data.user?.loginId) {
          return 'unauth';
        }
        const role: UserRole = data.user.role === 'admin' ? 'admin' : 'viewer';
        if (intentionalLogoutRef.current) return 'unauth';
        setAuthRole(role);
        setAuthToken(data.token);
        setAuthLoginId(data.user.loginId);
        return data.token;
      } catch {
        return 'error';
      } finally {
        refreshSessionPromiseRef.current = null;
      }
    })();

    refreshSessionPromiseRef.current = p;
    return p;
  }, []);

  // Automatically restore Admin session from persistent HttpOnly cookie on refresh/reopen
  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        if (cancelled || intentionalLogoutRef.current) return;
        try {
          const res = await fetch('/api/auth/me', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'X-Requested-With': 'ArkAlgo' },
          });
          if (cancelled || intentionalLogoutRef.current) return;
          if (res.status === 401 || res.status === 403) {
            setAuthChecking(false);
            return;
          }
          if (res.ok) {
            const data = (await res.json().catch(() => ({}))) as {
              authenticated?: boolean;
              token?: string;
              user?: { loginId?: string; role?: UserRole };
            };
            if (data.authenticated && data.token && data.user?.loginId) {
              const role: UserRole = data.user.role === 'admin' ? 'admin' : 'viewer';
              handleAuthenticated(data.token, data.user.loginId, role);
              return;
            }
            setAuthChecking(false);
            return;
          }
        } catch {
          // Retry briefly on transient network hiccups
        }
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        }
      }
      if (!cancelled) setAuthChecking(false);
    };
    void restore();
    return () => {
      cancelled = true;
    };
  }, [handleAuthenticated]);

  const handleLogout = useCallback(async () => {
    intentionalLogoutRef.current = true;
    const tokenToRevoke = authToken;
    authRoleRef.current = 'viewer';
    setFeaturesMenuOpen(false);
    setAlertsDrawerOpen(false);
    setLuxDrawerOpen(false);
    setAmbDrawerOpen(false);
    setThemesModalOpen(false);
    setMt5ModalOpen(false);
    setCloudModalOpen(false);
    setAuthToken(null);
    setAuthLoginId(null);
    setAuthRole('viewer');
    setAuthChecking(false);
    setMarket(null);
    setStreamConnected(false);
    setPopupSignal(null);
    setFloatingPopups([]);
    lastKnownSignalIdRef.current = null;
    lastKnownMainByTfRef.current = {};
    dismissedFloatingKeysRef.current.clear();
    poppedLiveKeysRef.current.clear();
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'ArkAlgo' };
      if (tokenToRevoke) {
        headers.Authorization = `Bearer ${tokenToRevoke}`;
      }
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
      });
    } catch {
      // Ignore network errors during logout
    }
  }, [authToken]);

  const fetchCandles = useCallback(
    async (sym: PairSymbol, tf: Timeframe, silent = false) => {
      if (!authToken) return;
      const reqId = ++fetchSeqRef.current;
      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;

      if (!silent) setLoading(true);
      else setRefreshing(true);
      setError(null);

      const applyMarketData = (data: MarketResponse) => {
        setMarket((curr) => {
          if (
            !curr ||
            curr.symbol !== data.symbol ||
            curr.interval !== data.interval ||
            curr.candles.length === 0 ||
            data.candles.length === 0
          ) {
            return data;
          }
          const currLast = curr.candles[curr.candles.length - 1];
          const nextLast = data.candles[data.candles.length - 1];
          if (currLast.time !== nextLast.time) {
            return data;
          }
          const mergedCandles = [...data.candles];
          mergedCandles[mergedCandles.length - 1] = {
            ...nextLast,
            high: Math.max(nextLast.high, currLast.high),
            low: Math.min(nextLast.low, currLast.low),
          };
          return { ...data, candles: mergedCandles };
        });
        prevTickPriceRef.current = data.summary.price;
        setLastTickTime(data.summary.updatedAt);
      };

      const limit = FEED_LIMIT_BY_TF[tf] ?? 300;
      let timeoutTimer: ReturnType<typeof setTimeout> | null = null;

      try {
        timeoutTimer = setTimeout(() => {
          controller.abort();
        }, 10_000);

        const res = await fetch(
          `/api/market/candles?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(tf)}&limit=${limit}`,
          {
            headers: { Authorization: `Bearer ${authToken}` },
            signal: controller.signal,
          }
        );
        if (timeoutTimer) clearTimeout(timeoutTimer);
        if (reqId !== fetchSeqRef.current) return;

        if (res.status === 401) {
          const refreshed = await tryRefreshSession();
          if (refreshed === 'unauth') {
            setAuthToken(null);
            setAuthLoginId(null);
          }
          return;
        }
        if (!res.ok) {
          throw new Error(`Feed returned status ${res.status}`);
        }
        const data = (await res.json()) as MarketResponse;
        if (reqId !== fetchSeqRef.current) return;

        if (!data.isLive || data.candles.length < 30) {
          const direct = await fetchDirectBrowserMarket(tf, limit, undefined, authToken, sym);
          if (reqId !== fetchSeqRef.current) return;
          if (direct) {
            applyMarketData(direct);
            return;
          }
        }

        applyMarketData(data);
      } catch (err) {
        if (timeoutTimer) clearTimeout(timeoutTimer);
        if (reqId !== fetchSeqRef.current) return;

        // If backend timed out, restarted, or returned non-JSON on published host, try direct live feed before surfacing error
        const fallbackCtrl = new AbortController();
        const direct = await fetchDirectBrowserMarket(tf, limit, fallbackCtrl.signal, authToken, sym);
        if (reqId !== fetchSeqRef.current) return;
        if (direct) {
          applyMarketData(direct);
          return;
        }

        if ((err as { name?: string })?.name === 'AbortError') {
          setError('Live market request timed out — retrying automatically.');
          return;
        }
        setError(err instanceof Error ? err.message : `Unable to fetch live ${sym} candles.`);
      } finally {
        if (reqId === fetchSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [authToken]
  );

  useEffect(() => {
    if (!authToken) return;
    const prevPair = pairRef.current;
    pairRef.current = pair;
    timeframeRef.current = timeframe;
    lastKnownSignalIdRef.current = null;
    setSelectedSignalId(null);
    if (prevPair !== pair) {
      prevTickPriceRef.current = null;
      prevAlertCheckPriceRef.current = null;
      setPopupSignal(null);
      setIsFreshPopupSignal(false);
      setDismissedPopupSignalId(null);
      setMarket(null);
    }
    fetchCandles(pair, timeframe, false);
    const timer = setInterval(() => {
      fetchCandles(pair, timeframe, true);
    }, 15_000);
    return () => clearInterval(timer);
  }, [pair, timeframe, fetchCandles, authToken]);

  // Real-time 1.2s Authenticated SSE Live Spot Price Stream (Bearer header via fetch stream)
  useEffect(() => {
    if (!authToken) {
      setStreamConnected(false);
      return;
    }

    const activePair = pair;
    const spec = getPairSpec(activePair);
    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let activeController: AbortController | null = null;

    const applyLiveTick = (tick: LiveTick) => {
      if (!Number.isFinite(tick.price)) return;

      setStreamConnected(tick.isLive);
      setLastTickTime(tick.ts);

      const prev = prevTickPriceRef.current;
      if (prev !== null && tick.price !== prev) {
        setTickFlash(tick.price > prev ? 'up' : 'down');
        setTimeout(() => setTickFlash(null), 350);
      }
      prevTickPriceRef.current = tick.price;

      setMarket((curr) => {
        if (!curr || curr.symbol !== activePair || curr.candles.length === 0) return curr;
        const nextCandles = [...curr.candles];
        const last = nextCandles[nextCandles.length - 1];
        const updatedLast = {
          ...last,
          close: tick.price,
          high: Math.max(last.high, tick.price),
          low: Math.min(last.low, tick.price),
        };
        nextCandles[nextCandles.length - 1] = updatedLast;

        const refOpen = curr.summary.price - curr.summary.change;
        const nextChange = Number((tick.price - refOpen).toFixed(spec.decimals));
        const nextChangePct =
          refOpen > 0 ? Number(((nextChange / refOpen) * 100).toFixed(2)) : curr.summary.changePct;

        return {
          ...curr,
          isLive: tick.isLive,
          source: tick.source,
          candles: nextCandles,
          summary: {
            ...curr.summary,
            price: tick.price,
            bid: tick.bid,
            ask: tick.ask,
            spread: tick.spread,
            change: nextChange,
            changePct: nextChangePct,
            high24h: Math.max(curr.summary.high24h, tick.price),
            low24h: Math.min(curr.summary.low24h, tick.price),
            updatedAt: tick.ts,
          },
        };
      });
    };

    let streamAlive = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const pollTickOnce = async () => {
      if (cancelled || streamAlive) return;
      try {
        const res = await fetch(`/api/market/tick?symbol=${encodeURIComponent(activePair)}`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.status === 401) {
          const refreshed = await tryRefreshSession();
          if (!cancelled && refreshed === 'unauth') {
            setAuthToken(null);
            setAuthLoginId(null);
          }
          return;
        }
        if (res.ok) {
          const tick = (await res.json()) as LiveTick;
          if (!cancelled && tick.isLive) {
            applyLiveTick(tick);
            return;
          }
        }
      } catch {
        // Fall through to browser-direct tick
      }
      const directTick = await fetchDirectBrowserTick(activePair);
      const prevP = prevTickPriceRef.current;
      const maxDirectJump = spec.defaultAnchorPrice * 0.004;
      if (
        !cancelled &&
        directTick &&
        (prevP === null || Math.abs(directTick.price - prevP) <= maxDirectJump)
      ) {
        applyLiveTick(directTick);
      }
    };

    const connectStream = async () => {
      if (cancelled) return;
      activeController = new AbortController();
      try {
        const res = await fetch(`/api/market/stream?symbol=${encodeURIComponent(activePair)}`, {
          headers: { Authorization: `Bearer ${authToken}` },
          signal: activeController.signal,
        });

        if (res.status === 401) {
          const refreshed = await tryRefreshSession();
          if (!cancelled && refreshed === 'unauth') {
            setAuthToken(null);
            setAuthLoginId(null);
          }
          return;
        }

        if (!res.ok || !res.body) {
          throw new Error('Stream unavailable');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const rawJson = trimmed.slice(5).trim();
            if (!rawJson) continue;
            try {
              const tick = JSON.parse(rawJson) as LiveTick;
              streamAlive = tick.isLive;
              applyLiveTick(tick);
            } catch {
              // Ignore malformed SSE frame
            }
          }
        }
      } catch {
        // Handled by reconnect + polling fallback below
      }

      streamAlive = false;
      if (!cancelled) {
        setStreamConnected(false);
        void pollTickOnce();
        reconnectTimer = setTimeout(() => {
          void connectStream();
        }, 3000);
      }
    };

    void connectStream();
    pollTimer = setInterval(() => {
      void pollTickOnce();
    }, 1800);

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pollTimer) clearInterval(pollTimer);
      activeController?.abort();
    };
  }, [authToken, pair]);

  const summary = market?.summary;
  const livePrice = market?.symbol === pair ? (summary?.price ?? null) : null;

  // Real-time Price Alert Crossing Monitor (strictly scoped to active pair)
  useEffect(() => {
    if (livePrice === null) return;
    const prevPrice = prevAlertCheckPriceRef.current;
    prevAlertCheckPriceRef.current = livePrice;

    const now = Date.now();
    let firedEvent: PriceAlertTriggerEvent | null = null;
    let changed = false;

    const nextAlerts = priceAlerts.map((alert) => {
      if (!alert.active) return alert;
      const alertPair = alert.pair ?? 'XAUUSD';
      if (alertPair !== pair) return alert;

      // Cooldown of 15 seconds for repeatable alerts so they don't spam on every tick
      if (alert.repeat && alert.triggeredAt && now - alert.triggeredAt < 15_000) {
        return alert;
      }

      const crossedAbove =
        alert.condition === 'above' &&
        livePrice >= alert.targetPrice &&
        (prevPrice === null || prevPrice < alert.targetPrice || now - alert.createdAt > 1500);

      const crossedBelow =
        alert.condition === 'below' &&
        livePrice <= alert.targetPrice &&
        (prevPrice === null || prevPrice > alert.targetPrice || now - alert.createdAt > 1500);

      if (crossedAbove || crossedBelow) {
        changed = true;
        firedEvent = {
          alertId: alert.id,
          pair: alertPair,
          targetPrice: alert.targetPrice,
          triggeredPrice: livePrice,
          condition: alert.condition,
          note: alert.note,
          triggeredAt: now,
        };
        return {
          ...alert,
          active: alert.repeat ? true : false,
          triggeredAt: now,
          triggeredPrice: livePrice,
        };
      }
      return alert;
    });

    if (changed && firedEvent) {
      setPriceAlerts(nextAlerts);
      setTriggeredAlertPopup(firedEvent);
      if (soundEnabled) {
        playPriceAlertChime();
      }
      if (firebaseUser?.emailVerified) {
        const triggered = nextAlerts.find((a) => a.id === firedEvent!.alertId);
        if (triggered) {
          const isNew = !cloudAlertIdsRef.current.has(triggered.id);
          cloudAlertIdsRef.current.add(triggered.id);
          void syncAlertToCloud(firebaseUser.uid, triggered, isNew).catch(() => {
            if (isNew) cloudAlertIdsRef.current.delete(triggered.id);
          });
        }
      }
    }
  }, [livePrice, pair, priceAlerts, soundEnabled, firebaseUser]);

  const candles = market?.candles ?? [];

  const coreSeries = useMemo(
    () => computeCoreIndicators(candles, coreConfig, timeframe),
    [candles, coreConfig, timeframe]
  );

  const luxData = useMemo(
    () => computeLuxAlgoSuite(candles, luxConfig, pair),
    [candles, luxConfig, pair]
  );

  const manualClosedForArk = useMemo(() => {
    const prefix = `ark:${pair}:${timeframe}:`;
    const out: Record<string, { exitPrice: number; exitTime: number }> = {};
    for (const [k, v] of Object.entries(manualClosedMap)) {
      if (k.startsWith(prefix)) out[k.slice(prefix.length)] = v;
    }
    return out;
  }, [manualClosedMap, pair, timeframe]);

  const manualClosedForAmb = useMemo(() => {
    const prefix = `amb_zona:${pair}:${timeframe}:`;
    const out: Record<string, { exitPrice: number; exitTime: number }> = {};
    for (const [k, v] of Object.entries(manualClosedMap)) {
      if (k.startsWith(prefix)) out[k.slice(prefix.length)] = v;
    }
    return out;
  }, [manualClosedMap, pair, timeframe]);

  const {
    signals: mainRawSignals,
    stats: mainStats,
    liveEvaluation: mainLiveEvaluation,
  } = useMemo(
    () =>
      generateSignalsAndBacktest(
        candles,
        coreSeries,
        luxData,
        coreConfig,
        livePrice,
        pair,
        manualRisk,
        emaExitMinBars,
        manualClosedForArk,
        timeframe,
        deferredSignalEngineMode !== 'ark'
      ),
    [
      candles,
      coreSeries,
      luxData,
      coreConfig,
      livePrice,
      pair,
      manualRisk,
      emaExitMinBars,
      manualClosedForArk,
      timeframe,
      deferredSignalEngineMode,
    ]
  );

  const ambZonaData = useMemo(
    () =>
      computeM1AmbZonaPivot(
        candles,
        ambZonaConfig,
        livePrice,
        pair,
        manualRisk,
        emaExitMinBars,
        manualClosedForAmb,
        timeframe
      ),
    [
      candles,
      ambZonaConfig,
      livePrice,
      pair,
      manualRisk,
      emaExitMinBars,
      manualClosedForAmb,
      timeframe,
    ]
  );

  const manualClosedForAmbi = useMemo(() => {
    const prefix = `ambi:${pair}:${timeframe}:`;
    const out: Record<string, { exitPrice: number; exitTime: number }> = {};
    for (const [k, v] of Object.entries(manualClosedMap)) {
      if (k.startsWith(prefix)) out[k.slice(prefix.length)] = v;
    }
    return out;
  }, [manualClosedMap, pair, timeframe]);

  // Fetch real MTF candles (e.g., 1m / 15m / 30m) continuously so AMB S/R retests & blue lines stay live 24h
  useEffect(() => {
    if (!authToken) return;
    if (!ambiConfig.useMtfRetest && !ambiConfig.showPivotLines) return;
    const needed = new Set<Timeframe>();
    for (const rawTf of [ambiConfig.mtfTf1, ambiConfig.mtfTf2, ambiConfig.mtfTf3]) {
      const iv = tfStringToInterval(rawTf);
      if (iv && iv !== timeframe) needed.add(iv);
    }
    if (needed.size === 0) return;

    let cancelled = false;
    const fetchAll = async () => {
      const entries = await Promise.all(
        [...needed].map(async (iv) => {
          const lim = iv === '1m' ? 1500 : iv === '5m' ? 600 : 300;
          try {
            const res = await fetch(
              `/api/market/candles?symbol=${encodeURIComponent(pair)}&interval=${encodeURIComponent(iv)}&limit=${lim}`,
              { headers: { Authorization: `Bearer ${authToken}` } }
            );
            if (!res.ok) return null;
            const json = (await res.json()) as { candles?: Candle[] };
            if (!Array.isArray(json.candles) || json.candles.length < 15) return null;
            return [iv, json.candles] as const;
          } catch {
            return null;
          }
        })
      );
      if (cancelled) return;
      setAmbiMtfStore((prev) => {
        const nextByTf: Partial<Record<Timeframe, Candle[]>> =
          prev.pair === pair ? { ...prev.byTf } : {};
        let changed = prev.pair !== pair;
        for (const entry of entries) {
          if (!entry) continue;
          nextByTf[entry[0]] = entry[1];
          changed = true;
        }
        return changed ? { pair, byTf: nextByTf } : prev;
      });
    };

    void fetchAll();
    const timer = window.setInterval(() => {
      void fetchAll();
    }, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    authToken,
    pair,
    timeframe,
    ambiConfig.useMtfRetest,
    ambiConfig.showPivotLines,
    ambiConfig.mtfTf1,
    ambiConfig.mtfTf2,
    ambiConfig.mtfTf3,
  ]);

  const stableAmbiMtfByTf = useMemo<Partial<Record<string, Candle[]>> | undefined>(
    () => (ambiMtfStore.pair === pair ? ambiMtfStore.byTf : undefined),
    [ambiMtfStore, pair]
  );

  const ambiMtfCandles = useMemo<Partial<Record<string, Candle[]>>>(() => {
    const base: Partial<Record<string, Candle[]>> = stableAmbiMtfByTf
      ? { ...stableAmbiMtfByTf }
      : {};
    if (candles.length > 0) base[timeframe] = candles;
    return base;
  }, [stableAmbiMtfByTf, timeframe, candles]);

  const ambiData = useMemo(
    () =>
      computeAmbiEngine(
        candles,
        ambiConfig,
        livePrice,
        pair,
        manualClosedForAmbi,
        ambiMtfCandles,
        deferredSignalEngineMode !== 'ambi'
      ),
    [candles, ambiConfig, livePrice, pair, manualClosedForAmbi, ambiMtfCandles, deferredSignalEngineMode]
  );

  // Silent 24h background candle sync for ARK ALGO (5m & 15m), M1 AMB ZONA (1m), and AMB (5m)
  useEffect(() => {
    if (!authToken) return;
    const bgTfs: Timeframe[] = (['1m', '5m', '15m'] as Timeframe[]).filter(
      (iv) => iv !== timeframe
    );
    if (bgTfs.length === 0) return;

    let cancelled = false;
    const fetchBg = async () => {
      const entries = await Promise.all(
        bgTfs.map(async (iv) => {
          const lim = iv === '1m' ? 1500 : 1200;
          try {
            const res = await fetch(
              `/api/market/candles?symbol=${encodeURIComponent(pair)}&interval=${encodeURIComponent(iv)}&limit=${lim}`,
              { headers: { Authorization: `Bearer ${authToken}` } }
            );
            if (!res.ok) return null;
            const json = (await res.json()) as { candles?: Candle[] };
            if (!Array.isArray(json.candles) || json.candles.length < 40) return null;
            return [iv, json.candles] as const;
          } catch {
            return null;
          }
        })
      );
      if (cancelled) return;
      setBgCandlesStore((prev) => {
        const nextByTf: Partial<Record<Timeframe, Candle[]>> =
          prev.pair === pair ? { ...prev.byTf } : {};
        let changed = prev.pair !== pair;
        for (const entry of entries) {
          if (!entry) continue;
          nextByTf[entry[0]] = entry[1];
          changed = true;
        }
        return changed ? { pair, byTf: nextByTf } : prev;
      });
    };

    void fetchBg();
    const timer = window.setInterval(() => {
      void fetchBg();
    }, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [authToken, pair, timeframe]);

  // Continuous 24h silent engine streams split into independent memos so toggling one
  // indicator never forces the other engines' background feeds to recompute synchronously.
  const bgArkCandles = bgCandlesStore.pair === pair ? bgCandlesStore.byTf : undefined;
  const bgM1Candles = timeframe !== '1m' ? (bgArkCandles?.['1m'] ?? EMPTY_CANDLES) : EMPTY_CANDLES;
  const bgM5Candles = timeframe !== '5m' ? (bgArkCandles?.['5m'] ?? EMPTY_CANDLES) : EMPTY_CANDLES;
  const bgM15Candles = timeframe !== '15m' ? (bgArkCandles?.['15m'] ?? EMPTY_CANDLES) : EMPTY_CANDLES;

  const bgArk5mSignals = useMemo(() => {
    if (bgM5Candles.length < 40) return EMPTY_SIGNALS;
    return generateSignalsAndBacktest(
      bgM5Candles,
      computeCoreIndicators(bgM5Candles, coreConfig, '5m'),
      computeLuxAlgoSuite(bgM5Candles, luxConfig, pair),
      coreConfig,
      null,
      pair,
      manualRisk,
      emaExitMinBars,
      undefined,
      '5m',
      true
    ).signals;
  }, [bgM5Candles, coreConfig, luxConfig, pair, manualRisk, emaExitMinBars]);

  const bgArk15mSignals = useMemo(() => {
    if (bgM15Candles.length < 40) return EMPTY_SIGNALS;
    return generateSignalsAndBacktest(
      bgM15Candles,
      computeCoreIndicators(bgM15Candles, coreConfig, '15m'),
      computeLuxAlgoSuite(bgM15Candles, luxConfig, pair),
      coreConfig,
      null,
      pair,
      manualRisk,
      emaExitMinBars,
      undefined,
      '15m',
      true
    ).signals;
  }, [bgM15Candles, coreConfig, luxConfig, pair, manualRisk, emaExitMinBars]);

  const bgAmbZona5mSignals = useMemo(() => {
    if (bgM5Candles.length < 40) return EMPTY_SIGNALS;
    return computeM1AmbZonaPivot(
      bgM5Candles,
      ambZonaConfig,
      null,
      pair,
      manualRisk,
      emaExitMinBars,
      undefined,
      '5m'
    ).signals;
  }, [bgM5Candles, ambZonaConfig, pair, manualRisk, emaExitMinBars]);

  const bgAmbi5mSignals = useMemo(() => {
    if (bgM5Candles.length < 40) return EMPTY_SIGNALS;
    return computeAmbiEngine(bgM5Candles, ambiConfig, null, pair, undefined, stableAmbiMtfByTf, true).signals;
  }, [bgM5Candles, ambiConfig, pair, stableAmbiMtfByTf]);

  const bgStreamFeeds = useMemo(() => {
    void bgM1Candles;
    return [
      { mode: 'ark' as SignalEngineMode, tf: '5m' as Timeframe, bars: bgM5Candles, signals: bgArk5mSignals },
      { mode: 'ark' as SignalEngineMode, tf: '15m' as Timeframe, bars: bgM15Candles, signals: bgArk15mSignals },
      { mode: 'amb_zona' as SignalEngineMode, tf: '5m' as Timeframe, bars: bgM5Candles, signals: bgAmbZona5mSignals },
      { mode: 'ambi' as SignalEngineMode, tf: '5m' as Timeframe, bars: bgM5Candles, signals: bgAmbi5mSignals },
    ];
  }, [bgM1Candles, bgM5Candles, bgM15Candles, bgArk5mSignals, bgArk15mSignals, bgAmbZona5mSignals, bgAmbi5mSignals]);

  const rawSignals =
    signalEngineMode === 'ambi'
      ? ambiData.signals
      : signalEngineMode === 'amb_zona'
      ? ambZonaData.signals
      : mainRawSignals;
  const stats =
    signalEngineMode === 'ambi'
      ? ambiData.stats
      : signalEngineMode === 'amb_zona'
      ? ambZonaData.stats
      : mainStats;
  const liveEvaluation =
    signalEngineMode === 'ambi'
      ? ambiData.liveEvaluation
      : signalEngineMode === 'amb_zona'
      ? ambZonaData.liveEvaluation
      : mainLiveEvaluation;

  const engineScopeKey = `${signalEngineMode}:${pair}:${timeframe}`;

  const configSigByMode = useMemo<Record<SignalEngineMode, string>>(
    () => ({
      ark: computeEngineConfigSignature('ark', {
        ambiConfig,
        ambZonaConfig,
        coreConfig,
        luxConfig,
        manualRisk,
        emaExitMinBars,
      }),
      amb_zona: computeEngineConfigSignature('amb_zona', {
        ambiConfig,
        ambZonaConfig,
        coreConfig,
        luxConfig,
        manualRisk,
        emaExitMinBars,
      }),
      ambi: computeEngineConfigSignature('ambi', {
        ambiConfig,
        ambZonaConfig,
        coreConfig,
        luxConfig,
        manualRisk,
        emaExitMinBars,
      }),
    }),
    [ambiConfig, ambZonaConfig, coreConfig, luxConfig, manualRisk, emaExitMinBars]
  );

  const activeConfigSignature = configSigByMode[signalEngineMode];

  const enabledVisibleModes = useMemo<SignalEngineMode[]>(() => {
    const out: SignalEngineMode[] = [];
    if (engineEnabled.ark) out.push('ark');
    if (engineEnabled.amb_zona) out.push('amb_zona');
    if (engineEnabled.ambi) out.push('ambi');
    return out.length > 0 ? out : [signalEngineMode];
  }, [engineEnabled, signalEngineMode]);

  const enrichModeSignals = useCallback(
    (mode: SignalEngineMode, rawList: TradeSignal[], runAnalysis: boolean): TradeSignal[] => {
      if (rawList.length === 0) return rawList;
      const map = signalSeenMapRef.current;
      const modeScope = `${mode}:${pair}:${timeframe}`;
      const tfLoaded = Boolean(initialSignalsLoadedRef.current[modeScope]);
      const lastBarIdx = Math.max(0, candles.length - 1);
      const barMs = TIMEFRAME_BAR_MS[timeframe];
      const modeCfgSig = configSigByMode[mode];
      const modeManualClosed =
        mode === 'ambi'
          ? manualClosedForAmbi
          : mode === 'amb_zona'
          ? manualClosedForAmb
          : manualClosedForArk;
      let dirty = false;

      const enriched = rawList.map((raw) => {
        const s = raw.engineMode === mode ? raw : { ...raw, engineMode: mode };
        const k = `${mode}:${pair}:${timeframe}:${s.id}`;
        let detected = map[k];
        if (detected === undefined) {
          const barOpenMs = normalizeTimestampMs(s.time);
          const barCloseMs = barOpenMs + barMs;
          const isLiveBar = s.index >= lastBarIdx - 1;
          const barStillFresh = Date.now() - barOpenMs <= barMs * 1.15;
          detected = isLiveBar && (tfLoaded || barStillFresh) ? Date.now() : barCloseMs;
          map[k] = detected;
          dirty = true;
        }
        const rawLocked = lockedOutcomesMap[k];
        const locked = isLockedOutcomeValidForConfig(rawLocked, modeCfgSig, {
          isArkGold: k.startsWith('ark:XAUUSD:'),
          requiredRulesVer: ARK_GOLD_RULES_VER,
        })
          ? rawLocked
          : undefined;
        const lockedIsStaleSl =
          Boolean(locked) &&
          s.exitReasonType === 'BE_EXIT' &&
          (locked!.exitReasonType === 'SL' ||
            (locked!.exitReasonType === undefined && locked!.outcome === 'LOSS'));
        if (locked && !lockedIsStaleSl) {
          return {
            ...s,
            detectedAt: detected,
            outcome: locked.outcome,
            exitReasonType: locked.exitReasonType ?? s.exitReasonType,
            exitIndex: s.exitIndex ?? Math.max(s.index, lastBarIdx),
            exitTime: locked.exitTime,
            exitPrice: locked.exitPrice,
            trailingSl: locked.trailingSl ?? s.trailingSl,
            trailStage: locked.trailStage ?? s.trailStage,
            trailLabel: locked.trailLabel ?? s.trailLabel,
            outcomeLocked: true,
            pnlPoints: locked.pnlPoints,
            outcomeReason: locked.outcomeReason,
          };
        }
        const manualClose = modeManualClosed[s.id] ?? manualClosedMap[k];
        if (manualClose && s.outcome === 'ACTIVE') {
          const closePx = roundForPair(manualClose.exitPrice, activeSpec);
          const rawPnl = s.side === 'BUY' ? closePx - s.entry : s.entry - closePx;
          const pnlPoints = roundForPair(rawPnl, activeSpec);
          return {
            ...s,
            detectedAt: detected,
            outcome: pnlPoints >= 0 ? ('WIN_TP1' as const) : ('LOSS' as const),
            exitReasonType: 'MANUAL_CLOSE' as const,
            exitIndex: Math.max(s.index, lastBarIdx),
            exitTime: manualClose.exitTime,
            exitPrice: closePx,
            outcomeLocked: true,
            pnlPoints,
            outcomeReason: `Manual Close All at ${closePx.toFixed(activeSpec.decimals)} (${formatPairMove(
              pnlPoints,
              activeSpec
            )}).`,
          };
        }
        return { ...s, detectedAt: detected };
      });

      if (!tfLoaded && candles.length > 0) {
        initialSignalsLoadedRef.current[modeScope] = true;
      }

      if (dirty) {
        try {
          const keys = Object.keys(map);
          if (keys.length > 600) {
            for (const oldKey of keys.slice(0, keys.length - 600)) {
              delete map[oldKey];
            }
          }
          localStorage.setItem(STORAGE_SIGNAL_SEEN_KEY, JSON.stringify(map));
        } catch {
          // Ignore storage error
        }
      }

      if (!runAnalysis) return enriched;

      const analyzeFrom = Math.max(0, enriched.length - 10);
      const liveSpread = market?.summary?.spread ?? activeSpec.defaultSpread;
      return enriched.map((s, idx) => {
        if (s.analysis && s.outcome !== 'ACTIVE') return s;
        if (idx < analyzeFrom && s.outcome !== 'ACTIVE') return s;
        return {
          ...s,
          analysis: analyzeSignal5000({
            signal: s,
            candles,
            core: coreSeries,
            pair,
            spread: liveSpread,
            emaExitMinBars,
            manualRisk,
            iterations: pair === 'XAUUSD' ? 10000 : 5000,
          }),
        };
      });
    },
    [
      candles,
      coreSeries,
      market?.summary?.spread,
      emaExitMinBars,
      manualRisk,
      timeframe,
      pair,
      configSigByMode,
      manualClosedForArk,
      manualClosedForAmb,
      manualClosedForAmbi,
      manualClosedMap,
      lockedOutcomesMap,
      activeSpec,
    ]
  );

  const enrichedArkSignals = useMemo(
    () => enrichModeSignals('ark', mainRawSignals, deferredSignalEngineMode === 'ark'),
    [enrichModeSignals, mainRawSignals, deferredSignalEngineMode]
  );
  const enrichedAmbZonaSignals = useMemo(
    () => enrichModeSignals('amb_zona', ambZonaData.signals, deferredSignalEngineMode === 'amb_zona'),
    [enrichModeSignals, ambZonaData.signals, deferredSignalEngineMode]
  );
  const enrichedAmbiSignals = useMemo(
    () => enrichModeSignals('ambi', ambiData.signals, deferredSignalEngineMode === 'ambi'),
    [enrichModeSignals, ambiData.signals, deferredSignalEngineMode]
  );

  const liveSignalsByMode = useMemo<Record<SignalEngineMode, TradeSignal[]>>(
    () => ({
      ark: enrichedArkSignals,
      amb_zona: enrichedAmbZonaSignals,
      ambi: enrichedAmbiSignals,
    }),
    [enrichedArkSignals, enrichedAmbZonaSignals, enrichedAmbiSignals]
  );

  const signals = liveSignalsByMode[signalEngineMode];

  activeSignalsSnapshotRef.current = signals;
  livePriceSnapshotRef.current = livePrice;
  liveSpreadSnapshotRef.current = market?.summary?.spread ?? activeSpec.defaultSpread;
  coreConfigRef.current = coreConfig;
  ambZonaConfigRef.current = ambZonaConfig;

  // Auto-sync app trade exits AND permanently lock outcomes so TP2/TP1/SL never revert after refresh
  useEffect(() => {
    if (signals.length === 0) return;
    const prevMap = prevSignalOutcomesRef.current;
    const toLock: Record<string, LockedOutcomeRecord> = {};
    for (const s of signals) {
      const dedupeKey = `${signalEngineMode}:${pair}:${timeframe}:${s.id}`;
      const prevOutcome = prevMap.get(dedupeKey);
      const isToday = getIstDayKey(s.time) === currentIstDayKey;
      if (
        s.outcome !== 'ACTIVE' &&
        !s.outcomeLocked &&
        (prevOutcome === 'ACTIVE' || isToday || mt5OpenedSignalsRef.current.has(dedupeKey))
      ) {
        toLock[dedupeKey] = {
          outcome: s.outcome,
          exitReasonType: s.exitReasonType,
          exitPrice: s.exitPrice ?? s.entry,
          exitTime: s.exitTime ?? Date.now(),
          pnlPoints: s.pnlPoints,
          outcomeReason: s.outcomeReason,
          trailingSl: s.trailingSl,
          trailStage: s.trailStage,
          trailLabel: s.trailLabel,
          cfgSig: activeConfigSignature,
        };
      }
      if (
        s.outcome !== 'ACTIVE' &&
        (prevOutcome === 'ACTIVE' || mt5OpenedSignalsRef.current.has(dedupeKey))
      ) {
        dispatchExitToMt5(
          s,
          pair,
          timeframe,
          signalEngineMode,
          s.exitReasonType ?? s.outcome
        );
      }
      prevMap.set(dedupeKey, s.outcome);
    }
    if (Object.keys(toLock).length > 0) {
      persistLockedOutcomes(toLock);
    }
  }, [
    signals,
    pair,
    timeframe,
    signalEngineMode,
    currentIstDayKey,
    dispatchExitToMt5,
    persistLockedOutcomes,
    activeConfigSignature,
  ]);

  // Silent background extended-history buffer (keeps live chart fast while preserving full Today + Prev Day & Backtest records)
  const deepScopeKey = `${pair}:${timeframe}`;
  const [deepHistoryStore, setDeepHistoryStore] = useState<{
    key: string;
    candles: Candle[];
  }>({ key: '', candles: [] });

  useEffect(() => {
    if (!authToken) {
      setDeepHistoryStore({ key: '', candles: [] });
      return;
    }
    let cancelled = false;
    const targetKey = `${pair}:${timeframe}`;
    const silentHistoryLimit = timeframe === '5m' ? THIRTY_DAYS_5M_BARS : 6000;

    const loadDeepHistory = async () => {
      try {
        const res = await fetch(
          `/api/market/candles?symbol=${encodeURIComponent(pair)}&interval=${encodeURIComponent(
            timeframe
          )}&limit=${silentHistoryLimit}&realOnly=1`,
          { headers: { Authorization: `Bearer ${authToken}` } }
        );
        if (res.ok) {
          const data = (await res.json()) as MarketResponse;
          if (!cancelled && Array.isArray(data.candles) && data.candles.length >= 30) {
            setDeepHistoryStore({ key: targetKey, candles: data.candles });
            return;
          }
        }
        const fallback = await fetchDirectBrowserMarket(
          timeframe,
          silentHistoryLimit,
          undefined,
          authToken,
          pair
        );
        if (!cancelled && fallback && fallback.candles.length >= 30) {
          setDeepHistoryStore({ key: targetKey, candles: fallback.candles });
        }
      } catch {
        // Silent background refresh — keep existing chart/history untouched on transient failure
      }
    };

    const initialTimer = window.setTimeout(() => {
      void loadDeepHistory();
    }, 850);
    const intervalId = window.setInterval(() => {
      void loadDeepHistory();
    }, 4 * 60_000);

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [authToken, pair, timeframe]);

  // Defer deep-history (up to 8,640 bars) recalculations independently per mode so toggling 1 indicator never re-runs the other 2.
  const deferredDeepHistoryStore = useDeferredValue(deepHistoryStore);
  const deferredEnabledVisibleModes = useDeferredValue(enabledVisibleModes);

  const applyDeepLocks = useCallback(
    (mode: SignalEngineMode, rawList: TradeSignal[]): TradeSignal[] => {
      const modeCfgSig = configSigByMode[mode];
      return rawList.map((raw) => {
        const s = raw.engineMode === mode ? raw : { ...raw, engineMode: mode };
        const k = `${mode}:${pair}:${timeframe}:${s.id}`;
        const rawLocked = lockedOutcomesMap[k];
        const locked = isLockedOutcomeValidForConfig(rawLocked, modeCfgSig, {
          isArkGold: k.startsWith('ark:XAUUSD:'),
          requiredRulesVer: ARK_GOLD_RULES_VER,
        })
          ? rawLocked
          : undefined;
        const lockedIsStaleSl =
          Boolean(locked) &&
          s.exitReasonType === 'BE_EXIT' &&
          (locked!.exitReasonType === 'SL' ||
            (locked!.exitReasonType === undefined && locked!.outcome === 'LOSS'));
        if (!locked || lockedIsStaleSl) return s;
        return {
          ...s,
          outcome: locked.outcome,
          exitReasonType: locked.exitReasonType ?? s.exitReasonType,
          exitPrice: locked.exitPrice,
          exitTime: locked.exitTime,
          pnlPoints: locked.pnlPoints,
          outcomeReason: locked.outcomeReason,
          trailingSl: locked.trailingSl ?? s.trailingSl,
          trailStage: locked.trailStage ?? s.trailStage,
          trailLabel: locked.trailLabel ?? s.trailLabel,
          outcomeLocked: true,
        };
      });
    },
    [configSigByMode, pair, timeframe, lockedOutcomesMap]
  );

  const deepHasCandles =
    deferredDeepHistoryStore.key === deepScopeKey && deferredDeepHistoryStore.candles.length >= 30;
  const needDeepAmbi =
    deepHasCandles && (deferredEnabledVisibleModes.includes('ambi') || deferredSignalEngineMode === 'ambi');
  const needDeepAmbZona =
    deepHasCandles &&
    (deferredEnabledVisibleModes.includes('amb_zona') || deferredSignalEngineMode === 'amb_zona');
  const needDeepArk =
    deepHasCandles && (deferredEnabledVisibleModes.includes('ark') || deferredSignalEngineMode === 'ark');

  const deepAmbiSignals = useMemo<TradeSignal[]>(() => {
    if (!needDeepAmbi) return [];
    const histCandles = deferredDeepHistoryStore.candles;
    const mtfForDeep: Partial<Record<string, Candle[]>> =
      ambiMtfStore.pair === pair ? { ...ambiMtfStore.byTf } : {};
    mtfForDeep[timeframe] = histCandles;
    return applyDeepLocks(
      'ambi',
      computeAmbiEngine(
        histCandles,
        { ...ambiConfig, useHistLimit: false },
        null,
        pair,
        manualClosedForAmbi,
        mtfForDeep,
        true
      ).signals
    );
  }, [needDeepAmbi, deferredDeepHistoryStore, ambiMtfStore, pair, timeframe, ambiConfig, manualClosedForAmbi, applyDeepLocks]);

  const deepAmbZonaSignals = useMemo<TradeSignal[]>(() => {
    if (!needDeepAmbZona) return [];
    return applyDeepLocks(
      'amb_zona',
      computeM1AmbZonaPivot(
        deferredDeepHistoryStore.candles,
        ambZonaConfig,
        null,
        pair,
        manualRisk,
        emaExitMinBars,
        manualClosedForAmb,
        timeframe
      ).signals
    );
  }, [needDeepAmbZona, deferredDeepHistoryStore, ambZonaConfig, pair, manualRisk, emaExitMinBars, manualClosedForAmb, timeframe, applyDeepLocks]);

  const deepArkSignals = useMemo<TradeSignal[]>(() => {
    if (!needDeepArk) return [];
    const histCandles = deferredDeepHistoryStore.candles;
    const deepCore = computeCoreIndicators(histCandles, coreConfig, timeframe);
    const deepLux = computeLuxAlgoSuite(histCandles, luxConfig, pair);
    return applyDeepLocks(
      'ark',
      generateSignalsAndBacktest(
        histCandles,
        deepCore,
        deepLux,
        coreConfig,
        null,
        pair,
        manualRisk,
        emaExitMinBars,
        manualClosedForArk,
        timeframe,
        true
      ).signals
    );
  }, [needDeepArk, deferredDeepHistoryStore, coreConfig, timeframe, luxConfig, pair, manualRisk, emaExitMinBars, manualClosedForArk, applyDeepLocks]);

  const deepHistoryByMode = useMemo<Record<SignalEngineMode, TradeSignal[]>>(
    () => ({
      ark: deepArkSignals,
      amb_zona: deepAmbZonaSignals,
      ambi: deepAmbiSignals,
    }),
    [deepArkSignals, deepAmbZonaSignals, deepAmbiSignals]
  );

  const deepHistoryBundle = useMemo(() => {
    if (deepHistoryStore.key !== deepScopeKey || deepHistoryStore.candles.length < 30) {
      return null;
    }
    const histCandles = deepHistoryStore.candles;
    const enrichedDeep = deepHistoryByMode[signalEngineMode];
    return {
      candles: histCandles,
      signals: enrichedDeep,
      stats: summarizeBacktestStats(enrichedDeep, histCandles, activeSpec),
    };
  }, [deepHistoryStore, deepScopeKey, deepHistoryByMode, signalEngineMode, activeSpec]);

  // Auto-capture every printed trade across ALL enabled indicators into permanent ledger
  useEffect(() => {
    const modesToCapture = new Set<SignalEngineMode>([...enabledVisibleModes, signalEngineMode]);
    const nowMs = Date.now();
    const cutoffMs = nowMs - 35 * 86_400_000;
    const updates: PrintedSignalsLedger = {};
    let count = 0;

    for (const mode of modesToCapture) {
      const sourceAll = [...(deepHistoryByMode[mode] ?? []), ...(liveSignalsByMode[mode] ?? [])];
      if (sourceAll.length === 0) continue;
      const modeCfgSig = configSigByMode[mode];
      for (const s of sourceAll) {
        const tMs = normalizeTimestampMs(s.time);
        if (tMs < cutoffMs) continue;
        const key = makePrintedSignalKey(mode, pair, timeframe, s.side, tMs);
        const nextRec = mergeIncomingIntoLedger(printedSignalsRef.current[key], {
          key,
          engineMode: mode,
          pair,
          timeframe,
          printedAt: s.detectedAt ?? tMs,
          cfgSig: modeCfgSig,
          signal: s.engineMode === mode ? s : { ...s, engineMode: mode },
        });
        if (nextRec) {
          updates[key] = nextRec;
          count++;
        }
      }
    }
    if (count === 0) return;

    setPrintedSignalsMap((prev) => {
      let changed = false;
      const next: PrintedSignalsLedger = { ...prev };
      for (const [k, rec] of Object.entries(updates)) {
        const merged = mergeIncomingIntoLedger(next[k], rec);
        if (merged) {
          next[k] = merged;
          changed = true;
        }
      }
      if (!changed) return prev;
      const pruned = prunePrintedSignalsLedger(next, nowMs);
      try {
        localStorage.setItem(STORAGE_PRINTED_SIGNALS_KEY, JSON.stringify(pruned));
      } catch {
        // ignore storage quota errors
      }
      return pruned;
    });

    if (authToken && authRoleRef.current === 'admin') {
      const syncSig = JSON.stringify(
        Object.keys(updates)
          .sort()
          .map((k) => [
            k,
            updates[k].signal.outcome,
            updates[k].signal.exitPrice,
            updates[k].signal.stopLoss,
            updates[k].signal.tp1,
            updates[k].signal.tp2,
          ])
      );
      if (syncSig !== lastPrintedSyncSentRef.current) {
        lastPrintedSyncSentRef.current = syncSig;
        void fetch('/api/terminal/printed-signals', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ records: updates }),
        }).catch(() => {
          lastPrintedSyncSentRef.current = '';
        });
      }
    }
  }, [
    liveSignalsByMode,
    deepHistoryByMode,
    enabledVisibleModes,
    signalEngineMode,
    pair,
    timeframe,
    configSigByMode,
    authToken,
  ]);

  const mergeDaySignalsForMode = useCallback(
    (mode: SignalEngineMode, dayFilter: (dayKey: string) => boolean): TradeSignal[] =>
      mergeSignalsWithPrintedLedger({
        engineMode: mode,
        pair,
        timeframe,
        currentSignals: liveSignalsByMode[mode] ?? [],
        deepSignals: deepHistoryByMode[mode] ?? [],
        ledger: printedSignalsMap,
        candlesForIndex: candles,
        activeConfigSignature: configSigByMode[mode],
        dayFilter: (timeMs) => dayFilter(getIstDayKey(timeMs)),
      }),
    [
      pair,
      timeframe,
      liveSignalsByMode,
      deepHistoryByMode,
      printedSignalsMap,
      candles,
      configSigByMode,
    ]
  );

  const mergeDaySignals = useCallback(
    (dayFilter: (dayKey: string) => boolean): TradeSignal[] =>
      mergeDaySignalsForMode(signalEngineMode, dayFilter),
    [mergeDaySignalsForMode, signalEngineMode]
  );

  const engineSortOrder = (mode?: SignalEngineMode): number =>
    mode === 'ark' ? 0 : mode === 'amb_zona' ? 1 : 2;

  const combineSortedSignals = useCallback((lists: TradeSignal[][]): TradeSignal[] => {
    const all: TradeSignal[] = [];
    for (const list of lists) {
      for (const s of list) all.push(s);
    }
    return all.sort((a, b) => {
      const diff = normalizeTimestampMs(a.time) - normalizeTimestampMs(b.time);
      if (diff !== 0) return diff;
      return engineSortOrder(a.engineMode) - engineSortOrder(b.engineMode);
    });
  }, []);

  const combinedChartSignals = useMemo(() => {
    if (candles.length === 0) {
      return combineSortedSignals(enabledVisibleModes.map((m) => liveSignalsByMode[m] ?? []));
    }
    const minBarMs = normalizeTimestampMs(candles[0].time) - TIMEFRAME_BAR_MS[timeframe];
    return combineSortedSignals(
      enabledVisibleModes.map((mode) =>
        mergeSignalsWithPrintedLedger({
          engineMode: mode,
          pair,
          timeframe,
          currentSignals: liveSignalsByMode[mode] ?? [],
          deepSignals: [],
          ledger: printedSignalsMap,
          candlesForIndex: candles,
          activeConfigSignature: configSigByMode[mode],
          dayFilter: (timeMs) => timeMs >= minBarMs,
        })
      )
    );
  }, [
    candles,
    timeframe,
    enabledVisibleModes,
    liveSignalsByMode,
    pair,
    printedSignalsMap,
    configSigByMode,
    combineSortedSignals,
  ]);

  const twoDaySignals = useMemo(
    () => mergeDaySignals((k) => k === currentIstDayKey || k === yesterdayIstDayKey),
    [mergeDaySignals, currentIstDayKey, yesterdayIstDayKey]
  );

  const todaySignals = useMemo(
    () => mergeDaySignals((k) => k === currentIstDayKey),
    [mergeDaySignals, currentIstDayKey]
  );

  const combinedTwoDaySignals = useMemo(
    () =>
      combineSortedSignals(
        enabledVisibleModes.map((mode) =>
          mergeDaySignalsForMode(mode, (k) => k === currentIstDayKey || k === yesterdayIstDayKey)
        )
      ),
    [
      combineSortedSignals,
      enabledVisibleModes,
      mergeDaySignalsForMode,
      currentIstDayKey,
      yesterdayIstDayKey,
    ]
  );

  const combinedTodaySignals = useMemo(
    () =>
      combineSortedSignals(
        enabledVisibleModes.map((mode) =>
          mergeDaySignalsForMode(mode, (k) => k === currentIstDayKey)
        )
      ),
    [combineSortedSignals, enabledVisibleModes, mergeDaySignalsForMode, currentIstDayKey]
  );

  const activeRunningSignal = useMemo(() => {
    for (let i = todaySignals.length - 1; i >= 0; i--) {
      if (todaySignals[i].outcome === 'ACTIVE') return todaySignals[i];
    }
    return null;
  }, [todaySignals]);

  const combinedActiveRunningSignal = useMemo(() => {
    for (let i = combinedTodaySignals.length - 1; i >= 0; i--) {
      if (combinedTodaySignals[i].outcome === 'ACTIVE') return combinedTodaySignals[i];
    }
    return activeRunningSignal;
  }, [combinedTodaySignals, activeRunningSignal]);

  // Real-time tick guard: instantly lock TP2 / Smart Trail Profit / SL on touch AND sync live Smart Trail SL to MT5 Bridge
  useEffect(() => {
    if (authRoleRef.current !== 'admin') return;
    if (!activeRunningSignal || activeRunningSignal.outcome !== 'ACTIVE' || activeRunningSignal.outcomeLocked) {
      return;
    }
    const spot = livePrice;
    if (!spot || !Number.isFinite(spot) || spot <= 0) return;

    const sig = activeRunningSignal;
    const dedupeKey = `${signalEngineMode}:${pair}:${timeframe}:${sig.id}`;
    if (
      isLockedOutcomeValidForConfig(lockedOutcomesRef.current[dedupeKey], activeConfigSignature, {
        isArkGold: dedupeKey.startsWith('ark:XAUUSD:'),
        requiredRulesVer: ARK_GOLD_RULES_VER,
      })
    ) {
      return;
    }

    const isBuy = sig.side === 'BUY';
    const activeSl = sig.trailingSl ?? sig.stopLoss;
    const hitTp2 = isBuy ? spot >= sig.tp2 : spot <= sig.tp2;
    const hitStop = isBuy ? spot <= activeSl : spot >= activeSl;

    if (hitTp2) {
      const lockedPnl = roundForPair(isBuy ? sig.tp2 - sig.entry : sig.entry - sig.tp2, activeSpec);
      persistLockedOutcomes({
        [dedupeKey]: {
          outcome: 'WIN_TP2',
          exitReasonType: 'TP2',
          exitPrice: sig.tp2,
          exitTime: Date.now(),
          pnlPoints: lockedPnl,
          outcomeReason: `Full TP2 Hit & Locked instantly at ${sig.tp2.toFixed(activeSpec.decimals)} (${formatPairMove(
            lockedPnl,
            activeSpec
          )}).`,
          trailingSl: activeSl,
          trailStage: sig.trailStage,
          trailLabel: sig.trailLabel,
          cfgSig: activeConfigSignature,
        },
      });
      dispatchExitToMt5(sig, pair, timeframe, signalEngineMode, 'TP2');
      return;
    }

    if (hitStop) {
      const isBeStop =
        (sig.engineMode === 'ambi' ||
          sig.engineMode === 'amb_zona' ||
          (sig.engineMode === 'ark' && pair === 'XAUUSD')) &&
        (sig.trailStage ?? 0) >= 1;
      const inProfit = isBuy ? activeSl > sig.entry : activeSl < sig.entry;
      const lockedPnl = roundForPair(isBuy ? activeSl - sig.entry : sig.entry - activeSl, activeSpec);
      const isWinStop = isBeStop ? lockedPnl >= 0 : inProfit;
      const reasonTag = isBeStop
        ? '🔒 BREAKEVEN EXIT'
        : inProfit
        ? sig.trailLabel || 'Smart Trail Profit'
        : 'SL';
      persistLockedOutcomes({
        [dedupeKey]: {
          outcome: isWinStop ? 'WIN_TP1' : 'LOSS',
          exitReasonType: isBeStop ? 'BE_EXIT' : inProfit ? 'TP1' : 'SL',
          exitPrice: activeSl,
          exitTime: Date.now(),
          pnlPoints: lockedPnl,
          outcomeReason: isBeStop
            ? `${reasonTag} (${formatPairMove(lockedPnl, activeSpec)}) @ ${activeSl.toFixed(
                activeSpec.decimals
              )}`
            : inProfit
            ? `${reasonTag} hit & locked in profit at ${activeSl.toFixed(activeSpec.decimals)} (${formatPairMove(
                lockedPnl,
                activeSpec
              )}).`
            : `SL hit & locked instantly at ${activeSl.toFixed(activeSpec.decimals)} (${formatPairMove(
                lockedPnl,
                activeSpec
              )}).`,
          trailingSl: activeSl,
          trailStage: sig.trailStage,
          trailLabel: sig.trailLabel,
          cfgSig: activeConfigSignature,
        },
      });
      dispatchExitToMt5(
        sig,
        pair,
        timeframe,
        signalEngineMode,
        isBeStop ? 'BE_EXIT' : inProfit ? 'TRAIL_PROFIT' : 'SL'
      );
      return;
    }

    if (
      sig.trailingSl !== undefined &&
      (sig.trailStage ?? 0) > 0 &&
      (isBuy ? sig.trailingSl > sig.stopLoss : sig.trailingSl < sig.stopLoss)
    ) {
      dispatchTrailToMt5(
        sig,
        pair,
        timeframe,
        signalEngineMode,
        sig.trailingSl,
        sig.trailStage ?? 1,
        sig.trailLabel || 'Smart Trail'
      );
    }
  }, [
    activeRunningSignal,
    livePrice,
    pair,
    timeframe,
    signalEngineMode,
    activeSpec,
    persistLockedOutcomes,
    dispatchExitToMt5,
    dispatchTrailToMt5,
    activeConfigSignature,
  ]);

  const dailyAutoStats = useMemo(
    () => summarizeBacktestStats(combinedTodaySignals, candles, activeSpec),
    [combinedTodaySignals, candles, activeSpec]
  );

  const slDiagnostics = useMemo(
    () =>
      candles.length >= 30
        ? diagnoseSlSettingsTrap({
            pair,
            timeframe,
            signalEngineMode,
            coreConfig,
            ambZonaConfig,
            manualRisk,
            emaExitMinBars,
            candles,
            core: coreSeries,
            recentSignals: signals,
          })
        : [],
    [
      pair,
      timeframe,
      signalEngineMode,
      coreConfig,
      ambZonaConfig,
      manualRisk,
      emaExitMinBars,
      candles,
      coreSeries,
      signals,
    ]
  );

  const handleApplySlFix = useCallback(
    (action: NonNullable<SlSettingDiagnostic['fixAction']>) => {
      if (authRoleRef.current !== 'admin') return;
      if (action === 'use_atr_sl') {
        setManualRisk({ ...manualRisk, enabled: false });
      } else if (action === 'raise_adx') {
        setCoreConfig((prev) => ({ ...prev, adxMinThreshold: Math.max(18, prev.adxMinThreshold) }));
      } else if (action === 'ema_exit_5b') {
        setEmaExitMinBars(5);
      } else if (action === 'amb_strict_retest') {
        setAmbZonaConfig((prev) => ({
          ...prev,
          sigMode: prev.sigMode === 'EASY' ? 'NORMAL' : prev.sigMode,
        }));
      }
    },
    [manualRisk, setManualRisk]
  );

  const effectiveLiveEvaluation = liveEvaluation;

  const toMainPopupItem = useCallback(
    (
      sig: TradeSignal,
      p: PairSymbol,
      tf: Timeframe,
      isNew: boolean,
      modeOverride?: SignalEngineMode
    ): UnifiedSignalPopupItem => {
      const effMode = modeOverride ?? signalEngineMode;
      return {
        popupKey: `main:${effMode}:${p}:${tf}:${sig.id}`,
        source: 'main',
        pair: p,
        id: sig.id,
        timeframe: tf,
        side: sig.side,
        setupBadge:
          effMode === 'ambi'
            ? 'AMB'
            : effMode === 'amb_zona'
            ? 'AMB-2.0'
            : sig.luxConfirmed
            ? 'Ark Algo + Core Confluence'
            : 'Core Confluence',
        candlePattern: sig.candlePattern
          ? {
              name: sig.candlePattern.name,
              shortLabel: sig.candlePattern.shortLabel,
              category: sig.candlePattern.category,
            }
          : null,
        entry: sig.entry,
        stopLoss: sig.stopLoss,
        tp1: sig.tp1,
        tp2: sig.tp2,
        tp3: sig.tp3,
        pnlPoints: sig.pnlPoints,
        outcome: sig.outcome,
        confidenceLabel: `${sig.confluenceScore}/${sig.maxScore} Aligned`,
        entryReason: sig.entryReason,
        time: normalizeTimestampMs(sig.detectedAt ?? sig.time),
        isNew,
        analysis: sig.analysis,
      };
    },
    [signalEngineMode]
  );

  const upsertFloatingPopup = useCallback((item: UnifiedSignalPopupItem) => {
    // Strictly show ONLY 1 newest NEW signal popup at a time (never stack double popups)
    setFloatingPopups([item]);
  }, []);

  useEffect(() => {
    setFloatingPopups((prev) =>
      prev.filter((item) => item.timeframe === timeframe && (item.pair ?? 'XAUUSD') === pair)
    );
    setPopupEmptyNotice(null);
  }, [timeframe, pair]);

  useEffect(() => {
    setSelectedSignalId(null);
    setPopupSignal(null);
    setIsFreshPopupSignal(false);
    setDismissedPopupSignalId(null);
    setFloatingPopups([]);
    setPopupEmptyNotice(null);
  }, [signalEngineMode]);

  // Trigger ONLY genuinely NEW Main Indicator signals (no stale or double historical popups)
  useEffect(() => {
    if (!market || market.symbol !== pair || market.interval !== timeframe) {
      return;
    }
    if (todaySignals.length === 0) {
      setPopupSignal(null);
      setIsFreshPopupSignal(false);
      return;
    }
    const latest = todaySignals[todaySignals.length - 1];
    const tf = timeframe;
    const p = pair;
    const scope = `${signalEngineMode}:${p}:${tf}`;
    const popupKey = `main:${signalEngineMode}:${p}:${tf}:${latest.id}`;
    const prevKnownId = lastKnownMainByTfRef.current[scope];
    const barMs = TIMEFRAME_BAR_MS[tf];
    const sigTimeMs = normalizeTimestampMs(latest.detectedAt ?? latest.time);
    const maxNewPopupAgeMs =
      prevKnownId === undefined
        ? Math.min(Math.max(barMs * 0.5, 120_000), 300_000)
        : Math.min(Math.max(barMs, 180_000), 600_000);
    const isFreshNewTrigger =
      latest.index >= Math.max(0, candles.length - 2) &&
      getIstDayKey(sigTimeMs) === currentIstDayKey &&
      Date.now() - sigTimeMs <= maxNewPopupAgeMs;

    const isActiveEngineEnabled = engineEnabled[signalEngineMode];
    if (prevKnownId === undefined) {
      lastKnownMainByTfRef.current[scope] = latest.id;
      lastKnownSignalIdRef.current = latest.id;
      if (isActiveEngineEnabled && activeRunningSignal && dismissedPopupSignalId !== activeRunningSignal.id) {
        setPopupSignal(activeRunningSignal);
        setIsFreshPopupSignal(isFreshNewTrigger);
      } else {
        setPopupSignal(null);
        setIsFreshPopupSignal(false);
      }
      if (
        isActiveEngineEnabled &&
        isFreshNewTrigger &&
        !dismissedFloatingKeysRef.current.has(popupKey) &&
        !poppedLiveKeysRef.current.has(popupKey)
      ) {
        poppedLiveKeysRef.current.add(popupKey);
        if (soundEnabled) playAlertTone(latest.side);
        upsertFloatingPopup(toMainPopupItem(latest, p, tf, true));
      }
      return;
    }

    if (prevKnownId !== latest.id) {
      lastKnownMainByTfRef.current[scope] = latest.id;
      lastKnownSignalIdRef.current = latest.id;
      if (isActiveEngineEnabled && isFreshNewTrigger) {
        dismissedFloatingKeysRef.current.delete(popupKey);
        poppedLiveKeysRef.current.add(popupKey);
        setDismissedPopupSignalId(null);
        setPopupSignal(latest);
        setIsFreshPopupSignal(true);
        upsertFloatingPopup(toMainPopupItem(latest, p, tf, true));
        if (soundEnabled) {
          playAlertTone(latest.side);
        }
        dispatchFreshSignalToMt5(latest, p, tf, signalEngineMode);
      }
    } else {
      if (activeRunningSignal && dismissedPopupSignalId !== activeRunningSignal.id) {
        setPopupSignal((curr) =>
          curr && curr.id === activeRunningSignal.id
            ? activeRunningSignal
            : curr ?? activeRunningSignal
        );
      } else if (!activeRunningSignal) {
        setPopupSignal(null);
      }
      setFloatingPopups((prev) =>
        prev.map((item) =>
          item.source === 'main' && item.id === latest.id && (item.pair ?? 'XAUUSD') === p
            ? toMainPopupItem(latest, p, tf, true)
            : item
        )
      );
    }
  }, [
    market,
    pair,
    timeframe,
    candles.length,
    todaySignals,
    currentIstDayKey,
    activeRunningSignal,
    dismissedPopupSignalId,
    soundEnabled,
    signalEngineMode,
    toMainPopupItem,
    upsertFloatingPopup,
    dispatchFreshSignalToMt5,
    engineEnabled,
  ]);

  useEffect(() => {
    const nowMs = Date.now();
    const currentIstDayKey = getIstDayKey(nowMs);
    for (const feed of bgStreamFeeds) {
      if (feed.tf === timeframe || feed.bars.length < 40 || feed.signals.length === 0) continue;

      // Sync MT5 CLOSE & Trailing SL/BE for any background trade that was already opened
      if (engineEnabled[feed.mode]) {
        for (const sig of feed.signals) {
          const dedupeKey = `${feed.mode}:${pair}:${feed.tf}:${sig.id}`;
          if (!mt5OpenedSignalsRef.current.has(dedupeKey)) continue;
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
            dispatchExitToMt5(sig, pair, feed.tf, feed.mode, exitReason);
          } else if (
            sig.trailingSl !== undefined &&
            (sig.trailStage ?? 0) >= 1 &&
            (sig.side === 'BUY'
              ? sig.trailingSl > sig.stopLoss
              : sig.trailingSl < sig.stopLoss)
          ) {
            dispatchTrailToMt5(
              sig,
              pair,
              feed.tf,
              feed.mode,
              sig.trailingSl,
              sig.trailStage ?? 1,
              sig.trailLabel || 'BE Trail ON'
            );
          }
        }
      }

      const scope = `${feed.mode}:${pair}:${feed.tf}`;
      const latest = feed.signals[feed.signals.length - 1];
      const prevId = bgSeenIdsRef.current[scope];
      if (prevId === undefined) {
        bgSeenIdsRef.current[scope] = latest.id;
        continue;
      }
      if (prevId === latest.id) continue;

      const sigOpenMs = normalizeTimestampMs(latest.time);
      const barMs = TIMEFRAME_BAR_MS[feed.tf];
      const sigCloseMs = sigOpenMs + barMs;
      // Wait until bar close before marking seen, so mid-bar forming signals are never skipped at close
      if (nowMs - sigCloseMs < -10_000) continue;

      bgSeenIdsRef.current[scope] = latest.id;

      // OFF engines record silently only — zero popup, zero sound, zero MT5 dispatch
      if (!engineEnabled[feed.mode]) continue;

      // Check freshness relative to bar CLOSE time so 15m signals never expire right on bar close
      const isFresh =
        latest.index >= Math.max(0, feed.bars.length - 2) &&
        getIstDayKey(sigCloseMs) === currentIstDayKey &&
        nowMs - sigCloseMs <= Math.min(Math.max(barMs, 180_000), 300_000);
      if (!isFresh) continue;

      const popupKey = `main:${feed.mode}:${pair}:${feed.tf}:${latest.id}`;
      if (!poppedLiveKeysRef.current.has(popupKey)) {
        poppedLiveKeysRef.current.add(popupKey);
        if (soundEnabled) playAlertTone(latest.side);
        upsertFloatingPopup(toMainPopupItem(latest, pair, feed.tf, true, feed.mode));
      }
      dispatchFreshSignalToMt5(latest, pair, feed.tf, feed.mode);
    }
  }, [
    bgStreamFeeds,
    timeframe,
    pair,
    engineEnabled,
    soundEnabled,
    toMainPopupItem,
    upsertFloatingPopup,
    dispatchFreshSignalToMt5,
    dispatchExitToMt5,
    dispatchTrailToMt5,
  ]);

  const activeLuxCount = useMemo(() => countActiveLuxModules(luxConfig), [luxConfig]);
  const isArkAlgoOn = activeLuxCount > 0;
  const lastActiveLuxConfigRef = useRef<LuxAlgoConfig>(DEFAULT_LUX_ALGO_CONFIG);
  useEffect(() => {
    if (activeLuxCount > 0) {
      lastActiveLuxConfigRef.current = luxConfig;
    }
  }, [activeLuxCount, luxConfig]);

  const toggleArkAlgoMaster = useCallback(() => {
    if (authRoleRef.current !== 'admin') return;
    setLuxConfig((prev) => {
      if (countActiveLuxModules(prev) > 0) {
        lastActiveLuxConfigRef.current = prev;
        return LUX_PRESETS.all_off.config;
      }
      const restore = lastActiveLuxConfigRef.current;
      return countActiveLuxModules(restore) > 0 ? restore : DEFAULT_LUX_ALGO_CONFIG;
    });
  }, []);

  const ensureArkAlgoOn = useCallback(() => {
    if (authRoleRef.current !== 'admin') return;
    setLuxConfig((prev) => {
      if (countActiveLuxModules(prev) > 0) return prev;
      const restore = lastActiveLuxConfigRef.current;
      return countActiveLuxModules(restore) > 0 ? restore : DEFAULT_LUX_ALGO_CONFIG;
    });
  }, []);

  const showEngineToggleFeedback = useCallback(
    (target: SignalEngineMode | 'all', turnedOn: boolean, nextMap: Record<SignalEngineMode, boolean>) => {
      const formatted = formatEngineToggleFeedback(target, turnedOn, nextMap);
      engineToggleFeedbackSeqRef.current += 1;
      setEngineToggleFeedback({ id: engineToggleFeedbackSeqRef.current, ...formatted });
      if (engineToggleFeedbackTimerRef.current !== null) {
        window.clearTimeout(engineToggleFeedbackTimerRef.current);
      }
      engineToggleFeedbackTimerRef.current = window.setTimeout(() => {
        setEngineToggleFeedback(null);
        engineToggleFeedbackTimerRef.current = null;
      }, 1800);
    },
    []
  );

  const handleToggleEngineEnabled = useCallback(
    (mode: SignalEngineMode) => {
      // 1) Update ref & switch UI synchronously (OUTSIDE startTransition) so visual state paints in <8ms at 120Hz
      const { next, turnedOn } = toggleSingleEngine(engineEnabledRef.current, mode);
      engineEnabledRef.current = next;
      setEngineEnabled(next);
      showEngineToggleFeedback(mode, turnedOn, next);

      // 2) Defer heavy chart-focus & LuxAlgo restoration until after paint so single taps never feel stuck
      if (engineFocusTimerRef.current !== null) {
        window.clearTimeout(engineFocusTimerRef.current);
        engineFocusTimerRef.current = null;
      }
      if (turnedOn) {
        engineFocusTimerRef.current = window.setTimeout(() => {
          engineFocusTimerRef.current = null;
          startTransition(() => {
            if (engineEnabledRef.current[mode]) {
              setSignalEngineMode(mode);
              if (mode === 'ark') ensureArkAlgoOn();
            }
          });
        }, 0);
      }
    },
    [ensureArkAlgoOn, showEngineToggleFeedback]
  );

  const handleToggleAllEngines = useCallback(() => {
    const { next, turnedOn } = toggleAllEngines(engineEnabledRef.current);
    engineEnabledRef.current = next;
    setEngineEnabled(next);
    showEngineToggleFeedback('all', turnedOn, next);

    if (engineFocusTimerRef.current !== null) {
      window.clearTimeout(engineFocusTimerRef.current);
      engineFocusTimerRef.current = null;
    }
    if (turnedOn) {
      engineFocusTimerRef.current = window.setTimeout(() => {
        engineFocusTimerRef.current = null;
        startTransition(() => {
          if (engineEnabledRef.current.ark) ensureArkAlgoOn();
        });
      }, 0);
    }
  }, [ensureArkAlgoOn, showEngineToggleFeedback]);

  const engineStatusSummary = useMemo(
    () => getEngineStatusSummary(engineEnabled),
    [engineEnabled]
  );

  // Build normalized snapshot of all user toggles & preferences
  const currentCloudPrefs = useMemo<CloudUserPreferences>(
    () => ({
      loginId: authLoginId ?? undefined,
      pair,
      timeframe,
      forexSubGroup,
      signalEngineMode,
      arkAlgoOn: isArkAlgoOn,
      soundEnabled,
      skinId,
      fontId,
      lotSize,
      cleanPriceMode,
      lowerMode,
    }),
    [
      authLoginId,
      pair,
      timeframe,
      forexSubGroup,
      signalEngineMode,
      isArkAlgoOn,
      soundEnabled,
      skinId,
      fontId,
      lotSize,
      cleanPriceMode,
      lowerMode,
    ]
  );

  // Keep a latest ref so Firebase hydration / connect can read current state without re-subscribing
  const currentCloudPrefsRef = useRef<CloudUserPreferences>(currentCloudPrefs);
  currentCloudPrefsRef.current = currentCloudPrefs;
  const priceAlertsRef = useRef<PriceAlert[]>(priceAlerts);
  priceAlertsRef.current = priceAlerts;

  const serverConfigReadyRef = useRef<boolean>(false);
  const lastServerConfigPushRef = useRef<string>('');
  const latestTerminalConfigRef = useRef({
    signalEngineMode,
    engineEnabled,
    emaExitMinBars,
    manualRisk,
    ambZonaConfig,
    ambZonaConfigVersion: AMB_ZONA_CONFIG_VERSION,
    ambiConfig,
    ambiConfigVersion: AMBI_CONFIG_VERSION,
    coreConfig,
    luxConfig,
  });
  latestTerminalConfigRef.current = {
    signalEngineMode,
    engineEnabled,
    emaExitMinBars,
    manualRisk,
    ambZonaConfig,
    ambZonaConfigVersion: AMB_ZONA_CONFIG_VERSION,
    ambiConfig,
    ambiConfigVersion: AMBI_CONFIG_VERSION,
    coreConfig,
    luxConfig,
  };

  // Pull shared server config & locked outcomes on login (and keep viewers synced every 10s)
  useEffect(() => {
    if (!authToken) {
      serverConfigReadyRef.current = false;
      return;
    }
    let cancelled = false;
    const applySharedConfig = (
      cfg: {
        signalEngineMode?: SignalEngineMode;
        engineEnabled?: { ark: boolean; amb_zona: boolean; ambi: boolean };
        emaExitMinBars?: 0 | 3 | 5;
        manualRisk?: ManualRiskConfig;
        ambZonaConfig?: M1AmbZonaConfig;
        ambZonaConfigVersion?: number;
        ambiConfig?: AmbiConfig;
        ambiConfigVersion?: number;
        coreConfig?: CoreIndicatorConfig;
        luxConfig?: LuxAlgoConfig;
      },
      includeEngineMode: boolean
    ) => {
      if (
        includeEngineMode &&
        !viewerManuallySelectedEngineRef.current &&
        (cfg.signalEngineMode === 'ark' ||
          cfg.signalEngineMode === 'amb_zona' ||
          cfg.signalEngineMode === 'ambi')
      ) {
        setSignalEngineMode((prev) => (prev === cfg.signalEngineMode ? prev : cfg.signalEngineMode!));
      }
      if (cfg.engineEnabled && typeof cfg.engineEnabled === 'object') {
        const nextEn = {
          ark: Boolean(cfg.engineEnabled.ark),
          amb_zona: Boolean(cfg.engineEnabled.amb_zona),
          ambi: Boolean(cfg.engineEnabled.ambi),
        };
        engineEnabledRef.current = nextEn;
        setEngineEnabled((prev) =>
          prev.ark === nextEn.ark &&
          prev.amb_zona === nextEn.amb_zona &&
          prev.ambi === nextEn.ambi
            ? prev
            : nextEn
        );
      }
      if (cfg.emaExitMinBars !== undefined) {
        const nextBars = sanitizeEmaExitBars(cfg.emaExitMinBars);
        setEmaExitMinBars((prev) => (prev === nextBars ? prev : nextBars));
      }
      if (cfg.manualRisk && typeof cfg.manualRisk === 'object') {
        const clean = sanitizeManualRiskConfig(cfg.manualRisk);
        setManualRiskState((prev) =>
          JSON.stringify(prev) === JSON.stringify(clean) ? prev : clean
        );
      }
      if (
        cfg.ambZonaConfig &&
        typeof cfg.ambZonaConfig === 'object' &&
        cfg.ambZonaConfigVersion === AMB_ZONA_CONFIG_VERSION
      ) {
        setAmbZonaConfig((prev) => {
          const merged = { ...prev, ...cfg.ambZonaConfig };
          return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
        });
      }
      if (
        cfg.ambiConfig &&
        typeof cfg.ambiConfig === 'object' &&
        cfg.ambiConfigVersion === AMBI_CONFIG_VERSION
      ) {
        setAmbiConfig((prev) => {
          const merged = { ...prev, ...cfg.ambiConfig };
          return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
        });
      }
      if (cfg.coreConfig && typeof cfg.coreConfig === 'object') {
        setCoreConfig((prev) => {
          const merged = { ...prev, ...cfg.coreConfig };
          return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
        });
      }
      if (cfg.luxConfig && typeof cfg.luxConfig === 'object') {
        setLuxConfig((prev) => {
          const merged = { ...prev, ...cfg.luxConfig };
          return JSON.stringify(prev) === JSON.stringify(merged) ? prev : merged;
        });
      }
    };

    const syncFromServer = async (isInitial: boolean) => {
      try {
        const [cfgRes, outRes, printedRes] = await Promise.all([
          fetch('/api/terminal/config', { headers: { Authorization: `Bearer ${authToken}` } }),
          fetch('/api/terminal/outcomes', { headers: { Authorization: `Bearer ${authToken}` } }),
          fetch('/api/terminal/printed-signals', { headers: { Authorization: `Bearer ${authToken}` } }),
        ]);
        if (cancelled) return;
        if (cfgRes.ok) {
          const cfgData = (await cfgRes.json()) as {
            ok?: boolean;
            config?: {
              signalEngineMode?: SignalEngineMode;
              emaExitMinBars?: 0 | 3 | 5;
              manualRisk?: ManualRiskConfig;
              ambZonaConfig?: M1AmbZonaConfig;
              ambiConfig?: AmbiConfig;
              coreConfig?: CoreIndicatorConfig;
              luxConfig?: LuxAlgoConfig;
              updatedAt?: number;
            } | null;
          };
          const serverCfg = cfgData.config;
          const serverUpdatedAt = Number(serverCfg?.updatedAt ?? 0);
          const localUpdatedAt = localConfigUpdatedAtRef.current;
          const shouldPushLocalToServer =
            isInitial &&
            authRoleRef.current === 'admin' &&
            (!serverCfg || localUpdatedAt > serverUpdatedAt);

          if (serverCfg && !shouldPushLocalToServer) {
            if (isViewer || serverUpdatedAt > localUpdatedAt) {
              if (serverUpdatedAt > 0) {
                localConfigUpdatedAtRef.current = serverUpdatedAt;
                try {
                  localStorage.setItem(STORAGE_LOCAL_CONFIG_UPDATED_KEY, String(serverUpdatedAt));
                } catch {
                  // ignore storage errors
                }
              }
              applySharedConfig(serverCfg, isInitial);
            }
          } else if (shouldPushLocalToServer) {
            const stampedAt = Math.max(Date.now(), localUpdatedAt);
            localConfigUpdatedAtRef.current = stampedAt;
            try {
              localStorage.setItem(STORAGE_LOCAL_CONFIG_UPDATED_KEY, String(stampedAt));
            } catch {
              // ignore storage errors
            }
            const seedCoreObj = latestTerminalConfigRef.current;
            const seedCorePayload = JSON.stringify(seedCoreObj);
            lastServerConfigPushRef.current = seedCorePayload;
            void fetch('/api/terminal/config', {
              method: 'POST',
              keepalive: true,
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authToken}`,
              },
              body: JSON.stringify({
                ...seedCoreObj,
                updatedAt: stampedAt,
                force: true,
              }),
            }).catch(() => {
              lastServerConfigPushRef.current = '';
            });
          }
          if (isInitial) {
            serverConfigReadyRef.current = true;
          }
        }
        if (outRes.ok) {
          const outData = (await outRes.json()) as {
            ok?: boolean;
            outcomes?: Record<string, LockedOutcomeRecord>;
          };
          const serverOutcomes = outData.outcomes ?? {};
          if (Object.keys(serverOutcomes).length > 0) {
            setLockedOutcomesMap((prev) => {
              let changed = false;
              const next = { ...prev };
              for (const [k, rec] of Object.entries(serverOutcomes)) {
                if (k.startsWith('ark:XAUUSD:') && rec.rulesVer !== ARK_GOLD_RULES_VER) continue;
                const existing = next[k];
                const sameConfig =
                  Boolean(existing) &&
                  Boolean(existing.cfgSig) &&
                  Boolean(rec.cfgSig) &&
                  existing.cfgSig === rec.cfgSig;
                if (sameConfig && existing.outcome === 'WIN_TP2') continue;
                if (
                  !existing ||
                  !sameConfig ||
                  existing.outcome !== rec.outcome ||
                  existing.exitPrice !== rec.exitPrice ||
                  (existing.exitReasonType !== rec.exitReasonType &&
                    rec.exitReasonType === 'BE_EXIT')
                ) {
                  next[k] = rec;
                  changed = true;
                }
              }
              return changed ? next : prev;
            });
          } else if (isInitial && authRoleRef.current === 'admin' && Object.keys(lockedOutcomesRef.current).length > 0) {
            void fetch('/api/terminal/outcomes', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authToken}`,
              },
              body: JSON.stringify({ outcomes: lockedOutcomesRef.current }),
            }).catch(() => {
              // ignore transient sync failure
            });
          }
        }
        if (printedRes.ok) {
          const pData = (await printedRes.json()) as {
            ok?: boolean;
            records?: PrintedSignalsLedger;
          };
          const serverRecords = pData.records ?? {};
          if (Object.keys(serverRecords).length > 0) {
            setPrintedSignalsMap((prev) => {
              let changed = false;
              const next: PrintedSignalsLedger = { ...prev };
              for (const [k, rec] of Object.entries(serverRecords)) {
                const merged = mergeIncomingIntoLedger(next[k], rec);
                if (merged) {
                  next[k] = merged;
                  changed = true;
                }
              }
              if (!changed) return prev;
              const pruned = prunePrintedSignalsLedger(next);
              try {
                localStorage.setItem(STORAGE_PRINTED_SIGNALS_KEY, JSON.stringify(pruned));
              } catch {
                // ignore storage errors
              }
              return pruned;
            });
          } else if (isInitial && authRoleRef.current === 'admin' && Object.keys(printedSignalsRef.current).length > 0) {
            void fetch('/api/terminal/printed-signals', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authToken}`,
              },
              body: JSON.stringify({ records: printedSignalsRef.current }),
            }).catch(() => {
              // ignore transient sync failure
            });
          }
        }
      } catch {
        if (isInitial) serverConfigReadyRef.current = true;
      }
    };

    void syncFromServer(true);
    const id = window.setInterval(() => {
      if (isViewer) void syncFromServer(false);
    }, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [authToken, isViewer]);

  // Push Admin's active engine/indicator/risk settings to server immediately so every refresh, Viewer, Report & 24/7 Server Auto-Engine match
  const pushTerminalConfigToServer = useCallback(
    (force = false) => {
      if (!authToken || authRoleRef.current !== 'admin') return;
      const corePayload = latestTerminalConfigRef.current;
      const serializedCore = JSON.stringify(corePayload);
      if (!force && serializedCore === lastServerConfigPushRef.current) return;
      const stampedAt = Math.max(Date.now(), localConfigUpdatedAtRef.current);
      localConfigUpdatedAtRef.current = stampedAt;
      try {
        localStorage.setItem(STORAGE_LOCAL_CONFIG_UPDATED_KEY, String(stampedAt));
      } catch {
        // ignore storage errors
      }
      lastServerConfigPushRef.current = serializedCore;
      void fetch('/api/terminal/config', {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ ...corePayload, updatedAt: stampedAt, force }),
      }).catch(() => {
        lastServerConfigPushRef.current = '';
      });
    },
    [authToken]
  );

  const flushTerminalConfigNow = useCallback(() => {
    pushTerminalConfigToServer(true);
    // Catch any onBlur NumericInput state commit scheduled on the exact same click
    window.requestAnimationFrame(() => {
      pushTerminalConfigToServer(true);
    });
  }, [pushTerminalConfigToServer]);

  useEffect(() => {
    if (!authToken || authRoleRef.current !== 'admin' || !serverConfigReadyRef.current) return;
    const timer = window.setTimeout(() => {
      pushTerminalConfigToServer(false);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [
    authToken,
    signalEngineMode,
    engineEnabled,
    emaExitMinBars,
    manualRisk,
    ambZonaConfig,
    ambiConfig,
    coreConfig,
    luxConfig,
    pushTerminalConfigToServer,
  ]);

  // Flush any pending unsaved manual edits before tab close or instant refresh
  useEffect(() => {
    if (!authToken) return;
    const flushBeforeUnload = () => {
      if (authRoleRef.current !== 'admin' || !serverConfigReadyRef.current) return;
      pushTerminalConfigToServer(false);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushBeforeUnload();
    };
    window.addEventListener('pagehide', flushBeforeUnload);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushBeforeUnload);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authToken, pushTerminalConfigToServer]);

  // Save per-Login-ID local snapshot immediately whenever any toggle/setting changes (admin only)
  useEffect(() => {
    if (!authLoginId || authRoleRef.current !== 'admin') return;
    if (skipNextLoginSnapshotRef.current) {
      skipNextLoginSnapshotRef.current = false;
      return;
    }
    try {
      const snapshot: LocalUserSnapshot = {
        ...currentCloudPrefs,
        luxConfig,
        coreConfig,
        ambZonaConfig,
        ambZonaConfigVersion: AMB_ZONA_CONFIG_VERSION,
        ambiConfig,
        ambiConfigVersion: AMBI_CONFIG_VERSION,
        manualRisk,
        priceAlerts,
        emaExitMinBars,
      };
      localStorage.setItem(userPrefsKey(authLoginId), JSON.stringify(snapshot));
    } catch {
      // ignore storage quota errors
    }
  }, [
    authLoginId,
    currentCloudPrefs,
    luxConfig,
    coreConfig,
    ambZonaConfig,
    ambiConfig,
    manualRisk,
    priceAlerts,
    emaExitMinBars,
  ]);

  const applyCloudPrefs = useCallback(
    (prefs: Partial<CloudUserPreferences>) => {
      if (prefs.pair && prefs.pair in PAIR_SPECS) setPair(prefs.pair);
      if (prefs.forexSubGroup && VALID_SUBGROUPS_LIST.includes(prefs.forexSubGroup)) {
        setForexSubGroup(prefs.forexSubGroup);
      }
      if (
        authRoleRef.current !== 'viewer' &&
        !viewerManuallySelectedEngineRef.current &&
        (prefs.signalEngineMode === 'ark' ||
          prefs.signalEngineMode === 'amb_zona' ||
          prefs.signalEngineMode === 'ambi')
      ) {
        setSignalEngineMode(prefs.signalEngineMode);
      }
      if (typeof prefs.arkAlgoOn === 'boolean') {
        setLuxConfig((prev) => {
          const currentlyOn = countActiveLuxModules(prev) > 0;
          if (prefs.arkAlgoOn === currentlyOn) return prev;
          if (!prefs.arkAlgoOn) {
            lastActiveLuxConfigRef.current = prev;
            return LUX_PRESETS.all_off.config;
          }
          const restore = lastActiveLuxConfigRef.current;
          return countActiveLuxModules(restore) > 0 ? restore : DEFAULT_LUX_ALGO_CONFIG;
        });
      }
      if (typeof prefs.soundEnabled === 'boolean') setSoundEnabled(prefs.soundEnabled);
      if (prefs.skinId && SKINS[prefs.skinId]) setSkinId(prefs.skinId);
      if (prefs.fontId && FONTS[prefs.fontId]) setFontId(prefs.fontId);
      if (typeof prefs.lotSize === 'number' && prefs.lotSize > 0) setLotSize(prefs.lotSize);
      if (typeof prefs.cleanPriceMode === 'boolean') setCleanPriceMode(prefs.cleanPriceMode);
      if (prefs.lowerMode && VALID_LOWER_MODES_LIST.includes(prefs.lowerMode)) {
        setLowerMode(prefs.lowerMode);
      }
    },
    [setLotSize]
  );

  // Subscribe to Firebase Auth & hydrate cloud state once per signed-in session
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user || !user.emailVerified) {
        hydratedCloudUidRef.current = null;
        cloudAlertIdsRef.current.clear();
        setCloudSyncState('idle');
        return;
      }
      if (hydratedCloudUidRef.current === user.uid) return;
      setCloudSyncState('syncing');
      setCloudErrorMsg(null);
      try {
        const [cloudPrefs, cloudAlerts] = await Promise.all([
          loadUserPreferencesFromCloud(user.uid),
          loadUserAlertsFromCloud(user.uid),
        ]);
        if (cloudPrefs) {
          applyCloudPrefs(cloudPrefs);
          const mergedForRef: CloudUserPreferences = {
            ...currentCloudPrefsRef.current,
            ...cloudPrefs,
          };
          lastSavedPrefJsonRef.current = JSON.stringify({
            pair: mergedForRef.pair,
            timeframe: mergedForRef.timeframe,
            forexSubGroup: mergedForRef.forexSubGroup,
            signalEngineMode: mergedForRef.signalEngineMode,
            arkAlgoOn: mergedForRef.arkAlgoOn,
            soundEnabled: mergedForRef.soundEnabled,
            skinId: mergedForRef.skinId,
            fontId: mergedForRef.fontId,
            lotSize: mergedForRef.lotSize,
            cleanPriceMode: mergedForRef.cleanPriceMode,
            lowerMode: mergedForRef.lowerMode,
            loginId: mergedForRef.loginId ?? '',
          });
        } else {
          // Seed cloud document with current local settings on first link
          await saveUserPreferencesToCloud(user.uid, currentCloudPrefsRef.current);
          lastSavedPrefJsonRef.current = JSON.stringify({
            ...currentCloudPrefsRef.current,
            loginId: currentCloudPrefsRef.current.loginId ?? '',
          });
        }

        const nextKnownIds = new Set<string>();
        if (cloudAlerts.length > 0) {
          cloudAlerts.forEach((a) => nextKnownIds.add(a.id));
          setPriceAlerts(cloudAlerts);
        } else if (priceAlertsRef.current.length > 0) {
          await Promise.all(
            priceAlertsRef.current.slice(0, 25).map(async (alert) => {
              await syncAlertToCloud(user.uid, alert, true);
              nextKnownIds.add(alert.id);
            })
          );
        }
        cloudAlertIdsRef.current = nextKnownIds;
        hydratedCloudUidRef.current = user.uid;
        setCloudLastSyncedAt(Date.now());
        setCloudSyncState('saved');
      } catch {
        setCloudSyncState('error');
        setCloudErrorMsg('Could not sync cloud settings. Local backup is still active.');
      }
    });
    return () => unsub();
  }, [applyCloudPrefs]);

  // Debounced cloud save (skips no-op writes to minimize Firestore writes)
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    if (hydratedCloudUidRef.current !== firebaseUser.uid) return;
    const serialized = JSON.stringify({
      pair: currentCloudPrefs.pair,
      timeframe: currentCloudPrefs.timeframe,
      forexSubGroup: currentCloudPrefs.forexSubGroup,
      signalEngineMode: currentCloudPrefs.signalEngineMode,
      arkAlgoOn: currentCloudPrefs.arkAlgoOn,
      soundEnabled: currentCloudPrefs.soundEnabled,
      skinId: currentCloudPrefs.skinId,
      fontId: currentCloudPrefs.fontId,
      lotSize: currentCloudPrefs.lotSize,
      cleanPriceMode: currentCloudPrefs.cleanPriceMode,
      lowerMode: currentCloudPrefs.lowerMode,
      loginId: currentCloudPrefs.loginId ?? '',
    });
    if (serialized === lastSavedPrefJsonRef.current) return;

    const timer = window.setTimeout(async () => {
      setCloudSyncState('syncing');
      try {
        await saveUserPreferencesToCloud(firebaseUser.uid, currentCloudPrefs);
        lastSavedPrefJsonRef.current = serialized;
        setCloudLastSyncedAt(Date.now());
        setCloudErrorMsg(null);
        setCloudSyncState('saved');
      } catch {
        setCloudSyncState('error');
        setCloudErrorMsg('Cloud save failed. Will retry on next change.');
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [firebaseUser, currentCloudPrefs]);

  const handleConnectGoogleCloud = useCallback(async () => {
    setCloudErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const msg = err instanceof Error ? err.message : '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        msg.includes('popup-closed-by-user')
      ) {
        return;
      }

      if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        const host = window.location.hostname || 'this domain';
        setCloudErrorMsg(
          `Domain "${host}" Firebase Authorized Domains mein add nahi hai. Firebase Console → Authentication → Settings → Authorized domains mein "${host}" add karein.`
        );
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setCloudErrorMsg(
          'Browser ne Google sign-in popup block kar diya. Site Settings mein Pop-ups allow karke dobara try karein.'
        );
      } else if (code === 'auth/operation-not-allowed') {
        setCloudErrorMsg('Firebase Console mein Google Sign-In provider enable nahi hai.');
      } else if (code === 'auth/network-request-failed') {
        setCloudErrorMsg('Network error ki wajah se Google sign-in fail hua. Internet check karein.');
      } else {
        setCloudErrorMsg(
          code
            ? `Google sign-in fail hua (${code}). Dobara try karein.`
            : 'Google sign-in popup was blocked or cancelled.'
        );
      }
      setCloudSyncState('error');
    }
  }, []);

  const handleDisconnectGoogleCloud = useCallback(async () => {
    setCloudErrorMsg(null);
    try {
      await signOut(auth);
      hydratedCloudUidRef.current = null;
      lastSavedPrefJsonRef.current = '';
      cloudAlertIdsRef.current.clear();
      setCloudSyncState('idle');
    } catch {
      setCloudErrorMsg('Could not unlink Google account.');
    }
  }, []);

  const handleForceCloudSyncNow = useCallback(async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    setCloudSyncState('syncing');
    setCloudErrorMsg(null);
    try {
      await saveUserPreferencesToCloud(firebaseUser.uid, currentCloudPrefsRef.current);
      lastSavedPrefJsonRef.current = JSON.stringify({
        pair: currentCloudPrefsRef.current.pair,
        timeframe: currentCloudPrefsRef.current.timeframe,
        forexSubGroup: currentCloudPrefsRef.current.forexSubGroup,
        signalEngineMode: currentCloudPrefsRef.current.signalEngineMode,
        arkAlgoOn: currentCloudPrefsRef.current.arkAlgoOn,
        soundEnabled: currentCloudPrefsRef.current.soundEnabled,
        skinId: currentCloudPrefsRef.current.skinId,
        fontId: currentCloudPrefsRef.current.fontId,
        lotSize: currentCloudPrefsRef.current.lotSize,
        cleanPriceMode: currentCloudPrefsRef.current.cleanPriceMode,
        lowerMode: currentCloudPrefsRef.current.lowerMode,
        loginId: currentCloudPrefsRef.current.loginId ?? '',
      });
      setCloudLastSyncedAt(Date.now());
      setCloudSyncState('saved');
    } catch {
      setCloudSyncState('error');
      setCloudErrorMsg('Cloud sync failed. Please try again.');
    }
  }, [firebaseUser]);

  const activeAlertCount = useMemo(
    () => priceAlerts.filter((a) => a.active && (a.pair ?? 'XAUUSD') === pair).length,
    [priceAlerts, pair]
  );
  const latestSignal = todaySignals.length > 0 ? todaySignals[todaySignals.length - 1] : null;

  const handleSelectSignalById = useCallback((sig: TradeSignal) => {
    setSelectedSignalId(sig.id);
  }, []);

  const handleSelectAndScrollToChart = useCallback((sig: TradeSignal) => {
    setSelectedSignalId(sig.id);
    setActiveTab('terminal');
    chartSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleOpenWeeklyMonthly = useCallback(() => {
    setWeeklyMonthlyOpen(true);
  }, []);

  const handleNoopLotSize = useCallback(() => {}, []);

  const handleOpenAlertsSafe = useCallback(() => {
    if (!isViewer) setAlertsDrawerOpen(true);
  }, [isViewer]);

  const handleToggleFeaturesMenu = useCallback(() => {
    setFeaturesMenuOpen((o) => !o);
  }, []);

  const handleCloseFeaturesMenu = useCallback(() => {
    setFeaturesMenuOpen(false);
  }, []);

  const handleOpenEngineSettings = useCallback((mode: SignalEngineMode) => {
    setFeaturesMenuOpen(false);
    if (mode === 'ark') {
      setLuxDrawerOpen(true);
    } else if (mode === 'amb_zona') {
      setAmbDrawerOpen(true);
    } else {
      setAmbiDrawerOpen(true);
    }
  }, []);

  const handleOpenMt5FromMenu = useCallback(() => {
    setFeaturesMenuOpen(false);
    setMt5ModalOpen(true);
  }, []);

  const handleOpenCloudFromMenu = useCallback(() => {
    setFeaturesMenuOpen(false);
    setCloudModalOpen(true);
  }, []);

  const handleOpenThemesFromMenu = useCallback(() => {
    setFeaturesMenuOpen(false);
    setThemesModalOpen(true);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((s) => !s);
  }, []);

  const handleOpenActiveSessionsFromMenu = useCallback(() => {
    setFeaturesMenuOpen(false);
    setActiveSessionsOpen(true);
    void sendPresenceHeartbeat();
  }, [sendPresenceHeartbeat]);

  const handleLogoutFromMenu = useCallback(() => {
    void handleLogout();
  }, [handleLogout]);

  const handleFocusFromPopup = useCallback((sig: TradeSignal) => {
    handleSelectAndScrollToChart(sig);
  }, [handleSelectAndScrollToChart]);

  const handleDismissPopup = () => {
    if (popupSignal) {
      setDismissedPopupSignalId(popupSignal.id);
    }
    setPopupSignal(null);
    setIsFreshPopupSignal(false);
  };

  const handleDismissFloatingPopup = useCallback((popupKey: string) => {
    dismissedFloatingKeysRef.current.add(popupKey);
    setFloatingPopups((prev) => prev.filter((item) => item.popupKey !== popupKey));
  }, []);

  const handleFocusFloatingPopup = useCallback(
    (item: UnifiedSignalPopupItem) => {
      setSelectedSignalId(item.id);
      setActiveTab('terminal');
      chartSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    []
  );

  const priceUp = (summary?.change ?? 0) >= 0;

  const navItems: { id: WorkspaceTab; label: string }[] = isViewer
    ? [{ id: 'terminal', label: 'Terminal' }]
    : [
        { id: 'terminal', label: 'Terminal' },
        { id: 'indicators', label: 'Settings' },
      ];

  if (!authToken) {
    if (authChecking) {
      return (
        <div className="min-h-[100dvh] w-full funky-surface-grid text-[var(--skin-text)] flex flex-col items-center justify-center gap-4 p-6">
          <ArkAlgoLogo size="lg" showSublabel />
          <p className="text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--skin-muted)]">
            Restoring session...
          </p>
        </div>
      );
    }
    return <LoginScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-[100dvh] flex flex-col funky-surface-grid text-[var(--skin-text)]">
      {/* Clean Responsive Header — Zero Overlap on Mobile, 3-Zone on Desktop */}
      <header className="sticky top-0 z-30 safe-pt bg-[var(--skin-header)] border-b-2 border-[var(--skin-border)]">
        {/* Primary Header Row: Brand Left | Desktop Nav Center | CTA + 3-Dot Right */}
        <div className="safe-px density-pad flex items-center justify-between gap-2 sm:gap-3 px-2.5 sm:px-6 py-2.5">
          {/* Zone 1: Theme-Matched Ark Algo Brand Emblem & Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('terminal')}
            className="flex items-center shrink-0 cursor-pointer focus:outline-none"
            aria-label="Ark Algo Home"
          >
            <ArkAlgoLogo size="md" showSublabel sublabel={`Live ${activeSpec.label}`} />
          </button>

          {/* Zone 2 & 3: Compact Corner Nav (Terminal + Settings Icon) + 3-Dot Features Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!isViewer && (
              <nav aria-label="Primary Workspace Sections" className="flex items-center gap-1.5 sm:gap-2">
                {navItems.map((item) => {
                  const active = activeTab === item.id;
                  if (item.id === 'indicators') {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.id);
                          window.scrollTo({ top: 0, behavior: 'auto' });
                        }}
                        aria-label="Settings"
                        title="Settings"
                        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-[3px] flex items-center justify-center shrink-0 cursor-pointer ${
                          active ? 'funky-btn-crimson' : 'funky-btn-secondary'
                        }`}
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                    );
                  }
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-[3px] text-[10.5px] sm:text-xs font-display font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? 'funky-btn-crimson' : 'funky-btn-secondary'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            )}
            {isViewer && (
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  title={`EA Online: ${watchEaSummary?.onlineEa ?? 0} · Running: ${
                    watchEaSummary?.runningEa ?? 0
                  }/${watchEaSummary?.totalEa ?? 0}`}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border-2 border-[var(--skin-border)] bg-[var(--skin-inset)] font-mono text-[10px] font-extrabold tabular-nums whitespace-nowrap"
                >
                  <span className="relative inline-flex items-center">
                    <Bot
                      className="w-3.5 h-3.5"
                      style={{
                        color:
                          (watchEaSummary?.onlineEa ?? 0) > 0
                            ? 'var(--skin-bull)'
                            : 'var(--skin-muted)',
                      }}
                    />
                    <span
                      className={`absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full ${
                        (watchEaSummary?.onlineEa ?? 0) > 0
                          ? 'bg-[var(--skin-bull)] animate-pulse'
                          : 'bg-[var(--skin-bear)]'
                      }`}
                    />
                  </span>
                  <span
                    style={{
                      color:
                        (watchEaSummary?.onlineEa ?? 0) > 0
                          ? 'var(--skin-bull)'
                          : 'var(--skin-bear)',
                    }}
                  >
                    {watchEaSummary?.onlineEa ?? 0}
                  </span>
                  <span className="text-[var(--skin-muted)]">
                    /{watchEaSummary?.totalEa ?? 0}
                  </span>
                </span>
                <span className="px-2 py-1 rounded-[3px] border-2 border-[var(--skin-border)] bg-[var(--skin-inset)] font-mono text-[10px] font-extrabold uppercase tracking-wider text-[var(--skin-pop)] whitespace-nowrap">
                  Watch Only
                </span>
              </div>
            )}
            {/* 3-Dot Features Dropdown (Memoized for instant 120Hz open & toggles) */}
            <FeaturesMenu
              open={featuresMenuOpen}
              onToggleOpen={handleToggleFeaturesMenu}
              onClose={handleCloseFeaturesMenu}
              isViewer={isViewer}
              engineEnabled={engineEnabled}
              signalEngineMode={signalEngineMode}
              engineStatusSummary={engineStatusSummary}
              toggleFeedback={engineToggleFeedback}
              onToggleAllEngines={handleToggleAllEngines}
              onToggleEngineEnabled={handleToggleEngineEnabled}
              onOpenEngineSettings={handleOpenEngineSettings}
              mt5Enabled={Boolean(mt5Status?.config.enabled)}
              mt5OnlineCount={mt5Status?.onlineEaCount ?? (mt5Status?.heartbeat.connected ? 1 : 0)}
              mt5Ready={Boolean(mt5Status?.bridgeReady)}
              onOpenMt5={handleOpenMt5FromMenu}
              cloudSynced={Boolean(firebaseUser)}
              cloudSyncing={cloudSyncState === 'syncing'}
              onOpenCloud={handleOpenCloudFromMenu}
              skinId={skinId}
              fontId={fontId}
              onOpenThemes={handleOpenThemesFromMenu}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
              authLoginId={authLoginId}
              activeSessionsCount={activeSessionsCount}
              onOpenActiveSessions={handleOpenActiveSessionsFromMenu}
              onLogout={handleLogoutFromMenu}
            />
          </div>
        </div>

      </header>

      {(isViewer || activeTab !== 'indicators') && (
        <>
      {/* Live Time (IST/UTC), Price Alert / Signal Pop & Active Market Session */}
      <LiveSessionClock
        pair={pair}
        alertCount={activeAlertCount}
        signalPopupBadge={activeRunningSignal ? 'LIVE' : latestSignal ? '1' : null}
        signalPopupActive={floatingPopups.length > 0}
        onOpenAlerts={handleOpenAlertsSafe}
        onTriggerSignalPopup={() => {
          const tf = timeframeRef.current;
          const p = pairRef.current;
          const candidates: UnifiedSignalPopupItem[] = [];
          const targetMain = activeRunningSignal ?? latestSignal;
          if (targetMain) {
            candidates.push(toMainPopupItem(targetMain, p, tf, false));
          }

          if (candidates.length === 0) {
            setPopupEmptyNotice((prev) =>
              prev
                ? null
                : `No ${activeSpec.label} (${tf}) signal generated today yet — live scanner active (${effectiveLiveEvaluation.score}/${effectiveLiveEvaluation.maxScore} aligned).`
            );
            return;
          }

          setPopupEmptyNotice(null);
          const singleItem = candidates[0];
          const alreadyShowingSame =
            floatingPopups.length === 1 && floatingPopups[0].popupKey === singleItem.popupKey;

          if (alreadyShowingSame) {
            setFloatingPopups([]);
            return;
          }

          dismissedFloatingKeysRef.current.delete(singleItem.popupKey);
          setFloatingPopups([singleItem]);
          if (soundEnabled) {
            playAlertTone(singleItem.side);
          }
        }}
      />

      {/* Market Instrument Bar: Metals, Currencies, Oil & Gas & Crypto */}
      <div className="safe-px density-pad px-3 sm:px-6 py-2.5 border-b-2 border-dashed border-[var(--skin-divider-dashed)] bg-[var(--skin-canvas)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="px-3 py-1.5 text-xs font-display font-extrabold uppercase tracking-wide rounded-[2px] bg-[var(--skin-pop)] text-[var(--skin-pop-ink)] border-2 border-[var(--skin-border)] shadow-[1px_1px_0_var(--skin-border)] whitespace-nowrap shrink-0">
            Metals · Currencies · Oil &amp; Gas · Crypto ({PAIR_ORDER.length})
          </div>

          <div
            role="group"
            aria-label="Filter Metals, Currencies, Oil & Gas, and Crypto"
            className="flex items-center gap-1 overflow-x-auto max-w-full bg-[var(--skin-inset)] border border-[var(--skin-border)] rounded-[3px] p-0.5"
          >
            {(
              [
                { id: 'Metal', label: `Metals (${FOREX_METAL_ORDER.length})` },
                { id: 'Forex', label: `Currencies (${FOREX_CURRENCY_ORDER.length})` },
                { id: 'Energy', label: `Oil & Gas (${FOREX_ENERGY_ORDER.length})` },
                { id: 'Crypto', label: `Crypto (${CRYPTO_PAIR_ORDER.length})` },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => handleForexSubGroupChange(sub.id)}
                className={`px-2.5 py-1 text-[11px] font-display font-bold rounded-[2px] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  effectiveSubGroup === sub.id
                    ? 'bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))]'
                    : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>
        </div>

        {/* Single-Line Scrollable Pair Strip */}
        <div
          role="group"
          aria-label="Select Metal, Currency, Oil & Gas, or Crypto Instrument"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
        >
          {visiblePairs.map((sym) => {
            const spec = PAIR_SPECS[sym];
            const isSelected = pair === sym;
            return (
              <button
                key={sym}
                type="button"
                onClick={() => selectPair(sym)}
                title={`${spec.label} · ${spec.shortName}`}
                className={`px-2.5 py-1.5 rounded-[3px] border text-left transition-all whitespace-nowrap shrink-0 cursor-pointer flex items-baseline gap-1.5 ${
                  isSelected
                    ? 'border-[var(--skin-border)] bg-[var(--skin-pop)] text-[var(--skin-pop-ink)] shadow-[var(--skin-pop-shadow-sm)]'
                    : 'border-[var(--skin-border)]/45 bg-[var(--skin-panel)] text-[var(--skin-text)] hover:border-[var(--skin-border)]'
                }`}
              >
                <span className="font-display font-extrabold text-[11.5px] tracking-tight">
                  {spec.label}
                </span>
                <span
                  className={`text-[10px] font-sans ${
                    isSelected ? 'opacity-90 font-bold' : 'text-[var(--skin-muted)]'
                  }`}
                >
                  {spec.shortName}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Spot Quote, Timeframe & Quick Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3.5 px-4 sm:px-6 py-3 border-b-2 border-[var(--skin-border)] bg-[var(--skin-panel)]">
        {/* Left: Real-Time Streaming Spot Quote */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono tabular-nums">
          <div className="flex items-baseline gap-2.5">
            <span className="font-display font-extrabold text-sm uppercase tracking-wider text-[var(--skin-text)]">
              {activeSpec.label}
            </span>
            <span
              className={`text-xl font-extrabold transition-colors duration-200 ${
                tickFlash === 'up'
                  ? 'text-[var(--skin-bull)]'
                  : tickFlash === 'down'
                  ? 'text-[var(--skin-bear)]'
                  : 'text-[var(--skin-pop)]'
              }`}
            >
              {summary && market?.symbol === pair ? formatPairPrice(summary.price, activeSpec) : '—'}
            </span>
            {summary && market?.symbol === pair && (
              <span
                className={`text-xs font-bold ${
                  priceUp ? 'text-[var(--skin-bull)]' : 'text-[var(--skin-bear)]'
                }`}
              >
                {formatPairMove(summary.change, activeSpec)} ({priceUp ? '+' : ''}
                {summary.changePct.toFixed(2)}%)
              </span>
            )}
          </div>

          {summary && market?.symbol === pair && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--skin-muted)]">
              <span className="inline-flex items-center gap-1.5 font-sans font-bold">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{
                    backgroundColor: streamConnected ? 'var(--skin-bull)' : 'var(--skin-pop)',
                  }}
                />
                <span
                  style={{
                    color: streamConnected ? 'var(--skin-bull)' : 'var(--skin-pop)',
                  }}
                >
                  {streamConnected ? 'Live Stream' : 'Reconnecting'}
                </span>
              </span>
              {market?.source && (
                <span className="md:hidden inline-flex items-center px-1.5 py-0.5 rounded bg-[var(--skin-surface-alt)] border border-[var(--skin-border)] text-[10px] font-bold tracking-wide text-[var(--skin-text)]">
                  {market.source.includes('OANDA')
                    ? 'OANDA'
                    : market.source.includes('Swissquote')
                    ? 'SQ'
                    : market.source.includes('OKX') || market.source.includes('XAUT')
                    ? 'OKX'
                    : market.source.includes('Binance')
                    ? 'BIN'
                    : market.source.includes('Yahoo')
                    ? 'YF'
                    : 'LIVE'}
                </span>
              )}
              <span aria-hidden="true">·</span>
              <span>
                Bid{' '}
                <span className="text-[var(--skin-text)] font-bold">
                  {formatPairPrice(summary.bid, activeSpec)}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Ask{' '}
                <span className="text-[var(--skin-text)] font-bold">
                  {formatPairPrice(summary.ask, activeSpec)}
                </span>
              </span>
              <span className="hidden md:inline" aria-hidden="true">·</span>
              <span className="hidden md:inline font-sans text-[var(--skin-dim)]">
                {market?.source}
                {lastTickTime
                  ? ` · ${new Date(lastTickTime).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}`
                  : ''}
              </span>
            </div>
          )}
        </div>

        {/* Right: Quick Controls (Admin only) & Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          {!isViewer && (
            <>
          {/* EMA 9/21 Opposite Cross Exit Toggle (3B / 5B / OFF) */}
          <button
            type="button"
            onClick={cycleEmaExitMinBars}
            title="EMA 9/21 opposite cross exit minimum bars (3 / 5 / OFF)"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] border-2 border-[var(--skin-border)] text-xs font-display font-extrabold uppercase tracking-wide whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              emaExitMinBars > 0
                ? 'bg-[var(--skin-pop)] text-[var(--skin-pop-ink)]'
                : 'bg-[var(--skin-panel)] text-[var(--skin-text)] hover:bg-[var(--skin-elevated)]'
            }`}
          >
            <span>EMA EXIT</span>
            <span
              className={`px-1.5 py-0.2 rounded-[2px] font-mono text-[9.5px] font-extrabold ${
                emaExitMinBars > 0
                  ? 'bg-black/20 text-[var(--skin-pop-ink)]'
                  : 'bg-[var(--skin-inset)] text-[var(--skin-muted)]'
              }`}
            >
              {emaExitMinBars > 0 ? `${emaExitMinBars}B` : 'OFF'}
            </span>
          </button>

          {/* Direct Terminal Close All Open MT5 Trades (double-tap confirm) */}
          <button
            type="button"
            disabled={terminalClosingAll}
            onClick={() => void handleCloseAllFromTerminal()}
            title="Close all open Ark Algo MT5 trades (tap twice to confirm)"
            className="funky-btn-crimson inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] text-xs font-display font-extrabold uppercase tracking-wide whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            <Power className="w-3.5 h-3.5" />
            <span>
              {terminalClosingAll
                ? 'CLOSING...'
                : terminalConfirmCloseAll
                ? 'CONFIRM?'
                : 'CLOSE ALL'}
            </span>
            {typeof mt5Status?.heartbeat.openPositions === 'number' &&
              mt5Status.heartbeat.openPositions > 0 &&
              !terminalConfirmCloseAll && (
                <span className="px-1.5 py-0.2 rounded-[2px] bg-black/25 text-white font-mono text-[9.5px] font-extrabold">
                  {mt5Status.heartbeat.openPositions}
                </span>
              )}
          </button>
            </>
          )}

          <button
            type="button"
            onClick={() => fetchCandles(pair, timeframe, true)}
            title={`Refresh live ${activeSpec.label} candles`}
            className="funky-btn-secondary p-1.5 rounded-[3px] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[var(--skin-pop)]' : ''}`} />
          </button>

          {!isViewer && authToken && (
            <Mt5RobotQuickPopup
              authToken={authToken}
              status={mt5Status}
              onStatusChange={setMt5Status}
              onOpenFullManager={() => setMt5ModalOpen(true)}
            />
          )}
        </div>
      </div>
        </>
      )}

      {/* Inline Feedback Notice for Direct Terminal Close All */}
      {terminalCloseNotice && (
        <div
          className="px-4 sm:px-6 py-2 border-b-2 border-[var(--skin-border)] flex items-center justify-between gap-3 text-xs font-mono font-bold bg-[var(--skin-panel)]"
          style={{
            color:
              terminalCloseNotice.kind === 'ok' ? 'var(--skin-bull)' : 'var(--skin-bear)',
          }}
        >
          <span>{terminalCloseNotice.text}</span>
          <button
            type="button"
            onClick={() => setTerminalCloseNotice(null)}
            aria-label="Dismiss notice"
            className="p-0.5 text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Live Scanner Status Notice when Signal Popup clicked before first post-reset signal */}
      {popupEmptyNotice && (
        <div className="px-6 py-2 bg-[var(--skin-panel)] border-b-2 border-[var(--skin-border)] flex items-center justify-between gap-3 text-xs text-[var(--skin-text)]">
          <div className="flex items-center gap-2 font-mono font-bold">
            <BellRing className="w-3.5 h-3.5 text-[var(--skin-pop)] shrink-0" />
            <span>{popupEmptyNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setPopupEmptyNotice(null)}
            className="px-2 py-0.5 rounded-[2px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] font-mono text-[10px] font-extrabold uppercase cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="px-6 py-2.5 bg-[var(--skin-bear)]/15 border-b-2 border-[var(--skin-bear)] flex items-center justify-between text-xs text-[var(--skin-text)]">
          <span>Market feed error: {error}</span>
          <button
            type="button"
            onClick={() => fetchCandles(pair, timeframe, false)}
            className="underline font-extrabold text-[var(--skin-pop)] cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Dedicated Zero-Overlap Docked Live / Running Trade Bar */}
      <SignalPopupToast
        signal={popupSignal}
        pair={pair}
        timeframe={timeframeRef.current}
        livePrice={livePrice}
        lotSize={lotSize}
        isNewSignal={isFreshPopupSignal}
        onDismiss={handleDismissPopup}
        onFocusChart={handleFocusFromPopup}
      />

      {/* Main Workspace Viewport */}
      <main className="flex-1 flex flex-col min-h-0">
        {loading && candles.length === 0 ? (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_370px]">
            <div className="p-6 flex flex-col gap-4 animate-pulse">
              <div className="h-6 w-72 bg-[var(--skin-elevated)] rounded-[3px]" />
              <div className="flex-1 min-h-[460px] bg-[var(--skin-panel)] border-2 border-[var(--skin-border)] rounded-[3px]" />
            </div>
            <div className="p-6 border-l-2 border-[var(--skin-border)] space-y-4 animate-pulse">
              <div className="h-24 bg-[var(--skin-elevated)] rounded-[3px]" />
              <div className="h-44 bg-[var(--skin-elevated)] rounded-[3px]" />
              <div className="h-44 bg-[var(--skin-elevated)] rounded-[3px]" />
            </div>
          </div>
        ) : isViewer || activeTab !== 'indicators' ? (
          <div className="flex flex-col">
            {/* Watch Panel Only: 3-Indicator Day/Weekly/Monthly Performance + Live EA Icon Status */}
            {isViewer && authToken && (
              <WatchPanelOverview
                authToken={authToken}
                pair={pair}
                lotSize={lotSize}
                engineEnabled={engineEnabled}
                ambZonaConfig={ambZonaConfig}
                ambiConfig={ambiConfig}
                coreConfig={coreConfig}
                luxConfig={luxConfig}
                manualRisk={manualRisk}
                emaExitMinBars={emaExitMinBars}
                lockedOutcomesMap={lockedOutcomesMap}
                eaSummary={watchEaSummary}
                eaLoading={watchEaLoading}
                onRefreshEa={refreshWatchEaSummary}
                onSelectEngine={handleViewerSelectEngine}
                activeEngineMode={signalEngineMode}
                ambiMtfCandles={stableAmbiMtfByTf}
              />
            )}

            {/* Upper Live 3-Pane Chart + Direct BUY/SELL Sidebar */}
            <div
              ref={chartSectionRef}
              className="grid grid-cols-1 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_390px] lg:h-[clamp(620px,80dvh,860px)]"
            >
              <div className="min-w-0 min-h-[340px] sm:min-h-[420px] lg:min-h-[600px] flex flex-col px-2.5 sm:px-3 py-1.5 lg:p-0">
                <div className="flex-1 flex flex-col min-w-0 rounded-[4px] border-2 border-[var(--skin-border)] overflow-hidden lg:border-0 lg:rounded-none">
                <ProGoldChart
                  candles={candles}
                  pair={pair}
                  timeframe={timeframe}
                  onChangeTimeframe={setTimeframe}
                  livePrice={livePrice ?? undefined}
                  directCall={effectiveLiveEvaluation.directCall}
                  coreConfig={coreConfig}
                  coreSeries={coreSeries}
                  luxConfig={luxConfig}
                  luxData={luxData}
                  signals={combinedChartSignals}
                  selectedSignalId={selectedSignalId}
                  onSelectSignal={handleSelectSignalById}
                  skin={activeSkin}
                  priceAlerts={priceAlerts}
                  signalEngineMode={signalEngineMode}
                  ambZonaConfig={ambZonaConfig}
                  ambZonaData={ambZonaData}
                  ambiConfig={ambiConfig}
                  ambiData={ambiData}
                  lowerMode={lowerMode}
                  onChangeLowerMode={setLowerMode}
                  cleanPriceMode={cleanPriceMode}
                  onChangeCleanPriceMode={setCleanPriceMode}
                  refreshMode={refreshMode}
                  smoothGestures={smoothGestures}
                />
                </div>
              </div>
              <SignalSidebar
                pair={pair}
                timeframe={timeframe}
                livePrice={livePrice}
                lotSize={lotSize}
                directCall={effectiveLiveEvaluation.directCall}
                directSummary={effectiveLiveEvaluation.directSummary}
                liveScore={effectiveLiveEvaluation.score}
                maxScore={effectiveLiveEvaluation.maxScore}
                liveFactors={effectiveLiveEvaluation.factors}
                signals={combinedTodaySignals}
                selectedSignalId={selectedSignalId}
                onSelectSignal={handleSelectSignalById}
                stats={dailyAutoStats}
                signalEngineMode={signalEngineMode}
                slDiagnostics={slDiagnostics}
                onApplySlFix={isViewer ? undefined : handleApplySlFix}
                fakeFilterEnabled={
                  signalEngineMode === 'ark'
                    ? coreConfig.fakeTradeFilterEnabled !== false
                    : signalEngineMode === 'amb_zona'
                    ? ambZonaConfig.useFakeTradeFilter !== false
                    : undefined
                }
                preTradeVerifyMs={
                  signalEngineMode === 'ark'
                    ? clampPreTradeVerifyMs(coreConfig.preTradeVerifyMs)
                    : signalEngineMode === 'amb_zona'
                    ? clampPreTradeVerifyMs(ambZonaConfig.preTradeVerifyMs)
                    : undefined
                }
                preTradeVerifyStatus={preTradeVerifyStatus}
              />
            </div>

            {/* Bottom Section: Auto Daily-Reset (Today + Prev Day) Signal Record */}
            <DailySignalRecord
              pair={pair}
              signals={combinedTwoDaySignals}
              activeRunningSignal={combinedActiveRunningSignal}
              livePrice={livePrice}
              lotSize={lotSize}
              onChangeLotSize={isViewer ? handleNoopLotSize : setLotSize}
              selectedSignalId={selectedSignalId}
              onSelectSignal={handleSelectAndScrollToChart}
              onOpenWeeklyMonthly={handleOpenWeeklyMonthly}
            />
          </div>
        ) : (
          <IndicatorsSettingsView
            coreConfig={coreConfig}
            onChangeCore={setCoreConfig}
            manualRisk={manualRisk}
            onChangeManualRisk={setManualRisk}
            onOpenLuxAlgo={() => setLuxDrawerOpen(true)}
            activeLuxCount={activeLuxCount}
            isArkAlgoOn={isArkAlgoOn}
            onToggleArkAlgo={toggleArkAlgoMaster}
            pair={pair}
            livePrice={livePrice}
            signalEngineMode={signalEngineMode}
            onToggleEngineMode={setSignalEngineMode}
            engineEnabled={engineEnabled}
            onToggleEngineEnabled={handleToggleEngineEnabled}
            onOpenAmbZona={() => setAmbDrawerOpen(true)}
            onOpenAmbi={() => setAmbiDrawerOpen(true)}
            ambiConfig={ambiConfig}
            ambZonaConfig={ambZonaConfig}
            timeframe={timeframe}
            refreshMode={refreshMode}
            onChangeRefreshMode={setRefreshMode}
            densityMode={densityMode}
            onChangeDensityMode={setDensityMode}
            smoothGestures={smoothGestures}
            onChangeSmoothGestures={setSmoothGestures}
          />
        )}
      </main>

      {/* Dedicated Live Pair Price Alerts Drawer (Admin only) */}
      {!isViewer && (
        <PriceAlertsDrawer
          open={alertsDrawerOpen}
          onClose={() => setAlertsDrawerOpen(false)}
          pair={pair}
          livePrice={livePrice}
          alerts={priceAlerts}
          onAddAlert={handleAddPriceAlert}
          onToggleAlert={handleTogglePriceAlert}
          onRearmAlert={handleRearmPriceAlert}
          onDeleteAlert={handleDeletePriceAlert}
          onClearTriggered={handleClearTriggeredAlerts}
        />
      )}

      {/* Live Floating Trade Signal Popups */}
      <TradeSignalPopupModal
        items={floatingPopups}
        livePrice={livePrice}
        lotSize={lotSize}
        onDismissItem={handleDismissFloatingPopup}
        onFocusChart={handleFocusFloatingPopup}
      />

      {/* Live Triggered Price Alert Popup Toast */}
      <PriceAlertPopupToast
        event={triggeredAlertPopup}
        onDismiss={() => setTriggeredAlertPopup(null)}
        onOpenAlerts={() => {
          if (!isViewer) setAlertsDrawerOpen(true);
        }}
      />

      {/* Weekly & Monthly Return + Trade Count Report */}
      <WeeklyMonthlyReportModal
        open={weeklyMonthlyOpen}
        onClose={() => setWeeklyMonthlyOpen(false)}
        authToken={authToken}
        isViewer={isViewer}
        pair={pair}
        currentTimeframe={timeframe}
        currentCandles={candles}
        livePrice={livePrice}
        lotSize={lotSize}
        onChangeLotSize={isViewer ? () => {} : setLotSize}
        signalEngineMode={signalEngineMode}
        ambZonaConfig={ambZonaConfig}
        ambiConfig={ambiConfig}
        coreConfig={coreConfig}
        luxConfig={luxConfig}
        manualRisk={manualRisk}
        emaExitMinBars={emaExitMinBars}
        mt5Status={mt5Status}
        onMt5StatusChange={setMt5Status}
      />

      {/* Themes Picker Modal */}
      {themesModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65"
          onClick={() => setThemesModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Themes"
        >
          <div
            className="brutal-card w-full max-w-lg max-h-[85vh] flex flex-col rounded-[4px] border-2 border-[var(--skin-border)] bg-[var(--skin-panel)] overflow-hidden"
            style={{ boxShadow: 'var(--skin-card-shadow)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b-2 border-[var(--skin-border)] bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4" />
                <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.14em]">
                  Themes
                </span>
              </div>
              <button
                type="button"
                onClick={() => setThemesModalOpen(false)}
                aria-label="Close Themes"
                className="w-7 h-7 rounded-[3px] border border-current/40 hover:bg-black/15 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 bg-[var(--skin-canvas)]">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-muted)]">
                    <Palette className="w-3.5 h-3.5 text-[var(--skin-pop)]" />
                    <span>Pro Max Schemes (Dark &amp; Light)</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-[var(--skin-dim)] uppercase">
                    {SKIN_LIST.filter((s) => s.badge.startsWith('Pro Max')).length} Themes
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SKIN_LIST.filter((s) => s.badge.startsWith('Pro Max')).map((sk) => {
                    const selected = sk.id === skinId;
                    return (
                      <button
                        key={sk.id}
                        type="button"
                        onClick={() => setSkinId(sk.id)}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-[7px] text-xs font-bold border transition-all cursor-pointer ${
                          selected
                            ? 'border-[var(--skin-border)] bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))] shadow-[var(--skin-pop-shadow-sm)]'
                            : 'border-[var(--skin-border)]/50 bg-[var(--skin-panel)] text-[var(--skin-text)] hover:border-[var(--skin-border)]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="flex items-center -space-x-1 shrink-0">
                            <span
                              className="w-3 h-3 rounded-full border border-black/30"
                              style={{ backgroundColor: sk.swatchBg }}
                            />
                            <span
                              className="w-3 h-3 rounded-full border border-black/30"
                              style={{ backgroundColor: sk.swatchPrimary }}
                            />
                            <span
                              className="w-3 h-3 rounded-full border border-black/30"
                              style={{ backgroundColor: sk.swatchPop }}
                            />
                          </span>
                          <span className="flex flex-col items-start leading-tight min-w-0">
                            <span className="whitespace-nowrap">{sk.name}</span>
                            <span className="text-[9px] font-mono uppercase opacity-75">
                              {sk.vibe ?? (sk.isLight ? 'Light' : 'Dark')}
                            </span>
                          </span>
                        </span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-[var(--skin-border)]/40 flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-muted)]">
                    Classic Themes
                  </span>
                  <span className="text-[10px] font-mono font-bold text-[var(--skin-dim)] uppercase">
                    {SKIN_LIST.filter((s) => !s.badge.startsWith('Pro Max')).length} Themes
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SKIN_LIST.filter((s) => !s.badge.startsWith('Pro Max')).map((sk) => {
                    const selected = sk.id === skinId;
                    return (
                      <button
                        key={sk.id}
                        type="button"
                        onClick={() => setSkinId(sk.id)}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-[7px] text-xs font-bold border transition-all cursor-pointer ${
                          selected
                            ? 'border-[var(--skin-border)] bg-[var(--skin-cta-bg,var(--skin-accent))] text-[var(--skin-cta-ink,var(--skin-accent-ink))] shadow-[var(--skin-pop-shadow-sm)]'
                            : 'border-[var(--skin-border)]/40 bg-[var(--skin-panel)] text-[var(--skin-text)] hover:border-[var(--skin-border)]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="flex items-center -space-x-1 shrink-0">
                            <span
                              className="w-3 h-3 rounded-full border border-black/30"
                              style={{ backgroundColor: sk.swatchBg }}
                            />
                            <span
                              className="w-3 h-3 rounded-full border border-black/30"
                              style={{ backgroundColor: sk.swatchPrimary }}
                            />
                            <span
                              className="w-3 h-3 rounded-full border border-black/30"
                              style={{ backgroundColor: sk.swatchPop }}
                            />
                          </span>
                          <span className="flex flex-col items-start leading-tight min-w-0">
                            <span className="whitespace-nowrap">{sk.name}</span>
                            <span className="text-[9px] font-mono uppercase opacity-75">
                              {sk.badge}
                            </span>
                          </span>
                        </span>
                        {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ActiveSessionsModal
        open={activeSessionsOpen}
        onClose={() => setActiveSessionsOpen(false)}
        sessions={activeSessions}
        loading={activeSessionsLoading}
        error={activeSessionsError}
        onRefresh={() => {
          void fetchActiveSessions();
        }}
      />

      {authToken && !isViewer && (
        <Mt5AutoTradeModal
          open={mt5ModalOpen}
          authToken={authToken}
          status={mt5Status}
          onStatusChange={setMt5Status}
          onClose={() => setMt5ModalOpen(false)}
        />
      )}

      {!isViewer && (
        <>
          <CloudSyncModal
            open={cloudModalOpen}
            firebaseUser={firebaseUser}
            syncState={cloudSyncState}
            lastSyncedAt={cloudLastSyncedAt}
            errorMsg={cloudErrorMsg}
            onConnectGoogle={handleConnectGoogleCloud}
            onDisconnectGoogle={handleDisconnectGoogleCloud}
            onForceSyncNow={handleForceCloudSyncNow}
            onClose={() => setCloudModalOpen(false)}
          />

          {/* Restored Full Ark Algo (20-Module + Core + Manual TP/SL) Settings Drawer */}
          <LuxAlgoDrawer
            open={luxDrawerOpen}
            onClose={() => setLuxDrawerOpen(false)}
            config={luxConfig}
            onChange={setLuxConfig}
            luxData={luxData}
            onToggleMaster={toggleArkAlgoMaster}
            coreConfig={coreConfig}
            onChangeCore={setCoreConfig}
            manualRisk={manualRisk}
            onChangeManualRisk={setManualRisk}
            onFlushSave={flushTerminalConfigNow}
          />

          {/* Full MACD SCALP PRO V6.4 Settings Drawer */}
          <M1AmbZonaDrawer
            open={ambDrawerOpen}
            onClose={() => setAmbDrawerOpen(false)}
            config={ambZonaConfig}
            onChange={setAmbZonaConfig}
            ambData={ambZonaData}
            engineMode={signalEngineMode}
            onToggleEngineMode={setSignalEngineMode}
            isEnabled={engineEnabled.amb_zona}
            onToggleEnabled={() => handleToggleEngineEnabled('amb_zona')}
            pair={pair}
            livePrice={livePrice}
            manualRisk={manualRisk}
            onChangeManualRisk={setManualRisk}
            onFlushSave={flushTerminalConfigNow}
          />

          {/* Full Ambi (M1 AMB ZONA PIVOT V2.5) Settings Drawer */}
          <AmbiDrawer
            open={ambiDrawerOpen}
            onClose={() => setAmbiDrawerOpen(false)}
            config={ambiConfig}
            onChange={setAmbiConfig}
            ambiData={ambiData}
            engineMode={signalEngineMode}
            onToggleEngineMode={setSignalEngineMode}
            isEnabled={engineEnabled.ambi}
            onToggleEnabled={() => handleToggleEngineEnabled('ambi')}
            onFlushSave={flushTerminalConfigNow}
          />
        </>
      )}
    </div>
  );
}
