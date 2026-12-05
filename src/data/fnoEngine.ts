import {
  Candle5m,
  MarketIndex,
  OrderBlockLevels,
  RuleStatus,
  SectorSummary,
  Side,
  StockSignal,
  ZoneState,
} from '../types/market';

interface StockSeed {
  symbol: string;
  name: string;
  sector: string;
  lotSize: number;
  basePrice: number;
  avgMovePct: number; // 50-day average daily move %
  side: Side;
  targetStrength: number; // multiplier of avgDailyMove50d
  pullbackToZone: 'in_zone' | 'approaching' | 'extended';
  volumeRatio: number;
  eventRisk?: boolean;
  eventReason?: string;
}

const SECTOR_PICK_CAP = 2;
const MAX_PICKS_PER_SIDE = 6;

const NSE_FNO_SEEDS: StockSeed[] = [
  // --- BULLISH BOARD (24 stocks) ---
  { symbol: 'TRENT', name: 'Trent Ltd', sector: 'Capital Goods', lotSize: 100, basePrice: 6420, avgMovePct: 2.15, side: 'bullish', targetStrength: 2.58, pullbackToZone: 'in_zone', volumeRatio: 3.1 },
  { symbol: 'BEL', name: 'Bharat Electronics', sector: 'Capital Goods', lotSize: 2850, basePrice: 318.4, avgMovePct: 1.95, side: 'bullish', targetStrength: 2.41, pullbackToZone: 'approaching', volumeRatio: 2.8 },
  { symbol: 'HAL', name: 'Hindustan Aeronautics', sector: 'Capital Goods', lotSize: 150, basePrice: 4512, avgMovePct: 2.25, side: 'bullish', targetStrength: 2.29, pullbackToZone: 'in_zone', volumeRatio: 2.6 }, // 3rd Capital Goods -> sector cap!
  { symbol: 'TVSMOTOR', name: 'TVS Motor Company', sector: 'Auto', lotSize: 350, basePrice: 2584, avgMovePct: 1.75, side: 'bullish', targetStrength: 2.22, pullbackToZone: 'in_zone', volumeRatio: 2.4 },
  { symbol: 'M&M', name: 'Mahindra & Mahindra', sector: 'Auto', lotSize: 350, basePrice: 2985, avgMovePct: 1.82, side: 'bullish', targetStrength: 2.08, pullbackToZone: 'approaching', volumeRatio: 2.2 },
  { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd', sector: 'Banking', lotSize: 700, basePrice: 1294, avgMovePct: 1.25, side: 'bullish', targetStrength: 1.98, pullbackToZone: 'in_zone', volumeRatio: 2.1 },
  { symbol: 'BAJAJ-AUTO', name: 'Bajaj Auto Ltd', sector: 'Auto', lotSize: 75, basePrice: 9640, avgMovePct: 1.65, side: 'bullish', targetStrength: 1.94, pullbackToZone: 'extended', volumeRatio: 1.9 }, // 3rd Auto -> sector cap!
  { symbol: 'SUNPHARMA', name: 'Sun Pharmaceutical', sector: 'Pharma', lotSize: 350, basePrice: 1842, avgMovePct: 1.38, side: 'bullish', targetStrength: 1.89, pullbackToZone: 'approaching', volumeRatio: 2.0 },
  { symbol: 'DLF', name: 'DLF Limited', sector: 'Realty', lotSize: 825, basePrice: 856.5, avgMovePct: 2.35, side: 'bullish', targetStrength: 1.81, pullbackToZone: 'in_zone', volumeRatio: 2.5 },
  { symbol: 'SIEMENS', name: 'Siemens India', sector: 'Capital Goods', lotSize: 150, basePrice: 7180, avgMovePct: 2.05, side: 'bullish', targetStrength: 1.76, pullbackToZone: 'extended', volumeRatio: 1.8 },
  { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd', sector: 'Banking', lotSize: 550, basePrice: 1742, avgMovePct: 1.15, side: 'bullish', targetStrength: 1.68, pullbackToZone: 'approaching', volumeRatio: 1.9 },
  { symbol: 'LUPIN', name: 'Lupin Limited', sector: 'Pharma', lotSize: 425, basePrice: 2138, avgMovePct: 1.68, side: 'bullish', targetStrength: 1.62, pullbackToZone: 'in_zone', volumeRatio: 1.7 },
  { symbol: 'BAJFINANCE', name: 'Bajaj Finance Ltd', sector: 'Financial Services', lotSize: 125, basePrice: 7215, avgMovePct: 1.72, side: 'bullish', targetStrength: 1.54, pullbackToZone: 'approaching', volumeRatio: 1.8 },
  { symbol: 'OBEROIRLTY', name: 'Oberoi Realty', sector: 'Realty', lotSize: 350, basePrice: 1968, avgMovePct: 2.28, side: 'bullish', targetStrength: 1.49, pullbackToZone: 'extended', volumeRatio: 1.6 },
  { symbol: 'RELIANCE', name: 'Reliance Industries', sector: 'Energy', lotSize: 500, basePrice: 1318, avgMovePct: 1.35, side: 'bullish', targetStrength: 1.44, pullbackToZone: 'in_zone', volumeRatio: 1.7 },
  { symbol: 'SBIN', name: 'State Bank of India', sector: 'Banking', lotSize: 750, basePrice: 842.5, avgMovePct: 1.48, side: 'bullish', targetStrength: 1.38, pullbackToZone: 'approaching', volumeRatio: 1.5 },
  { symbol: 'DIVISLAB', name: 'Divi\'s Laboratories', sector: 'Pharma', lotSize: 100, basePrice: 5910, avgMovePct: 1.55, side: 'bullish', targetStrength: 1.32, pullbackToZone: 'extended', volumeRatio: 1.4 },
  { symbol: 'CHOLAFIN', name: 'Cholamandalam Inv.', sector: 'Financial Services', lotSize: 625, basePrice: 1384, avgMovePct: 1.92, side: 'bullish', targetStrength: 1.26, pullbackToZone: 'in_zone', volumeRatio: 1.5 },
  { symbol: 'LT', name: 'Larsen & Toubro', sector: 'Capital Goods', lotSize: 150, basePrice: 3690, avgMovePct: 1.42, side: 'bullish', targetStrength: 1.19, pullbackToZone: 'approaching', volumeRatio: 1.3 },
  { symbol: 'EICHERMOT', name: 'Eicher Motors', sector: 'Auto', lotSize: 175, basePrice: 4920, avgMovePct: 1.52, side: 'bullish', targetStrength: 1.14, pullbackToZone: 'extended', volumeRatio: 1.2 },
  { symbol: 'NTPC', name: 'NTPC Limited', sector: 'Energy', lotSize: 1500, basePrice: 384.2, avgMovePct: 1.58, side: 'bullish', targetStrength: 1.08, pullbackToZone: 'approaching', volumeRatio: 1.3 },
  { symbol: 'BHARTIARTL', name: 'Bharti Airtel Ltd', sector: 'Energy', lotSize: 475, basePrice: 1648, avgMovePct: 1.28, side: 'bullish', targetStrength: 1.02, pullbackToZone: 'in_zone', volumeRatio: 1.2 },
  { symbol: 'GODREJPROP', name: 'Godrej Properties', sector: 'Realty', lotSize: 225, basePrice: 2890, avgMovePct: 2.45, side: 'bullish', targetStrength: 0.96, pullbackToZone: 'extended', volumeRatio: 1.1 },
  { symbol: 'PFC', name: 'Power Finance Corp', sector: 'Financial Services', lotSize: 1300, basePrice: 468.5, avgMovePct: 2.38, side: 'bullish', targetStrength: 0.89, pullbackToZone: 'approaching', volumeRatio: 1.1 },

  // --- BEARISH BOARD (20 stocks) ---
  { symbol: 'INDUSINDBK', name: 'IndusInd Bank Ltd', sector: 'Banking', lotSize: 500, basePrice: 1042, avgMovePct: 1.85, side: 'bearish', targetStrength: 4.15, pullbackToZone: 'extended', volumeRatio: 5.4, eventRisk: true, eventReason: 'Abnormal intraday drop (>3.6x 50D avg move) — levels withheld' },
  { symbol: 'INFY', name: 'Infosys Limited', sector: 'IT', lotSize: 400, basePrice: 1864, avgMovePct: 1.42, side: 'bearish', targetStrength: 2.38, pullbackToZone: 'in_zone', volumeRatio: 2.9 },
  { symbol: 'TCS', name: 'Tata Consultancy Services', sector: 'IT', lotSize: 175, basePrice: 4128, avgMovePct: 1.18, side: 'bearish', targetStrength: 2.21, pullbackToZone: 'approaching', volumeRatio: 2.5 },
  { symbol: 'WIPRO', name: 'Wipro Limited', sector: 'IT', lotSize: 1500, basePrice: 558.4, avgMovePct: 1.55, side: 'bearish', targetStrength: 2.09, pullbackToZone: 'in_zone', volumeRatio: 2.3 }, // 3rd IT -> sector cap!
  { symbol: 'TATASTEEL', name: 'Tata Steel Ltd', sector: 'Metals', lotSize: 5500, basePrice: 148.6, avgMovePct: 1.95, side: 'bearish', targetStrength: 2.01, pullbackToZone: 'in_zone', volumeRatio: 2.6 },
  { symbol: 'HINDALCO', name: 'Hindalco Industries', sector: 'Metals', lotSize: 1400, basePrice: 662.5, avgMovePct: 1.88, side: 'bearish', targetStrength: 1.92, pullbackToZone: 'approaching', volumeRatio: 2.2 },
  { symbol: 'HCLTECH', name: 'HCL Technologies', sector: 'IT', lotSize: 350, basePrice: 1842, avgMovePct: 1.45, side: 'bearish', targetStrength: 1.84, pullbackToZone: 'extended', volumeRatio: 2.0 }, // 4th IT -> sector cap!
  { symbol: 'HINDUNILVR', name: 'Hindustan Unilever', sector: 'FMCG', lotSize: 300, basePrice: 2486, avgMovePct: 1.15, side: 'bearish', targetStrength: 1.79, pullbackToZone: 'in_zone', volumeRatio: 2.1 },
  { symbol: 'JSWSTEEL', name: 'JSW Steel Ltd', sector: 'Metals', lotSize: 675, basePrice: 954.2, avgMovePct: 1.74, side: 'bearish', targetStrength: 1.72, pullbackToZone: 'approaching', volumeRatio: 1.9 }, // 3rd Metals -> sector cap!
  { symbol: 'ASIANPAINT', name: 'Asian Paints Ltd', sector: 'FMCG', lotSize: 200, basePrice: 2512, avgMovePct: 1.38, side: 'bearish', targetStrength: 1.66, pullbackToZone: 'approaching', volumeRatio: 2.0 },
  { symbol: 'VEDL', name: 'Vedanta Limited', sector: 'Metals', lotSize: 1150, basePrice: 452.8, avgMovePct: 2.35, side: 'bearish', targetStrength: 3.82, pullbackToZone: 'extended', volumeRatio: 4.8, eventRisk: true, eventReason: 'Volatility spike exceeds event-risk threshold — levels withheld' },
  { symbol: 'TATAMOTORS', name: 'Tata Motors Ltd', sector: 'Auto', lotSize: 550, basePrice: 824.5, avgMovePct: 1.92, side: 'bearish', targetStrength: 1.58, pullbackToZone: 'in_zone', volumeRatio: 1.9 },
  { symbol: 'TECHM', name: 'Tech Mahindra', sector: 'IT', lotSize: 600, basePrice: 1692, avgMovePct: 1.62, side: 'bearish', targetStrength: 1.49, pullbackToZone: 'extended', volumeRatio: 1.7 },
  { symbol: 'NESTLEIND', name: 'Nestle India Ltd', sector: 'FMCG', lotSize: 200, basePrice: 2294, avgMovePct: 1.12, side: 'bearish', targetStrength: 1.42, pullbackToZone: 'approaching', volumeRatio: 1.5 },
  { symbol: 'ONGC', name: 'Oil & Natural Gas Corp', sector: 'Energy', lotSize: 1925, basePrice: 264.8, avgMovePct: 1.84, side: 'bearish', targetStrength: 1.36, pullbackToZone: 'in_zone', volumeRatio: 1.6 },
  { symbol: 'COALINDIA', name: 'Coal India Ltd', sector: 'Energy', lotSize: 1050, basePrice: 432.6, avgMovePct: 1.78, side: 'bearish', targetStrength: 1.29, pullbackToZone: 'approaching', volumeRatio: 1.4 },
  { symbol: 'ITC', name: 'ITC Limited', sector: 'FMCG', lotSize: 1600, basePrice: 478.2, avgMovePct: 1.05, side: 'bearish', targetStrength: 1.21, pullbackToZone: 'extended', volumeRatio: 1.3 },
  { symbol: 'BANDHANBNK', name: 'Bandhan Bank Ltd', sector: 'Banking', lotSize: 2800, basePrice: 178.4, avgMovePct: 2.45, side: 'bearish', targetStrength: 1.14, pullbackToZone: 'approaching', volumeRatio: 1.5 },
  { symbol: 'BPCL', name: 'Bharat Petroleum', sector: 'Energy', lotSize: 1800, basePrice: 304.5, avgMovePct: 1.92, side: 'bearish', targetStrength: 1.05, pullbackToZone: 'extended', volumeRatio: 1.2 },
  { symbol: 'NMDC', name: 'NMDC Limited', sector: 'Metals', lotSize: 4500, basePrice: 226.4, avgMovePct: 2.15, side: 'bearish', targetStrength: 0.94, pullbackToZone: 'approaching', volumeRatio: 1.2 },
];

// Deterministic PRNG so every stock has consistent, realistic 5m candles
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSymbol(sym: string): number {
  let h = 2166136261;
  for (let i = 0; i < sym.length; i++) {
    h ^= sym.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function roundPrice(p: number): number {
  if (p >= 1000) return Math.round(p * 20) / 20; // 0.05 tick size (NSE standard)
  return Math.round(p * 20) / 20;
}

function formatCandleTime(index: number): string {
  const totalMinutes = 9 * 60 + 15 + index * 5;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function generateStockSession(seed: StockSeed, tickOffset = 0): Omit<StockSignal, 'rank' | 'boardTotal' | 'percentile' | 'ruleStatus' | 'ruleNote'> {
  const rng = mulberry32(hashSymbol(seed.symbol) + 101);
  const numCandles = 46; // 09:15 to 13:00 IST
  const dir = seed.side === 'bullish' ? 1 : -1;
  const avgDailyMove50d = roundPrice((seed.basePrice * seed.avgMovePct) / 100);
  const targetNetMove = avgDailyMove50d * seed.targetStrength;

  // Small opening gap from previous close
  const prevClose = roundPrice(seed.basePrice * (1 - dir * (0.002 + rng() * 0.004)));
  const open = roundPrice(seed.basePrice);

  // Choose where the Order Block candle happens (around candle 16-24, after opening range)
  const obIndex = 15 + Math.floor(rng() * 9); // between 10:30 and 11:15 IST
  const bosIndex = obIndex + 2;

  const candles: Candle5m[] = [];
  let price = open;
  let cumPV = 0;
  let cumVol = 0;
  let dayHigh = open;
  let dayLow = open;

  const stepUnit = targetNetMove / 22;

  for (let i = 0; i < numCandles; i++) {
    const time = formatCandleTime(i);
    const cOpen = price;
    let delta = 0;

    if (i < 3) {
      // Opening range (09:15 - 09:30): mild chop around open with slight directional bias
      delta = (rng() - 0.42) * stepUnit * 1.1 * dir;
    } else if (i < obIndex) {
      // Initial directional climb / descent forming first swing high/low
      const phaseProgress = (i - 3) / (obIndex - 3);
      if (phaseProgress < 0.72) {
        delta = (0.35 + rng() * 0.7) * stepUnit * dir;
      } else {
        // Minor consolidation before OB
        delta = (rng() - 0.55) * stepUnit * 0.55 * dir;
      }
    } else if (i === obIndex) {
      // THE ORDER BLOCK CANDLE: distinct opposing candle right before impulsive BOS!
      delta = -(0.65 + rng() * 0.45) * stepUnit * dir;
    } else if (i === obIndex + 1 || i === bosIndex) {
      // Impulsive displacement candles breaking structure (BOS)
      delta = (1.35 + rng() * 0.8) * stepUnit * dir;
    } else if (i < numCandles - 9) {
      // Trend continuation after BOS
      delta = (0.28 + rng() * 0.58) * stepUnit * dir;
    } else {
      // Late session pullback / retest behavior based on pullbackToZone
      const obRef = candles[obIndex];
      const obEdge = seed.side === 'bullish' ? obRef.high : obRef.low;
      const obMid = (obRef.high + obRef.low) / 2;

      if (seed.pullbackToZone === 'in_zone') {
        const target = obMid + dir * (obRef.high - obRef.low) * 0.15;
        delta = (target - cOpen) * 0.28 + (rng() - 0.5) * stepUnit * 0.25;
      } else if (seed.pullbackToZone === 'approaching') {
        const target = obEdge + dir * stepUnit * 0.65;
        delta = (target - cOpen) * 0.24 + (rng() - 0.5) * stepUnit * 0.28;
      } else {
        delta = (0.08 + (rng() - 0.45) * 0.4) * stepUnit * dir;
      }
    }

    // Apply subtle live tick drift on the very last candle
    if (i === numCandles - 1 && tickOffset !== 0) {
      const tickRng = mulberry32(hashSymbol(seed.symbol) + tickOffset * 7919);
      delta += (tickRng() - 0.48) * stepUnit * 0.35;
    }

    const cClose = roundPrice(cOpen + delta);
    const bodyHigh = Math.max(cOpen, cClose);
    const bodyLow = Math.min(cOpen, cClose);

    // Ensure opposing candle body is clean and well-formed
    const wickUp = roundPrice((0.12 + rng() * 0.35) * stepUnit);
    const wickDown = roundPrice((0.12 + rng() * 0.35) * stepUnit);
    const cHigh = roundPrice(bodyHigh + wickUp);
    const cLow = roundPrice(Math.max(1, bodyLow - wickDown));

    // Keep opposite excursion cleanly < 1/3 of primary move so one-sided ratio > 2:1
    const baseVol = Math.round((42000 + rng() * 68000) * seed.volumeRatio);
    const volBoost = i === obIndex + 1 || i === bosIndex ? 2.4 : i < 3 ? 1.8 : 1.0;
    const volume = Math.round(baseVol * volBoost);

    const typicalPrice = (cHigh + cLow + cClose) / 3;
    cumPV += typicalPrice * volume;
    cumVol += volume;
    const vwap = roundPrice(cumPV / cumVol);

    dayHigh = Math.max(dayHigh, cHigh);
    dayLow = Math.min(dayLow, cLow);

    candles.push({
      time,
      open: cOpen,
      high: cHigh,
      low: cLow,
      close: cClose,
      volume,
      vwap,
      isOrderBlock: i === obIndex,
      isBosCandle: i === bosIndex,
    });

    price = cClose;
  }

  const ltp = candles[candles.length - 1].close;

  // Calculate exact OrderBlock formula metrics
  const upExcursion = Math.max(0, dayHigh - open);
  const downExcursion = Math.max(0, open - dayLow);
  const oneDirMove = seed.side === 'bullish' ? Math.max(0.05, ltp - open) : Math.max(0.05, open - ltp);
  const oppositeMove = seed.side === 'bullish' ? Math.max(0.05, downExcursion) : Math.max(0.05, upExcursion);
  const oneSidedRatio = Number((Math.max(upExcursion, downExcursion) / Math.max(0.05, Math.min(upExcursion, downExcursion) || avgDailyMove50d * 0.12)).toFixed(1));
  const rawScore = Number((oneDirMove / Math.max(0.1, avgDailyMove50d)).toFixed(2));
  const strengthScore = oneSidedRatio >= 2.0 ? Math.max(0.65, rawScore) : 0;

  // Build structural levels (Z, S1/R1, T1, T2) unless event risk
  const obCandle = candles[obIndex];
  let levels: OrderBlockLevels | null = null;
  let zoneState: ZoneState = 'withheld';
  let distanceToZPct = 0;

  if (!seed.eventRisk) {
    const zLow = roundPrice(Math.min(obCandle.open, obCandle.close, obCandle.low));
    const zHigh = roundPrice(Math.max(obCandle.open, obCandle.close, obCandle.high));
    const zMid = roundPrice((zLow + zHigh) / 2);
    const buffer = roundPrice(Math.max(0.15, (zHigh - zLow) * 0.28));

    const invalidation =
      seed.side === 'bullish'
        ? roundPrice(zLow - buffer)
        : roundPrice(zHigh + buffer);
    const invalidationLabel = seed.side === 'bullish' ? 'S1' : 'R1';
    const entryAnchor = seed.side === 'bullish' ? zHigh : zLow;
    const riskPerShare = roundPrice(Math.abs(entryAnchor - invalidation));
    const riskPct = Number(((riskPerShare / entryAnchor) * 100).toFixed(2));

    const t1 = roundPrice(
      seed.side === 'bullish' ? entryAnchor + riskPerShare * 2 : entryAnchor - riskPerShare * 2
    );
    const t2 = roundPrice(
      seed.side === 'bullish' ? entryAnchor + riskPerShare * 3 : entryAnchor - riskPerShare * 3
    );

    const priorSwingSlice = candles.slice(Math.max(0, obIndex - 8), obIndex);
    const bosLevel =
      seed.side === 'bullish'
        ? Math.max(...priorSwingSlice.map((c) => c.high))
        : Math.min(...priorSwingSlice.map((c) => c.low));

    levels = {
      zLow,
      zHigh,
      zMid,
      invalidation,
      invalidationLabel,
      riskPerShare,
      riskPct,
      t1,
      t2,
      obCandleIndex: obIndex,
      obCandleTime: obCandle.time,
      bosLevel: roundPrice(bosLevel),
      bosCandleIndex: bosIndex,
    };

    if (seed.side === 'bullish') {
      if (ltp < invalidation) {
        zoneState = 'invalidated';
        distanceToZPct = Number((((ltp - zLow) / ltp) * 100).toFixed(2));
      } else if (ltp >= zLow && ltp <= zHigh) {
        zoneState = 'in_zone';
        distanceToZPct = 0;
      } else {
        const dist = ((ltp - zHigh) / ltp) * 100;
        distanceToZPct = Number(dist.toFixed(2));
        zoneState = dist <= 0.75 ? 'approaching' : 'extended';
      }
    } else {
      if (ltp > invalidation) {
        zoneState = 'invalidated';
        distanceToZPct = Number((((zHigh - ltp) / ltp) * 100).toFixed(2));
      } else if (ltp >= zLow && ltp <= zHigh) {
        zoneState = 'in_zone';
        distanceToZPct = 0;
      } else {
        const dist = ((zLow - ltp) / ltp) * 100;
        distanceToZPct = Number(dist.toFixed(2));
        zoneState = dist <= 0.75 ? 'approaching' : 'extended';
      }
    }
  }

  const changePct = Number((((ltp - prevClose) / prevClose) * 100).toFixed(2));

  // Build 18-point normalized directional trajectory from 09:15 open to current candle
  const trajectory: number[] = [];
  const sampleCount = 18;
  for (let s = 0; s < sampleCount; s++) {
    const idx = Math.min(
      candles.length - 1,
      Math.round((s / (sampleCount - 1)) * (candles.length - 1))
    );
    const c = candles[idx];
    const signedNorm = (c.close - open) / Math.max(0.1, avgDailyMove50d);
    trajectory.push(Number(signedNorm.toFixed(3)));
  }

  // Deterministic OI build-up and 1-5 structural conviction rating
  const oiChangePct = Number(
    (seed.volumeRatio * 4.2 + (seed.targetStrength - 0.8) * 3.1 + rng() * 2.4).toFixed(1)
  );
  const buildupType = seed.side === 'bullish' ? 'LONG BUILD-UP' : 'SHORT BUILD-UP';
  const convictionScore = Math.min(
    5,
    Math.max(
      2,
      Math.round(
        (strengthScore >= 2.0 ? 2 : 1) +
          (seed.volumeRatio >= 2.0 ? 1 : 0) +
          (zoneState === 'in_zone' ? 2 : zoneState === 'approaching' ? 1 : 0)
      )
    )
  );

  return {
    symbol: seed.symbol,
    name: seed.name,
    sector: seed.sector,
    lotSize: seed.lotSize,
    side: seed.side,
    open,
    ltp,
    prevClose,
    dayHigh: roundPrice(dayHigh),
    dayLow: roundPrice(dayLow),
    changePct,
    avgDailyMove50d,
    oneDirMove: roundPrice(oneDirMove),
    oppositeMove: roundPrice(oppositeMove),
    oneSidedRatio,
    strengthScore,
    volumeRatio: seed.volumeRatio,
    oiChangePct,
    buildupType,
    convictionScore,
    trajectory,
    zoneState,
    distanceToZPct,
    levels,
    candles,
  };
}

export function buildMarketSnapshot(tickOffset = 0): {
  stocks: StockSignal[];
  indices: MarketIndex[];
  sectors: SectorSummary[];
  scanTime: string;
} {
  const raw = NSE_FNO_SEEDS.map((seed) => ({
    seed,
    data: generateStockSession(seed, tickOffset),
  }));

  const bullishRaw = raw
    .filter((r) => r.data.side === 'bullish')
    .sort((a, b) => b.data.strengthScore - a.data.strengthScore);

  const bearishRaw = raw
    .filter((r) => r.data.side === 'bearish')
    .sort((a, b) => b.data.strengthScore - a.data.strengthScore);

  const applyBoardRules = (
    items: typeof raw,
    side: Side
  ): StockSignal[] => {
    const sectorPickCount: Record<string, number> = {};
    let totalPicks = 0;
    // Mirror the full 204-stock F&O universe board count in rank display
    const displayBoardTotal = side === 'bullish' ? 128 : 76;

    return items.map((item, idx) => {
      const rank = idx + 1;
      const percentile =
        side === 'bullish'
          ? Number((99.8 - idx * 1.45).toFixed(1))
          : Number((0.2 + idx * 1.65).toFixed(1));

      let ruleStatus: RuleStatus = 'watchlist';
      let ruleNote = 'Active board candidate';

      if (item.seed.eventRisk) {
        ruleStatus = 'event_risk';
        ruleNote = item.seed.eventReason || 'Abnormal volatility — levels withheld';
      } else if (totalPicks < MAX_PICKS_PER_SIDE) {
        const used = sectorPickCount[item.data.sector] || 0;
        if (used >= SECTOR_PICK_CAP) {
          ruleStatus = 'sector_cap';
          ruleNote = `Not picked · sector cap (${used}/${SECTOR_PICK_CAP} in ${item.data.sector})`;
        } else {
          ruleStatus = 'pick';
          sectorPickCount[item.data.sector] = used + 1;
          totalPicks += 1;
          ruleNote = `Official ${side} pick · cleared sector & risk rules`;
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
        boardTotal: displayBoardTotal,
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

  // Sector aggregation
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
      const signedStrengthSum = list.reduce(
        (acc, s) => acc + (s.side === 'bullish' ? s.strengthScore : -s.strengthScore),
        0
      );
      const avgStrength = Number((signedStrengthSum / list.length).toFixed(2));
      const bullishPicksUsed = list.filter((s) => s.side === 'bullish' && s.ruleStatus === 'pick').length;
      const bearishPicksUsed = list.filter((s) => s.side === 'bearish' && s.ruleStatus === 'pick').length;
      const sortedByAbs = [...list].sort((a, b) => b.strengthScore - a.strengthScore);
      const top = sortedByAbs[0];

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

  // Market Indices with subtle tick progression
  const jitter = Math.sin(tickOffset * 0.9) * 14.5;
  const niftyVal = Number((24418.65 + jitter).toFixed(2));
  const niftyChg = Number((118.4 + jitter).toFixed(2));
  const bankNiftyVal = Number((52384.2 + jitter * 2.1).toFixed(2));
  const bankNiftyChg = Number((312.85 + jitter * 2.1).toFixed(2));
  const indiaVixVal = Number((13.42 - Math.sin(tickOffset * 0.6) * 0.14).toFixed(2));

  const indices: MarketIndex[] = [
    {
      name: 'NIFTY 50',
      value: niftyVal,
      change: niftyChg,
      changePct: Number(((niftyChg / (niftyVal - niftyChg)) * 100).toFixed(2)),
    },
    {
      name: 'BANK NIFTY',
      value: bankNiftyVal,
      change: bankNiftyChg,
      changePct: Number(((bankNiftyChg / (bankNiftyVal - bankNiftyChg)) * 100).toFixed(2)),
    },
    {
      name: 'INDIA VIX',
      value: indiaVixVal,
      change: -0.48,
      changePct: -3.45,
    },
  ];

  // Simulated IST scan clock incrementing by 1 minute per tick from 13:04 IST
  const totalMins = 13 * 60 + 4 + (tickOffset % 140);
  const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
  const mm = String(totalMins % 60).padStart(2, '0');

  return {
    stocks,
    indices,
    sectors,
    scanTime: `${hh}:${mm} IST`,
  };
}

export function formatINR(value: number, decimals = 2): string {
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
