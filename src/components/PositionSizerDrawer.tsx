import React, { useEffect, useState } from 'react';
import { BookmarkPlus, Check, X } from 'lucide-react';
import { JournalEntry, Side, StockSignal } from '../types/market';
import { formatINR } from '../data/fnoEngine';
import { StockIcon } from './StockIcon';

interface PositionSizerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  stocks: StockSignal[];
  onLogTrade: (entry: Omit<JournalEntry, 'id'>) => void;
}

export const PositionSizerDrawer: React.FC<PositionSizerDrawerProps> = ({
  isOpen,
  onClose,
  stocks,
  onLogTrade,
}) => {
  const validStocks = stocks.filter((s) => s.levels !== null);
  const [selectedSymbol, setSelectedSymbol] = useState<string>(
    validStocks[0]?.symbol || 'TRENT'
  );
  const [capital, setCapital] = useState<number>(250000);
  const [riskPct, setRiskPct] = useState<number>(1.0);
  const [side, setSide] = useState<Side>('bullish');
  const [entryPrice, setEntryPrice] = useState<number>(6495);
  const [stopPrice, setStopPrice] = useState<number>(6454.5);
  const [lotSize, setLotSize] = useState<number>(100);
  const [logged, setLogged] = useState(false);

  const applyStockPreset = (sym: string) => {
    setSelectedSymbol(sym);
    setLogged(false);
    const found = validStocks.find((s) => s.symbol === sym);
    if (found && found.levels) {
      setSide(found.side);
      setEntryPrice(found.side === 'bullish' ? found.levels.zHigh : found.levels.zLow);
      setStopPrice(found.levels.invalidation);
      setLotSize(found.lotSize);
    }
  };

  useEffect(() => {
    if (isOpen) {
      applyStockPreset(selectedSymbol);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const riskBudget = Math.max(0, (capital * riskPct) / 100);
  const riskPerShare = Math.abs(entryPrice - stopPrice);
  const qty = riskPerShare > 0 ? Math.max(1, Math.floor(riskBudget / riskPerShare)) : 0;
  const fnoLots = lotSize > 0 ? Math.floor(qty / lotSize) : 0;
  const notional = qty * entryPrice;
  const capitalPct = capital > 0 ? (notional / capital) * 100 : 0;
  const dir = side === 'bullish' ? 1 : -1;
  const t1 = entryPrice + dir * riskPerShare * 2;
  const t2 = entryPrice + dir * riskPerShare * 3;
  const actualRisk = qty * riskPerShare;

  const handleLog = () => {
    if (qty <= 0 || riskPerShare <= 0) return;
    const found = validStocks.find((s) => s.symbol === selectedSymbol);
    const now = new Date();
    onLogTrade({
      date: now.toISOString().slice(0, 10),
      time: now.toTimeString().slice(0, 5),
      symbol: selectedSymbol,
      sector: found?.sector || 'F&O',
      side,
      entryZ: entryPrice,
      invalidation: stopPrice,
      invalidationLabel: side === 'bullish' ? 'S1' : 'R1',
      target: Number(t1.toFixed(2)),
      quantity: qty,
      riskAmount: Math.round(actualRisk),
      status: 'Planned',
      notes: `Sized via Position Sizer (${riskPct}% risk on ₹${formatINR(capital, 0)} capital)`,
    });
    setLogged(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sizer-drawer-title"
    >
      <div
        className="w-full max-w-md h-full overflow-y-auto border-l border-white/[0.1] bg-[#0F141B] text-slate-100 p-6 flex flex-col justify-between gap-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-5">
          {/* Drawer Header */}
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <div>
              <h2 id="sizer-drawer-title" className="text-base font-bold text-white">
                Position Sizer &amp; Risk Planner
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Anchor quantity to Z → S1 / R1 invalidation distance
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06]"
              aria-label="Close position sizer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Preset Picker from Live Board */}
          <label className="block">
            <span className="text-xs text-slate-400">Load Active Setup from Board</span>
            <div className="mt-1.5 flex items-center gap-2.5">
              <StockIcon symbol={selectedSymbol} size="md" />
              <select
                value={selectedSymbol}
                onChange={(e) => applyStockPreset(e.target.value)}
                className="flex-1 min-w-0 rounded-md border border-white/[0.1] bg-[#090D12] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {validStocks.map((s) => (
                  <option key={s.symbol} value={s.symbol} className="bg-[#090D12]">
                    {s.symbol} ({s.side === 'bullish' ? 'Bull' : 'Bear'} · #{s.rank} · Score {s.strengthScore.toFixed(2)}x)
                  </option>
                ))}
              </select>
            </div>
          </label>

          {/* Capital & Risk % */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-slate-400">Trading Capital (₹)</span>
              <input
                type="number"
                min={10000}
                step={25000}
                value={capital}
                onChange={(e) => {
                  setCapital(Math.max(0, Number(e.target.value)));
                  setLogged(false);
                }}
                className="mt-1.5 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-3 py-2 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-400">Max Risk / Trade (%)</span>
              <input
                type="number"
                min={0.25}
                max={5}
                step={0.25}
                value={riskPct}
                onChange={(e) => {
                  setRiskPct(Math.max(0.1, Math.min(10, Number(e.target.value))));
                  setLogged(false);
                }}
                className="mt-1.5 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-3 py-2 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
              />
            </label>
          </div>

          {/* Direction Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#090D12] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setSide('bullish')}
              className={`py-1.5 text-xs font-medium rounded-sm transition-colors ${
                side === 'bullish'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Bullish (Z → S1)
            </button>
            <button
              type="button"
              onClick={() => setSide('bearish')}
              className={`py-1.5 text-xs font-medium rounded-sm transition-colors ${
                side === 'bearish'
                  ? 'bg-red-500/20 text-red-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Bearish (Z → R1)
            </button>
          </div>

          {/* Entry Z & Stop S1/R1 */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-slate-400">Zone Entry Z (₹)</span>
              <input
                type="number"
                step="0.05"
                value={entryPrice}
                onChange={(e) => {
                  setEntryPrice(Number(e.target.value));
                  setLogged(false);
                }}
                className="mt-1.5 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-3 py-2 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-400">
                {side === 'bullish' ? 'S1 Invalidation (₹)' : 'R1 Invalidation (₹)'}
              </span>
              <input
                type="number"
                step="0.05"
                value={stopPrice}
                onChange={(e) => {
                  setStopPrice(Number(e.target.value));
                  setLogged(false);
                }}
                className="mt-1.5 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-3 py-2 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
              />
            </label>
          </div>

          {/* Computed Sizing Output */}
          <div className="rounded-lg border border-white/[0.08] bg-[#090D12] divide-y divide-white/[0.06] text-sm font-mono-num">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-xs font-sans text-slate-400">Equity Quantity</span>
              <span className="text-lg font-bold text-white">
                {qty.toLocaleString('en-IN')} shares
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5 text-xs">
              <span className="font-sans text-slate-400">
                F&amp;O Futures Lots (Lot: {lotSize})
              </span>
              <span className="text-slate-200">
                {fnoLots} {fnoLots === 1 ? 'lot' : 'lots'}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5 text-xs">
              <span className="font-sans text-slate-400">Risk per Share</span>
              <span className="text-amber-400">₹{formatINR(riskPerShare)}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5 text-xs">
              <span className="font-sans text-slate-400">Total Capital Risk</span>
              <span className="text-amber-400 font-semibold">
                ₹{formatINR(actualRisk, 0)}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5 text-xs">
              <span className="font-sans text-slate-400">Position Value</span>
              <span className="text-slate-200">
                ₹{formatINR(notional, 0)} ({capitalPct.toFixed(0)}%)
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5 text-xs">
              <span className="font-sans text-slate-400">2R Target (T1)</span>
              <span className="text-emerald-400">
                ₹{formatINR(t1)} (+₹{formatINR(actualRisk * 2, 0)})
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5 text-xs">
              <span className="font-sans text-slate-400">3R Target (T2)</span>
              <span className="text-emerald-400">
                ₹{formatINR(t2)} (+₹{formatINR(actualRisk * 3, 0)})
              </span>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <button
          type="button"
          onClick={handleLog}
          disabled={logged || qty <= 0}
          className={`w-full flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
            logged
              ? 'bg-emerald-900/50 text-emerald-300 border border-emerald-500/40'
              : 'bg-emerald-500 hover:bg-emerald-400 text-[#090D12]'
          }`}
        >
          {logged ? (
            <>
              <Check className="w-4 h-4" />
              Saved to Trade Journal
            </>
          ) : (
            <>
              <BookmarkPlus className="w-4 h-4" />
              Log Sized Plan to Journal
            </>
          )}
        </button>
      </div>
    </div>
  );
};
