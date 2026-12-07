export type Side = 'bullish' | 'bearish';

export type RuleStatus =
  | 'pick'
  | 'sector_cap'
  | 'event_risk'
  | 'watchlist';

export type ZoneState =
  | 'in_zone'
  | 'approaching'
  | 'extended'
  | 'invalidated'
  | 'withheld';

export interface Candle5m {
  time: string; // e.g., "09:15"
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap: number;
  isOrderBlock?: boolean;
  isBosCandle?: boolean;
}

export interface OrderBlockLevels {
  zLow: number;
  zHigh: number;
  zMid: number;
  invalidation: number; // S1 for bullish, R1 for bearish
  invalidationLabel: 'S1' | 'R1';
  riskPerShare: number;
  riskPct: number;
  t1: number; // 1:2 R:R
  t2: number; // 1:3 R:R
  obCandleIndex: number;
  obCandleTime: string;
  bosLevel: number;
  bosCandleIndex: number;
}

export interface StockSignal {
  symbol: string;
  name: string;
  sector: string;
  lotSize: number;
  side: Side;
  open: number;
  ltp: number;
  prevClose: number;
  dayHigh: number;
  dayLow: number;
  changePct: number;
  avgDailyMove50d: number;
  oneDirMove: number;
  oppositeMove: number;
  oneSidedRatio: number; // must be > 2.0 to register strength
  strengthScore: number; // oneDirMove / avgDailyMove50d
  volumeRatio: number; // today volume vs 20d avg
  oiChangePct: number; // Open Interest % change
  buildupType: 'LONG BUILD-UP' | 'SHORT BUILD-UP';
  convictionScore: number; // 1 to 5 structural alignment
  trajectory: number[]; // 18 normalized strength points from 09:15 to now
  rank: number; // 1-indexed rank on its board
  boardTotal: number;
  percentile: number; // e.g. 99.6 for top bullish, 0.4 for top bearish
  ruleStatus: RuleStatus;
  ruleNote: string;
  zoneState: ZoneState;
  distanceToZPct: number; // % distance from LTP to nearest Z edge (0 if inside zone)
  levels: OrderBlockLevels | null; // null if event_risk
  candles: Candle5m[];
}

export interface SectorSummary {
  sector: string;
  total: number;
  bullishCount: number;
  bearishCount: number;
  avgStrength: number; // signed: positive bullish, negative bearish
  bullishPicksUsed: number;
  bearishPicksUsed: number;
  pickCap: number;
  topSymbol: string;
  topSide: Side;
  topChangePct: number;
}

export interface MarketIndex {
  name: string;
  value: number;
  change: number;
  changePct: number;
}

export type JournalTradeStatus =
  | 'Planned'
  | 'Active'
  | 'Target Hit'
  | 'Stopped Out'
  | 'Cancelled';

export interface JournalEntry {
  id: string;
  date: string;
  time: string;
  symbol: string;
  sector: string;
  side: Side;
  entryZ: number;
  invalidation: number;
  invalidationLabel: 'S1' | 'R1';
  target: number;
  quantity: number;
  riskAmount: number;
  exitPrice?: number;
  status: JournalTradeStatus;
  rMultiple?: number;
  pnl?: number;
  notes: string;
}

export type NavTab = 'terminal' | 'paper' | 'sectors' | 'journal' | 'methodology' | 'pricing' | 'users';

export interface PaperAccountDoc {
  ownerId: string;
  startingCapital: number;
  cashBalance: number;
}

export interface PaperTradeDoc {
  id: string;
  ownerId: string;
  symbol: string;
  name: string;
  sector: string;
  side: 'buy' | 'short';
  quantity: number;
  entryPrice: number;
  stopLoss: number;
  targetPrice: number;
  status: 'open' | 'closed';
  exitPrice: number;
  brokerage: number;
  realizedPnl: number;
  openedDate: string;
  closedDate: string;
  notes: string;
}
