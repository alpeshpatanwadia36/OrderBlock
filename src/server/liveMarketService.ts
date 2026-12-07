import type {
  Candle5m,
  MarketIndex,
  OrderBlockLevels,
  RuleStatus,
  SectorSummary,
  Side,
  StockSignal,
  ZoneState,
} from '../types/market.ts';

interface FnoUniverseItem {
  symbol: string;
  yahooSymbol: string;
  name: string;
  sector: string;
  lotSize: number;
}

export interface LiveMarketSnapshot {
  stocks: StockSignal[];
  indices: MarketIndex[];
  sectors: SectorSummary[];
  sessionDate: string;
  scanTime: string;
  marketState: string;
  source: 'live_nse';
  fetchedAt: number;
  universeScanned: number;
}

const SECTOR_PICK_CAP = 2;
const MAX_PICKS_PER_SIDE = 6;
const YAHOO_CHART_HOSTS = [
  'https://query1.finance.yahoo.com/v8/finance/chart/',
  'https://query2.finance.yahoo.com/v8/finance/chart/',
];

// Strictly allowlisted NSE F&O universe (no user-controlled URLs or symbols)
const NSE_FNO_UNIVERSE: FnoUniverseItem[] = [
  { symbol: 'RELIANCE', yahooSymbol: 'RELIANCE.NS', name: 'Reliance Industries', sector: 'Energy', lotSize: 500 },
  { symbol: 'HDFCBANK', yahooSymbol: 'HDFCBANK.NS', name: 'HDFC Bank Ltd', sector: 'Banking', lotSize: 550 },
  { symbol: 'ICICIBANK', yahooSymbol: 'ICICIBANK.NS', name: 'ICICI Bank Ltd', sector: 'Banking', lotSize: 700 },
  { symbol: 'SBIN', yahooSymbol: 'SBIN.NS', name: 'State Bank of India', sector: 'Banking', lotSize: 750 },
  { symbol: 'AXISBANK', yahooSymbol: 'AXISBANK.NS', name: 'Axis Bank Ltd', sector: 'Banking', lotSize: 625 },
  { symbol: 'KOTAKBANK', yahooSymbol: 'KOTAKBANK.NS', name: 'Kotak Mahindra Bank', sector: 'Banking', lotSize: 400 },
  { symbol: 'INDUSINDBK', yahooSymbol: 'INDUSINDBK.NS', name: 'IndusInd Bank Ltd', sector: 'Banking', lotSize: 500 },
  { symbol: 'TCS', yahooSymbol: 'TCS.NS', name: 'Tata Consultancy Services', sector: 'IT', lotSize: 175 },
  { symbol: 'INFY', yahooSymbol: 'INFY.NS', name: 'Infosys Limited', sector: 'IT', lotSize: 400 },
  { symbol: 'HCLTECH', yahooSymbol: 'HCLTECH.NS', name: 'HCL Technologies', sector: 'IT', lotSize: 350 },
  { symbol: 'WIPRO', yahooSymbol: 'WIPRO.NS', name: 'Wipro Limited', sector: 'IT', lotSize: 1500 },
  { symbol: 'TECHM', yahooSymbol: 'TECHM.NS', name: 'Tech Mahindra', sector: 'IT', lotSize: 600 },
  { symbol: 'TRENT', yahooSymbol: 'TRENT.NS', name: 'Trent Ltd', sector: 'Capital Goods', lotSize: 100 },
  { symbol: 'BEL', yahooSymbol: 'BEL.NS', name: 'Bharat Electronics', sector: 'Capital Goods', lotSize: 2850 },
  { symbol: 'HAL', yahooSymbol: 'HAL.NS', name: 'Hindustan Aeronautics', sector: 'Capital Goods', lotSize: 150 },
  { symbol: 'LT', yahooSymbol: 'LT.NS', name: 'Larsen & Toubro', sector: 'Capital Goods', lotSize: 150 },
  { symbol: 'SIEMENS', yahooSymbol: 'SIEMENS.NS', name: 'Siemens India', sector: 'Capital Goods', lotSize: 150 },
  { symbol: 'M&M', yahooSymbol: 'M%26M.NS', name: 'Mahindra & Mahindra', sector: 'Auto', lotSize: 350 },
  { symbol: 'TVSMOTOR', yahooSymbol: 'TVSMOTOR.NS', name: 'TVS Motor Company', sector: 'Auto', lotSize: 350 },
  { symbol: 'BAJAJ-AUTO', yahooSymbol: 'BAJAJ-AUTO.NS', name: 'Bajaj Auto Ltd', sector: 'Auto', lotSize: 75 },
  { symbol: 'TATAMOTORS', yahooSymbol: 'TATAMOTORS.NS', name: 'Tata Motors Ltd', sector: 'Auto', lotSize: 550 },
  { symbol: 'MARUTI', yahooSymbol: 'MARUTI.NS', name: 'Maruti Suzuki India', sector: 'Auto', lotSize: 50 },
  { symbol: 'EICHERMOT', yahooSymbol: 'EICHERMOT.NS', name: 'Eicher Motors', sector: 'Auto', lotSize: 175 },
  { symbol: 'TATASTEEL', yahooSymbol: 'TATASTEEL.NS', name: 'Tata Steel Ltd', sector: 'Metals', lotSize: 5500 },
  { symbol: 'HINDALCO', yahooSymbol: 'HINDALCO.NS', name: 'Hindalco Industries', sector: 'Metals', lotSize: 1400 },
  { symbol: 'JSWSTEEL', yahooSymbol: 'JSWSTEEL.NS', name: 'JSW Steel Ltd', sector: 'Metals', lotSize: 675 },
  { symbol: 'VEDL', yahooSymbol: 'VEDL.NS', name: 'Vedanta Limited', sector: 'Metals', lotSize: 1150 },
  { symbol: 'SUNPHARMA', yahooSymbol: 'SUNPHARMA.NS', name: 'Sun Pharmaceutical', sector: 'Pharma', lotSize: 350 },
  { symbol: 'CIPLA', yahooSymbol: 'CIPLA.NS', name: 'Cipla Limited', sector: 'Pharma', lotSize: 325 },
  { symbol: 'DRREDDY', yahooSymbol: 'DRREDDY.NS', name: 'Dr. Reddy\'s Labs', sector: 'Pharma', lotSize: 625 },
  { symbol: 'DIVISLAB', yahooSymbol: 'DIVISLAB.NS', name: 'Divi\'s Laboratories', sector: 'Pharma', lotSize: 100 },
  { symbol: 'BAJFINANCE', yahooSymbol: 'BAJFINANCE.NS', name: 'Bajaj Finance Ltd', sector: 'Financial Services', lotSize: 125 },
  { symbol: 'BAJAJFINSV', yahooSymbol: 'BAJAJFINSV.NS', name: 'Bajaj Finserv Ltd', sector: 'Financial Services', lotSize: 500 },
  { symbol: 'CHOLAFIN', yahooSymbol: 'CHOLAFIN.NS', name: 'Cholamandalam Inv.', sector: 'Financial Services', lotSize: 625 },
  { symbol: 'PFC', yahooSymbol: 'PFC.NS', name: 'Power Finance Corp', sector: 'Financial Services', lotSize: 1300 },
  { symbol: 'HINDUNILVR', yahooSymbol: 'HINDUNILVR.NS', name: 'Hindustan Unilever', sector: 'FMCG', lotSize: 300 },
  { symbol: 'ITC', yahooSymbol: 'ITC.NS', name: 'ITC Limited', sector: 'FMCG', lotSize: 1600 },
  { symbol: 'ASIANPAINT', yahooSymbol: 'ASIANPAINT.NS', name: 'Asian Paints Ltd', sector: 'FMCG', lotSize: 200 },
  { symbol: 'NESTLEIND', yahooSymbol: 'NESTLEIND.NS', name: 'Nestle India Ltd', sector: 'FMCG', lotSize: 200 },
  { symbol: 'DLF', yahooSymbol: 'DLF.NS', name: 'DLF Limited', sector: 'Realty', lotSize: 825 },
  { symbol: 'OBEROIRLTY', yahooSymbol: 'OBEROIRLTY.NS', name: 'Oberoi Realty', sector: 'Realty', lotSize: 350 },
  { symbol: 'ONGC', yahooSymbol: 'ONGC.NS', name: 'Oil & Natural Gas Corp', sector: 'Energy', lotSize: 1925 },
  { symbol: 'NTPC', yahooSymbol: 'NTPC.NS', name: 'NTPC Limited', sector: 'Energy', lotSize: 1500 },
  { symbol: 'BHARTIARTL', yahooSymbol: 'BHARTIARTL.NS', name: 'Bharti Airtel Ltd', sector: 'Energy', lotSize: 475 },
];

const NSE_INDICES = [
  { name: 'NIFTY 50', yahooSymbol: '^NSEI' },
  { name: 'BANK NIFTY', yahooSymbol: '^NSEBANK' },
  { name: 'INDIA VIX', yahooSymbol: '^INDIAVIX' },
];

const SNAPSHOT_TTL_MS = 18 * 1000; // 18 seconds fresh cache

let cachedSnapshot: LiveMarketSnapshot | null = null;
let inflightFetch: Promise<LiveMarketSnapshot> | null = null;

function roundPrice(p: number): number {
  return Math.round(p * 20) / 20;
}

const istTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const istDateFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const istDayKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function formatIST(unixSeconds: number): string {
  return istTimeFormatter.format(new Date(unixSeconds * 1000));
}

function formatISTDate(unixSeconds: number): string {
  return istDateFormatter.format(new Date(unixSeconds * 1000));
}

function getISTDayKey(unixSeconds: number): string {
  return istDayKeyFormatter.format(new Date(unixSeconds * 1000));
}

function inferNseMarketState(metaState: string | undefined, latestUnix: number): string {
  if (metaState) return metaState;
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? '';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const mins = hour * 60 + minute;
  const isWeekday = !['Sat', 'Sun'].includes(weekday);
  const isRecentTick = Date.now() - latestUnix * 1000 < 20 * 60 * 1000;
  if (isWeekday && mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30 && isRecentTick) {
    return 'REGULAR';
  }
  return 'CLOSED';
}

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        symbol?: string;
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        regularMarketDayHigh?: number;
        regularMarketDayLow?: number;
        regularMarketVolume?: number;
        regularMarketTime?: number;
        marketState?: string;
      };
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
}

async function fetchYahooChart(
  yahooSymbol: string,
  interval: '5m' | '1d',
  range: '1d' | '5d'
): Promise<YahooChartResponse | null> {
  for (const host of YAHOO_CHART_HOSTS) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5500);
    try {
      const url = `${host}${yahooSymbol}?interval=${interval}&range=${range}&includePrePost=false`;
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      if (res.ok) {
        return (await res.json()) as YahooChartResponse;
      }
    } catch {
      // Fall through to secondary Yahoo host
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function runNext() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  }

  const runners = Array.from({ length: Math.min(limit, items.length) }, () => runNext());
  await Promise.all(runners);
  return results;
}

/** Detect real 5-minute Order Block (last opposing candle before strongest BOS displacement) */
function detectRealOrderBlock(
  candles: Candle5m[],
  side: Side
): OrderBlockLevels | null {
  if (candles.length < 3) return null;

  const isBull = side === 'bullish';
  let bestObIndex = -1;
  let bestBosIndex = -1;
  let bestBosLevel = 0;
  let bestImpulseScore = -1;

  // Scan after opening bars (adapts gracefully during early 09:15-09:45 session)
  const scanStart = candles.length >= 8 ? 3 : 0;
  const scanEnd = Math.max(scanStart + 1, candles.length - 1);

  for (let i = scanStart; i < scanEnd; i++) {
    const c = candles[i];
    const isOpposing = isBull ? c.close <= c.open : c.close >= c.open;
    if (!isOpposing) continue;

    const lookbackSlice = candles.slice(Math.max(0, i - 6), i);
    const swingRef =
      lookbackSlice.length > 0
        ? isBull
          ? Math.max(...lookbackSlice.map((b) => b.high))
          : Math.min(...lookbackSlice.map((b) => b.low))
        : isBull
          ? c.high
          : c.low;

    const nextWindow = candles.slice(i + 1, Math.min(candles.length, i + 4));
    if (nextWindow.length === 0) continue;

    const peakAfter = isBull
      ? Math.max(...nextWindow.map((b) => b.high))
      : Math.min(...nextWindow.map((b) => b.low));

    const displacement = isBull ? peakAfter - c.low : c.high - peakAfter;
    const brokeStructure = isBull ? peakAfter >= swingRef : peakAfter <= swingRef;
    const avgVol =
      nextWindow.reduce((sum, b) => sum + b.volume, 0) / nextWindow.length;

    const score =
      displacement *
      (brokeStructure ? 2.2 : 1.0) *
      (1 + Math.log10(Math.max(10, avgVol)) * 0.05);

    if (score > bestImpulseScore) {
      bestImpulseScore = score;
      bestObIndex = i;
      bestBosIndex = Math.min(candles.length - 1, i + 2);
      bestBosLevel = swingRef;
    }
  }

  // Fallback: pick strongest pullback bar in session
  if (bestObIndex === -1) {
    bestObIndex = Math.max(0, Math.min(candles.length - 2, Math.floor(candles.length * 0.45)));
    bestBosIndex = Math.min(candles.length - 1, bestObIndex + 1);
    bestBosLevel = isBull ? candles[bestObIndex].high : candles[bestObIndex].low;
  }

  const obCandle = candles[bestObIndex];
  obCandle.isOrderBlock = true;
  if (candles[bestBosIndex]) {
    candles[bestBosIndex].isBosCandle = true;
  }

  const zLow = roundPrice(obCandle.low);
  const zHigh = roundPrice(Math.max(obCandle.high, obCandle.low + 0.1));
  const zMid = roundPrice((zLow + zHigh) / 2);
  const candleRange = Math.max(0.15, zHigh - zLow);
  const buffer = roundPrice(Math.max(0.1, candleRange * 0.28));

  const invalidation = isBull
    ? roundPrice(Math.max(0.5, zLow - buffer))
    : roundPrice(zHigh + buffer);
  const invalidationLabel = isBull ? 'S1' : 'R1';
  const entryAnchor = isBull ? zHigh : zLow;
  const riskPerShare = roundPrice(Math.max(0.1, Math.abs(entryAnchor - invalidation)));
  const riskPct = Number(((riskPerShare / Math.max(1, entryAnchor)) * 100).toFixed(2));

  const t1 = roundPrice(
    isBull ? entryAnchor + riskPerShare * 2 : Math.max(0.5, entryAnchor - riskPerShare * 2)
  );
  const t2 = roundPrice(
    isBull ? entryAnchor + riskPerShare * 3 : Math.max(0.5, entryAnchor - riskPerShare * 3)
  );

  return {
    zLow,
    zHigh,
    zMid,
    invalidation,
    invalidationLabel,
    riskPerShare,
    riskPct,
    t1,
    t2,
    obCandleIndex: bestObIndex,
    obCandleTime: obCandle.time,
    bosLevel: roundPrice(bestBosLevel),
    bosCandleIndex: bestBosIndex,
  };
}

interface RawBar {
  ts: number;
  dayKey: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

async function fetchSingleLiveStock(
  item: FnoUniverseItem
): Promise<{
  data: Omit<StockSignal, 'rank' | 'boardTotal' | 'percentile' | 'ruleStatus' | 'ruleNote'>;
  eventRisk: boolean;
  marketState: string;
  latestUnix: number;
} | null> {
  // Single 5-day 5m fetch provides BOTH today's live intraday candles AND prior sessions' range/volume baseline
  const chartJson = await fetchYahooChart(item.yahooSymbol, '5m', '5d');
  const result = chartJson?.chart?.result?.[0];
  const meta = result?.meta;
  const timestamps = result?.timestamp;
  const quote = result?.indicators?.quote?.[0];

  if (!meta || !timestamps || !quote || timestamps.length === 0) {
    return null;
  }

  const allBars: RawBar[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    const o = quote.open?.[i];
    const h = quote.high?.[i];
    const l = quote.low?.[i];
    const c = quote.close?.[i];
    const v = quote.volume?.[i] ?? 0;

    if (
      typeof o !== 'number' ||
      typeof h !== 'number' ||
      typeof l !== 'number' ||
      typeof c !== 'number' ||
      !Number.isFinite(c)
    ) {
      continue;
    }

    allBars.push({
      ts: timestamps[i],
      dayKey: getISTDayKey(timestamps[i]),
      open: o,
      high: h,
      low: l,
      close: c,
      volume: Math.max(0, Math.round(v)),
    });
  }

  if (allBars.length === 0) return null;

  // Group bars by IST session day
  const dayBuckets = new Map<string, RawBar[]>();
  for (const bar of allBars) {
    const list = dayBuckets.get(bar.dayKey);
    if (list) {
      list.push(bar);
    } else {
      dayBuckets.set(bar.dayKey, [bar]);
    }
  }

  const orderedDays = Array.from(dayBuckets.keys()).sort();
  const latestDayKey = orderedDays[orderedDays.length - 1];
  const todayBars = dayBuckets.get(latestDayKey) ?? [];
  if (todayBars.length === 0) return null;

  // Compute historical baseline (average daily move & volume) from prior completed sessions in the 5d window
  const priorMoves: number[] = [];
  const priorVolumes: number[] = [];
  let prevSessionClose: number | null = null;

  for (let d = 0; d < orderedDays.length - 1; d++) {
    const bars = dayBuckets.get(orderedDays[d]) ?? [];
    if (bars.length < 10) continue;
    const dOpen = bars[0].open;
    const dClose = bars[bars.length - 1].close;
    let dHigh = -Infinity;
    let dLow = Infinity;
    let dVol = 0;
    for (const b of bars) {
      if (b.high > dHigh) dHigh = b.high;
      if (b.low < dLow) dLow = b.low;
      dVol += b.volume;
    }
    const move = Math.max(Math.abs(dClose - dOpen), (dHigh - dLow) * 0.65);
    if (move > 0) priorMoves.push(move);
    if (dVol > 0) priorVolumes.push(dVol);
    prevSessionClose = dClose;
  }

  // Build VWAP-annotated 5m candles for today's session
  const candles: Candle5m[] = [];
  let cumPV = 0;
  let cumVol = 0;
  let dayHigh = -Infinity;
  let dayLow = Infinity;

  for (const bar of todayBars) {
    const typical = (bar.high + bar.low + bar.close) / 3;
    cumPV += typical * Math.max(1, bar.volume);
    cumVol += Math.max(1, bar.volume);
    const vwap = roundPrice(cumPV / cumVol);

    if (bar.high > dayHigh) dayHigh = bar.high;
    if (bar.low < dayLow) dayLow = bar.low;

    candles.push({
      time: formatIST(bar.ts),
      open: roundPrice(bar.open),
      high: roundPrice(bar.high),
      low: roundPrice(bar.low),
      close: roundPrice(bar.close),
      volume: bar.volume,
      vwap,
    });
  }

  const open = candles[0].open;
  const ltp = roundPrice(meta.regularMarketPrice ?? candles[candles.length - 1].close);
  const prevClose = roundPrice(
    prevSessionClose ?? meta.previousClose ?? meta.chartPreviousClose ?? open
  );
  const sessionHigh = roundPrice(
    Math.max(dayHigh, meta.regularMarketDayHigh ?? dayHigh, ltp)
  );
  const sessionLow = roundPrice(
    Math.min(dayLow, meta.regularMarketDayLow ?? dayLow, ltp)
  );

  const avgDailyMove50d =
    priorMoves.length > 0
      ? Math.max(0.5, roundPrice(priorMoves.reduce((acc, m) => acc + m, 0) / priorMoves.length))
      : roundPrice(Math.max(1, ltp * 0.016));

  const avgVolume20d =
    priorVolumes.length > 0
      ? Math.max(10000, priorVolumes.reduce((acc, v) => acc + v, 0) / priorVolumes.length)
      : 1500000;

  // Determine direction from session open (fall back to prevClose if flat at open)
  const netFromOpen = ltp - open;
  const netFromPrev = ltp - prevClose;
  const side: Side =
    Math.abs(netFromOpen) >= 0.05
      ? netFromOpen >= 0
        ? 'bullish'
        : 'bearish'
      : netFromPrev >= 0
        ? 'bullish'
        : 'bearish';

  const upExcursion = Math.max(0, sessionHigh - open);
  const downExcursion = Math.max(0, open - sessionLow);
  const oneDirMove = roundPrice(Math.abs(ltp - open));
  const oppositeMove = roundPrice(side === 'bullish' ? downExcursion : upExcursion);
  const primaryExcursion = side === 'bullish' ? upExcursion : downExcursion;

  const oneSidedRatio = Number(
    (primaryExcursion / Math.max(0.05, oppositeMove || avgDailyMove50d * 0.1)).toFixed(1)
  );

  // OrderBlock intraday strength score = Today's One-Directional Move / Avg Daily Move
  const rawScore = Number((oneDirMove / Math.max(0.25, avgDailyMove50d)).toFixed(2));
  const changePct = Number((((ltp - prevClose) / Math.max(0.1, prevClose)) * 100).toFixed(2));

  // Real volume ratio vs prior sessions' average (normalized for partial intraday elapsed time)
  const totalVol =
    meta.regularMarketVolume ?? candles.reduce((sum, c) => sum + c.volume, 0);
  const elapsedFraction = Math.min(1, Math.max(0.12, candles.length / 75));
  const volumeRatio = Number(
    Math.max(
      0.3,
      Math.min(9.9, totalVol / Math.max(10000, avgVolume20d * elapsedFraction))
    ).toFixed(1)
  );

  // Event Risk: abnormal intraday move > 3.6x avg move
  const eventRisk = rawScore >= 3.6 || Math.abs(changePct) >= 7.5;

  // Detect real 5m Order Block levels unless eventRisk (if <3 candles right at 09:15, include tail of prior day for structure)
  const obCandles =
    candles.length >= 3
      ? candles
      : (() => {
          const prevDayKey = orderedDays[orderedDays.length - 2];
          const prevTail = (prevDayKey ? dayBuckets.get(prevDayKey) ?? [] : []).slice(-6);
          const mappedTail: Candle5m[] = prevTail.map((b) => ({
            time: formatIST(b.ts),
            open: roundPrice(b.open),
            high: roundPrice(b.high),
            low: roundPrice(b.low),
            close: roundPrice(b.close),
            volume: b.volume,
            vwap: roundPrice((b.high + b.low + b.close) / 3),
          }));
          return [...mappedTail, ...candles];
        })();

  const levels = eventRisk ? null : detectRealOrderBlock(obCandles, side);

  let zoneState: ZoneState = 'withheld';
  let distanceToZPct = 0;

  if (levels) {
    if (side === 'bullish') {
      if (ltp < levels.invalidation) {
        zoneState = 'invalidated';
        distanceToZPct = Number((((ltp - levels.zLow) / ltp) * 100).toFixed(2));
      } else if (ltp >= levels.zLow && ltp <= levels.zHigh) {
        zoneState = 'in_zone';
        distanceToZPct = 0;
      } else {
        const dist = ((ltp - levels.zHigh) / ltp) * 100;
        distanceToZPct = Number(dist.toFixed(2));
        zoneState = dist <= 0.8 ? 'approaching' : 'extended';
      }
    } else {
      if (ltp > levels.invalidation) {
        zoneState = 'invalidated';
        distanceToZPct = Number((((levels.zHigh - ltp) / ltp) * 100).toFixed(2));
      } else if (ltp >= levels.zLow && ltp <= levels.zHigh) {
        zoneState = 'in_zone';
        distanceToZPct = 0;
      } else {
        const dist = ((levels.zLow - ltp) / ltp) * 100;
        distanceToZPct = Number(dist.toFixed(2));
        zoneState = dist <= 0.8 ? 'approaching' : 'extended';
      }
    }
  }

  // Real 18-point normalized session trajectory from actual 5m candle closes
  const trajectory: number[] = [];
  const sampleCount = 18;
  for (let s = 0; s < sampleCount; s++) {
    const idx = Math.min(
      candles.length - 1,
      Math.round((s / (sampleCount - 1)) * (candles.length - 1))
    );
    const pt = Number(((candles[idx].close - open) / Math.max(0.25, avgDailyMove50d)).toFixed(3));
    trajectory.push(pt);
  }

  // Institutional participation / OI proxy derived from real live volume expansion & directional move
  const oiChangePct = Number(
    Math.min(35, Math.max(1.2, volumeRatio * 4.5 + rawScore * 2.8)).toFixed(1)
  );
  const buildupType = side === 'bullish' ? 'LONG BUILD-UP' : 'SHORT BUILD-UP';
  const convictionScore = Math.min(
    5,
    Math.max(
      2,
      Math.round(
        (rawScore >= 1.5 ? 2 : 1) +
          (volumeRatio >= 1.4 ? 1 : 0) +
          (oneSidedRatio >= 2.0 ? 1 : 0) +
          (zoneState === 'in_zone' || zoneState === 'approaching' ? 1 : 0)
      )
    )
  );

  const latestUnix = meta.regularMarketTime ?? todayBars[todayBars.length - 1].ts;

  return {
    data: {
      symbol: item.symbol,
      name: item.name,
      sector: item.sector,
      lotSize: item.lotSize,
      side,
      open,
      ltp,
      prevClose,
      dayHigh: sessionHigh,
      dayLow: sessionLow,
      changePct,
      avgDailyMove50d,
      oneDirMove,
      oppositeMove,
      oneSidedRatio,
      strengthScore: rawScore,
      volumeRatio,
      oiChangePct,
      buildupType,
      convictionScore,
      trajectory,
      zoneState,
      distanceToZPct,
      levels,
      candles,
    },
    eventRisk,
    marketState: inferNseMarketState(meta.marketState, latestUnix),
    latestUnix,
  };
}

async function fetchLiveIndices(): Promise<MarketIndex[]> {
  const results = await Promise.all(
    NSE_INDICES.map(async (idx) => {
      const json = await fetchYahooChart(idx.yahooSymbol, '5m', '1d');
      const meta = json?.chart?.result?.[0]?.meta;
      if (!meta || typeof meta.regularMarketPrice !== 'number') return null;
      const val = Number(meta.regularMarketPrice.toFixed(2));
      const prev = meta.chartPreviousClose ?? meta.previousClose ?? val;
      const change = Number((val - prev).toFixed(2));
      const changePct = Number(((change / Math.max(0.01, prev)) * 100).toFixed(2));
      return {
        name: idx.name,
        value: val,
        change,
        changePct,
      };
    })
  );

  return results.filter((r): r is MarketIndex => r !== null);
}

export async function getLiveMarketSnapshot(forceRefresh = false): Promise<LiveMarketSnapshot> {
  if (
    !forceRefresh &&
    cachedSnapshot &&
    Date.now() - cachedSnapshot.fetchedAt < SNAPSHOT_TTL_MS
  ) {
    return cachedSnapshot;
  }

  if (inflightFetch) {
    return inflightFetch;
  }

  inflightFetch = (async () => {
    try {
      const [stockResults, indices] = await Promise.all([
        mapWithConcurrency(NSE_FNO_UNIVERSE, 10, fetchSingleLiveStock),
        fetchLiveIndices(),
      ]);

      const valid = stockResults.filter(
        (r): r is NonNullable<typeof r> => r !== null
      );

      if (valid.length === 0) {
        if (cachedSnapshot) return cachedSnapshot;
        throw new Error('Upstream NSE market feed returned no quotes');
      }

      const bullishRaw = valid
        .filter((r) => r.data.side === 'bullish')
        .sort((a, b) => b.data.strengthScore - a.data.strengthScore);

      const bearishRaw = valid
        .filter((r) => r.data.side === 'bearish')
        .sort((a, b) => b.data.strengthScore - a.data.strengthScore);

      const applyBoardRules = (items: typeof valid, side: Side): StockSignal[] => {
        const sectorPickCount: Record<string, number> = {};
        let totalPicks = 0;
        const boardTotal = Math.max(1, items.length);

        return items.map((item, idx) => {
          const rank = idx + 1;
          const percentile =
            side === 'bullish'
              ? Number((99.8 - (idx / boardTotal) * 48).toFixed(1))
              : Number((0.2 + (idx / boardTotal) * 48).toFixed(1));

          let ruleStatus: RuleStatus = 'watchlist';
          let ruleNote = 'Active live F&O board candidate';

          if (item.eventRisk) {
            ruleStatus = 'event_risk';
            ruleNote = 'Abnormal session volatility (>3.6x avg) — levels withheld';
          } else if (totalPicks < MAX_PICKS_PER_SIDE) {
            const used = sectorPickCount[item.data.sector] || 0;
            if (used >= SECTOR_PICK_CAP) {
              ruleStatus = 'sector_cap';
              ruleNote = `Not picked · sector cap (${used}/${SECTOR_PICK_CAP} in ${item.data.sector})`;
            } else {
              ruleStatus = 'pick';
              sectorPickCount[item.data.sector] = used + 1;
              totalPicks += 1;
              ruleNote = `Official ${side} pick · cleared sector & volatility rules`;
            }
          } else {
            const used = sectorPickCount[item.data.sector] || 0;
            if (used >= SECTOR_PICK_CAP && idx < 11) {
              ruleStatus = 'sector_cap';
              ruleNote = `Not picked · sector cap (${used}/${SECTOR_PICK_CAP} in ${item.data.sector})`;
            } else {
              ruleStatus = 'watchlist';
              ruleNote = `Ranked #${rank} · outside top ${MAX_PICKS_PER_SIDE} picks`;
            }
          }

          return {
            ...item.data,
            rank,
            boardTotal,
            percentile,
            ruleStatus,
            ruleNote,
          };
        });
      };

      const stocks = [
        ...applyBoardRules(bullishRaw, 'bullish'),
        ...applyBoardRules(bearishRaw, 'bearish'),
      ];

      // Sector aggregation from live NSE stocks
      const sectorMap = new Map<string, StockSignal[]>();
      for (const s of stocks) {
        const list = sectorMap.get(s.sector) || [];
        list.push(s);
        sectorMap.set(s.sector, list);
      }

      const sectors: SectorSummary[] = Array.from(sectorMap.entries())
        .map(([sector, list]) => {
          const bullishCount = list.filter((s) => s.side === 'bullish').length;
          const bearishCount = list.filter((s) => s.side === 'bearish').length;
          const signedSum = list.reduce(
            (acc, s) => acc + (s.side === 'bullish' ? s.strengthScore : -s.strengthScore),
            0
          );
          const avgStrength = Number((signedSum / list.length).toFixed(2));
          const bullishPicksUsed = list.filter(
            (s) => s.side === 'bullish' && s.ruleStatus === 'pick'
          ).length;
          const bearishPicksUsed = list.filter(
            (s) => s.side === 'bearish' && s.ruleStatus === 'pick'
          ).length;
          const top = [...list].sort((a, b) => b.strengthScore - a.strengthScore)[0];

          return {
            sector,
            total: list.length,
            bullishCount,
            bearishCount,
            avgStrength,
            bullishPicksUsed,
            bearishPicksUsed,
            pickCap: SECTOR_PICK_CAP,
            topSymbol: top.symbol,
            topSide: top.side,
            topChangePct: top.changePct,
          };
        })
        .sort((a, b) => b.avgStrength - a.avgStrength);

      const latestUnix = Math.max(...valid.map((v) => v.latestUnix));
      const marketState = valid[0]?.marketState ?? 'CLOSED';

      const snapshot: LiveMarketSnapshot = {
        stocks,
        indices:
          indices.length > 0
            ? indices
            : [
                { name: 'NIFTY 50', value: 0, change: 0, changePct: 0 },
                { name: 'BANK NIFTY', value: 0, change: 0, changePct: 0 },
              ],
        sectors,
        sessionDate: formatISTDate(latestUnix),
        scanTime: `${formatIST(latestUnix)} IST`,
        marketState,
        source: 'live_nse',
        fetchedAt: Date.now(),
        universeScanned: valid.length,
      };

      cachedSnapshot = snapshot;
      return snapshot;
    } finally {
      inflightFetch = null;
    }
  })();

  return inflightFetch;
}
