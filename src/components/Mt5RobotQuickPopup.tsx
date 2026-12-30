import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  RefreshCw,
  Settings2,
  WifiOff,
  X,
} from 'lucide-react';
import type { Mt5BridgeState, Mt5StatusPayload } from './Mt5AutoTradeModal';
import { summarizeMt5Portfolio } from '../utils/mt5BridgeRules';

interface Mt5RobotQuickPopupProps {
  authToken: string;
  status: Mt5StatusPayload | null;
  onStatusChange: (next: Mt5StatusPayload) => void;
  onOpenFullManager: () => void;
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

function formatAgo(ts: number | null, nowMs: number): string {
  if (!ts) return 'Never seen';
  const sec = Math.max(0, Math.round((nowMs - ts) / 1000));
  if (sec < 4) return 'Just now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  return `${hr}h ${min % 60}m ago`;
}

function stateMeta(state: Mt5BridgeState) {
  switch (state) {
    case 'READY':
      return { color: 'var(--skin-bull)', label: 'READY', Icon: CheckCircle2 };
    case 'PAUSED':
      return { color: 'var(--skin-pop)', label: 'PAUSED', Icon: AlertTriangle };
    case 'LIMIT_REACHED':
      return { color: 'var(--skin-pop)', label: 'LIMIT', Icon: AlertTriangle };
    case 'NO_TOKEN':
      return { color: 'var(--skin-muted)', label: 'SETUP', Icon: Bot };
    default:
      return { color: 'var(--skin-bear)', label: 'OFFLINE', Icon: WifiOff };
  }
}

export const Mt5RobotQuickPopup: React.FC<Mt5RobotQuickPopupProps> = ({
  authToken,
  status,
  onStatusChange,
  onOpenFullManager,
}) => {
  const [open, setOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);

  const fetchLatest = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/mt5/status', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as Mt5StatusPayload;
      if (data.ok) onStatusChange(data);
    } catch {
      // Ignore transient network errors
    } finally {
      setRefreshing(false);
    }
  }, [authToken, onStatusChange]);

  useEffect(() => {
    if (!open) return;
    void fetchLatest();
    const pollId = window.setInterval(() => {
      void fetchLatest();
    }, 2500);
    const clockId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(pollId);
      window.clearInterval(clockId);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, fetchLatest]);

  const accounts = [...(status?.accounts ?? [])].sort((a, b) => {
    if (a.connected !== b.connected) return a.connected ? -1 : 1;
    return (b.lastSeenAt ?? 0) - (a.lastSeenAt ?? 0);
  });
  const onlineEaCount = status?.onlineEaCount ?? (status?.heartbeat.connected ? 1 : 0);
  const readyEaCount =
    status?.readyEaCount ?? (status?.config.enabled && status?.heartbeat.connected ? 1 : 0);
  const bridgeState: Mt5BridgeState =
    status?.bridgeState ??
    (!status?.tokenConfigured
      ? 'NO_TOKEN'
      : onlineEaCount === 0
      ? 'OFFLINE'
      : !status?.config.enabled
      ? 'PAUSED'
      : 'READY');
  const verdictUi = stateMeta(bridgeState);
  const portfolio = summarizeMt5Portfolio(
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
  );
  const pnlColor =
    portfolio.totalFloatingProfit === null
      ? 'var(--skin-muted)'
      : portfolio.totalFloatingProfit > 0
      ? 'var(--skin-bull)'
      : portfolio.totalFloatingProfit < 0
      ? 'var(--skin-bear)'
      : 'var(--skin-text)';
  const curSym = portfolio.currency === 'USD' ? '$' : `${portfolio.currency} `;

  const dotColor =
    bridgeState === 'READY'
      ? 'var(--skin-bull)'
      : onlineEaCount > 0
      ? 'var(--skin-pop)'
      : 'var(--skin-bear)';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`MT5 EA status: ${onlineEaCount} online`}
        title={
          onlineEaCount > 0
            ? `${onlineEaCount} EA Online (${readyEaCount} Ready)`
            : 'MT5 EA Offline'
        }
        className="funky-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[3px] cursor-pointer shrink-0"
      >
        <span className="relative inline-flex items-center justify-center">
          <Bot className="w-4 h-4" style={{ color: onlineEaCount > 0 ? dotColor : 'var(--skin-muted)' }} />
          <span
            className={`absolute -top-0.5 -right-1 w-2 h-2 rounded-full border border-[var(--skin-panel)] ${
              onlineEaCount > 0 ? 'animate-pulse' : ''
            }`}
            style={{ backgroundColor: dotColor }}
          />
        </span>
        <span
          className="text-[11px] font-mono font-extrabold tabular-nums leading-none whitespace-nowrap"
          style={{ color: onlineEaCount > 0 ? dotColor : 'var(--skin-muted)' }}
        >
          <span className="hidden sm:inline">
            {onlineEaCount > 0 ? `${onlineEaCount} EA Online` : 'EA Offline'}
          </span>
          <span className="sm:hidden">
            {onlineEaCount > 0 ? `${onlineEaCount} EA` : '0 EA'}
          </span>
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/50"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Live MT5 EA Status"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] rounded-[4px] border-2 border-[var(--skin-border)] bg-[var(--skin-panel)] shadow-[var(--skin-pop-shadow)] overflow-hidden"
          >
            {/* Header */}
            <div className="px-3.5 py-2.5 border-b-2 border-[var(--skin-border)] bg-[var(--skin-header)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Bot className="w-4 h-4 shrink-0" style={{ color: verdictUi.color }} />
                <div className="text-xs font-display font-extrabold uppercase tracking-wide text-[var(--skin-text)] truncate">
                  {onlineEaCount} EA Online
                </div>
                <span
                  className="px-1.5 py-0.5 rounded-[2px] text-[9.5px] font-mono font-extrabold uppercase shrink-0"
                  style={{
                    backgroundColor: verdictUi.color,
                    color:
                      bridgeState === 'PAUSED' || bridgeState === 'LIMIT_REACHED'
                        ? 'var(--skin-pop-ink)'
                        : '#FFFFFF',
                  }}
                >
                  {verdictUi.label}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close EA popup"
                className="p-1 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-inset)] text-[var(--skin-text)] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 24/7 Server Auto-Engine Status Line */}
            {status?.serverAutoEngine && (
              <div className="px-3.5 py-2 border-b border-[var(--skin-border)] bg-[var(--skin-inset)] flex items-center justify-between gap-2 text-[10px] font-mono">
                <span className="inline-flex items-center gap-1.5 font-bold text-[var(--skin-text)]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      status.serverAutoEngine.running ? 'animate-pulse' : ''
                    }`}
                    style={{
                      backgroundColor: status.serverAutoEngine.running
                        ? 'var(--skin-bull)'
                        : 'var(--skin-bear)',
                    }}
                  />
                  Server 24/7:{' '}
                  <span
                    style={{
                      color: status.serverAutoEngine.running
                        ? 'var(--skin-bull)'
                        : 'var(--skin-bear)',
                    }}
                  >
                    {status.serverAutoEngine.running ? 'ALWAYS ON' : 'STOPPED'}
                  </span>
                </span>
                <span className="text-[var(--skin-muted)] truncate">
                  {status.serverAutoEngine.lastScanAt
                    ? `${status.serverAutoEngine.lastSource || 'LIVE'} · ${formatAgo(
                        status.serverAutoEngine.lastScanAt,
                        nowMs
                      )}`
                    : 'Starting…'}
                </span>
              </div>
            )}

            {/* Live Portfolio Summary Strip */}
            {(portfolio.totalBalance !== null ||
              portfolio.totalFloatingProfit !== null ||
              portfolio.totalOpenPositions > 0 ||
              portfolio.totalPendingOrders > 0) && (
              <div className="px-3.5 py-2 border-b border-[var(--skin-border)] bg-[var(--skin-canvas)] grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
                <div>
                  <div className="text-[9px] uppercase text-[var(--skin-muted)]">Balance</div>
                  <div className="text-[11px] font-extrabold text-[var(--skin-text)] truncate">
                    {portfolio.totalBalance !== null ? `${curSym}${portfolio.totalBalance.toFixed(0)}` : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-[var(--skin-muted)]">Live P/L</div>
                  <div className="text-[11px] font-extrabold truncate" style={{ color: pnlColor }}>
                    {portfolio.totalFloatingProfit !== null
                      ? `${portfolio.totalFloatingProfit > 0 ? '+' : portfolio.totalFloatingProfit < 0 ? '-' : ''}${curSym}${Math.abs(portfolio.totalFloatingProfit).toFixed(2)}`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-[var(--skin-muted)]">Open / Pend</div>
                  <div className="text-[11px] font-extrabold text-[var(--skin-text)]">
                    {portfolio.totalOpenPositions}
                    <span className="text-[var(--skin-muted)] font-normal">/</span>
                    <span style={{ color: portfolio.totalPendingOrders > 0 ? 'var(--skin-pop)' : 'var(--skin-text)' }}>
                      {portfolio.totalPendingOrders}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Compact EA List */}
            {accounts.length > 0 ? (
              <div className="max-h-60 overflow-y-auto divide-y divide-[var(--skin-border)]/40">
                {accounts.map((acc) => {
                  const aUi = stateMeta(acc.bridgeState);
                  const aCur = acc.currency === 'USD' || !acc.currency ? '$' : `${acc.currency} `;
                  const aPnlColor =
                    typeof acc.floatingProfit !== 'number'
                      ? 'var(--skin-muted)'
                      : acc.floatingProfit > 0
                      ? 'var(--skin-bull)'
                      : acc.floatingProfit < 0
                      ? 'var(--skin-bear)'
                      : 'var(--skin-text)';
                  return (
                    <div key={acc.id} className="px-3.5 py-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              acc.connected ? 'animate-pulse' : ''
                            }`}
                            style={{
                              backgroundColor: acc.connected ? aUi.color : 'var(--skin-bear)',
                            }}
                          />
                          <span className="text-[11.5px] font-display font-extrabold text-[var(--skin-text)] truncate">
                            {acc.label}
                          </span>
                        </div>
                        <span
                          className="text-[9.5px] font-mono font-extrabold uppercase shrink-0"
                          style={{ color: aUi.color }}
                        >
                          {acc.connected ? aUi.label : 'OFFLINE'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-mono tabular-nums text-[var(--skin-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" />
                          {acc.connected
                            ? formatDuration(acc.connectedSince, nowMs)
                            : formatAgo(acc.lastSeenAt, nowMs)}
                        </span>
                        {acc.balance !== null && <span>{aCur}{acc.balance.toFixed(0)}</span>}
                        {typeof acc.floatingProfit === 'number' && (
                          <span className="font-bold" style={{ color: aPnlColor }}>
                            {acc.floatingProfit > 0 ? '+' : acc.floatingProfit < 0 ? '-' : ''}
                            {aCur}{Math.abs(acc.floatingProfit).toFixed(2)}
                          </span>
                        )}
                        <span>Open {acc.positions?.length ?? acc.openPositions ?? 0}</span>
                        {(acc.pendingOrders?.length ?? 0) > 0 && (
                          <span style={{ color: 'var(--skin-pop)' }}>
                            Pend {acc.pendingOrders?.length ?? 0}
                          </span>
                        )}
                        <span>
                          Today {acc.dailyQueuedCount}/{acc.maxDailyTrades}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="px-3.5 py-5 text-center text-[11px] font-mono text-[var(--skin-muted)]">
                No EAs connected
              </div>
            )}

            {/* Footer Actions */}
            <div className="px-3.5 py-2.5 border-t border-[var(--skin-border)] bg-[var(--skin-inset)] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void fetchLatest()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[3px] border border-[var(--skin-border)] bg-[var(--skin-panel)] text-[10.5px] font-mono font-bold text-[var(--skin-text)] cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenFullManager();
                }}
                className="funky-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-[10.5px] font-display font-extrabold uppercase cursor-pointer"
              >
                <Settings2 className="w-3 h-3" />
                <span>Manage EAs</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
