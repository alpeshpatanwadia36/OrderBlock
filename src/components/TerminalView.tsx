import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Clock,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { MarketIndex, RuleStatus, StockSignal } from '../types/market';
import { formatINR } from '../data/fnoEngine';
import { TopTenPipeline } from './TopTenPipeline';
import { StockIcon } from './StockIcon';

type FilterMode = 'all' | 'pick' | 'in_zone' | 'sector_cap' | 'event_risk';
type SortMode = 'strength' | 'change' | 'distance' | 'volume';
type LayoutMode = 'both' | 'pipeline' | 'boards';

interface TerminalViewProps {
  stocks: StockSignal[];
  indices: MarketIndex[];
  isAdmin: boolean;
  sessionDate?: string;
  scanTime: string;
  fetchedAt?: number;
  marketState?: string;
  isRefreshing?: boolean;
  autoScan: boolean;
  onToggleAutoScan: () => void;
  onManualScan: () => void;
  sectorFilter: string;
  onSectorFilterChange: (sector: string) => void;
  onSelectStock: (stock: StockSignal) => void;
}

const RULE_LABELS: Record<RuleStatus, { text: string; className: string }> = {
  pick: { text: 'Pick', className: 'text-emerald-400 font-semibold' },
  sector_cap: { text: 'Sector Cap', className: 'text-amber-400 font-medium' },
  event_risk: { text: 'Event Risk', className: 'text-amber-300 font-semibold' },
  watchlist: { text: 'Board', className: 'text-slate-500' },
};

function formatNowIST(date: Date): { dateStr: string; timeStr: string } {
  const dateStr = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
  const timeStr = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
  return { dateStr, timeStr };
}

export const TerminalView: React.FC<TerminalViewProps> = ({
  stocks,
  indices,
  isAdmin,
  sessionDate,
  scanTime,
  fetchedAt,
  marketState = 'REGULAR',
  isRefreshing = false,
  autoScan,
  onToggleAutoScan,
  onManualScan,
  sectorFilter,
  onSectorFilterChange,
  onSelectStock,
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [sortMode, setSortMode] = useState<SortMode>('strength');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('both');
  const [nowIST, setNowIST] = useState(() => formatNowIST(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowIST(formatNowIST(new Date()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const syncedTimeIST = useMemo(() => {
    if (!fetchedAt) return null;
    return formatNowIST(new Date(fetchedAt)).timeStr;
  }, [fetchedAt]);

  const sectors = useMemo(() => {
    const set = new Set(stocks.map((s) => s.sector));
    return ['All Sectors', ...Array.from(set).sort()];
  }, [stocks]);

  const stats = useMemo(() => {
    const totalBull = stocks.filter((s) => s.side === 'bullish').length;
    const totalBear = stocks.filter((s) => s.side === 'bearish').length;
    const bullPicks = stocks.filter((s) => s.side === 'bullish' && s.ruleStatus === 'pick').length;
    const bearPicks = stocks.filter((s) => s.side === 'bearish' && s.ruleStatus === 'pick').length;
    const inZone = stocks.filter((s) => s.zoneState === 'in_zone').length;
    const eventRisk = stocks.filter((s) => s.ruleStatus === 'event_risk').length;
    const bullPct = stocks.length > 0 ? (totalBull / stocks.length) * 100 : 50;
    return { totalBull, totalBear, bullPicks, bearPicks, inZone, eventRisk, bullPct };
  }, [stocks]);

  const filterAndSort = (list: StockSignal[]) => {
    const q = search.trim().toLowerCase();
    const filtered = list.filter((s) => {
      if (sectorFilter !== 'All Sectors' && s.sector !== sectorFilter) return false;
      if (q && !s.symbol.toLowerCase().includes(q) && !s.name.toLowerCase().includes(q) && !s.sector.toLowerCase().includes(q)) {
        return false;
      }
      if (filterMode === 'pick') return s.ruleStatus === 'pick';
      if (filterMode === 'in_zone') return s.zoneState === 'in_zone';
      if (filterMode === 'sector_cap') return s.ruleStatus === 'sector_cap';
      if (filterMode === 'event_risk') return s.ruleStatus === 'event_risk';
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === 'strength') return b.strengthScore - a.strengthScore;
      if (sortMode === 'change') return Math.abs(b.changePct) - Math.abs(a.changePct);
      if (sortMode === 'volume') return b.volumeRatio - a.volumeRatio;
      // Nearest to Z (event risk pushed to bottom)
      const distA = a.levels ? Math.abs(a.distanceToZPct) : 999;
      const distB = b.levels ? Math.abs(b.distanceToZPct) : 999;
      return distA - distB;
    });
  };

  const bullishStocks = useMemo(
    () => filterAndSort(stocks.filter((s) => s.side === 'bullish')),
    [stocks, search, sectorFilter, filterMode, sortMode]
  );

  const bearishStocks = useMemo(
    () => filterAndSort(stocks.filter((s) => s.side === 'bearish')),
    [stocks, search, sectorFilter, filterMode, sortMode]
  );

  const hasActiveFilters =
    search.trim() !== '' || filterMode !== 'all' || sectorFilter !== 'All Sectors';

  const resetFilters = () => {
    setSearch('');
    setFilterMode('all');
    onSectorFilterChange('All Sectors');
  };

  const renderBoard = (title: string, side: 'bullish' | 'bearish', rows: StockSignal[], totalUniverse: number) => {
    const isBull = side === 'bullish';
    return (
      <section
        className={`rounded-xl border overflow-hidden flex flex-col ${
          isBull
            ? 'border-emerald-500/25 bg-[#0A1014]'
            : 'border-rose-500/25 bg-[#100A0E]'
        }`}
      >
        {/* Board Header */}
        <div
          className={`flex items-center justify-between gap-4 border-b px-4 py-3 ${
            isBull
              ? 'border-emerald-500/20 bg-gradient-to-r from-emerald-950/55 via-[#0B1515] to-[#0A1014]'
              : 'border-rose-500/20 bg-gradient-to-r from-rose-950/55 via-[#170B10] to-[#100A0E]'
          }`}
        >
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h2 className="font-display text-sm font-bold text-white tracking-tight whitespace-nowrap">
              {title}
            </h2>
            <span className="text-xs text-slate-400 font-mono-num truncate">
              {rows.length} shown · {totalUniverse} in universe
            </span>
          </div>
          <span
            className={`text-xs font-mono-num font-medium whitespace-nowrap shrink-0 ${
              isBull ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {isAdmin
              ? isBull
                ? 'LONG BUILD-UP · Z & S1'
                : 'SHORT BUILD-UP · Z & R1'
              : isBull
                ? 'TOP GAINERS · LIVE'
                : 'TOP DECLINERS · LIVE'}
          </span>
        </div>

        {/* Data Table */}
        {rows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-300">No stocks match the active filter criteria.</p>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your search, sector, or rule filter to view ranked F&amp;O setups.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-3.5 py-1.5 text-xs font-medium rounded-md border border-white/[0.12] text-slate-200 hover:bg-white/[0.06] transition-colors"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] font-medium text-slate-400 bg-[#0C1016]">
                  <th className="py-2.5 pl-4 pr-2 font-medium whitespace-nowrap">Rank</th>
                  <th className="py-2.5 px-2 font-medium whitespace-nowrap">Symbol</th>
                  <th className="py-2.5 px-2 text-right font-medium whitespace-nowrap">LTP (₹)</th>
                  <th className="py-2.5 px-2 text-right font-medium whitespace-nowrap">Score</th>
                  {isAdmin && (
                    <>
                      <th className="py-2.5 px-2 text-right font-medium whitespace-nowrap">Zone (Z)</th>
                      <th className="py-2.5 pl-2 pr-4 text-right font-medium whitespace-nowrap">Rule</th>
                    </>
                  )}
                  {!isAdmin && (
                    <th className="py-2.5 pl-2 pr-4 text-right font-medium whitespace-nowrap">Prev Close</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-[13px]">
                {rows.map((stock) => {
                  const ruleMeta = RULE_LABELS[stock.ruleStatus];
                  const scoreBarPct = Math.min(100, (stock.strengthScore / 3.0) * 100);
                  return (
                    <tr
                      key={stock.symbol}
                      onClick={() => onSelectStock(stock)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectStock(stock);
                        }
                      }}
                      tabIndex={0}
                      className="group cursor-pointer hover:bg-white/[0.04] focus-visible:bg-white/[0.06] focus-visible:outline-none transition-colors"
                    >
                      {/* Rank & Percentile */}
                      <td className="py-2.5 pl-4 pr-2 font-mono-num whitespace-nowrap">
                        <div className="text-slate-200 font-medium leading-tight">
                          #{stock.rank}
                        </div>
                        <div className="text-[11px] text-slate-500 leading-tight">
                          p{stock.percentile.toFixed(1)}
                        </div>
                      </td>

                      {/* Symbol & Sector with recognizable Stock Icon */}
                      <td className="py-2.5 px-2 min-w-[155px]">
                        <div className="flex items-center gap-2.5">
                          <StockIcon symbol={stock.symbol} size="md" />
                          <div className="min-w-0">
                            <div className="font-semibold text-white group-hover:text-emerald-300 transition-colors leading-tight truncate">
                              {stock.symbol}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate max-w-[130px] leading-tight mt-0.5">
                              {stock.sector}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* LTP & % Change */}
                      <td className="py-2.5 px-2 text-right font-mono-num whitespace-nowrap">
                        <div className="text-slate-100 leading-tight">
                          {formatINR(stock.ltp, stock.ltp >= 1000 ? 1 : 2)}
                        </div>
                        <div
                          className={`text-[11px] leading-tight mt-0.5 ${
                            stock.changePct >= 0 ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {stock.changePct >= 0 ? '+' : ''}
                          {stock.changePct.toFixed(2)}%
                        </div>
                      </td>

                      {/* Intraday Strength Score & OI Delta */}
                      <td className="py-2.5 px-2 text-right font-mono-num whitespace-nowrap">
                        <div className="text-slate-100 font-medium leading-tight">
                          {stock.strengthScore.toFixed(2)}x
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400 leading-tight">
                          OI +{stock.oiChangePct.toFixed(1)}%
                        </div>
                        <div className="mt-1 ml-auto h-1 w-14 rounded-xs bg-white/[0.07] overflow-hidden">
                          <div
                            className={`h-full ${
                              stock.ruleStatus === 'event_risk'
                                ? 'bg-amber-400'
                                : isBull
                                  ? 'bg-emerald-500'
                                  : 'bg-rose-500'
                            }`}
                            style={{ width: `${scoreBarPct}%` }}
                          />
                        </div>
                      </td>

                      {isAdmin ? (
                        <>
                          {/* Zone Distance */}
                          <td className="py-2.5 px-2 text-right font-mono-num whitespace-nowrap">
                            {stock.zoneState === 'withheld' ? (
                              <span className="text-xs text-amber-400/90">Withheld</span>
                            ) : stock.zoneState === 'in_zone' ? (
                              <div>
                                <div className={isBull ? 'text-emerald-400 font-semibold leading-tight' : 'text-red-400 font-semibold leading-tight'}>
                                  In Z
                                </div>
                                <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                                  Retesting
                                </div>
                              </div>
                            ) : (
                              <div>
                                <div className="text-slate-200 leading-tight">
                                  {stock.distanceToZPct > 0 ? `+${stock.distanceToZPct.toFixed(2)}%` : `${stock.distanceToZPct.toFixed(2)}%`}
                                </div>
                                <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                                  {stock.zoneState === 'approaching' ? 'Near Z' : 'Extended'}
                                </div>
                              </div>
                            )}
                          </td>

                          {/* Rule Status (no pill boxes, clean text + semantic icon) */}
                          <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                            <div className={`inline-flex items-center justify-end gap-1 text-xs ${ruleMeta.className}`}>
                              {stock.ruleStatus === 'pick' && <ShieldCheck className="w-3.5 h-3.5 shrink-0" />}
                              {stock.ruleStatus === 'sector_cap' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                              {stock.ruleStatus === 'event_risk' && <ShieldAlert className="w-3.5 h-3.5 shrink-0" />}
                              <span>{ruleMeta.text}</span>
                            </div>
                          </td>
                        </>
                      ) : (
                        <td className="py-2.5 pl-2 pr-4 text-right font-mono-num whitespace-nowrap">
                          <div className="text-slate-300 leading-tight">
                            ₹{formatINR(stock.prevClose, stock.prevClose >= 1000 ? 1 : 2)}
                          </div>
                          <div className="text-[11px] text-slate-500 leading-tight mt-0.5">
                            Open ₹{formatINR(stock.open, stock.open >= 1000 ? 0 : 1)}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-6">
      {/* Always-Visible NSE Market Data Date/Time & Live IST Clock Strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-lg border border-white/[0.08] bg-[#0D131B] px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-300 whitespace-nowrap">
            <Calendar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{marketState === 'REGULAR' ? 'NSE Live Data' : 'NSE Session Data'}</span>
          </span>
          <span className="font-mono-num font-semibold text-white whitespace-nowrap">
            {sessionDate ?? nowIST.dateStr}
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="font-mono-num font-semibold text-emerald-300 whitespace-nowrap">
            {scanTime}
          </span>
          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
          <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
            {marketState === 'REGULAR' ? 'Market Open (09:15–15:30 IST)' : 'Market Closed · Showing Latest Session'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-slate-300">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-400 font-sans">IST Now:</span>
            <span className="text-slate-100">{nowIST.dateStr}</span>
            <span className="text-slate-500">·</span>
            <span className="text-white font-semibold">{nowIST.timeStr} IST</span>
          </span>
          {syncedTimeIST && (
            <>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400 whitespace-nowrap">
                Synced {syncedTimeIST} IST
              </span>
            </>
          )}
        </div>
      </div>

      {/* Market Breadth & Session Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch border-b border-white/[0.08] pb-5">
        {/* Indices */}
        <div className="lg:col-span-5 flex flex-wrap items-center gap-x-7 gap-y-3">
          {indices.map((idx) => (
            <div key={idx.name} className="min-w-[110px]">
              <div className="text-xs text-slate-400">{idx.name}</div>
              <div className="mt-0.5 flex items-baseline gap-2 font-mono-num">
                <span className="text-base font-semibold text-white">
                  {formatINR(idx.value)}
                </span>
                <span
                  className={`text-xs inline-flex items-center ${
                    idx.change >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {idx.change >= 0 ? (
                    <ArrowUpRight className="w-3 h-3" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3" />
                  )}
                  {idx.changePct >= 0 ? '+' : ''}
                  {idx.changePct.toFixed(2)}%
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Live NSE F&O Breadth Meter */}
        <div className="lg:col-span-4 flex flex-col justify-center">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400">
              Live NSE F&amp;O Breadth ({stocks.length} scanned)
            </span>
            <span className="font-mono-num text-slate-300">
              <span className="text-emerald-400">{stats.totalBull} Bull</span>
              <span className="text-slate-600 mx-1.5">/</span>
              <span className="text-rose-400">{stats.totalBear} Bear</span>
            </span>
          </div>
          <div className="h-2 w-full rounded-xs bg-rose-500/35 overflow-hidden flex">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${stats.bullPct.toFixed(1)}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-400 font-mono-num">
            <span>{stats.bullPicks + stats.bearPicks} Official Picks</span>
            <span aria-hidden="true">·</span>
            <span>{stats.inZone} In Z Zone</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-400">{stats.eventRisk} Event Risk</span>
          </div>
        </div>

        {/* Live Scan Controls */}
        <div className="lg:col-span-3 flex items-center lg:justify-end gap-2">
          <button
            type="button"
            onClick={onToggleAutoScan}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              autoScan
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15'
                : 'border-white/[0.1] bg-[#0F141B] text-slate-300 hover:text-white'
            }`}
          >
            {autoScan ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoScan ? 'Live Stream On' : 'Stream Paused'}
          </button>
          <button
            type="button"
            onClick={onManualScan}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-white/[0.1] bg-[#0F141B] text-slate-200 hover:bg-white/[0.06] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            title="Fetch fresh live NSE prices now"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            {isRefreshing ? 'Syncing' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Workspace Layout Switcher (Admin Only) */}
      {isAdmin ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-md bg-[#0F141B] border border-white/[0.08]">
            {(
              [
                { id: 'both', label: 'Pipeline + Boards' },
                { id: 'pipeline', label: 'Top-10 Flow' },
                { id: 'boards', label: 'Boards Only' },
              ] as { id: LayoutMode; label: string }[]
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setLayoutMode(mode.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                  layoutMode === mode.id
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <span className="text-xs font-mono-num text-slate-500">
            Formula: One-Directional Move ÷ 50D Avg Daily Move · Sector Cap 2/2
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            Basic Viewer Mode · Showing live NSE Bullish &amp; Bearish boards and intraday price action.
          </span>
          <span className="text-slate-500">
            Institutional Top-10 Pipeline, Z / S1 / R1 zones, and Position Sizer require Admin access.
          </span>
        </div>
      )}

      {/* Rich Visual Top-10 Calculation Pipeline (Admin Only) */}
      {isAdmin && layoutMode !== 'boards' && (
        <TopTenPipeline
          stocks={stocks}
          autoScan={autoScan}
          onSelectStock={onSelectStock}
        />
      )}

      {/* Workspace Filter & Search Bar + Full Dual Boards */}
      {(!isAdmin || layoutMode !== 'pipeline') && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
              {/* Search Input */}
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search F&O symbol or sector..."
                  className="w-full rounded-md border border-white/[0.1] bg-[#0F141B] pl-9 pr-8 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Interactive Rule Filter Segmented Control (Admin Only) */}
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#0F141B] border border-white/[0.08]">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'pick', label: 'Official Picks' },
                      { id: 'in_zone', label: 'In Z Zone' },
                      { id: 'sector_cap', label: 'Sector Cap' },
                      { id: 'event_risk', label: 'Event Risk' },
                    ] as { id: FilterMode; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterMode(tab.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                        filterMode === tab.id
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Sector & Sort Selectors */}
            <div className="flex items-center gap-2.5">
              <select
                aria-label="Filter by sector"
                value={sectorFilter}
                onChange={(e) => onSectorFilterChange(e.target.value)}
                className="rounded-md border border-white/[0.1] bg-[#0F141B] px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
              >
                {sectors.map((sec) => (
                  <option key={sec} value={sec} className="bg-[#0F141B]">
                    {sec}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort board by"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="rounded-md border border-white/[0.1] bg-[#0F141B] px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
              >
                <option value="strength" className="bg-[#0F141B]">
                  Sort: Strength Score
                </option>
                {isAdmin && (
                  <option value="distance" className="bg-[#0F141B]">
                    Sort: Nearest to Z
                  </option>
                )}
                <option value="change" className="bg-[#0F141B]">
                  Sort: % Change
                </option>
                <option value="volume" className="bg-[#0F141B]">
                  Sort: Volume Ratio
                </option>
              </select>
            </div>
          </div>

          {/* Signature Dual-Board Split */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {renderBoard('Bullish Board', 'bullish', bullishStocks, stats.totalBull)}
            {renderBoard('Bearish Board', 'bearish', bearishStocks, stats.totalBear)}
          </div>
        </div>
      )}
    </div>
  );
};
