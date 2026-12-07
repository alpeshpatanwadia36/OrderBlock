import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { JournalEntry, StockSignal } from '../types/market';
import { formatINR } from '../data/fnoEngine';
import { OrderBlockChart } from './OrderBlockChart';
import { StockIcon } from './StockIcon';

interface StockInspectorModalProps {
  stock: StockSignal;
  isAdmin: boolean;
  onClose: () => void;
  onNavigate: (direction: 'prev' | 'next') => void;
  onLogTrade: (entry: Omit<JournalEntry, 'id'>) => void;
  onPracticeTrade?: (symbol: string) => void;
}

export const StockInspectorModal: React.FC<StockInspectorModalProps> = ({
  stock,
  isAdmin,
  onClose,
  onNavigate,
  onLogTrade,
  onPracticeTrade,
}) => {
  const [showVwap, setShowVwap] = useState(true);
  const [showOpeningRange, setShowOpeningRange] = useState(true);
  const [showBos, setShowBos] = useState(true);
  const [showTargets, setShowTargets] = useState(true);

  const [capital, setCapital] = useState<number>(200000);
  const [riskPct, setRiskPct] = useState<number>(1.0);
  const [logged, setLogged] = useState(false);

  useEffect(() => {
    setLogged(false);
  }, [stock.symbol]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onNavigate('prev');
      if (e.key === 'ArrowRight') onNavigate('next');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onNavigate]);

  const isBull = stock.side === 'bullish';
  const levels = stock.levels;

  // Position sizing math based on Z to S1/R1 structural distance
  const maxRiskAmount = Math.max(0, (capital * riskPct) / 100);
  const entryPrice = levels ? (isBull ? levels.zHigh : levels.zLow) : stock.ltp;
  const riskPerShare = levels ? levels.riskPerShare : 0;
  const quantity = riskPerShare > 0 ? Math.max(1, Math.floor(maxRiskAmount / riskPerShare)) : 0;
  const notionalValue = quantity * entryPrice;
  const t1Profit = levels ? quantity * Math.abs(levels.t1 - entryPrice) : 0;
  const t2Profit = levels ? quantity * Math.abs(levels.t2 - entryPrice) : 0;

  const handleLogTrade = () => {
    if (!levels || quantity <= 0) return;
    const now = new Date();
    onLogTrade({
      date: now.toISOString().slice(0, 10),
      time: now.toTimeString().slice(0, 5),
      symbol: stock.symbol,
      sector: stock.sector,
      side: stock.side,
      entryZ: entryPrice,
      invalidation: levels.invalidation,
      invalidationLabel: levels.invalidationLabel,
      target: levels.t1,
      quantity,
      riskAmount: Math.round(quantity * riskPerShare),
      status: 'Planned',
      notes: `Board #${stock.rank}/${stock.boardTotal} (p${stock.percentile}) · Score ${stock.strengthScore.toFixed(2)}x · OB ${levels.obCandleTime}`,
    });
    setLogged(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-title"
    >
      <div
        className="w-full max-w-6xl max-h-[92vh] overflow-y-auto rounded-xl border border-white/[0.1] bg-[#0F141B] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <StockIcon symbol={stock.symbol} size="lg" />
            <div>
              <div className="flex items-center gap-2.5">
                <h2 id="inspector-title" className="text-xl font-bold tracking-tight text-white">
                  {stock.symbol}
                </h2>
                <span className="text-xs text-slate-400">
                  {stock.name} · {stock.sector}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono-num">
                <span className={isBull ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                  {isBull ? 'Bullish Board' : 'Bearish Board'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  p{stock.percentile.toFixed(1)} · #{stock.rank}/{stock.boardTotal}
                </span>
                <span aria-hidden="true">·</span>
                <span>Lot {stock.lotSize}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right font-mono-num">
              <div className="text-lg font-semibold text-white">₹{formatINR(stock.ltp)}</div>
              <div
                className={`text-xs flex items-center justify-end gap-0.5 ${
                  stock.changePct >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {stock.changePct >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {stock.changePct >= 0 ? '+' : ''}
                {stock.changePct.toFixed(2)}%
              </div>
            </div>

            <div className="flex items-center gap-1 border-l border-white/[0.08] pl-3">
              <button
                type="button"
                onClick={() => onNavigate('prev')}
                className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                aria-label="Previous stock"
                title="Previous stock (Left Arrow)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('next')}
                className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                aria-label="Next stock"
                title="Next stock (Right Arrow)"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="ml-1 p-2 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                aria-label="Close inspector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Main Split Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
          {/* Left Column: Chart & Formula Details */}
          <div className="lg:col-span-8 p-5 space-y-4">
            {/* Chart Overlay Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-medium text-slate-400">
                {isAdmin
                  ? '5-Minute Intraday Structure & Order Block Footprint'
                  : '5-Minute Intraday Price Action (Basic View)'}
              </div>
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { label: 'Opening Range', active: showOpeningRange, toggle: () => setShowOpeningRange((v) => !v) },
                    { label: 'BOS', active: showBos, toggle: () => setShowBos((v) => !v) },
                    { label: 'VWAP', active: showVwap, toggle: () => setShowVwap((v) => !v) },
                    { label: 'T1 Target', active: showTargets, toggle: () => setShowTargets((v) => !v) },
                  ].map((ctrl) => (
                    <button
                      key={ctrl.label}
                      type="button"
                      onClick={ctrl.toggle}
                      className={`px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        ctrl.active
                          ? 'border-slate-500 bg-slate-800 text-white'
                          : 'border-white/[0.08] bg-transparent text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {ctrl.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <OrderBlockChart
              stock={isAdmin ? stock : { ...stock, levels: null }}
              showVwap={isAdmin ? showVwap : true}
              showOpeningRange={isAdmin ? showOpeningRange : false}
              showBos={isAdmin ? showBos : false}
              showTargets={isAdmin ? showTargets : false}
            />

            {/* Formula Transparency Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-white/[0.06]">
              <div>
                <div className="text-xs text-slate-400">Strength Score</div>
                <div className="mt-0.5 text-base font-semibold font-mono-num text-white">
                  {stock.strengthScore.toFixed(2)}x
                </div>
                <div className="text-[11px] text-slate-500 font-mono-num">
                  ₹{formatINR(stock.oneDirMove, 1)} / ₹{formatINR(stock.avgDailyMove50d, 1)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">One-Sided Ratio</div>
                <div className="mt-0.5 text-base font-semibold font-mono-num text-white">
                  {stock.oneSidedRatio.toFixed(1)} : 1
                </div>
                <div className="text-[11px] text-emerald-400/90">
                  Clears &gt;2:1 filter
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">50D Avg Daily Move</div>
                <div className="mt-0.5 text-base font-semibold font-mono-num text-white">
                  ₹{formatINR(stock.avgDailyMove50d)}
                </div>
                <div className="text-[11px] text-slate-500 font-mono-num">
                  Open ₹{formatINR(stock.open)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Relative Volume</div>
                <div className="mt-0.5 text-base font-semibold font-mono-num text-white">
                  {stock.volumeRatio.toFixed(1)}x
                </div>
                <div className="text-[11px] text-slate-500">vs 20-day session avg</div>
              </div>
            </div>
          </div>

          {/* Right Column: Admin Structural Levels & Sizer OR Basic Quote Summary */}
          <div className="lg:col-span-4 p-5 space-y-5 bg-[#0C1016]">
            {!isAdmin ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-white/[0.08] bg-[#111720] p-4 space-y-2">
                  <div className="text-xs font-semibold text-white">Basic Viewer Access</div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    You have basic access to live NSE prices, session OHLC range, and 5-minute intraday candles. Institutional Order Block Zones (Z, S1/R1, BOS, 2R/3R targets) and the Position Sizer are restricted to Admin accounts.
                  </p>
                </div>

                <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.08] bg-[#111720] text-sm font-mono-num">
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-xs font-sans text-slate-400">Session Open</span>
                    <span className="text-white">₹{formatINR(stock.open)}</span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-xs font-sans text-slate-400">Previous Close</span>
                    <span className="text-slate-200">₹{formatINR(stock.prevClose)}</span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-xs font-sans text-slate-400">Day High</span>
                    <span className="text-emerald-400">₹{formatINR(stock.dayHigh)}</span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-xs font-sans text-slate-400">Day Low</span>
                    <span className="text-rose-400">₹{formatINR(stock.dayLow)}</span>
                  </div>
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-xs font-sans text-slate-400">F&amp;O Lot Size</span>
                    <span className="text-slate-200">{stock.lotSize}</span>
                  </div>
                </div>
              </div>
            ) : (
            <>
            {/* Rule Audit */}
            <div className="rounded-lg border border-white/[0.08] bg-[#111720] p-3.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Board Rule Status</span>
                <span className="font-mono-num text-slate-300">
                  p{stock.percentile.toFixed(1)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                {stock.ruleStatus === 'pick' && (
                  <>
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-sm font-semibold text-emerald-400">Official Pick</span>
                  </>
                )}
                {stock.ruleStatus === 'sector_cap' && (
                  <>
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-sm font-semibold text-amber-400">Not Picked · Sector Cap</span>
                  </>
                )}
                {stock.ruleStatus === 'event_risk' && (
                  <>
                    <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-sm font-semibold text-amber-400">Event Risk Flag</span>
                  </>
                )}
                {stock.ruleStatus === 'watchlist' && (
                  <span className="text-sm font-semibold text-slate-200">Board Candidate</span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">{stock.ruleNote}</p>
            </div>

            {/* Key Levels Table (Z, S1/R1, T1, T2) */}
            <div>
              <h3 className="text-xs font-semibold text-slate-300 mb-2.5">
                Structural Levels (5m OB)
              </h3>
              {levels ? (
                <div className="divide-y divide-white/[0.06] rounded-lg border border-white/[0.08] bg-[#111720] text-sm font-mono-num">
                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <div>
                      <div className={isBull ? 'text-emerald-400 font-semibold' : 'text-red-400 font-semibold'}>
                        Z · OB Zone
                      </div>
                      <div className="text-[11px] text-slate-500 font-sans">
                        Origin candle {levels.obCandleTime} IST
                      </div>
                    </div>
                    <div className="text-right text-white">
                      ₹{formatINR(levels.zLow)} – ₹{formatINR(levels.zHigh)}
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <div>
                      <div className="text-amber-400 font-semibold">
                        {levels.invalidationLabel} · Invalidation
                      </div>
                      <div className="text-[11px] text-slate-500 font-sans">
                        Thesis fails if settled beyond
                      </div>
                    </div>
                    <div className="text-right text-white">
                      ₹{formatINR(levels.invalidation)}
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <div className="text-slate-400 font-sans text-xs">
                      Risk per Share (Z → {levels.invalidationLabel})
                    </div>
                    <div className="text-right text-slate-200">
                      ₹{formatINR(levels.riskPerShare)} ({levels.riskPct.toFixed(2)}%)
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <div className="text-slate-400 font-sans text-xs">T1 (1:2 R:R)</div>
                    <div className="text-right text-slate-200">₹{formatINR(levels.t1)}</div>
                  </div>

                  <div className="flex items-center justify-between px-3.5 py-2.5">
                    <div className="text-slate-400 font-sans text-xs">T2 (1:3 R:R)</div>
                    <div className="text-right text-slate-200">₹{formatINR(levels.t2)}</div>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-4 text-xs text-amber-200 leading-relaxed">
                  Trading levels (Z, {isBull ? 'S1' : 'R1'}) are withheld on Event Risk stocks. Abnormal intraday expansion creates gap-through risk where institutional order blocks frequently fail to hold.
                </div>
              )}
            </div>

            {/* Inline Position Sizer & Journal Action */}
            {levels && (
              <div className="space-y-3 pt-1">
                <h3 className="text-xs font-semibold text-slate-300">
                  Quick Position Sizer
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[11px] text-slate-400">Capital (₹)</span>
                    <input
                      type="number"
                      min={10000}
                      step={25000}
                      value={capital}
                      onChange={(e) => setCapital(Math.max(0, Number(e.target.value)))}
                      className="mt-1 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-2.5 py-1.5 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-slate-400">Risk / Trade (%)</span>
                    <input
                      type="number"
                      min={0.25}
                      max={5}
                      step={0.25}
                      value={riskPct}
                      onChange={(e) => setRiskPct(Math.max(0.1, Math.min(10, Number(e.target.value))))}
                      className="mt-1 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-2.5 py-1.5 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg border border-white/[0.08] bg-[#111720] p-3 text-xs font-mono-num">
                  <div>
                    <div className="text-slate-400 font-sans">Exact Qty</div>
                    <div className="mt-0.5 text-sm font-semibold text-white">
                      {quantity.toLocaleString('en-IN')} sh
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-sans">Planned Risk</div>
                    <div className="mt-0.5 text-sm font-semibold text-amber-400">
                      ₹{formatINR(quantity * riskPerShare, 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-sans">Exposure</div>
                    <div className="mt-0.5 text-slate-200">
                      ₹{formatINR(notionalValue, 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-sans">Est. T1 / T2</div>
                    <div className="mt-0.5 text-emerald-400">
                      +₹{formatINR(t1Profit, 0)} / +₹{formatINR(t2Profit, 0)}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleLogTrade}
                  disabled={logged}
                  className={`w-full flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                    logged
                      ? 'bg-emerald-900/50 text-emerald-300 border border-emerald-500/40'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-[#090D12]'
                  }`}
                >
                  {logged ? (
                    <>
                      <Check className="w-4 h-4" />
                      Logged to Trade Journal
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-4 h-4" />
                      Log Planned Trade to Journal
                    </>
                  )}
                </button>

                {onPracticeTrade && (
                  <button
                    type="button"
                    onClick={() => onPracticeTrade(stock.symbol)}
                    className="w-full flex items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-300 transition-colors whitespace-nowrap"
                  >
                    Practice {isBull ? 'BUY' : 'SHORT'} {stock.symbol} in Paper Trade →
                  </button>
                )}
              </div>
            )}
            </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
