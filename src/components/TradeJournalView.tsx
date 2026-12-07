import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2, X } from 'lucide-react';
import { JournalEntry, JournalTradeStatus, Side } from '../types/market';
import { formatINR } from '../data/fnoEngine';
import { StockIcon } from './StockIcon';

interface TradeJournalViewProps {
  entries: JournalEntry[];
  onAddEntry: (entry: Omit<JournalEntry, 'id'>) => void;
  onUpdateStatus: (id: string, status: JournalTradeStatus) => void;
  onDeleteEntry: (id: string) => void;
}

const STATUS_FILTERS: ('All' | JournalTradeStatus)[] = [
  'All',
  'Planned',
  'Active',
  'Target Hit',
  'Stopped Out',
];

export const TradeJournalView: React.FC<TradeJournalViewProps> = ({
  entries,
  onAddEntry,
  onUpdateStatus,
  onDeleteEntry,
}) => {
  const [statusFilter, setStatusFilter] = useState<'All' | JournalTradeStatus>('All');
  const [showAddForm, setShowAddForm] = useState(false);

  const [symbol, setSymbol] = useState('ICICIBANK');
  const [sector, setSector] = useState('Banking');
  const [side, setSide] = useState<Side>('bullish');
  const [entryZ, setEntryZ] = useState('1298.5');
  const [invalidation, setInvalidation] = useState('1289.0');
  const [target, setTarget] = useState('1317.5');
  const [quantity, setQuantity] = useState('210');
  const [notes, setNotes] = useState('');

  const metrics = useMemo(() => {
    const closed = entries.filter(
      (e) => e.status === 'Target Hit' || e.status === 'Stopped Out'
    );
    const wins = closed.filter((e) => (e.pnl ?? 0) > 0);
    const winRate = closed.length > 0 ? (wins.length / closed.length) * 100 : 0;
    const netPnl = closed.reduce((acc, e) => acc + (e.pnl ?? 0), 0);
    const avgR =
      closed.length > 0
        ? closed.reduce((acc, e) => acc + (e.rMultiple ?? 0), 0) / closed.length
        : 0;
    const activeCount = entries.filter(
      (e) => e.status === 'Active' || e.status === 'Planned'
    ).length;
    return {
      total: entries.length,
      closedCount: closed.length,
      winRate,
      netPnl,
      avgR,
      activeCount,
    };
  }, [entries]);

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return entries;
    return entries.filter((e) => e.status === statusFilter);
  }, [entries, statusFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const zVal = Number(entryZ);
    const invVal = Number(invalidation);
    const tgtVal = Number(target);
    const qtyVal = Math.max(1, Math.floor(Number(quantity)));
    if (!symbol.trim() || !zVal || !invVal || !tgtVal) return;

    const now = new Date();
    const riskAmount = Math.round(Math.abs(zVal - invVal) * qtyVal);

    onAddEntry({
      date: now.toISOString().slice(0, 10),
      time: now.toTimeString().slice(0, 5),
      symbol: symbol.trim().toUpperCase(),
      sector: sector.trim() || 'F&O',
      side,
      entryZ: zVal,
      invalidation: invVal,
      invalidationLabel: side === 'bullish' ? 'S1' : 'R1',
      target: tgtVal,
      quantity: qtyVal,
      riskAmount,
      status: 'Planned',
      notes: notes.trim() || 'Logged manually via OrderBlock Journal',
    });

    setNotes('');
    setShowAddForm(false);
  };

  const handleDownloadCsv = () => {
    const header = [
      'Date',
      'Time',
      'Symbol',
      'Sector',
      'Side',
      'Entry Z',
      'Invalidation',
      'Target',
      'Qty',
      'Risk INR',
      'Status',
      'R Multiple',
      'PnL INR',
      'Notes',
    ];
    const rows = entries.map((e) => [
      e.date,
      e.time,
      e.symbol,
      e.sector,
      e.side,
      e.entryZ,
      e.invalidation,
      e.target,
      e.quantity,
      e.riskAmount,
      e.status,
      e.rMultiple ?? '',
      e.pnl ?? '',
      `"${e.notes.replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orderblock-journal-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Primary Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Trade Journal &amp; Execution Loop
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Step 5 of the OrderBlock routine: record planned Z-zone entries, invalidation levels (S1 / R1), and realized R-multiples to measure discipline over time.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-white/[0.12] bg-[#0F141B] text-slate-200 hover:bg-white/[0.06] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-emerald-500 text-[#090D12] hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
          >
            {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showAddForm ? 'Cancel' : 'Log Trade'}
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#0F141B]">
        <div className="p-4">
          <div className="text-xs text-slate-400">Net Realized P&amp;L</div>
          <div
            className={`mt-1 text-xl font-bold font-mono-num ${
              metrics.netPnl >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {metrics.netPnl >= 0 ? '+' : '-'}₹{formatINR(Math.abs(metrics.netPnl), 0)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono-num">
            Across {metrics.closedCount} closed trades
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-400">Win Rate</div>
          <div className="mt-1 text-xl font-bold font-mono-num text-white">
            {metrics.winRate.toFixed(1)}%
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Target Hit vs Stopped Out
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-400">Avg Expectancy</div>
          <div
            className={`mt-1 text-xl font-bold font-mono-num ${
              metrics.avgR >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {metrics.avgR >= 0 ? '+' : ''}
            {metrics.avgR.toFixed(2)}R
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Normalized to Z → S1/R1 risk
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-400">Open / Planned</div>
          <div className="mt-1 text-xl font-bold font-mono-num text-white">
            {metrics.activeCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono-num">
            {metrics.total} total logged
          </div>
        </div>
      </div>

      {/* Inline Manual Log Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-lg border border-white/[0.12] bg-[#0F141B] p-5 space-y-4"
        >
          <div className="text-sm font-semibold text-white">Log New F&amp;O Trade Plan</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            <label className="block">
              <span className="text-[11px] text-slate-400">Symbol</span>
              <input
                type="text"
                required
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="mt-1 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-2.5 py-1.5 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-400">Sector</span>
              <input
                type="text"
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                className="mt-1 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-2.5 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-400">Side</span>
              <select
                value={side}
                onChange={(e) => setSide(e.target.value as Side)}
                className="mt-1 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-2.5 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="bullish">Bullish (Z / S1)</option>
                <option value="bearish">Bearish (Z / R1)</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-400">Entry Z (₹)</span>
              <input
                type="number"
                step="0.05"
                required
                value={entryZ}
                onChange={(e) => setEntryZ(e.target.value)}
                className="mt-1 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-2.5 py-1.5 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-400">
                {side === 'bullish' ? 'S1 Stop (₹)' : 'R1 Stop (₹)'}
              </span>
              <input
                type="number"
                step="0.05"
                required
                value={invalidation}
                onChange={(e) => setInvalidation(e.target.value)}
                className="mt-1 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-2.5 py-1.5 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-400">Target T1 (₹)</span>
              <input
                type="number"
                step="0.05"
                required
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="mt-1 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-2.5 py-1.5 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-400">Qty (Shares)</span>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-1 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-2.5 py-1.5 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder="Setup notes (e.g., 5m OB retest after BOS, sector flow confirmed)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="flex-1 min-w-[240px] rounded-md border border-white/[0.1] bg-[#090D12] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-md bg-emerald-500 text-[#090D12] hover:bg-emerald-400 transition-colors whitespace-nowrap"
            >
              Save Entry
            </button>
          </div>
        </form>
      )}

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-1 p-1 w-fit rounded-md bg-[#0F141B] border border-white/[0.08]">
        {STATUS_FILTERS.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
              statusFilter === st
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Journal Ledger Table */}
      <section className="rounded-lg border border-white/[0.08] bg-[#0F141B] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-300">No trade entries in this view.</p>
            <p className="mt-1 text-xs text-slate-500">
              Log a planned setup from any stock chart on the Terminal or add one manually above.
            </p>
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="mt-4 px-3.5 py-2 text-xs font-medium rounded-md bg-emerald-500 text-[#090D12] hover:bg-emerald-400 transition-colors"
            >
              Log First Entry
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] font-medium text-slate-400 bg-[#0C1016]">
                  <th className="py-2.5 pl-5 pr-3 font-medium whitespace-nowrap">Date / Time</th>
                  <th className="py-2.5 px-3 font-medium whitespace-nowrap">Symbol</th>
                  <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Z Entry</th>
                  <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">S1 / R1</th>
                  <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Target</th>
                  <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Qty / Risk</th>
                  <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">Outcome</th>
                  <th className="py-2.5 px-3 font-medium whitespace-nowrap">Status</th>
                  <th className="py-2.5 pl-2 pr-5 text-right font-medium whitespace-nowrap">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-[13px]">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-white/[0.03] transition-colors align-top">
                    <td className="py-3 pl-5 pr-3 font-mono-num text-xs text-slate-400 whitespace-nowrap">
                      <div className="text-slate-200">{entry.date}</div>
                      <div>{entry.time} IST</div>
                    </td>
                    <td className="py-3 px-3 min-w-[190px]">
                      <div className="flex items-start gap-2.5">
                        <StockIcon symbol={entry.symbol} size="sm" className="mt-0.5" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-white">{entry.symbol}</span>
                            <span
                              className={`text-xs ${
                                entry.side === 'bullish' ? 'text-emerald-400' : 'text-red-400'
                              }`}
                            >
                              {entry.side === 'bullish' ? 'Long' : 'Short'}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 max-w-[240px] truncate" title={entry.notes}>
                            {entry.notes}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-200 whitespace-nowrap">
                      ₹{formatINR(entry.entryZ)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      <span className="text-amber-400 text-[11px] mr-1">
                        {entry.invalidationLabel}
                      </span>
                      <span className="text-slate-200">₹{formatINR(entry.invalidation)}</span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-slate-200 whitespace-nowrap">
                      ₹{formatINR(entry.target)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      <div className="text-slate-200">{entry.quantity} sh</div>
                      <div className="text-[11px] text-slate-500">
                        Risk ₹{formatINR(entry.riskAmount, 0)}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      {entry.pnl !== undefined ? (
                        <div>
                          <div
                            className={`font-semibold ${
                              entry.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {entry.pnl >= 0 ? '+' : '-'}₹{formatINR(Math.abs(entry.pnl), 0)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {entry.rMultiple !== undefined && entry.rMultiple >= 0 ? '+' : ''}
                            {entry.rMultiple?.toFixed(2)}R
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <select
                        aria-label={`Update status for ${entry.symbol}`}
                        value={entry.status}
                        onChange={(e) =>
                          onUpdateStatus(entry.id, e.target.value as JournalTradeStatus)
                        }
                        className="rounded-md border border-white/[0.1] bg-[#090D12] px-2 py-1 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="Planned">Planned</option>
                        <option value="Active">Active</option>
                        <option value="Target Hit">Target Hit</option>
                        <option value="Stopped Out">Stopped Out</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </td>
                    <td className="py-3 pl-2 pr-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        className="p-1.5 text-slate-500 hover:text-red-400 transition-colors"
                        aria-label={`Delete ${entry.symbol} entry`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
