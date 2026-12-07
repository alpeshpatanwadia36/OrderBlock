import { useCallback, useEffect, useMemo, useState } from 'react';
import { INITIAL_JOURNAL_ENTRIES } from './data/initialJournal';
import {
  JournalEntry,
  JournalTradeStatus,
  MarketIndex,
  NavTab,
  SectorSummary,
  StockSignal,
} from './types/market';
import { TerminalView } from './components/TerminalView';
import { SectorFlowView } from './components/SectorFlowView';
import { TradeJournalView } from './components/TradeJournalView';
import { MethodologyView } from './components/MethodologyView';
import { PricingView } from './components/PricingView';
import { StockInspectorModal } from './components/StockInspectorModal';
import { PositionSizerDrawer } from './components/PositionSizerDrawer';

interface MarketSnapshotPayload {
  stocks: StockSignal[];
  indices: MarketIndex[];
  sectors: SectorSummary[];
  sessionDate?: string;
  scanTime: string;
  marketState: string;
  source: 'live_nse';
  fetchedAt: number;
  universeScanned: number;
}

const JOURNAL_STORAGE_KEY = 'orderblock_journal_v1';

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'terminal', label: 'Terminal' },
  { id: 'sectors', label: 'Sector Flow' },
  { id: 'journal', label: 'Journal' },
  { id: 'methodology', label: 'Methodology' },
  { id: 'pricing', label: 'Pricing' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('terminal');
  const [snapshot, setSnapshot] = useState<MarketSnapshotPayload | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [autoScan, setAutoScan] = useState<boolean>(true);
  const [sectorFilter, setSectorFilter] = useState<string>('All Sectors');
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [sizerOpen, setSizerOpen] = useState<boolean>(false);

  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(() => {
    try {
      const saved = localStorage.getItem(JOURNAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback to initial entries if storage is unavailable
    }
    return INITIAL_JOURNAL_ENTRIES;
  });

  useEffect(() => {
    try {
      localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(journalEntries));
    } catch {
      // Ignore storage quota issues
    }
  }, [journalEntries]);

  const fetchSnapshotOnce = useCallback(async (forceRefresh = false) => {
    try {
      if (forceRefresh) {
        setIsRefreshing(true);
      }
      const res = await fetch(
        forceRefresh ? '/api/market/refresh' : '/api/market/snapshot',
        { method: forceRefresh ? 'POST' : 'GET' }
      );
      const contentType = res.headers.get('content-type') ?? '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error('Live NSE market endpoint returned an error');
      }
      const data = (await res.json()) as MarketSnapshotPayload;
      if (!data || !Array.isArray(data.stocks)) {
        throw new Error('Invalid market snapshot payload');
      }
      setSnapshot(data);
      setFeedError(null);
    } catch {
      setFeedError('Unable to reach live NSE market feed. Check network connection and retry.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Immediate REST snapshot on load + live SSE stream with automatic 20s REST polling fallback (for Vercel serverless)
  useEffect(() => {
    void fetchSnapshotOnce(false);

    if (!autoScan) {
      return;
    }

    let pollTimer: number | null = null;
    let sseClosed = false;

    const startRestPolling = () => {
      if (pollTimer !== null) return;
      pollTimer = window.setInterval(() => {
        void fetchSnapshotOnce(false);
      }, 20000);
    };

    let source: EventSource | null = null;
    try {
      source = new EventSource('/api/market/stream');

      const handleSnapshotEvent = (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data) as MarketSnapshotPayload;
          if (data && Array.isArray(data.stocks)) {
            setSnapshot(data);
            setFeedError(null);
            setIsLoading(false);
          }
        } catch {
          // Ignore malformed event frame
        }
      };

      source.addEventListener('snapshot', handleSnapshotEvent);
      source.onerror = () => {
        // Serverless deployments (e.g. Vercel) do not keep SSE open — switch cleanly to 20s REST polling
        if (!sseClosed) {
          sseClosed = true;
          source?.close();
          source = null;
          startRestPolling();
        }
      };
    } catch {
      startRestPolling();
    }

    return () => {
      sseClosed = true;
      source?.close();
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
      }
    };
  }, [autoScan, fetchSnapshotOnce]);

  const stocks = snapshot?.stocks ?? [];
  const indices = snapshot?.indices ?? [];
  const sectors = snapshot?.sectors ?? [];

  const selectedStock: StockSignal | null = useMemo(() => {
    if (!selectedSymbol) return null;
    return stocks.find((s) => s.symbol === selectedSymbol) ?? null;
  }, [stocks, selectedSymbol]);

  const handleNavigateInspector = (direction: 'prev' | 'next') => {
    if (!selectedStock) return;
    const sameSide = stocks.filter((s) => s.side === selectedStock.side);
    const idx = sameSide.findIndex((s) => s.symbol === selectedStock.symbol);
    if (idx === -1) return;
    const nextIdx =
      direction === 'next'
        ? (idx + 1) % sameSide.length
        : (idx - 1 + sameSide.length) % sameSide.length;
    setSelectedSymbol(sameSide[nextIdx].symbol);
  };

  const handleAddJournalEntry = (entry: Omit<JournalEntry, 'id'>) => {
    const newEntry: JournalEntry = {
      ...entry,
      id: `ob-j-${Date.now()}`,
    };
    setJournalEntries((prev) => [newEntry, ...prev]);
  };

  const handleUpdateJournalStatus = (id: string, status: JournalTradeStatus) => {
    setJournalEntries((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const riskPerShare = Math.max(0.05, Math.abs(item.entryZ - item.invalidation));
        if (status === 'Target Hit') {
          const exitPrice = item.target;
          const profitPerShare = Math.abs(exitPrice - item.entryZ);
          const rMultiple = Number((profitPerShare / riskPerShare).toFixed(2));
          const pnl = Math.round(profitPerShare * item.quantity);
          return { ...item, status, exitPrice, rMultiple, pnl };
        }
        if (status === 'Stopped Out') {
          const exitPrice = item.invalidation;
          const pnl = -Math.round(riskPerShare * item.quantity);
          return { ...item, status, exitPrice, rMultiple: -1.0, pnl };
        }
        return {
          ...item,
          status,
          exitPrice: undefined,
          rMultiple: undefined,
          pnl: undefined,
        };
      })
    );
  };

  const handleDeleteJournalEntry = (id: string) => {
    setJournalEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const handleInspectSectorFromFlow = (sector: string) => {
    setSectorFilter(sector);
    setActiveTab('terminal');
  };

  return (
    <div className="min-h-screen bg-[#090D12] text-[#E6EDF3] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#090D12]/95 backdrop-blur-xs">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('terminal')}
            className="font-display text-lg font-bold tracking-tight text-white hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0"
          >
            OrderBlock
          </button>

          {/* Zone 2: 5 clean single-line text links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-4 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-emerald-500" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA Button */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setSizerOpen(true)}
              className="px-4 py-2 text-xs font-semibold rounded-md bg-emerald-500 text-[#090D12] hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              Position Sizer
            </button>
          </div>
        </div>

        {/* Mobile Secondary Nav Bar (only visible < md) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-white/[0.06] px-4 overflow-x-auto flex items-center gap-5 text-xs font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-2.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-emerald-500 text-white'
                    : 'border-transparent text-slate-400'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {feedError && (
          <div className="mb-5 rounded-lg border border-amber-500/35 bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
            <span>{feedError}</span>
            <button
              type="button"
              onClick={() => void fetchSnapshotOnce(true)}
              className="px-3 py-1.5 rounded-md border border-amber-400/40 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25 font-medium transition-colors whitespace-nowrap"
            >
              Retry Live Feed
            </button>
          </div>
        )}

        {activeTab === 'terminal' &&
          (isLoading && !snapshot ? (
            <div className="space-y-5">
              <div className="h-16 rounded-lg border border-white/[0.08] bg-[#0F141B] animate-pulse" />
              <div className="h-[520px] rounded-xl border border-white/[0.08] bg-[#070B12] flex flex-col items-center justify-center gap-2 text-sm text-slate-300">
                <div className="font-display font-semibold text-white">
                  Connecting to Live NSE F&amp;O Feed...
                </div>
                <div className="text-xs text-slate-400">
                  Fetching live 5-minute intraday candles, 50-day volatility baselines, and Order Block levels
                </div>
              </div>
            </div>
          ) : (
            <TerminalView
              stocks={stocks}
              indices={indices}
              sessionDate={snapshot?.sessionDate}
              scanTime={snapshot?.scanTime ?? '--:-- IST'}
              fetchedAt={snapshot?.fetchedAt}
              marketState={snapshot?.marketState}
              isRefreshing={isRefreshing}
              autoScan={autoScan}
              onToggleAutoScan={() => setAutoScan((v) => !v)}
              onManualScan={() => void fetchSnapshotOnce(true)}
              sectorFilter={sectorFilter}
              onSectorFilterChange={setSectorFilter}
              onSelectStock={(stock) => setSelectedSymbol(stock.symbol)}
            />
          ))}

        {activeTab === 'sectors' && (
          <SectorFlowView
            sectors={sectors}
            onInspectSector={handleInspectSectorFromFlow}
          />
        )}

        {activeTab === 'journal' && (
          <TradeJournalView
            entries={journalEntries}
            onAddEntry={handleAddJournalEntry}
            onUpdateStatus={handleUpdateJournalStatus}
            onDeleteEntry={handleDeleteJournalEntry}
          />
        )}

        {activeTab === 'methodology' && <MethodologyView />}

        {activeTab === 'pricing' && (
          <PricingView onOpenTerminal={() => setActiveTab('terminal')} />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-white/[0.08] bg-[#090D12] mt-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1 max-w-2xl">
            <div className="text-slate-300 font-medium">
              OrderBlock · Live Institutional Price Action &amp; Intraday Strength Analytics for NSE F&amp;O
            </div>
            <p>
              Analytical software for educational purposes only. Not SEBI-registered; data and structural levels (Z, S1, R1) are formulaic outputs and not buy or sell recommendations.
            </p>
          </div>
          <div className="flex items-center gap-5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('methodology')}
              className="hover:text-slate-200 transition-colors whitespace-nowrap"
            >
              Formula Guide
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pricing')}
              className="hover:text-slate-200 transition-colors whitespace-nowrap"
            >
              Disclosure &amp; Pricing
            </button>
          </div>
        </div>
      </footer>

      {/* Interactive Stock 5m OB Chart & Level Inspector Modal */}
      {selectedStock && (
        <StockInspectorModal
          stock={selectedStock}
          onClose={() => setSelectedSymbol(null)}
          onNavigate={handleNavigateInspector}
          onLogTrade={handleAddJournalEntry}
        />
      )}

      {/* Position Sizer & Risk Planner Slide-over Drawer */}
      <PositionSizerDrawer
        isOpen={sizerOpen}
        onClose={() => setSizerOpen(false)}
        stocks={stocks}
        onLogTrade={handleAddJournalEntry}
      />
    </div>
  );
}
