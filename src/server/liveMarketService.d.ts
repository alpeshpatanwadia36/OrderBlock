import type { MarketIndex, SectorSummary, StockSignal } from '../types/market.ts';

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

export function getLiveMarketSnapshot(forceRefresh?: boolean): Promise<LiveMarketSnapshot>;
