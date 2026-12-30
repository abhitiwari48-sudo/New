import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Hourglass,
  KeyRound,
  Link2,
  ListChecks,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Wallet,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import {
  DEFAULT_MT5_EXECUTION_RULES,
  formatPendingCountdown,
  sanitizeMt5ExecutionRules,
  summarizeMt5Portfolio,
  type Mt5ExecutionRules,
} from '../utils/mt5BridgeRules';

export type Mt5BridgeState = 'READY' | 'PAUSED' | 'LIMIT_REACHED' | 'OFFLINE' | 'NO_TOKEN';

export interface Mt5LivePosition {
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

export interface Mt5LivePendingOrder {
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

export interface Mt5ConnectedAccount {
  id: string;
  kind: 'master' | 'account';
  label: string;
  accountLabel: string;
  currency?: string;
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
  equity?: number | null;
  freeMargin?: number | null;
  floatingProfit?: number | null;
  openPositions: number | null;
  positions?: Mt5LivePosition[];
  pendingOrders?: Mt5LivePendingOrder[];
  telemetryAt?: number | null;
  dailyQueuedCount: number;
  pendingCount: number;
  lastAckStatus: Mt5TradeLogEntry['status'] | null;
  lastAckAt: number | null;
  lastAckMessage: string;
  bridgeState: Mt5BridgeState;
  bridgeReason: string;
}

export interface Mt5TradeLogEntry {
  commandId: string;
  signalId: string;
  targetAccountId?: string;
  targetAccountLabel?: string;
  action?: 'OPEN' | 'CLOSE' | 'MODIFY_SL' | 'CANCEL_ORDER';
  symbol: string;
  brokerSymbol?: string;
  side: 'BUY' | 'SELL';
  timeframe: string;
  lotSize: number;
  entry: number;
  stopLoss: number;
  takeProfit: number;
  tpMode: 'tp1' | 'tp2';
  engine: string;
  closeReason?: string;
  targetTicket?: string;
  trailStage?: number;
  trailLabel?: string;
  dryRun?: boolean;
  status: 'QUEUED' | 'CLAIMED' | 'EXECUTED' | 'MODIFIED' | 'CLOSED' | 'FAILED' | 'SKIPPED' | 'DRY_RUN_OK';
  ticket?: string;
  filledPrice?: number;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Mt5TradingWindowConfig {
  enabled: boolean;
  startIst: string;
  endIst: string;
  sessions: {
    asian: boolean;
    london: boolean;
    ny: boolean;
  };
}

export interface Mt5StatusPayload {
  ok: boolean;
  config: {
    enabled: boolean;
    lotSize: number;
    tpMode: 'tp1' | 'tp2';
    maxDailyTrades: number;
    symbolPrefix: string;
    symbolSuffix: string;
    tradingWindow?: Mt5TradingWindowConfig;
    executionRules?: Mt5ExecutionRules;
  };
  tradingWindowStatus?: {
    open: boolean;
    reason: string;
    currentIst: string;
    activeSessions: ('asian' | 'london' | 'ny')[];
  };
  tokenConfigured: boolean;
  masterTokenConfigured?: boolean;
  tokenSource: 'env' | 'session' | 'none';
  onlineEaCount?: number;
  readyEaCount?: number;
  totalEaCount?: number;
  totalOpenPositions?: number;
  bridgeReady?: boolean;
  bridgeState?: Mt5BridgeState;
  bridgeVerdict?: string;
  serverAutoEngine?: {
    available: boolean;
    running: boolean;
    lastScanAt: number | null;
    lastSource: string;
    lastError: string | null;
    scansCount: number;
    trackedOpenCount: number;
    activeEngines: { ark: boolean; amb_zona: boolean; ambi: boolean };
  };
  heartbeat: {
    connected: boolean;
    lastSeenAt: number | null;
    accountLabel: string;
    balance: number | null;
    openPositions: number | null;
  };
  accounts?: Mt5ConnectedAccount[];
  serverUrl: string;
  dailyQueuedCount: number;
  pendingCount: number;
  logs: Mt5TradeLogEntry[];
}

interface Mt5AutoTradeModalProps {
  open: boolean;
  authToken: string;
  status: Mt5StatusPayload | null;
  onStatusChange: (next: Mt5StatusPayload) => void;
  onClose: () => void;
}

type ModalTab = 'live' | 'rules' | 'setup' | 'log';

const STATUS_STYLE: Record<Mt5TradeLogEntry['status'], { bg: string; color: string; label: string }> = {
  QUEUED: { bg: 'var(--skin-inset)', color: 'var(--skin-accent)', label: 'QUEUED' },
  CLAIMED: { bg: 'var(--skin-inset)', color: 'var(--skin-pop)', label: 'SENDING' },
  EXECUTED: { bg: 'var(--skin-bull)', color: '#FFFFFF', label: 'TRADED' },
  MODIFIED: { bg: 'var(--skin-accent)', color: 'var(--skin-accent-ink)', label: 'BE+/TRAIL' },
  CLOSED: { bg: 'var(--skin-pop)', color: 'var(--skin-pop-ink)', label: 'CLOSED' },
  DRY_RUN_OK: { bg: 'var(--skin-bull)', color: '#FFFFFF', label: 'TEST OK' },
  SKIPPED: { bg: 'var(--skin-inset)', color: 'var(--skin-muted)', label: 'SKIPPED' },
  FAILED: { bg: 'var(--skin-bear)', color: '#FFFFFF', label: 'FAILED' },
};

function formatMoney(value: number | null | undefined, currency = 'USD', signed = false): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sym = currency === 'USD' ? '$' : `${currency} `;
  if (value < 0) return `-${sym}${abs}`;
  if (signed && value > 0) return `+${sym}${abs}`;
  return `${sym}${abs}`;
}

function formatPrice(val: number | null | undefined): string {
  if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) return '—';
  return val >= 100 ? val.toFixed(2) : val.toFixed(5);
}

function formatRelativeTime(ts: number | null, nowMs: number): string {
  if (!ts) return 'Never seen';
  const diffSec = Math.max(0, Math.round((nowMs - ts) / 1000));
  if (diffSec < 3) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ${min % 60}m ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

function formatDuration(sinceTs: number | null, nowMs: number): string {
  if (!sinceTs) return '0s';
  const totalSec = Math.max(0, Math.floor((nowMs - sinceTs) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function bridgeVisual(state: Mt5BridgeState) {
  switch (state) {
    case 'READY':
      return { color: 'var(--skin-bull)', badge: 'BRIDGE READY', Icon: CheckCircle2 };
    case 'PAUSED':
      return { color: 'var(--skin-pop)', badge: 'PAUSED / OFF', Icon: AlertTriangle };
    case 'LIMIT_REACHED':
      return { color: 'var(--skin-pop)', badge: 'LIMIT FULL', Icon: AlertTriangle };
    case 'NO_TOKEN':
      return { color: 'var(--skin-muted)', badge: 'SETUP NEEDED', Icon: ShieldCheck };
    default:
      return { color: 'var(--skin-bear)', badge: 'OFFLINE', Icon: WifiOff };
  }
}

function orderTypeLabel(orderType: Mt5LivePendingOrder['orderType']): { label: string; color: string } {
  switch (orderType) {
    case 'BUY_LIMIT':
      return { label: 'BUY LIMIT', color: 'var(--skin-bull)' };
    case 'BUY_STOP':
      return { label: 'BUY STOP', color: 'var(--skin-bull)' };
    case 'SELL_LIMIT':
      return { label: 'SELL LIMIT', color: 'var(--skin-bear)' };
    default:
      return { label: 'SELL STOP', color: 'var(--skin-bear)' };
  }
}

function engineBadgeFromText(rawEngine: string, signalId?: string): { label: string; color: string } {
  const raw = (rawEngine || '').trim();
  if (signalId?.startsWith('ambi:') || /^amb$/i.test(raw) || /\bamb\b/i.test(raw) && !/2\.?0/.test(raw)) {
    return { label: 'AMB', color: '#0284c7' };
  }
  if (signalId?.startsWith('amb_zona:') || /amb-?2\.?0/i.test(raw)) {
    return { label: 'AMB-2.0', color: '#7c3aed' };
  }
  if (signalId?.startsWith('ark:') || /^ark/i.test(raw)) {
    return { label: 'ARK ALGO', color: '#d97706' };
  }
  if (/manual/i.test(raw)) {
    return { label: 'MANUAL', color: '#475569' };
  }
  return { label: raw || 'ARK ALGO', color: '#d97706' };
}

function sanitizeDecimalInput(v: string): string {
  return v.replace(/,/g, '.').replace(/[^0-9.]/g, '');
}

function sanitizeIntInput(v: string): string {
  return v.replace(/[^0-9]/g, '');
}

export const Mt5AutoTradeModal: React.FC<Mt5AutoTradeModalProps> = ({
  open,
  authToken,
  status,
  onStatusChange,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('live');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Master bridge defaults
  const [lotInput, setLotInput] = useState('0.01');
  const [tpMode, setTpMode] = useState<'tp1' | 'tp2'>('tp2');
  const [maxDailyInput, setMaxDailyInput] = useState('5');
  const [prefixInput, setPrefixInput] = useState('');
  const [suffixInput, setSuffixInput] = useState('');

  // Same-Price Pending + Synced 3-Stage BE+ execution rules
  const [samePriceEnabled, setSamePriceEnabled] = useState(DEFAULT_MT5_EXECUTION_RULES.samePricePendingEnabled);
  const [expiryMin, setExpiryMin] = useState(DEFAULT_MT5_EXECUTION_RULES.pendingExpiryMinutes);
  const [toleranceInput, setToleranceInput] = useState(String(DEFAULT_MT5_EXECUTION_RULES.samePriceToleranceUsd));
  const [cancelTpPctInput, setCancelTpPctInput] = useState(String(DEFAULT_MT5_EXECUTION_RULES.cancelAtTpPct));
  const [beSyncEnabled, setBeSyncEnabled] = useState(DEFAULT_MT5_EXECUTION_RULES.beSyncEnabled);
  const [beS1TrigInput, setBeS1TrigInput] = useState(String(DEFAULT_MT5_EXECUTION_RULES.beStage1TriggerUsd));
  const [beS1LockInput, setBeS1LockInput] = useState(String(DEFAULT_MT5_EXECUTION_RULES.beStage1LockUsd));
  const [beS2TrigInput, setBeS2TrigInput] = useState(String(DEFAULT_MT5_EXECUTION_RULES.beStage2TriggerUsd));
  const [beS2PctInput, setBeS2PctInput] = useState(String(DEFAULT_MT5_EXECUTION_RULES.beStage2LockPct));
  const [beS3TrigInput, setBeS3TrigInput] = useState(String(DEFAULT_MT5_EXECUTION_RULES.beStage3TriggerUsd));
  const [beS3PctInput, setBeS3PctInput] = useState(String(DEFAULT_MT5_EXECUTION_RULES.beStage3LockPct));

  const [saving, setSaving] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [testingTarget, setTestingTarget] = useState<string | null>(null);
  const [closingTarget, setClosingTarget] = useState<string | null>(null);
  const [confirmCloseTarget, setConfirmCloseTarget] = useState<string | null>(null);
  const [ticketBusyKey, setTicketBusyKey] = useState<string | null>(null);
  const [confirmTicketKey, setConfirmTicketKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [freshTokenInfo, setFreshTokenInfo] = useState<{ label: string; token: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<'url' | 'token' | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Add new EA account inline form
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newLot, setNewLot] = useState('0.01');
  const [newTpMode, setNewTpMode] = useState<'tp1' | 'tp2'>('tp2');
  const [newMaxDaily, setNewMaxDaily] = useState('5');
  const [newPrefix, setNewPrefix] = useState('');
  const [newSuffix, setNewSuffix] = useState('');
  const [addingAccount, setAddingAccount] = useState(false);

  // Inline edit state for dedicated EA account
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editLot, setEditLot] = useState('0.01');
  const [editTpMode, setEditTpMode] = useState<'tp1' | 'tp2'>('tp2');
  const [editMaxDaily, setEditMaxDaily] = useState('5');
  const [editPrefix, setEditPrefix] = useState('');
  const [editSuffix, setEditSuffix] = useState('');
  const [accountBusyId, setAccountBusyId] = useState<string | null>(null);

  // Hydrate defaults & execution rules whenever modal opens or backend config updates
  const rulesSig = status?.config.executionRules ? JSON.stringify(status.config.executionRules) : '';
  useEffect(() => {
    if (!status) return;
    setLotInput(String(status.config.lotSize));
    setTpMode(status.config.tpMode);
    setMaxDailyInput(String(status.config.maxDailyTrades));
    setPrefixInput(status.config.symbolPrefix);
    setSuffixInput(status.config.symbolSuffix);
    const rules = sanitizeMt5ExecutionRules(status.config.executionRules);
    setSamePriceEnabled(rules.samePricePendingEnabled);
    setExpiryMin(rules.pendingExpiryMinutes);
    setToleranceInput(String(rules.samePriceToleranceUsd));
    setCancelTpPctInput(String(rules.cancelAtTpPct));
    setBeSyncEnabled(rules.beSyncEnabled);
    setBeS1TrigInput(String(rules.beStage1TriggerUsd));
    setBeS1LockInput(String(rules.beStage1LockUsd));
    setBeS2TrigInput(String(rules.beStage2TriggerUsd));
    setBeS2PctInput(String(rules.beStage2LockPct));
    setBeS3TrigInput(String(rules.beStage3TriggerUsd));
    setBeS3PctInput(String(rules.beStage3LockPct));
  }, [
    status?.config.lotSize,
    status?.config.tpMode,
    status?.config.maxDailyTrades,
    status?.config.symbolPrefix,
    status?.config.symbolSuffix,
    rulesSig,
    open,
  ]);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/mt5/status', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as Mt5StatusPayload;
      if (data.ok) onStatusChange(data);
    } catch {
      // Ignore transient poll errors
    }
  }, [authToken, onStatusChange]);

  useEffect(() => {
    if (!open) return;
    void refreshStatus();
    const pollId = window.setInterval(() => {
      void refreshStatus();
    }, 2000);
    const clockId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(pollId);
      window.clearInterval(clockId);
    };
  }, [open, refreshStatus]);

  useEffect(() => {
    if (!open) {
      setNotice(null);
      setAddFormOpen(false);
      setEditingId(null);
      setConfirmCloseTarget(null);
      setConfirmTicketKey(null);
      setConfirmDeleteId(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const accounts = status?.accounts ?? [];

  const portfolio = useMemo(
    () =>
      summarizeMt5Portfolio(
        accounts.map((a) => ({
          connected: a.connected,
          balance: a.balance,
          equity: a.equity ?? null,
          freeMargin: a.freeMargin ?? null,
          floatingProfit: a.floatingProfit ?? null,
          currency: a.currency || 'USD',
          openPositions: a.positions?.length ?? a.openPositions,
          pendingOrdersCount: a.pendingOrders?.length ?? 0,
        }))
      ),
    [accounts]
  );

  const allLivePositions = useMemo(() => {
    const out: Array<{
      accountId: string;
      accountLabel: string;
      currency: string;
      pos: Mt5LivePosition;
    }> = [];
    for (const acc of accounts) {
      if (!acc.connected || !acc.positions?.length) continue;
      for (const pos of acc.positions) {
        out.push({
          accountId: acc.id,
          accountLabel: acc.label,
          currency: acc.currency || 'USD',
          pos,
        });
      }
    }
    return out;
  }, [accounts]);

  const allPendingOrders = useMemo(() => {
    const out: Array<{
      accountId: string;
      accountLabel: string;
      order: Mt5LivePendingOrder;
    }> = [];
    for (const acc of accounts) {
      if (!acc.connected || !acc.pendingOrders?.length) continue;
      for (const order of acc.pendingOrders) {
        out.push({
          accountId: acc.id,
          accountLabel: acc.label,
          order,
        });
      }
    }
    return out;
  }, [accounts]);

  if (!open) return null;

  const isEnabled = Boolean(status?.config.enabled);
  const onlineEaCount = status?.onlineEaCount ?? (status?.heartbeat.connected ? 1 : 0);
  const readyEaCount = status?.readyEaCount ?? (isEnabled && status?.heartbeat.connected ? 1 : 0);
  const bridgeState: Mt5BridgeState =
    status?.bridgeState ??
    (!status?.tokenConfigured
      ? 'NO_TOKEN'
      : onlineEaCount === 0
      ? 'OFFLINE'
      : !isEnabled
      ? 'PAUSED'
      : 'READY');
  const bridgeVerdict =
    status?.bridgeVerdict ??
    (bridgeState === 'READY'
      ? 'Bridge sahi chal raha hai — trade milegi to connected EA par jayegi.'
      : bridgeState === 'PAUSED'
      ? 'EA online hai, par Auto-Trade OFF hai — trade bhejne ke liye ON karein.'
      : 'Koi MT5 EA online nahi hai — trade abhi nahi jayegi.');
  const verdictUi = bridgeVisual(bridgeState);
  const VerdictIcon = verdictUi.Icon;

  const serverUrl =
    status?.serverUrl || (typeof window !== 'undefined' ? window.location.origin : '');

  const buildRulesPayload = (): Mt5ExecutionRules =>
    sanitizeMt5ExecutionRules({
      samePricePendingEnabled: samePriceEnabled,
      pendingExpiryMinutes: expiryMin,
      samePriceToleranceUsd: Number.parseFloat(toleranceInput),
      cancelAtTpPct: Number.parseInt(cancelTpPctInput, 10),
      beSyncEnabled,
      beStage1TriggerUsd: Number.parseFloat(beS1TrigInput),
      beStage1LockUsd: Number.parseFloat(beS1LockInput),
      beStage2TriggerUsd: Number.parseFloat(beS2TrigInput),
      beStage2LockPct: Number.parseInt(beS2PctInput, 10),
      beStage3TriggerUsd: Number.parseFloat(beS3TrigInput),
      beStage3LockPct: Number.parseInt(beS3PctInput, 10),
    });

  const saveConfig = async (overrideEnabled?: boolean, customSuccess?: string) => {
    setSaving(true);
    setNotice(null);
    const parsedLot = Number.parseFloat(lotInput);
    const parsedMax = Number.parseInt(maxDailyInput, 10);
    const rules = buildRulesPayload();
    try {
      const res = await fetch('/api/mt5/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          enabled: overrideEnabled !== undefined ? overrideEnabled : isEnabled,
          lotSize: Number.isFinite(parsedLot) ? parsedLot : 0.01,
          tpMode,
          maxDailyTrades: Number.isFinite(parsedMax) ? parsedMax : 5,
          symbolPrefix: prefixInput.trim(),
          symbolSuffix: suffixInput.trim(),
          executionRules: rules,
        }),
      });
      const data = (await res.json()) as Mt5StatusPayload & { error?: string };
      if (!res.ok || !data.ok) {
        setNotice({ kind: 'err', text: data.error || 'Could not save MT5 settings.' });
        return;
      }
      onStatusChange(data);
      setNotice({
        kind: 'ok',
        text:
          customSuccess ||
          (overrideEnabled === true
            ? 'Auto-Trade ON! Naye signal par sabhi ready MT5 accounts me automatic trade jayega.'
            : overrideEnabled === false
            ? 'Auto-Trade OFF kar diya gaya hai.'
            : 'Rules aur defaults save ho gaye — agle poll (0.3s) me MT5 EA par sync ho jayenge.'),
      });
    } catch {
      setNotice({ kind: 'err', text: 'Network error while saving settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handleTicketAction = async (
    accountId: string,
    ticket: string,
    kind: 'position' | 'pending'
  ) => {
    const key = `${kind}:${accountId}:${ticket}`;
    if (confirmTicketKey !== key) {
      setConfirmTicketKey(key);
      window.setTimeout(() => setConfirmTicketKey((cur) => (cur === key ? null : cur)), 4000);
      return;
    }
    setConfirmTicketKey(null);
    setTicketBusyKey(key);
    setNotice(null);
    try {
      const res = await fetch('/api/mt5/close-ticket', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          ticket,
          kind,
          targetAccountId: accountId,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; status?: Mt5StatusPayload };
      if (!res.ok || !data.ok) {
        setNotice({ kind: 'err', text: data.error || 'Could not queue ticket action.' });
        return;
      }
      if (data.status?.ok) onStatusChange(data.status);
      setNotice({
        kind: 'ok',
        text:
          kind === 'pending'
            ? `Pending order #${ticket} cancel command MT5 EA ko bhej diya gaya.`
            : `Position #${ticket} close command MT5 EA ko bhej diya gaya.`,
      });
    } catch {
      setNotice({ kind: 'err', text: 'Network error while sending ticket command.' });
    } finally {
      setTicketBusyKey(null);
    }
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingAccount(true);
    setNotice(null);
    const parsedLot = Number.parseFloat(newLot);
    const parsedMax = Number.parseInt(newMaxDaily, 10);
    try {
      const res = await fetch('/api/mt5/accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          label: newLabel.trim() || `MT5 Account ${accounts.filter((a) => a.kind === 'account').length + 1}`,
          lotSize: Number.isFinite(parsedLot) ? parsedLot : 0.01,
          tpMode: newTpMode,
          maxDailyTrades: Number.isFinite(parsedMax) ? parsedMax : 5,
          symbolPrefix: newPrefix.trim(),
          symbolSuffix: newSuffix.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        label?: string;
        token?: string;
        status?: Mt5StatusPayload;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setNotice({ kind: 'err', text: data.error || 'Could not add EA account.' });
        return;
      }
      if (data.status) onStatusChange(data.status);
      setFreshTokenInfo({ label: data.label || 'New EA Account', token: data.token });
      setAddFormOpen(false);
      setActiveTab('live');
      setNewLabel('');
      setNewLot('0.01');
      setNewTpMode('tp2');
      setNewMaxDaily('5');
      setNewPrefix('');
      setNewSuffix('');
      setNotice({
        kind: 'ok',
        text: `"${data.label}" account ban gaya! Upar diya Token copy karke us MT5 EA ke InpBridgeToken me paste karein.`,
      });
    } catch {
      setNotice({ kind: 'err', text: 'Network error while adding EA account.' });
    } finally {
      setAddingAccount(false);
    }
  };

  const handlePatchAccount = async (
    accountId: string,
    payload: Record<string, unknown>,
    successMsg?: string
  ) => {
    setAccountBusyId(accountId);
    setNotice(null);
    try {
      const res = await fetch(`/api/mt5/accounts/${encodeURIComponent(accountId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as Mt5StatusPayload & { error?: string };
      if (!res.ok || !data.ok) {
        setNotice({ kind: 'err', text: data.error || 'Could not update EA account.' });
        return;
      }
      onStatusChange(data);
      if (successMsg) setNotice({ kind: 'ok', text: successMsg });
      setEditingId(null);
    } catch {
      setNotice({ kind: 'err', text: 'Network error while updating EA account.' });
    } finally {
      setAccountBusyId(null);
    }
  };

  const handleRotateAccountToken = async (accountId: string, label: string) => {
    setAccountBusyId(accountId);
    setNotice(null);
    try {
      const res = await fetch(`/api/mt5/accounts/${encodeURIComponent(accountId)}/rotate-token`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        status?: Mt5StatusPayload;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setNotice({ kind: 'err', text: data.error || 'Could not rotate account token.' });
        return;
      }
      if (data.status) onStatusChange(data.status);
      setFreshTokenInfo({ label, token: data.token });
      setNotice({
        kind: 'ok',
        text: `"${label}" ka naya token ban gaya — copy karke MT5 EA me update karein.`,
      });
    } catch {
      setNotice({ kind: 'err', text: 'Network error while rotating token.' });
    } finally {
      setAccountBusyId(null);
    }
  };

  const handleDeleteAccount = async (accountId: string, label: string) => {
    if (confirmDeleteId !== accountId) {
      setConfirmDeleteId(accountId);
      window.setTimeout(() => setConfirmDeleteId((cur) => (cur === accountId ? null : cur)), 4500);
      return;
    }
    setConfirmDeleteId(null);
    setAccountBusyId(accountId);
    setNotice(null);
    try {
      const res = await fetch(`/api/mt5/accounts/${encodeURIComponent(accountId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as Mt5StatusPayload & { error?: string };
      if (!res.ok || !data.ok) {
        setNotice({ kind: 'err', text: data.error || 'Could not remove EA account.' });
        return;
      }
      onStatusChange(data);
      setNotice({ kind: 'ok', text: `"${label}" removed.` });
    } catch {
      setNotice({ kind: 'err', text: 'Network error while deleting account.' });
    } finally {
      setAccountBusyId(null);
    }
  };

  const handleGenerateMasterToken = async () => {
    setRotating(true);
    setNotice(null);
    try {
      const res = await fetch('/api/mt5/token/rotate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        status?: Mt5StatusPayload;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setNotice({ kind: 'err', text: data.error || 'Could not generate master bridge token.' });
        return;
      }
      setFreshTokenInfo({ label: 'Master Bridge Token', token: data.token });
      if (data.status) onStatusChange(data.status);
      setNotice({
        kind: 'ok',
        text: 'Master Bridge Token generated! Copy karke MT5 EA ke InpBridgeToken me paste karein.',
      });
    } catch {
      setNotice({ kind: 'err', text: 'Network error while generating token.' });
    } finally {
      setRotating(false);
    }
  };

  const handleSendTestPing = async (targetAccountId: string, label?: string) => {
    setTestingTarget(targetAccountId);
    setNotice(null);
    try {
      const res = await fetch('/api/mt5/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ targetAccountId }),
      });
      const data = (await res.json()) as Mt5StatusPayload & { error?: string };
      if (!res.ok || !data.ok) {
        setNotice({ kind: 'err', text: data.error || 'Test ping failed.' });
        return;
      }
      onStatusChange(data);
      setNotice({
        kind: 'ok',
        text:
          targetAccountId === 'ALL'
            ? 'Safe test ping sabhi EAs ko bhej diya gaya (no real trade) — 2-3 sec me TEST OK dikhega.'
            : `Safe test ping "${label || 'EA'}" ko bhej diya gaya — 2-3 sec me TEST OK dikhega.`,
      });
    } catch {
      setNotice({ kind: 'err', text: 'Network error while sending test ping.' });
    } finally {
      setTestingTarget(null);
    }
  };

  const handleCloseAllPositions = async (targetAccountId: string, label?: string) => {
    if (confirmCloseTarget !== targetAccountId) {
      setConfirmCloseTarget(targetAccountId);
      window.setTimeout(
        () => setConfirmCloseTarget((cur) => (cur === targetAccountId ? null : cur)),
        4500
      );
      return;
    }
    setConfirmCloseTarget(null);
    setClosingTarget(targetAccountId);
    setNotice(null);
    try {
      const res = await fetch('/api/mt5/close', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          closeAll: true,
          symbol: 'ALL',
          reason: 'MANUAL_CLOSE_ALL',
          targetAccountId,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        status?: Mt5StatusPayload;
      };
      if (!res.ok || !data.ok) {
        setNotice({ kind: 'err', text: data.error || 'Could not queue close-all command.' });
      } else {
        if (data.status?.ok) onStatusChange(data.status);
        setNotice({
          kind: 'ok',
          text:
            targetAccountId === 'ALL'
              ? 'Close All sabhi EAs ko bhej diya gaya! ~2s me open trades close honge.'
              : `Close All "${label || 'EA'}" ko bhej diya gaya!`,
        });
      }
    } catch {
      setNotice({ kind: 'err', text: 'Network error while sending Close All.' });
    } finally {
      setClosingTarget(null);
    }
  };

  const handleDownloadEa = async () => {
    setDownloading(true);
    setNotice(null);
    try {
      const res = await fetch('/api/mt5/ea-download', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        setNotice({ kind: 'err', text: 'Could not download MT5 EA file.' });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ArkAlgo_MT5_Bridge.mq5';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice({ kind: 'ok', text: 'ArkAlgo_MT5_Bridge.mq5 (v3.00) downloaded — MT5 MetaEditor me Compile karein.' });
    } catch {
      setNotice({ kind: 'err', text: 'Download failed. Please retry.' });
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async (kind: 'url' | 'token', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const startEdit = (acc: Mt5ConnectedAccount) => {
    setEditingId(acc.id);
    setEditLabel(acc.label);
    setEditLot(String(acc.lotSize));
    setEditTpMode(acc.tpMode);
    setEditMaxDaily(String(acc.maxDailyTrades));
    setEditPrefix(acc.symbolPrefix);
    setEditSuffix(acc.symbolSuffix);
  };

  const pnlColor =
    portfolio.totalFloatingProfit === null
      ? 'var(--skin-muted)'
      : portfolio.totalFloatingProfit > 0
      ? 'var(--skin-bull)'
      : portfolio.totalFloatingProfit < 0
      ? 'var(--skin-bear)'
      : 'var(--skin-text)';

  const liveBadgeCount = allLivePositions.length + allPendingOrders.length;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-2 sm:p-4 bg-black/65"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="MT5 Multi-EA Auto-Trade Bridge"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-[4px] border-2 border-[var(--skin-border)] bg-[var(--skin-panel)] shadow-[var(--skin-pop-shadow)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 py-2.5 border-b-2 border-[var(--skin-border)] bg-[var(--skin-header)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-8 h-8 rounded-[3px] border-2 border-[var(--skin-border)] flex items-center justify-center shrink-0"
              style={{
                backgroundColor: bridgeState === 'READY' ? 'var(--skin-bull)' : 'var(--skin-pop)',
                color: bridgeState === 'READY' ? '#FFFFFF' : 'var(--skin-pop-ink)',
              }}
            >
              <Link2 className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)] truncate">
                  MT5 Bridge
                </span>
                <span className="px-1.5 py-0.5 rounded-[2px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[9.5px] font-mono font-bold text-[var(--skin-text)] shrink-0">
                  v3.00
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10.5px] font-mono text-[var(--skin-muted)]">
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`w-2 h-2 rounded-full ${onlineEaCount > 0 ? 'animate-pulse' : ''}`}
                    style={{
                      backgroundColor: onlineEaCount > 0 ? 'var(--skin-bull)' : 'var(--skin-bear)',
                    }}
                  />
                  {onlineEaCount > 0 ? `${onlineEaCount} EA Online` : 'No EA Online'}
                </span>
                <span>·</span>
                <span>{formatRelativeTime(status?.heartbeat.lastSeenAt ?? null, nowMs)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveConfig(!isEnabled)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] text-[10.5px] font-display font-extrabold uppercase tracking-wide cursor-pointer ${
                isEnabled ? 'funky-btn-crimson' : 'funky-btn-secondary'
              }`}
              style={isEnabled ? { backgroundColor: 'var(--skin-bull)', color: '#FFFFFF' } : undefined}
            >
              <Power className="w-3 h-3" />
              <span className="hidden sm:inline">{isEnabled ? 'Auto ON' : 'Auto OFF'}</span>
              <span className="sm:hidden">{isEnabled ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close MT5 Auto-Trade"
              className="p-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] hover:bg-[var(--skin-elevated)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Clean 4-Tab Navigation Bar */}
        <div
          role="tablist"
          aria-label="MT5 Bridge sections"
          className="grid grid-cols-4 border-b-2 border-[var(--skin-border)] bg-[var(--skin-inset)] shrink-0"
        >
          {(
            [
              { id: 'live', label: 'Live', Icon: Wallet, badge: liveBadgeCount > 0 ? String(liveBadgeCount) : null },
              { id: 'rules', label: 'Rules', Icon: SlidersHorizontal, badge: samePriceEnabled ? `${expiryMin}m` : null },
              { id: 'setup', label: 'Setup', Icon: Wrench, badge: !status?.tokenConfigured ? '!' : null },
              { id: 'log', label: 'Log', Icon: ListChecks, badge: status?.logs.length ? String(status.logs.length) : null },
            ] as const
          ).map(({ id, label, Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`py-2 px-2 flex items-center justify-center gap-1.5 text-[11px] font-display font-extrabold uppercase tracking-wide border-r last:border-r-0 border-[var(--skin-border)]/40 cursor-pointer ${
                  active
                    ? 'bg-[var(--skin-panel)] text-[var(--skin-text)] shadow-[inset_0_-3px_0_var(--skin-accent)]'
                    : 'text-[var(--skin-muted)] hover:text-[var(--skin-text)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
                {badge && (
                  <span
                    className="px-1.5 py-0.2 rounded-[2px] text-[9.5px] font-mono font-extrabold tabular-nums"
                    style={{
                      backgroundColor: active ? 'var(--skin-accent)' : 'var(--skin-elevated)',
                      color: active ? 'var(--skin-accent-ink)' : 'var(--skin-text)',
                    }}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5">
          {notice && (
            <div
              className="px-3 py-2 rounded-[3px] border text-xs font-medium"
              style={{
                borderColor: notice.kind === 'ok' ? 'var(--skin-bull)' : 'var(--skin-bear)',
                backgroundColor: 'var(--skin-inset)',
                color: notice.kind === 'ok' ? 'var(--skin-bull)' : 'var(--skin-bear)',
              }}
            >
              {notice.text}
            </div>
          )}

          {/* Newly generated token banner (shown once) */}
          {freshTokenInfo && (
            <div className="p-3 rounded-[3px] border-2 border-[var(--skin-pop)] bg-[var(--skin-inset)] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[10.5px] font-mono uppercase text-[var(--skin-pop)] font-extrabold">
                  {freshTokenInfo.label} — Copy Token (shown once):
                </div>
                <button
                  type="button"
                  onClick={() => setFreshTokenInfo(null)}
                  className="text-[10px] font-mono text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
                >
                  Hide
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0 px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[11px] font-mono font-bold text-[var(--skin-text)] truncate">
                  {freshTokenInfo.token}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy('token', freshTokenInfo.token)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-pop)] text-[var(--skin-pop-ink)] text-[11px] font-mono font-bold cursor-pointer shrink-0"
                >
                  {copiedKey === 'token' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'token' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          )}

          {/* ============================= TAB 1: LIVE ============================= */}
          {activeTab === 'live' && (
            <div className="space-y-3.5">
              {/* Readiness Verdict + Sync Badge */}
              <div
                className="p-3 rounded-[3px] border-2 bg-[var(--skin-canvas)] flex flex-wrap items-center justify-between gap-2.5"
                style={{ borderColor: verdictUi.color }}
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <VerdictIcon className="w-4 h-4 shrink-0 mt-0.5" style={{ color: verdictUi.color }} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-display font-extrabold uppercase tracking-wider" style={{ color: verdictUi.color }}>
                        {verdictUi.badge}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--skin-muted)]">
                        {samePriceEnabled ? `Same-Price + ${expiryMin}m Pending` : 'Direct Market'} ·{' '}
                        {beSyncEnabled ? '3-Stage BE+ Synced' : 'BE+ Sync OFF'}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-[var(--skin-text)] leading-snug mt-0.5">
                      {bridgeVerdict}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshStatus()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[10.5px] font-mono font-bold text-[var(--skin-text)] cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Sync</span>
                </button>
              </div>

              {/* Live Portfolio Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div className="p-2.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)]">
                  <div className="text-[9.5px] font-mono uppercase text-[var(--skin-muted)]">Balance</div>
                  <div className="text-sm font-mono font-extrabold tabular-nums text-[var(--skin-text)] truncate">
                    {formatMoney(portfolio.totalBalance, portfolio.currency)}
                  </div>
                </div>
                <div className="p-2.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)]">
                  <div className="text-[9.5px] font-mono uppercase text-[var(--skin-muted)]">Equity</div>
                  <div className="text-sm font-mono font-extrabold tabular-nums text-[var(--skin-text)] truncate">
                    {formatMoney(portfolio.totalEquity, portfolio.currency)}
                  </div>
                </div>
                <div className="p-2.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)]">
                  <div className="text-[9.5px] font-mono uppercase text-[var(--skin-muted)]">Free Margin</div>
                  <div className="text-sm font-mono font-extrabold tabular-nums text-[var(--skin-text)] truncate">
                    {formatMoney(portfolio.totalFreeMargin, portfolio.currency)}
                  </div>
                </div>
                <div className="p-2.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)]">
                  <div className="text-[9.5px] font-mono uppercase text-[var(--skin-muted)]">Live P / L</div>
                  <div
                    className="text-sm font-mono font-extrabold tabular-nums truncate"
                    style={{ color: pnlColor }}
                  >
                    {formatMoney(portfolio.totalFloatingProfit, portfolio.currency, true)}
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1 p-2.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] flex sm:flex-col items-center sm:items-start justify-between">
                  <div className="text-[9.5px] font-mono uppercase text-[var(--skin-muted)]">Open / Pending</div>
                  <div className="text-sm font-mono font-extrabold tabular-nums text-[var(--skin-text)]">
                    {portfolio.totalOpenPositions}
                    <span className="text-[var(--skin-muted)] font-normal"> / </span>
                    <span style={{ color: portfolio.totalPendingOrders > 0 ? 'var(--skin-pop)' : 'var(--skin-text)' }}>
                      {portfolio.totalPendingOrders}
                    </span>
                  </div>
                </div>
              </div>

              {/* Live Open Positions */}
              <div className="p-3 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                    <Activity className="w-3.5 h-3.5 text-[var(--skin-bull)]" />
                    <span>Running Trades ({allLivePositions.length})</span>
                  </div>
                  {allLivePositions.length > 0 && (
                    <button
                      type="button"
                      disabled={closingTarget !== null}
                      onClick={() => void handleCloseAllPositions('ALL')}
                      className="funky-btn-crimson px-2 py-1 rounded-[3px] text-[10px] font-display font-extrabold uppercase cursor-pointer"
                    >
                      {closingTarget === 'ALL'
                        ? 'Closing...'
                        : confirmCloseTarget === 'ALL'
                        ? 'Tap Again!'
                        : 'Close All'}
                    </button>
                  )}
                </div>

                {allLivePositions.length === 0 ? (
                  <div className="py-3 text-center text-[11px] font-mono text-[var(--skin-muted)]">
                    {onlineEaCount === 0
                      ? 'MT5 EA offline hai — connect hone par yahan live trades, balance & P/L dikhega.'
                      : 'Abhi koi running trade nahi hai.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {allLivePositions.map(({ accountId, accountLabel, currency, pos }) => {
                      const posKey = `position:${accountId}:${pos.ticket}`;
                      const confirming = confirmTicketKey === posKey;
                      const busy = ticketBusyKey === posKey;
                      const posPnlColor =
                        pos.profit > 0
                          ? 'var(--skin-bull)'
                          : pos.profit < 0
                          ? 'var(--skin-bear)'
                          : 'var(--skin-text)';
                      const badge = engineBadgeFromText(pos.comment);
                      return (
                        <div
                          key={`${accountId}:${pos.ticket}`}
                          className="p-2.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-mono font-extrabold uppercase text-white"
                                style={{
                                  backgroundColor: pos.side === 'BUY' ? 'var(--skin-bull)' : 'var(--skin-bear)',
                                }}
                              >
                                {pos.side}
                              </span>
                              <span className="text-xs font-mono font-extrabold text-[var(--skin-text)]">
                                {pos.symbol}
                              </span>
                              <span className="text-[10.5px] font-mono text-[var(--skin-muted)]">
                                {pos.volume.toFixed(2)} lot
                              </span>
                              {pos.beStage > 0 && (
                                <span
                                  className="px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-mono font-extrabold uppercase"
                                  style={{ backgroundColor: 'var(--skin-accent)', color: 'var(--skin-accent-ink)' }}
                                >
                                  BE+ S{pos.beStage}
                                </span>
                              )}
                              {pos.comment && (
                                <span
                                  className="px-1.5 py-0.5 rounded-[2px] text-[9px] font-mono font-bold uppercase text-white"
                                  style={{ backgroundColor: badge.color }}
                                >
                                  {badge.label}
                                </span>
                              )}
                              <span className="text-[10px] font-mono text-[var(--skin-muted)]">
                                · {accountLabel} #{pos.ticket}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10.5px] font-mono tabular-nums text-[var(--skin-muted)]">
                              <span>
                                {formatPrice(pos.openPrice)} →{' '}
                                <b className="text-[var(--skin-text)]">{formatPrice(pos.currentPrice)}</b>
                              </span>
                              <span>SL: {formatPrice(pos.sl)}</span>
                              <span>TP: {formatPrice(pos.tp)}</span>
                              {pos.swap !== 0 && <span>Swap: {formatMoney(pos.swap, currency, true)}</span>}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <div
                                className="text-sm font-mono font-extrabold tabular-nums"
                                style={{ color: posPnlColor }}
                              >
                                {formatMoney(pos.profit, currency, true)}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleTicketAction(accountId, pos.ticket, 'position')}
                              className="px-2 py-1.5 rounded-[3px] border border-[var(--skin-border)] text-[10px] font-mono font-extrabold uppercase cursor-pointer"
                              style={{
                                backgroundColor: confirming ? 'var(--skin-bear)' : 'var(--skin-inset)',
                                color: confirming ? '#FFFFFF' : 'var(--skin-bear)',
                              }}
                            >
                              {busy ? '...' : confirming ? 'Confirm?' : 'Close'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Live Waiting Pending Orders (2–5 min expiry) */}
              <div className="p-3 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                    <Hourglass className="w-3.5 h-3.5 text-[var(--skin-pop)]" />
                    <span>Waiting Pending Orders ({allPendingOrders.length})</span>
                  </div>
                  <span className="text-[10px] font-mono text-[var(--skin-muted)]">
                    Auto-cancel: {expiryMin}m max / TP hit
                  </span>
                </div>

                {allPendingOrders.length === 0 ? (
                  <div className="py-2.5 text-center text-[11px] font-mono text-[var(--skin-muted)]">
                    Koi pending limit/stop order wait nahi kar raha hai.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {allPendingOrders.map(({ accountId, accountLabel, order }) => {
                      const ordKey = `pending:${accountId}:${order.ticket}`;
                      const confirming = confirmTicketKey === ordKey;
                      const busy = ticketBusyKey === ordKey;
                      const ot = orderTypeLabel(order.orderType);
                      const countdown = formatPendingCountdown(order.expiresAt, nowMs);
                      const expiringSoon = order.expiresAt !== null && order.expiresAt - nowMs <= 45_000;
                      return (
                        <div
                          key={`${accountId}:${order.ticket}`}
                          className="p-2.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-mono font-extrabold uppercase text-white"
                                style={{ backgroundColor: ot.color }}
                              >
                                {ot.label}
                              </span>
                              <span className="text-xs font-mono font-extrabold text-[var(--skin-text)]">
                                {order.symbol}
                              </span>
                              <span className="text-[10.5px] font-mono text-[var(--skin-muted)]">
                                {order.volume.toFixed(2)} lot @{' '}
                                <b className="text-[var(--skin-text)]">{formatPrice(order.price)}</b>
                              </span>
                              <span className="text-[10px] font-mono text-[var(--skin-muted)]">
                                · {accountLabel} #{order.ticket}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 text-[10.5px] font-mono tabular-nums text-[var(--skin-muted)]">
                              <span>SL: {formatPrice(order.sl)}</span>
                              <span>TP: {formatPrice(order.tp)}</span>
                              {order.comment && <span>{order.comment}</span>}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[11px] font-mono font-extrabold tabular-nums"
                              style={{ color: expiringSoon ? 'var(--skin-bear)' : 'var(--skin-pop)' }}
                            >
                              <Clock className="w-3 h-3" />
                              <span>{countdown}</span>
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleTicketAction(accountId, order.ticket, 'pending')}
                              className="px-2 py-1.5 rounded-[3px] border border-[var(--skin-border)] text-[10px] font-mono font-extrabold uppercase cursor-pointer"
                              style={{
                                backgroundColor: confirming ? 'var(--skin-bear)' : 'var(--skin-inset)',
                                color: confirming ? '#FFFFFF' : 'var(--skin-bear)',
                              }}
                            >
                              {busy ? '...' : confirming ? 'Confirm?' : 'Cancel'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Connected EA Accounts */}
              <div className="p-3 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--skin-bull)]" />
                    <span>Connected EA Accounts ({accounts.length})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={testingTarget !== null || !status?.tokenConfigured}
                      onClick={() => void handleSendTestPing('ALL')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[10.5px] font-display font-extrabold uppercase text-[var(--skin-text)] hover:bg-[var(--skin-elevated)] disabled:opacity-45 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>{testingTarget === 'ALL' ? 'Sending...' : 'Ping All'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddFormOpen((v) => !v)}
                      className="funky-btn-primary inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] text-[10.5px] font-display font-extrabold uppercase cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add EA</span>
                    </button>
                  </div>
                </div>

                {addFormOpen && (
                  <form
                    onSubmit={(e) => void handleAddAccount(e)}
                    className="p-3 rounded-[3px] border-2 border-[var(--skin-pop)] bg-[var(--skin-inset)] space-y-2.5"
                  >
                    <div className="text-[10.5px] font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                      New Dedicated MT5 EA Account
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <label className="col-span-2 sm:col-span-3 flex flex-col gap-1">
                        <span className="text-[9.5px] font-mono uppercase text-[var(--skin-muted)]">Account Name</span>
                        <input
                          type="text"
                          maxLength={40}
                          placeholder="e.g. Exness Personal, Funded 100k"
                          value={newLabel}
                          onChange={(e) => setNewLabel(e.target.value)}
                          className="px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-xs font-mono font-bold text-[var(--skin-text)]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[9.5px] font-mono uppercase text-[var(--skin-muted)]">Lot Size</span>
                        <input
                          type="text"
                          dir="ltr"
                          inputMode="decimal"
                          autoComplete="off"
                          spellCheck={false}
                          value={newLot}
                          onChange={(e) => setNewLot(sanitizeDecimalInput(e.target.value))}
                          className="px-2 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-xs font-mono tabular-nums font-bold text-[var(--skin-text)]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[9.5px] font-mono uppercase text-[var(--skin-muted)]">Target</span>
                        <select
                          value={newTpMode}
                          onChange={(e) => setNewTpMode(e.target.value === 'tp1' ? 'tp1' : 'tp2')}
                          className="px-2 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-xs font-mono font-bold text-[var(--skin-text)]"
                        >
                          <option value="tp2">Full TP (TP2)</option>
                          <option value="tp1">TP1 Safe</option>
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[9.5px] font-mono uppercase text-[var(--skin-muted)]">Max / Day</span>
                        <input
                          type="text"
                          dir="ltr"
                          inputMode="numeric"
                          autoComplete="off"
                          spellCheck={false}
                          value={newMaxDaily}
                          onChange={(e) => setNewMaxDaily(sanitizeIntInput(e.target.value))}
                          className="px-2 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-xs font-mono tabular-nums font-bold text-[var(--skin-text)]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[9.5px] font-mono uppercase text-[var(--skin-muted)]">Prefix</span>
                        <input
                          type="text"
                          maxLength={10}
                          value={newPrefix}
                          onChange={(e) => setNewPrefix(e.target.value)}
                          className="px-2 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-xs font-mono text-[var(--skin-text)]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[9.5px] font-mono uppercase text-[var(--skin-muted)]">Suffix</span>
                        <input
                          type="text"
                          maxLength={10}
                          placeholder="e.g. m"
                          value={newSuffix}
                          onChange={(e) => setNewSuffix(e.target.value)}
                          className="px-2 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-xs font-mono text-[var(--skin-text)]"
                        />
                      </label>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setAddFormOpen(false)}
                        className="px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[10.5px] font-mono font-bold text-[var(--skin-muted)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={addingAccount}
                        className="funky-btn-primary px-3 py-1.5 rounded-[3px] text-[10.5px] font-display font-extrabold uppercase cursor-pointer"
                      >
                        {addingAccount ? 'Creating...' : 'Create & Get Token'}
                      </button>
                    </div>
                  </form>
                )}

                {accounts.length === 0 ? (
                  <div className="py-4 px-3 rounded-[3px] border border-dashed border-[var(--skin-border)] text-center text-[11px] text-[var(--skin-muted)]">
                    Abhi koi EA account nahi hai. <b className="text-[var(--skin-text)]">+ Add EA</b> dabayein ya{' '}
                    <button
                      type="button"
                      onClick={() => setActiveTab('setup')}
                      className="underline font-bold text-[var(--skin-text)] cursor-pointer"
                    >
                      Setup tab
                    </button>{' '}
                    se Master Token + `.mq5` EA download karein.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {accounts.map((acc) => {
                      const stUi = bridgeVisual(acc.bridgeState);
                      const isEditing = editingId === acc.id;
                      const busy = accountBusyId === acc.id;
                      const cur = acc.currency || 'USD';
                      const accPnlColor =
                        typeof acc.floatingProfit !== 'number'
                          ? 'var(--skin-muted)'
                          : acc.floatingProfit > 0
                          ? 'var(--skin-bull)'
                          : acc.floatingProfit < 0
                          ? 'var(--skin-bear)'
                          : 'var(--skin-text)';

                      return (
                        <div
                          key={acc.id}
                          className="p-2.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] space-y-2"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                    acc.connected ? 'animate-pulse' : ''
                                  }`}
                                  style={{
                                    backgroundColor: acc.connected ? 'var(--skin-bull)' : 'var(--skin-bear)',
                                  }}
                                />
                                <span className="text-xs font-display font-extrabold text-[var(--skin-text)] truncate">
                                  {acc.label}
                                </span>
                                <span className="px-1.5 py-0.5 rounded-[2px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[9px] font-mono font-bold uppercase text-[var(--skin-muted)]">
                                  {acc.kind === 'master' ? 'MASTER' : 'DEDICATED'}
                                </span>
                                <span
                                  className="text-[10px] font-mono font-extrabold uppercase"
                                  style={{ color: stUi.color }}
                                >
                                  {acc.connected ? 'ONLINE' : 'OFFLINE'}
                                </span>
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1 mt-1.5 text-[10.5px] font-mono tabular-nums">
                                <div>
                                  <span className="text-[var(--skin-muted)]">Bal: </span>
                                  <b className="text-[var(--skin-text)]">{formatMoney(acc.balance, cur)}</b>
                                </div>
                                <div>
                                  <span className="text-[var(--skin-muted)]">Eq: </span>
                                  <b className="text-[var(--skin-text)]">{formatMoney(acc.equity, cur)}</b>
                                </div>
                                <div>
                                  <span className="text-[var(--skin-muted)]">Free: </span>
                                  <b className="text-[var(--skin-text)]">{formatMoney(acc.freeMargin, cur)}</b>
                                </div>
                                <div>
                                  <span className="text-[var(--skin-muted)]">P/L: </span>
                                  <b style={{ color: accPnlColor }}>{formatMoney(acc.floatingProfit, cur, true)}</b>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[10px] font-mono text-[var(--skin-muted)]">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {acc.connected
                                    ? `Online ${formatDuration(acc.connectedSince, nowMs)}`
                                    : `Seen ${formatRelativeTime(acc.lastSeenAt, nowMs)}`}
                                </span>
                                <span>Open: {acc.positions?.length ?? acc.openPositions ?? 0}</span>
                                <span>Pend: {acc.pendingOrders?.length ?? 0}</span>
                                <span>Today: {acc.dailyQueuedCount}/{acc.maxDailyTrades}</span>
                                <span>Lot {acc.lotSize} · {acc.tpMode.toUpperCase()}</span>
                              </div>

                              {acc.accountLabel && acc.accountLabel !== acc.label && (
                                <div className="text-[10px] font-mono text-[var(--skin-muted)] mt-0.5 truncate">
                                  MT5: {acc.accountLabel}
                                </div>
                              )}
                              <div className="text-[10px] font-medium mt-0.5" style={{ color: stUi.color }}>
                                {acc.bridgeReason}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1 shrink-0">
                              {acc.kind === 'account' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void handlePatchAccount(
                                      acc.id,
                                      { enabled: !acc.enabled },
                                      acc.enabled
                                        ? `"${acc.label}" paused.`
                                        : `"${acc.label}" resumed.`
                                    )
                                  }
                                  className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] text-[10px] font-mono font-extrabold uppercase cursor-pointer"
                                  style={{
                                    backgroundColor: acc.enabled ? 'var(--skin-bull)' : 'var(--skin-inset)',
                                    color: acc.enabled ? '#FFFFFF' : 'var(--skin-muted)',
                                  }}
                                >
                                  {acc.enabled ? 'ON' : 'PAUSED'}
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={testingTarget !== null}
                                onClick={() => void handleSendTestPing(acc.id, acc.label)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[10px] font-mono font-bold text-[var(--skin-text)] hover:bg-[var(--skin-elevated)] cursor-pointer"
                              >
                                <Send className="w-3 h-3" />
                                <span>Ping</span>
                              </button>
                              {acc.kind === 'account' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => (isEditing ? setEditingId(null) : startEdit(acc))}
                                    title="Edit account"
                                    className="p-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleRotateAccountToken(acc.id, acc.label)}
                                    title="Rotate token"
                                    className="p-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] cursor-pointer"
                                  >
                                    <KeyRound className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleDeleteAccount(acc.id, acc.label)}
                                    title={confirmDeleteId === acc.id ? 'Tap again to remove' : 'Remove account'}
                                    className="p-1 rounded-[3px] border border-[var(--skin-border)] cursor-pointer"
                                    style={{
                                      backgroundColor:
                                        confirmDeleteId === acc.id ? 'var(--skin-bear)' : 'var(--skin-inset)',
                                      color: confirmDeleteId === acc.id ? '#FFFFFF' : 'var(--skin-bear)',
                                    }}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {isEditing && acc.kind === 'account' && (
                            <div className="pt-2 border-t border-dashed border-[var(--skin-border)]/60 space-y-2">
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                <label className="col-span-2 sm:col-span-3 flex flex-col gap-0.5">
                                  <span className="text-[9px] font-mono uppercase text-[var(--skin-muted)]">Label</span>
                                  <input
                                    type="text"
                                    maxLength={40}
                                    value={editLabel}
                                    onChange={(e) => setEditLabel(e.target.value)}
                                    className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[11px] font-mono font-bold text-[var(--skin-text)]"
                                  />
                                </label>
                                <label className="flex flex-col gap-0.5">
                                  <span className="text-[9px] font-mono uppercase text-[var(--skin-muted)]">Lot</span>
                                  <input
                                    type="text"
                                    dir="ltr"
                                    inputMode="decimal"
                                    autoComplete="off"
                                    spellCheck={false}
                                    value={editLot}
                                    onChange={(e) => setEditLot(sanitizeDecimalInput(e.target.value))}
                                    className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[11px] font-mono tabular-nums font-bold text-[var(--skin-text)]"
                                  />
                                </label>
                                <label className="flex flex-col gap-0.5">
                                  <span className="text-[9px] font-mono uppercase text-[var(--skin-muted)]">Target</span>
                                  <select
                                    value={editTpMode}
                                    onChange={(e) => setEditTpMode(e.target.value === 'tp1' ? 'tp1' : 'tp2')}
                                    className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[11px] font-mono font-bold text-[var(--skin-text)]"
                                  >
                                    <option value="tp2">TP2</option>
                                    <option value="tp1">TP1</option>
                                  </select>
                                </label>
                                <label className="flex flex-col gap-0.5">
                                  <span className="text-[9px] font-mono uppercase text-[var(--skin-muted)]">Max/Day</span>
                                  <input
                                    type="text"
                                    dir="ltr"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    spellCheck={false}
                                    value={editMaxDaily}
                                    onChange={(e) => setEditMaxDaily(sanitizeIntInput(e.target.value))}
                                    className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[11px] font-mono tabular-nums font-bold text-[var(--skin-text)]"
                                  />
                                </label>
                                <label className="flex flex-col gap-0.5">
                                  <span className="text-[9px] font-mono uppercase text-[var(--skin-muted)]">Prefix</span>
                                  <input
                                    type="text"
                                    maxLength={10}
                                    value={editPrefix}
                                    onChange={(e) => setEditPrefix(e.target.value)}
                                    className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[11px] font-mono text-[var(--skin-text)]"
                                  />
                                </label>
                                <label className="flex flex-col gap-0.5">
                                  <span className="text-[9px] font-mono uppercase text-[var(--skin-muted)]">Suffix</span>
                                  <input
                                    type="text"
                                    maxLength={10}
                                    value={editSuffix}
                                    onChange={(e) => setEditSuffix(e.target.value)}
                                    className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[11px] font-mono text-[var(--skin-text)]"
                                  />
                                </label>
                              </div>
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[10px] font-mono text-[var(--skin-muted)] cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void handlePatchAccount(
                                      acc.id,
                                      {
                                        label: editLabel.trim(),
                                        lotSize: Number.parseFloat(editLot),
                                        tpMode: editTpMode,
                                        maxDailyTrades: Number.parseInt(editMaxDaily, 10),
                                        symbolPrefix: editPrefix.trim(),
                                        symbolSuffix: editSuffix.trim(),
                                      },
                                      `"${editLabel.trim() || acc.label}" updated.`
                                    )
                                  }
                                  className="funky-btn-primary px-2.5 py-1 rounded-[3px] text-[10px] font-display font-extrabold uppercase cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================= TAB 2: RULES ============================= */}
          {activeTab === 'rules' && (
            <div className="space-y-3.5">
              {/* Same-Price Execution & Pending Order Fallback */}
              <div className="p-3.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                      Same-Price Entry + Pending Fallback
                    </div>
                    <div className="text-[11px] text-[var(--skin-muted)] mt-0.5 leading-snug">
                      ARK ALGO, AMB-2.0 &amp; AMB — agar price signal entry par hai to direct market fill, warna exact price par{' '}
                      <b className="text-[var(--skin-text)]">LIMIT/STOP</b> pending order lag kar wait karega. Price bhaag jaane ya time khatam hone par auto-cancel.
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={samePriceEnabled}
                    onClick={() => setSamePriceEnabled((v) => !v)}
                    className="px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] text-[10.5px] font-mono font-extrabold uppercase shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: samePriceEnabled ? 'var(--skin-bull)' : 'var(--skin-inset)',
                      color: samePriceEnabled ? '#FFFFFF' : 'var(--skin-muted)',
                    }}
                  >
                    {samePriceEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-mono uppercase text-[var(--skin-muted)]">
                      Pending Wait Time (2–5 min)
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {[2, 3, 4, 5].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setExpiryMin(m)}
                          className="py-1.5 rounded-[3px] border border-[var(--skin-border)] text-xs font-mono font-extrabold cursor-pointer"
                          style={{
                            backgroundColor: expiryMin === m ? 'var(--skin-accent)' : 'var(--skin-inset)',
                            color: expiryMin === m ? 'var(--skin-accent-ink)' : 'var(--skin-text)',
                          }}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-mono uppercase text-[var(--skin-muted)]">
                      Direct Fill Tolerance ($)
                    </span>
                    <input
                      type="text"
                      dir="ltr"
                      inputMode="decimal"
                      autoComplete="off"
                      spellCheck={false}
                      value={toleranceInput}
                      onChange={(e) => setToleranceInput(sanitizeDecimalInput(e.target.value))}
                      className="px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono tabular-nums font-bold text-[var(--skin-text)]"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-mono uppercase text-[var(--skin-muted)]">
                      Auto-Cancel at TP (%)
                    </span>
                    <input
                      type="text"
                      dir="ltr"
                      inputMode="numeric"
                      autoComplete="off"
                      spellCheck={false}
                      value={cancelTpPctInput}
                      onChange={(e) => setCancelTpPctInput(sanitizeIntInput(e.target.value))}
                      className="px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono tabular-nums font-bold text-[var(--skin-text)]"
                    />
                  </label>
                </div>
              </div>

              {/* Synced 3-Stage Smart BE+ */}
              <div className="p-3.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                      Synced 3-Stage Smart BE+ (Panel ↔ MT5)
                    </div>
                    <div className="text-[11px] text-[var(--skin-muted)] mt-0.5 leading-snug">
                      Panel aur MT5 EA v3.00 dono bilkul same jagah par break-even aur profit lock lagayenge (broker SL + virtual tick guard).
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={beSyncEnabled}
                    onClick={() => setBeSyncEnabled((v) => !v)}
                    className="px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] text-[10.5px] font-mono font-extrabold uppercase shrink-0 cursor-pointer"
                    style={{
                      backgroundColor: beSyncEnabled ? 'var(--skin-bull)' : 'var(--skin-inset)',
                      color: beSyncEnabled ? '#FFFFFF' : 'var(--skin-muted)',
                    }}
                  >
                    {beSyncEnabled ? 'SYNC ON' : 'OFF'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-2.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] space-y-2">
                    <div className="text-[10px] font-mono font-extrabold uppercase text-[var(--skin-bull)]">
                      Stage 1 · Fast BE+
                    </div>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[9.5px] font-mono text-[var(--skin-muted)]">Trigger Move ($)</span>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="decimal"
                        autoComplete="off"
                        spellCheck={false}
                        value={beS1TrigInput}
                        onChange={(e) => setBeS1TrigInput(sanitizeDecimalInput(e.target.value))}
                        className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono tabular-nums font-bold text-[var(--skin-text)]"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[9.5px] font-mono text-[var(--skin-muted)]">Lock Profit (+$)</span>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="decimal"
                        autoComplete="off"
                        spellCheck={false}
                        value={beS1LockInput}
                        onChange={(e) => setBeS1LockInput(sanitizeDecimalInput(e.target.value))}
                        className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono tabular-nums font-bold text-[var(--skin-text)]"
                      />
                    </label>
                  </div>

                  <div className="p-2.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] space-y-2">
                    <div className="text-[10px] font-mono font-extrabold uppercase text-[var(--skin-accent)]">
                      Stage 2 · Peak Lock
                    </div>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[9.5px] font-mono text-[var(--skin-muted)]">Trigger Move ($)</span>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="decimal"
                        autoComplete="off"
                        spellCheck={false}
                        value={beS2TrigInput}
                        onChange={(e) => setBeS2TrigInput(sanitizeDecimalInput(e.target.value))}
                        className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono tabular-nums font-bold text-[var(--skin-text)]"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[9.5px] font-mono text-[var(--skin-muted)]">Lock Peak (%)</span>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        autoComplete="off"
                        spellCheck={false}
                        value={beS2PctInput}
                        onChange={(e) => setBeS2PctInput(sanitizeIntInput(e.target.value))}
                        className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono tabular-nums font-bold text-[var(--skin-text)]"
                      />
                    </label>
                  </div>

                  <div className="p-2.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] space-y-2">
                    <div className="text-[10px] font-mono font-extrabold uppercase text-[var(--skin-pop)]">
                      Stage 3 · Harvest
                    </div>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[9.5px] font-mono text-[var(--skin-muted)]">Trigger Move ($)</span>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="decimal"
                        autoComplete="off"
                        spellCheck={false}
                        value={beS3TrigInput}
                        onChange={(e) => setBeS3TrigInput(sanitizeDecimalInput(e.target.value))}
                        className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono tabular-nums font-bold text-[var(--skin-text)]"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[9.5px] font-mono text-[var(--skin-muted)]">Lock Peak (%)</span>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        autoComplete="off"
                        spellCheck={false}
                        value={beS3PctInput}
                        onChange={(e) => setBeS3PctInput(sanitizeIntInput(e.target.value))}
                        className="px-2 py-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono tabular-nums font-bold text-[var(--skin-text)]"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Master Bridge Defaults */}
              <div className="p-3.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                    Master Bridge Defaults
                  </div>
                  <span className="text-[10px] font-mono text-[var(--skin-muted)]">
                    Master Today: {status?.dailyQueuedCount ?? 0}/{status?.config.maxDailyTrades ?? 5}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-mono uppercase text-[var(--skin-muted)]">Lot Size</span>
                    <input
                      type="text"
                      dir="ltr"
                      inputMode="decimal"
                      autoComplete="off"
                      spellCheck={false}
                      value={lotInput}
                      onChange={(e) => setLotInput(sanitizeDecimalInput(e.target.value))}
                      className="px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono tabular-nums font-bold text-[var(--skin-text)]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-mono uppercase text-[var(--skin-muted)]">Auto Exit</span>
                    <select
                      value={tpMode}
                      onChange={(e) => setTpMode(e.target.value === 'tp1' ? 'tp1' : 'tp2')}
                      className="px-2 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono font-bold text-[var(--skin-text)]"
                    >
                      <option value="tp2">Full TP (TP2)</option>
                      <option value="tp1">TP1 Safe</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] font-mono uppercase text-[var(--skin-muted)]">Max / Day</span>
                    <input
                      type="text"
                      dir="ltr"
                      inputMode="numeric"
                      autoComplete="off"
                      spellCheck={false}
                      value={maxDailyInput}
                      onChange={(e) => setMaxDailyInput(sanitizeIntInput(e.target.value))}
                      className="px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono tabular-nums font-bold text-[var(--skin-text)]"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] font-mono uppercase text-[var(--skin-muted)]">Prefix</span>
                      <input
                        type="text"
                        maxLength={10}
                        value={prefixInput}
                        onChange={(e) => setPrefixInput(e.target.value)}
                        className="px-2 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono text-[var(--skin-text)]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] font-mono uppercase text-[var(--skin-muted)]">Suffix</span>
                      <input
                        type="text"
                        maxLength={10}
                        placeholder="m"
                        value={suffixInput}
                        onChange={(e) => setSuffixInput(e.target.value)}
                        className="px-2 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-xs font-mono text-[var(--skin-text)]"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={closingTarget !== null || !status?.tokenConfigured}
                    onClick={() => void handleCloseAllPositions('ALL')}
                    className="funky-btn-crimson inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] text-[10.5px] font-display font-extrabold uppercase disabled:opacity-45 cursor-pointer"
                  >
                    <Power className="w-3 h-3" />
                    <span>
                      {closingTarget === 'ALL'
                        ? 'Closing...'
                        : confirmCloseTarget === 'ALL'
                        ? 'Tap Again to Close All'
                        : 'Close All EAs'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveConfig()}
                    className="funky-btn-primary px-3.5 py-1.5 rounded-[3px] text-[10.5px] font-display font-extrabold uppercase cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save Rules & Defaults'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ============================= TAB 3: SETUP ============================= */}
          {activeTab === 'setup' && (
            <div className="space-y-3.5">
              <div className="p-3.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                    Download MT5 EA Bridge (v3.00)
                  </div>
                  <span className="text-[10px] font-mono text-[var(--skin-muted)]">
                    {status?.tokenSource === 'env'
                      ? 'Master Token: Env'
                      : status?.masterTokenConfigured
                      ? 'Master Token: Active'
                      : 'No Token'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0 px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[11px] font-mono text-[var(--skin-text)] truncate">
                    {serverUrl}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy('url', serverUrl)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[11px] font-mono font-bold text-[var(--skin-text)] cursor-pointer shrink-0"
                  >
                    {copiedKey === 'url' ? <Check className="w-3.5 h-3.5 text-[var(--skin-bull)]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'url' ? 'Copied' : 'Copy URL'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={() => void handleDownloadEa()}
                    className="funky-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[3px] text-[11px] font-display font-extrabold uppercase cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{downloading ? 'Downloading...' : 'Download ArkAlgo_MT5_Bridge.mq5 (v3.00)'}</span>
                  </button>

                  {status?.tokenSource !== 'env' && (
                    <button
                      type="button"
                      disabled={rotating}
                      onClick={() => void handleGenerateMasterToken()}
                      className="funky-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 rounded-[3px] text-[11px] font-display font-extrabold uppercase cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>
                        {rotating
                          ? 'Generating...'
                          : status?.masterTokenConfigured
                          ? 'Rotate Master Token'
                          : 'Generate Master Token'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setAddFormOpen(true);
                      setActiveTab('live');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[11px] font-display font-extrabold uppercase text-[var(--skin-text)] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Account Token</span>
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] space-y-2">
                <div className="text-xs font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                  4-Step Setup Guide (Hinglish)
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-[11.5px] text-[var(--skin-muted)] leading-relaxed">
                  <li>
                    <b className="text-[var(--skin-text)]">Naya v3.00 EA download &amp; compile karein:</b>{' '}
                    <code className="font-mono text-[var(--skin-text)]">ArkAlgo_MT5_Bridge.mq5</code> ko MT5 →{' '}
                    <b>MQL5 → Experts</b> me paste karke MetaEditor me <b>Compile</b> karein (F7). Purana v2.x replace karna zaroori hai tabhi live Balance/Equity/P&amp;L, pending order countdown aur synced 3-Stage BE+ chalega.
                  </li>
                  <li>
                    <b className="text-[var(--skin-text)]">WebRequest Allow karein:</b> MT5 →{' '}
                    <b>Tools → Options → Expert Advisors</b> me <b>Allow WebRequest for listed URL</b> ON karke upar wala Server URL add karein aur toolbar me <b>Algo Trading</b> ON karein.
                  </li>
                  <li>
                    <b className="text-[var(--skin-text)]">Token lagayein:</b> EA ko chart par drag karein, <b>InpServerUrl</b> me upar wala URL aur <b>InpBridgeToken</b> me apna Token paste karein (har account ke liye alag token banana ho to <b>+ Add Account Token</b> dabayein).
                  </li>
                  <li>
                    <b className="text-[var(--skin-text)]">Verify karein:</b> <b>Live</b> tab me <b>Ping All</b> dabayein — 2–3 second me Balance, Equity, Free Margin aur <b>TEST OK</b> dikh jayega.
                  </li>
                </ol>
              </div>
            </div>
          )}

          {/* ============================= TAB 4: LOG ============================= */}
          {activeTab === 'log' && (
            <div className="p-3.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-canvas)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-display font-extrabold uppercase tracking-wider text-[var(--skin-text)]">
                  Recent Execution Log
                </div>
                <button
                  type="button"
                  onClick={() => void refreshStatus()}
                  className="inline-flex items-center gap-1 text-[10.5px] font-mono text-[var(--skin-muted)] hover:text-[var(--skin-text)] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Refresh</span>
                </button>
              </div>

              {!status || status.logs.length === 0 ? (
                <div className="text-[11px] text-[var(--skin-muted)] py-5 text-center">
                  No MT5 commands queued yet.
                </div>
              ) : (
                <div className="divide-y divide-[var(--skin-border)]/40">
                  {status.logs.slice(0, 30).map((item) => {
                    const st = STATUS_STYLE[item.status];
                    const badge = engineBadgeFromText(item.engine, item.signalId);
                    return (
                      <div
                        key={item.commandId}
                        className="py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-extrabold uppercase text-white shrink-0"
                              style={{ backgroundColor: badge.color }}
                            >
                              {badge.label}
                            </span>
                            {item.targetAccountLabel && (
                              <span className="px-1.5 py-0.5 rounded-[2px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[9.5px] font-bold text-[var(--skin-text)]">
                                {item.targetAccountLabel}
                              </span>
                            )}
                            <span className="font-bold text-[var(--skin-text)]">
                              {item.dryRun
                                ? 'TEST PING'
                                : item.action === 'CANCEL_ORDER'
                                ? `CANCEL PENDING #${item.targetTicket || item.ticket || ''}`
                                : item.action === 'CLOSE'
                                ? item.targetTicket
                                  ? `CLOSE #${item.targetTicket}`
                                  : `CLOSE ${item.symbol} (${item.closeReason || 'EXIT'})`
                                : item.action === 'MODIFY_SL'
                                ? `BE+ / TRAIL ${item.symbol} ${item.side}`
                                : `${item.symbol} ${item.side} (${item.timeframe})`}
                            </span>
                          </div>
                          {!item.dryRun && item.action === 'MODIFY_SL' && (
                            <span className="text-[var(--skin-muted)]">
                              SL → {item.stopLoss}
                              {item.trailLabel ? ` · ${item.trailLabel}` : ''}
                            </span>
                          )}
                          {!item.dryRun &&
                            item.action !== 'CLOSE' &&
                            item.action !== 'MODIFY_SL' &&
                            item.action !== 'CANCEL_ORDER' && (
                              <span className="text-[var(--skin-muted)]">
                                Entry {item.entry} · Lot {item.lotSize} · SL {item.stopLoss} · TP {item.takeProfit}
                              </span>
                            )}
                          {item.ticket && <span className="text-[var(--skin-bull)] ml-2">#{item.ticket}</span>}
                          {item.error && (
                            <div
                              className={`text-[10px] truncate max-w-md ${
                                item.status === 'CLOSED' || item.status === 'MODIFIED'
                                  ? 'text-[var(--skin-bull)]'
                                  : 'text-[var(--skin-bear)]'
                              }`}
                            >
                              {item.error}
                            </div>
                          )}
                        </div>
                        <span
                          className="px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-extrabold uppercase shrink-0"
                          style={{ backgroundColor: st.bg, color: st.color }}
                        >
                          {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
