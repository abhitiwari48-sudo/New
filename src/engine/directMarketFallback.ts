import { getPairSpec, roundForPair, type PairSymbol } from '../config/pairs';
import type { Candle, LiveTick, MarketResponse, Timeframe } from '../types/trading';

const OKX_BAR: Record<Timeframe, string> = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '30m': '30m',
  '1h': '1H',
  '4h': '4H',
  '1d': '1D',
};

function parseOkxRows(rows: string[][], decimals: number): Candle[] {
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
      open: roundForPair(open, { decimals } as never),
      high: roundForPair(high, { decimals } as never),
      low: roundForPair(low, { decimals } as never),
      close: roundForPair(close, { decimals } as never),
      volume: Math.max(1, Number((volume * 100).toFixed(2))),
    });
  }
  return out;
}

async function fetchDirectOkxCandles(
  interval: Timeframe,
  limit: number,
  instId: string,
  decimals: number,
  signal?: AbortSignal
): Promise<Candle[] | null> {
  const bar = OKX_BAR[interval];
  const byTime = new Map<number, Candle>();
  let after: string | undefined;
  const pages = Math.min(30, Math.ceil(limit / 300));
  const deadline = Date.now() + 18_000;

  for (let p = 0; p < pages && byTime.size < limit; p++) {
    if (p > 0 && Date.now() > deadline) break;
    const endpoint = p < 4 ? 'candles' : 'history-candles';
    const url = `https://www.okx.com/api/v5/market/${endpoint}?instId=${encodeURIComponent(
      instId
    )}&bar=${encodeURIComponent(bar)}&limit=${Math.min(300, limit)}${
      after ? `&after=${encodeURIComponent(after)}` : ''
    }`;

    try {
      const res = await fetch(url, { signal });
      if (!res.ok) break;
      const json = (await res.json()) as { data?: string[][] };
      if (!Array.isArray(json.data) || json.data.length === 0) break;

      const parsed = parseOkxRows(json.data, decimals);
      let added = 0;
      for (const c of parsed) {
        if (!byTime.has(c.time)) {
          byTime.set(c.time, c);
          added++;
        }
      }
      const oldest = json.data[json.data.length - 1]?.[0];
      if (!oldest || oldest === after || added === 0) break;
      after = oldest;
    } catch {
      break;
    }
  }

  const sorted = [...byTime.values()].sort((a, b) => a.time - b.time);
  return sorted.length >= 30 ? sorted.slice(-limit) : null;
}

async function fetchDirectBinanceCandles(
  binanceSymbol: string,
  interval: Timeframe,
  limit: number,
  decimals: number,
  marketType: 'spot' | 'futures' = 'spot',
  signal?: AbortSignal
): Promise<Candle[] | null> {
  const byTime = new Map<number, Candle>();
  let endTime: number | undefined;
  const pages = Math.min(10, Math.ceil(limit / 1000));
  const baseUrl =
    marketType === 'futures'
      ? 'https://fapi.binance.com/fapi/v1/klines'
      : 'https://data-api.binance.vision/api/v3/klines';

  for (let p = 0; p < pages && byTime.size < limit; p++) {
    const url = `${baseUrl}?symbol=${encodeURIComponent(binanceSymbol)}&interval=${encodeURIComponent(
      interval
    )}&limit=${Math.min(1000, limit)}${endTime ? `&endTime=${endTime}` : ''}`;

    try {
      const res = await fetch(url, { signal });
      if (!res.ok) break;
      const raw = (await res.json()) as unknown[];
      if (!Array.isArray(raw) || raw.length === 0) break;

      let earliest = Infinity;
      for (const row of raw) {
        if (!Array.isArray(row) || row.length < 6) continue;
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
        if (time < earliest) earliest = time;
        byTime.set(time, {
          time,
          open: Number(open.toFixed(decimals)),
          high: Number(high.toFixed(decimals)),
          low: Number(low.toFixed(decimals)),
          close: Number(close.toFixed(decimals)),
          volume: Math.max(1, Number((volume * 100).toFixed(2))),
        });
      }
      if (!Number.isFinite(earliest)) break;
      endTime = earliest - 1;
    } catch {
      break;
    }
  }

  const sorted = [...byTime.values()].sort((a, b) => a.time - b.time);
  return sorted.length >= 30 ? sorted.slice(-limit) : null;
}

function alignDirectCandlesToSpot(candles: Candle[], spotPrice: number, decimals: number): Candle[] {
  if (!Number.isFinite(spotPrice) || candles.length === 0) return candles;
  const last = candles[candles.length - 1];
  const offset = spotPrice - last.close;
  if (!Number.isFinite(offset) || Math.abs(offset) > spotPrice * 0.05) return candles;
  return candles.map((c, idx) => {
    const o = Number((c.open + offset).toFixed(decimals));
    const h = Number((c.high + offset).toFixed(decimals));
    const l = Number((c.low + offset).toFixed(decimals));
    const cl =
      idx === candles.length - 1
        ? Number(spotPrice.toFixed(decimals))
        : Number((c.close + offset).toFixed(decimals));
    return {
      ...c,
      open: o,
      high: Math.max(h, o, cl),
      low: Math.min(l, o, cl),
      close: cl,
    };
  });
}

export async function fetchDirectBrowserMarket(
  interval: Timeframe,
  limit: number,
  signal?: AbortSignal,
  authToken?: string | null,
  symbol: PairSymbol = 'XAUUSD'
): Promise<MarketResponse | null> {
  const spec = getPairSpec(symbol);
  const d = spec.decimals;
  let rawCandles: Candle[] | null = null;
  let provider = '';

  if (symbol === 'XAUUSD') {
    rawCandles = await fetchDirectOkxCandles(interval, limit, 'XAUT-USDT', d, signal);
    provider = 'OKX XAUT/USD';
    if (!rawCandles) {
      rawCandles = await fetchDirectOkxCandles(interval, limit, 'XAU-USDT-SWAP', d, signal);
      provider = 'OKX XAU-SWAP';
    }
    if (!rawCandles) {
      rawCandles = await fetchDirectBinanceCandles('PAXGUSDT', interval, limit, d, 'spot', signal);
      provider = 'Binance PAXG/USD';
    }
  } else if (symbol === 'XAGUSD') {
    rawCandles = await fetchDirectBinanceCandles('XAGUSDT', interval, limit, d, 'futures', signal);
    provider = 'Binance XAG/USD';
    if (!rawCandles) {
      rawCandles = await fetchDirectOkxCandles(interval, limit, 'XAG-USDT-SWAP', d, signal);
      provider = 'OKX XAG-SWAP';
    }
  } else if (symbol === 'XPTUSD') {
    rawCandles = await fetchDirectOkxCandles(interval, limit, 'XPT-USDT-SWAP', d, signal);
    provider = 'OKX XPT/USD';
  } else if (symbol === 'WTIUSD') {
    rawCandles = await fetchDirectOkxCandles(interval, limit, 'CL-USDT-SWAP', d, signal);
    provider = 'OKX WTI/USD';
  } else if (symbol === 'EURUSD') {
    rawCandles = await fetchDirectBinanceCandles('EURUSDT', interval, limit, d, 'spot', signal);
    provider = 'Binance EUR/USD';
    if (!rawCandles) {
      rawCandles = await fetchDirectBinanceCandles('EURIUSDT', interval, limit, d, 'spot', signal);
      provider = 'Binance EURI/USD';
    }
  } else if (spec.category === 'Crypto') {
    if (spec.okxInstId) {
      rawCandles = await fetchDirectOkxCandles(interval, limit, spec.okxInstId, d, signal);
      provider = `OKX ${spec.label}`;
    }
    if (!rawCandles && spec.binanceSymbol) {
      rawCandles = await fetchDirectBinanceCandles(
        spec.binanceSymbol,
        interval,
        limit,
        d,
        'spot',
        signal
      );
      provider = `Binance ${spec.label}`;
    }
  }

  if (!rawCandles || rawCandles.length === 0) return null;

  let spotTick: LiveTick | null = null;
  if (authToken) {
    try {
      const tickRes = await fetch(`/api/market/tick?symbol=${encodeURIComponent(symbol)}`, {
        headers: { Authorization: `Bearer ${authToken}` },
        signal,
      });
      if (tickRes.ok) {
        const parsed = (await tickRes.json()) as LiveTick;
        if (parsed.isLive && Number.isFinite(parsed.price)) {
          spotTick = parsed;
        }
      }
    } catch {
      // Proceed with direct feed price
    }
  }

  const candles = spotTick ? alignDirectCandlesToSpot(rawCandles, spotTick.price, d) : rawCandles;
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

  const price = spotTick ? spotTick.price : last.close;
  const change = Number((price - ref.open).toFixed(d));
  const changePct = ref.open > 0 ? Number(((change / ref.open) * 100).toFixed(2)) : 0;
  const halfSpread = spec.defaultSpread / 2;

  return {
    symbol,
    interval,
    isLive: true,
    source: spotTick
      ? `LIVE Spot ${spec.label} + ${provider}`
      : `LIVE Direct Feed (${provider})`,
    summary: {
      price,
      bid: spotTick ? spotTick.bid : Number((price - halfSpread).toFixed(d)),
      ask: spotTick ? spotTick.ask : Number((price + halfSpread).toFixed(d)),
      spread: spotTick ? spotTick.spread : spec.defaultSpread,
      change,
      changePct,
      high24h: Number(Math.max(high24h, price).toFixed(d)),
      low24h: Number(Math.min(low24h, price).toFixed(d)),
      updatedAt: spotTick ? spotTick.ts : Date.now(),
    },
    candles,
  };
}

async function fetchDirectOkxTick(
  instId: string,
  decimals: number,
  label: string
): Promise<LiveTick | null> {
  const minSpread = Math.pow(10, -decimals);
  try {
    const res = await fetch(
      `https://www.okx.com/api/v5/market/ticker?instId=${encodeURIComponent(instId)}`
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: Array<{ bidPx?: string; askPx?: string; last?: string; ts?: string }>;
    };
    const row = json.data?.[0];
    if (!row || !Number.isFinite(Number(row.last))) return null;
    const price = Number(Number(row.last).toFixed(decimals));
    const bid = Number(Number(row.bidPx || row.last).toFixed(decimals));
    const ask = Number(Number(row.askPx || row.last).toFixed(decimals));
    return {
      bid,
      ask,
      price,
      spread: Number(Math.max(minSpread, ask - bid).toFixed(decimals)),
      ts: Number(row.ts) || Date.now(),
      source: label,
      isLive: true,
    };
  } catch {
    return null;
  }
}

async function fetchDirectBinanceBookTick(
  binanceSymbol: string,
  decimals: number,
  label: string,
  futures = false
): Promise<LiveTick | null> {
  const minSpread = Math.pow(10, -decimals);
  const url = futures
    ? `https://fapi.binance.com/fapi/v1/ticker/bookTicker?symbol=${encodeURIComponent(binanceSymbol)}`
    : `https://data-api.binance.vision/api/v3/ticker/bookTicker?symbol=${encodeURIComponent(binanceSymbol)}`;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const row = (await res.json()) as { bidPrice?: string; askPrice?: string };
    const bidN = Number(row.bidPrice);
    const askN = Number(row.askPrice);
    if (!Number.isFinite(bidN) || !Number.isFinite(askN)) return null;
    const bid = Number(bidN.toFixed(decimals));
    const ask = Number(askN.toFixed(decimals));
    return {
      bid,
      ask,
      price: Number(((bid + ask) / 2).toFixed(decimals)),
      spread: Number(Math.max(minSpread, ask - bid).toFixed(decimals)),
      ts: Date.now(),
      source: label,
      isLive: true,
    };
  } catch {
    return null;
  }
}

export async function fetchDirectBrowserTick(symbol: PairSymbol = 'XAUUSD'): Promise<LiveTick | null> {
  const spec = getPairSpec(symbol);
  const d = spec.decimals;

  if (symbol === 'XAUUSD') {
    return (
      (await fetchDirectOkxTick('XAUT-USDT', d, 'LIVE Direct Tick (OKX XAUT)')) ??
      (await fetchDirectOkxTick('XAU-USDT-SWAP', d, 'LIVE Direct Tick (OKX XAU-SWAP)'))
    );
  }
  if (symbol === 'XAGUSD') {
    return (
      (await fetchDirectBinanceBookTick('XAGUSDT', d, 'LIVE Direct Tick (Binance XAG)', true)) ??
      (await fetchDirectOkxTick('XAG-USDT-SWAP', d, 'LIVE Direct Tick (OKX XAG)'))
    );
  }
  if (symbol === 'XPTUSD') {
    return fetchDirectOkxTick('XPT-USDT-SWAP', d, 'LIVE Direct Tick (OKX XPT)');
  }
  if (symbol === 'WTIUSD') {
    return fetchDirectOkxTick('CL-USDT-SWAP', d, 'LIVE Direct Tick (OKX WTI)');
  }
  if (symbol === 'EURUSD') {
    return fetchDirectBinanceBookTick('EURUSDT', d, 'LIVE Direct Tick (Binance EUR)');
  }
  if (spec.category === 'Crypto') {
    if (spec.binanceSymbol) {
      const b = await fetchDirectBinanceBookTick(
        spec.binanceSymbol,
        d,
        `LIVE Direct Tick (Binance ${spec.label})`
      );
      if (b) return b;
    }
    if (spec.okxInstId) {
      return fetchDirectOkxTick(spec.okxInstId, d, `LIVE Direct Tick (OKX ${spec.label})`);
    }
  }

  return null;
}
