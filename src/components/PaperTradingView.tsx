import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  RotateCcw,
  ShieldCheck,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { PaperAccountDoc, PaperTradeDoc, StockSignal } from '../types/market';
import { formatINR } from '../data/fnoEngine';
import { StockIcon } from './StockIcon';

interface PaperTradingViewProps {
  stocks: StockSignal[];
  initialSymbol?: string | null;
  onClearInitialSymbol?: () => void;
  onSelectStock: (stock: StockSignal) => void;
}

const DEFAULT_CAPITAL = 500000;
const CAPITAL_PRESETS = [100000, 200000, 500000, 1000000];

function getTodayISTDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** Realistic Upstox-style flat ₹20/leg brokerage + ~0.03% STT/exchange/GST estimate */
function estimateOrderCharges(turnover: number, legs: 1 | 2 = 2): number {
  const flatBrokerage = legs * 20;
  const statutory = turnover * 0.0003;
  return Number((flatBrokerage + statutory).toFixed(2));
}

export const PaperTradingView: React.FC<PaperTradingViewProps> = ({
  stocks,
  initialSymbol,
  onClearInitialSymbol,
  onSelectStock,
}) => {
  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;

  const [account, setAccount] = useState<PaperAccountDoc | null>(null);
  const [accountExists, setAccountExists] = useState(false);
  const [trades, setTrades] = useState<PaperTradeDoc[]>([]);
  const [loading, setLoading] = useState(true);

  // Beginner guide toggle
  const [showGuide, setShowGuide] = useState(true);
  const [showResetBox, setShowResetBox] = useState(false);
  const [resetCapital, setResetCapital] = useState<number>(DEFAULT_CAPITAL);

  // Order ticket state
  const [selectedSymbol, setSelectedSymbol] = useState<string>('');
  const [side, setSide] = useState<'buy' | 'short'>('buy');
  const [quantity, setQuantity] = useState<number>(10);
  const [stopLoss, setStopLoss] = useState<number>(0);
  const [targetPrice, setTargetPrice] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  const [placing, setPlacing] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Build quick lookup map of live stocks
  const liveMap = useMemo(() => {
    const map = new Map<string, StockSignal>();
    for (const s of stocks) {
      map.set(s.symbol, s);
    }
    return map;
  }, [stocks]);

  // Listen to user's Firestore Paper Account
  useEffect(() => {
    if (!authReady || !uid) return;
    const accPath = `users/${uid}/paper_account/default`;
    const accRef = doc(db, 'users', uid, 'paper_account', 'default');

    const unsubAcc = onSnapshot(
      accRef,
      (snap) => {
        if (snap.exists()) {
          setAccountExists(true);
          setAccount(snap.data() as PaperAccountDoc);
        } else {
          setAccountExists(false);
          setAccount({
            ownerId: uid,
            startingCapital: DEFAULT_CAPITAL,
            cashBalance: DEFAULT_CAPITAL,
          });
        }
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.GET, accPath);
      }
    );

    return unsubAcc;
  }, [authReady, uid]);

  // Listen to user's Firestore Paper Trades (bounded to 100 recent)
  useEffect(() => {
    if (!authReady || !uid) return;
    const tradesPath = `users/${uid}/paper_trades`;
    const q = query(
      collection(db, 'users', uid, 'paper_trades'),
      where('ownerId', '==', uid),
      limit(100)
    );

    const unsubTrades = onSnapshot(
      q,
      (snap) => {
        const list: Array<PaperTradeDoc & { _ts: number }> = snap.docs.map((d) => {
          const raw = d.data() as Omit<PaperTradeDoc, 'id'> & { createdAt?: Timestamp | null };
          const ts = raw.createdAt?.toMillis ? raw.createdAt.toMillis() : Date.now();
          return {
            id: d.id,
            ...raw,
            _ts: ts,
          };
        });
        list.sort((a, b) => b._ts - a._ts);
        setTrades(list);
        if (list.length > 0) {
          setShowGuide(false);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, tradesPath);
      }
    );

    return unsubTrades;
  }, [authReady, uid]);

  const applyStockToTicket = (stock: StockSignal, preferCapital: number) => {
    setSelectedSymbol(stock.symbol);
    const tradeSide: 'buy' | 'short' = stock.side === 'bullish' ? 'buy' : 'short';
    setSide(tradeSide);

    const sl = stock.levels
      ? stock.levels.invalidation
      : Number((tradeSide === 'buy' ? stock.ltp * 0.99 : stock.ltp * 1.01).toFixed(2));
    const tgt = stock.levels
      ? stock.levels.t1
      : Number((tradeSide === 'buy' ? stock.ltp * 1.02 : stock.ltp * 0.98).toFixed(2));

    setStopLoss(sl);
    setTargetPrice(tgt);

    // Beginner-safe 1% risk sizing capped at 25% of cash
    const riskPerShare = Math.abs(stock.ltp - sl);
    const riskBudget = preferCapital * 0.01;
    const maxAffordable = Math.max(1, Math.floor((preferCapital * 0.25) / Math.max(1, stock.ltp)));
    const safeQty =
      riskPerShare > 0.05
        ? Math.min(maxAffordable, Math.max(1, Math.floor(riskBudget / riskPerShare)))
        : Math.max(1, Math.floor(25000 / Math.max(1, stock.ltp)));
    setQuantity(safeQty);
    setNotes(
      stock.levels
        ? `${stock.side === 'bullish' ? 'Bullish' : 'Bearish'} Board #${stock.rank} · OB ${stock.levels.obCandleTime} IST`
        : `${stock.side === 'bullish' ? 'Bullish' : 'Bearish'} Board #${stock.rank}`
    );
  };

  // Pre-load stock when routed from StockInspectorModal or on initial load
  useEffect(() => {
    if (stocks.length === 0) return;
    const cap = account?.startingCapital ?? DEFAULT_CAPITAL;

    if (initialSymbol) {
      const target = stocks.find((s) => s.symbol === initialSymbol);
      if (target) {
        applyStockToTicket(target, cap);
        onClearInitialSymbol?.();
        return;
      }
    }

    if (!selectedSymbol) {
      const topPick =
        stocks.find((s) => s.ruleStatus === 'pick' && s.side === 'bullish') ?? stocks[0];
      if (topPick) {
        applyStockToTicket(topPick, cap);
      }
    }
  }, [stocks, initialSymbol]);

  const selectedStock = selectedSymbol ? liveMap.get(selectedSymbol) ?? null : null;
  const startingCapital = account?.startingCapital ?? DEFAULT_CAPITAL;
  const cashBalance = account?.cashBalance ?? DEFAULT_CAPITAL;

  const openTrades = useMemo(() => trades.filter((t) => t.status === 'open'), [trades]);
  const closedTrades = useMemo(() => trades.filter((t) => t.status === 'closed'), [trades]);

  // Real-time portfolio metrics using live NSE LTPs
  const metrics = useMemo(() => {
    let investedMargin = 0;
    let liveUnrealizedPnl = 0;

    for (const t of openTrades) {
      const livePrice = liveMap.get(t.symbol)?.ltp ?? t.entryPrice;
      investedMargin += t.entryPrice * t.quantity;
      const diff = t.side === 'buy' ? livePrice - t.entryPrice : t.entryPrice - livePrice;
      liveUnrealizedPnl += diff * t.quantity;
    }

    const totalRealizedPnl = closedTrades.reduce((acc, t) => acc + t.realizedPnl, 0);
    const totalBrokerage = closedTrades.reduce((acc, t) => acc + t.brokerage, 0);

    // Last 7 days realized P&L
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const weeklyClosed = closedTrades.filter((t) => (t.closedDate || t.openedDate) >= sevenDaysAgo);
    const weeklyRealizedPnl = weeklyClosed.reduce((acc, t) => acc + t.realizedPnl, 0);

    const wins = closedTrades.filter((t) => t.realizedPnl > 0);
    const losses = closedTrades.filter((t) => t.realizedPnl < 0);
    const winRate = closedTrades.length > 0 ? (wins.length / closedTrades.length) * 100 : 0;

    const totalEquity = cashBalance + investedMargin + liveUnrealizedPnl;
    const totalReturnPct =
      startingCapital > 0 ? ((totalEquity - startingCapital) / startingCapital) * 100 : 0;

    // Group closed trades by date for daily/weekly scorecard
    const byDateMap = new Map<string, { date: string; count: number; wins: number; pnl: number }>();
    for (const t of closedTrades) {
      const dKey = t.closedDate || t.openedDate;
      const cur = byDateMap.get(dKey) ?? { date: dKey, count: 0, wins: 0, pnl: 0 };
      cur.count += 1;
      if (t.realizedPnl > 0) cur.wins += 1;
      cur.pnl += t.realizedPnl;
      byDateMap.set(dKey, cur);
    }
    const dailyBreakdown = Array.from(byDateMap.values())
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 7);

    return {
      investedMargin,
      liveUnrealizedPnl,
      totalRealizedPnl,
      totalBrokerage,
      weeklyRealizedPnl,
      weeklyClosedCount: weeklyClosed.length,
      winCount: wins.length,
      lossCount: losses.length,
      winRate,
      totalEquity,
      totalReturnPct,
      dailyBreakdown,
    };
  }, [openTrades, closedTrades, liveMap, cashBalance, startingCapital]);

  // Ticket calculations
  const ltp = selectedStock?.ltp ?? 0;
  const orderValue = Math.max(0, quantity * ltp);
  const estCharges = estimateOrderCharges(orderValue * 2, 2);
  const potentialLoss =
    stopLoss > 0 && ltp > 0
      ? Math.max(0, (side === 'buy' ? ltp - stopLoss : stopLoss - ltp) * quantity)
      : 0;
  const potentialProfit =
    targetPrice > 0 && ltp > 0
      ? Math.max(0, (side === 'buy' ? targetPrice - ltp : ltp - targetPrice) * quantity)
      : 0;
  const riskReward = potentialLoss > 0 ? potentialProfit / potentialLoss : 0;
  const canAfford = orderValue > 0 && orderValue <= cashBalance;

  const setQtyByBudget = (budget: number) => {
    if (ltp <= 0) return;
    setQuantity(Math.max(1, Math.floor(Math.min(budget, cashBalance) / ltp)));
  };

  const setQtyBySafeRisk = () => {
    if (ltp <= 0) return;
    const riskPerShare = Math.abs(ltp - stopLoss);
    const onePctBudget = startingCapital * 0.01;
    const maxAffordable = Math.max(1, Math.floor(cashBalance / ltp));
    if (riskPerShare > 0.05) {
      setQuantity(Math.min(maxAffordable, Math.max(1, Math.floor(onePctBudget / riskPerShare))));
    } else {
      setQtyByBudget(startingCapital * 0.15);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || !selectedStock || ltp <= 0) return;
    setToast(null);

    const qty = Math.floor(quantity);
    if (!Number.isFinite(qty) || qty < 1) {
      setToast({ type: 'err', text: 'Enter at least 1 share.' });
      return;
    }

    const totalCost = Number((qty * ltp).toFixed(2));
    if (totalCost > cashBalance) {
      setToast({
        type: 'err',
        text: `Not enough virtual cash. Available: ₹${formatINR(cashBalance, 0)}, Required: ₹${formatINR(totalCost, 0)}.`,
      });
      return;
    }

    setPlacing(true);
    const tradeId = `pt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const accRef = doc(db, 'users', uid, 'paper_account', 'default');
    const tradeRef = doc(db, 'users', uid, 'paper_trades', tradeId);
    const nextCash = Number((cashBalance - totalCost).toFixed(2));

    try {
      const batch = writeBatch(db);
      if (accountExists) {
        batch.update(accRef, {
          cashBalance: nextCash,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(accRef, {
          ownerId: uid,
          startingCapital,
          cashBalance: nextCash,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(tradeRef, {
        ownerId: uid,
        symbol: selectedStock.symbol.slice(0, 30),
        name: selectedStock.name.slice(0, 80),
        sector: selectedStock.sector.slice(0, 50),
        side,
        quantity: qty,
        entryPrice: Number(ltp.toFixed(2)),
        stopLoss: Number(Math.max(0, stopLoss).toFixed(2)),
        targetPrice: Number(Math.max(0, targetPrice).toFixed(2)),
        status: 'open',
        exitPrice: 0,
        brokerage: 0,
        realizedPnl: 0,
        openedDate: getTodayISTDate(),
        closedDate: '',
        notes: notes.trim().slice(0, 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setToast({
        type: 'ok',
        text: `Placed practice ${side === 'buy' ? 'BUY' : 'SHORT'} order: ${qty} shares of ${selectedStock.symbol} at ₹${formatINR(ltp)}.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/paper_trades/${tradeId}`);
    } finally {
      setPlacing(false);
    }
  };

  const handleClosePosition = async (trade: PaperTradeDoc) => {
    if (!uid) return;
    setClosingId(trade.id);
    setToast(null);

    const exitPrice = Number((liveMap.get(trade.symbol)?.ltp ?? trade.entryPrice).toFixed(2));
    const entryValue = trade.entryPrice * trade.quantity;
    const exitValue = exitPrice * trade.quantity;
    const grossPnl =
      trade.side === 'buy'
        ? (exitPrice - trade.entryPrice) * trade.quantity
        : (trade.entryPrice - exitPrice) * trade.quantity;
    const charges = estimateOrderCharges(entryValue + exitValue, 2);
    const netPnl = Number((grossPnl - charges).toFixed(2));
    const cashReturned = Number((entryValue + netPnl).toFixed(2));
    const nextCash = Number((cashBalance + cashReturned).toFixed(2));

    const accRef = doc(db, 'users', uid, 'paper_account', 'default');
    const tradeRef = doc(db, 'users', uid, 'paper_trades', trade.id);

    try {
      const batch = writeBatch(db);
      batch.update(accRef, {
        cashBalance: nextCash,
        updatedAt: serverTimestamp(),
      });
      batch.update(tradeRef, {
        status: 'closed',
        exitPrice,
        brokerage: charges,
        realizedPnl: netPnl,
        closedDate: getTodayISTDate(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      setToast({
        type: 'ok',
        text: `Closed ${trade.symbol} (${trade.quantity} sh) at ₹${formatINR(exitPrice)} · Net P&L: ${netPnl >= 0 ? '+' : '-'}₹${formatINR(Math.abs(netPnl), 2)} (after ₹${charges.toFixed(0)} charges).`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/paper_trades/${trade.id}`);
    } finally {
      setClosingId(null);
    }
  };

  const handleResetAccount = async () => {
    if (!uid) return;
    const clampedCap = Math.min(100000000, Math.max(10000, Math.round(resetCapital)));
    setResetting(true);
    setToast(null);

    try {
      const batch = writeBatch(db);
      const accRef = doc(db, 'users', uid, 'paper_account', 'default');
      if (accountExists) {
        batch.update(accRef, {
          startingCapital: clampedCap,
          cashBalance: clampedCap,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(accRef, {
          ownerId: uid,
          startingCapital: clampedCap,
          cashBalance: clampedCap,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const t of trades) {
        batch.delete(doc(db, 'users', uid, 'paper_trades', t.id));
      }

      await batch.commit();
      setShowResetBox(false);
      setToast({
        type: 'ok',
        text: `Virtual account reset to ₹${formatINR(clampedCap, 0)} with a fresh slate.`,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/paper_account/default`);
    } finally {
      setResetting(false);
    }
  };

  const exportCsv = () => {
    const headers = [
      'Opened Date',
      'Closed Date',
      'Symbol',
      'Side',
      'Qty',
      'Entry Price',
      'Exit Price',
      'Stop Loss',
      'Target',
      'Charges (INR)',
      'Net PnL (INR)',
      'Notes',
    ];
    const rows = closedTrades.map((t) => [
      t.openedDate,
      t.closedDate,
      t.symbol,
      t.side.toUpperCase(),
      t.quantity,
      t.entryPrice,
      t.exitPrice,
      t.stopLoss,
      t.targetPrice,
      t.brokerage,
      t.realizedPnl,
      `"${(t.notes || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `orderblock-paper-trades-${getTodayISTDate()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header + Account Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Paper Trading Simulator (Live NSE Prices)
          </h1>
          <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
            Practice buying and selling real NSE stocks with virtual money, track live unrealized profit/loss, and review your 1-week strategy performance before risking real capital.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-white/[0.1] bg-[#0F141B] text-slate-200 hover:bg-white/[0.06] transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
            Beginner&apos;s Guide
            {showGuide ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setResetCapital(startingCapital);
              setShowResetBox((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-white/[0.1] bg-[#0F141B] text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Capital
          </button>
        </div>
      </div>

      {/* Beginner 4-Step Guide */}
      {showGuide && (
        <section className="rounded-xl border border-emerald-500/25 bg-gradient-to-b from-emerald-950/25 to-[#0D131A] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-white">
                New to the Stock Market? Follow These 4 Simple Steps for 1 Week
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Every trade here uses live NSE market prices with zero real money at risk.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="text-xs text-slate-400 hover:text-white whitespace-nowrap"
            >
              Hide Guide
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
            <div className="rounded-lg border border-white/[0.08] bg-[#090D12]/80 p-3.5 space-y-1.5">
              <div className="font-mono-num text-emerald-400 font-semibold">STEP 01</div>
              <div className="font-semibold text-white">Pick a Strong Mover</div>
              <p className="text-slate-400 leading-relaxed">
                Go to <strong className="text-slate-200">Terminal</strong> and look at the top stocks on the <strong className="text-emerald-300">Bullish Board</strong> (moving up) or <strong className="text-rose-300">Bearish Board</strong> (moving down). Start with BUY orders on Bullish Official Picks — they are easiest to learn first.
              </p>
            </div>

            <div className="rounded-lg border border-white/[0.08] bg-[#090D12]/80 p-3.5 space-y-1.5">
              <div className="font-mono-num text-emerald-400 font-semibold">STEP 02</div>
              <div className="font-semibold text-white">Know Your Safety Net First</div>
              <p className="text-slate-400 leading-relaxed">
                Every stock below auto-fills a <strong className="text-amber-300">Stop-Loss (S1)</strong> and <strong className="text-emerald-300">Target (T1)</strong>. Stop-Loss is the price where you exit quickly if the trade goes wrong; Target is where you book profit (2x your risk).
              </p>
            </div>

            <div className="rounded-lg border border-white/[0.08] bg-[#090D12]/80 p-3.5 space-y-1.5">
              <div className="font-mono-num text-emerald-400 font-semibold">STEP 03</div>
              <div className="font-semibold text-white">Risk Only 1% Per Trade</div>
              <p className="text-slate-400 leading-relaxed">
                Tap <strong className="text-slate-200">Safe Qty (1% Risk)</strong> in the order form below. That automatically buys the right number of shares so even a losing trade only costs 1% of your account, while a win makes 2%.
              </p>
            </div>

            <div className="rounded-lg border border-white/[0.08] bg-[#090D12]/80 p-3.5 space-y-1.5">
              <div className="font-mono-num text-emerald-400 font-semibold">STEP 04</div>
              <div className="font-semibold text-white">Track for 1 Full Week</div>
              <p className="text-slate-400 leading-relaxed">
                Place 10–15 practice trades over 5 trading days. Click <strong className="text-slate-200">Sell / Exit</strong> when your Target or Stop-Loss is hit, then check your <strong className="text-emerald-300">7-Day Scorecard</strong> below to see what you truly earned after brokerage.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Optional Reset Virtual Capital Box */}
      {showResetBox && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-950/20 p-4 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-sm font-semibold text-white">Reset Virtual Practice Account</div>
            <p className="text-xs text-slate-300">
              Choose your starting virtual balance (this clears your current practice open &amp; closed trades).
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {CAPITAL_PRESETS.map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => setResetCapital(cap)}
                  className={`px-2.5 py-1 text-xs font-mono-num rounded-md border transition-colors ${
                    resetCapital === cap
                      ? 'border-emerald-400 bg-emerald-500/20 text-white'
                      : 'border-white/[0.12] bg-[#090D12] text-slate-300 hover:text-white'
                  }`}
                >
                  ₹{formatINR(cap, 0)}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowResetBox(false)}
              className="px-3 py-2 text-xs rounded-md border border-white/[0.1] text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={resetting}
              onClick={() => void handleResetAccount()}
              className="px-3.5 py-2 text-xs font-semibold rounded-md bg-amber-500 text-[#090D12] hover:bg-amber-400 disabled:opacity-50"
            >
              {resetting ? 'Resetting...' : `Confirm Reset to ₹${formatINR(resetCapital, 0)}`}
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
            toast.type === 'ok'
              ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
              : 'border-amber-500/35 bg-amber-950/30 text-amber-200'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Broker-Style Portfolio Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#0F141B]">
        <div className="p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-slate-500" />
            Portfolio Value
          </div>
          <div className="mt-1 text-xl font-bold font-mono-num text-white">
            ₹{formatINR(metrics.totalEquity, 0)}
          </div>
          <div
            className={`mt-0.5 text-[11px] font-mono-num ${
              metrics.totalReturnPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {metrics.totalReturnPct >= 0 ? '+' : ''}
            {metrics.totalReturnPct.toFixed(2)}% vs ₹{formatINR(startingCapital, 0)}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-400">Available Cash</div>
          <div className="mt-1 text-xl font-bold font-mono-num text-slate-100">
            ₹{formatINR(cashBalance, 0)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono-num">
            Invested: ₹{formatINR(metrics.investedMargin, 0)}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-400">Live Open P&amp;L</div>
          <div
            className={`mt-1 text-xl font-bold font-mono-num ${
              metrics.liveUnrealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {metrics.liveUnrealizedPnl >= 0 ? '+' : '-'}₹
            {formatINR(Math.abs(metrics.liveUnrealizedPnl), 2)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono-num">
            {openTrades.length} active position{openTrades.length === 1 ? '' : 's'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-400">Last 7 Days Realized</div>
          <div
            className={`mt-1 text-xl font-bold font-mono-num ${
              metrics.weeklyRealizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {metrics.weeklyRealizedPnl >= 0 ? '+' : '-'}₹
            {formatINR(Math.abs(metrics.weeklyRealizedPnl), 2)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono-num">
            {metrics.weeklyClosedCount} closed this week
          </div>
        </div>

        <div className="p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-slate-400">Win Rate (Closed)</div>
          <div className="mt-1 text-xl font-bold font-mono-num text-white">
            {metrics.winRate.toFixed(0)}%
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono-num">
            {metrics.winCount}W / {metrics.lossCount}L · Charges ₹{formatINR(metrics.totalBrokerage, 0)}
          </div>
        </div>
      </div>

      {/* Main Split: Left Order Ticket (4 cols) | Right Live Positions & Weekly Scorecard (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Real-Like Order Ticket */}
        <form
          onSubmit={handlePlaceOrder}
          className="lg:col-span-4 rounded-xl border border-white/[0.1] bg-[#0F141B] p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div>
              <h2 className="font-display text-sm font-bold text-white">
                Place Practice Order
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Executes immediately at live NSE market price
              </p>
            </div>
            <span className="text-[11px] font-mono-num text-emerald-400">VIRTUAL</span>
          </div>

          {/* Stock Picker */}
          <label className="block">
            <span className="text-xs text-slate-400">Select Live NSE Stock</span>
            <div className="mt-1.5 flex items-center gap-2.5">
              {selectedStock && <StockIcon symbol={selectedStock.symbol} size="md" />}
              <select
                value={selectedSymbol}
                onChange={(e) => {
                  const found = liveMap.get(e.target.value);
                  if (found) applyStockToTicket(found, startingCapital);
                }}
                className="flex-1 min-w-0 rounded-md border border-white/[0.12] bg-[#090D12] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {stocks.map((s) => (
                  <option key={s.symbol} value={s.symbol} className="bg-[#090D12]">
                    {s.symbol} · ₹{formatINR(s.ltp, 1)} ({s.changePct >= 0 ? '+' : ''}
                    {s.changePct.toFixed(1)}% · {s.side === 'bullish' ? 'Bull' : 'Bear'})
                  </option>
                ))}
              </select>
            </div>
          </label>

          {/* Live Quote Strip for Selected Stock */}
          {selectedStock && (
            <div className="rounded-lg border border-white/[0.07] bg-[#090D12] px-3.5 py-2.5 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-200">{selectedStock.name}</div>
                <div className="text-[11px] text-slate-500">
                  {selectedStock.sector} · {selectedStock.side === 'bullish' ? 'Bullish' : 'Bearish'} #{selectedStock.rank}
                </div>
              </div>
              <div className="text-right font-mono-num">
                <div className="text-sm font-bold text-white">₹{formatINR(selectedStock.ltp)}</div>
                <div
                  className={`text-[11px] inline-flex items-center ${
                    selectedStock.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {selectedStock.changePct >= 0 ? (
                    <ArrowUpRight className="w-3 h-3" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3" />
                  )}
                  {selectedStock.changePct >= 0 ? '+' : ''}
                  {selectedStock.changePct.toFixed(2)}%
                </div>
              </div>
            </div>
          )}

          {/* BUY vs SHORT Side Toggle */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setSide('buy');
                if (selectedStock) {
                  setStopLoss(
                    selectedStock.side === 'bullish' && selectedStock.levels
                      ? selectedStock.levels.invalidation
                      : Number((selectedStock.ltp * 0.99).toFixed(2))
                  );
                  setTargetPrice(
                    selectedStock.side === 'bullish' && selectedStock.levels
                      ? selectedStock.levels.t1
                      : Number((selectedStock.ltp * 1.02).toFixed(2))
                  );
                }
              }}
              className={`rounded-md border px-3 py-2.5 text-left transition-colors ${
                side === 'buy'
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/[0.08] bg-[#090D12] text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <TrendingUp className="w-3.5 h-3.5" />
                BUY (Long)
              </div>
              <div className="text-[10.5px] opacity-80 mt-0.5">Earn if price goes UP</div>
            </button>

            <button
              type="button"
              onClick={() => {
                setSide('short');
                if (selectedStock) {
                  setStopLoss(
                    selectedStock.side === 'bearish' && selectedStock.levels
                      ? selectedStock.levels.invalidation
                      : Number((selectedStock.ltp * 1.01).toFixed(2))
                  );
                  setTargetPrice(
                    selectedStock.side === 'bearish' && selectedStock.levels
                      ? selectedStock.levels.t1
                      : Number((selectedStock.ltp * 0.98).toFixed(2))
                  );
                }
              }}
              className={`rounded-md border px-3 py-2.5 text-left transition-colors ${
                side === 'short'
                  ? 'border-rose-400 bg-rose-500/15 text-rose-200'
                  : 'border-white/[0.08] bg-[#090D12] text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <TrendingDown className="w-3.5 h-3.5" />
                SHORT (Sell)
              </div>
              <div className="text-[10.5px] opacity-80 mt-0.5">Earn if price goes DOWN</div>
            </button>
          </div>

          {/* Quantity + Quick Beginner Sizing */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="paper-qty" className="text-xs text-slate-400">
                Quantity (Shares)
              </label>
              <button
                type="button"
                onClick={setQtyBySafeRisk}
                className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
              >
                Auto Safe Qty (1% Risk)
              </button>
            </div>
            <input
              id="paper-qty"
              type="number"
              min={1}
              max={1000000}
              step={1}
              required
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
              className="w-full rounded-md border border-white/[0.12] bg-[#090D12] px-3 py-2 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
            />
            <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono-num">
              {[25000, 50000, 100000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setQtyByBudget(amt)}
                  className="py-1 rounded-sm border border-white/[0.08] bg-[#090D12] text-slate-300 hover:border-emerald-500/40 hover:text-white transition-colors"
                >
                  ~₹{amt / 1000}k
                </button>
              ))}
            </div>
          </div>

          {/* Stop-Loss & Target Inputs */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-amber-300/90">Stop-Loss (Safety)</span>
              <input
                type="number"
                step="0.05"
                min={0}
                value={stopLoss}
                onChange={(e) => setStopLoss(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-white/[0.12] bg-[#090D12] px-2.5 py-2 text-sm font-mono-num text-white focus:border-amber-400 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs text-emerald-300/90">Target (Profit Goal)</span>
              <input
                type="number"
                step="0.05"
                min={0}
                value={targetPrice}
                onChange={(e) => setTargetPrice(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-white/[0.12] bg-[#090D12] px-2.5 py-2 text-sm font-mono-num text-white focus:border-emerald-400 focus:outline-none"
              />
            </label>
          </div>

          {/* Plain-English Risk & Investment Preview */}
          <div className="rounded-lg border border-white/[0.08] bg-[#090D12] p-3.5 space-y-2 text-xs font-mono-num">
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">Investment Required</span>
              <span className={canAfford ? 'text-white font-semibold' : 'text-rose-400 font-semibold'}>
                ₹{formatINR(orderValue, 0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">Est. Brokerage + STT (2 legs)</span>
              <span className="text-slate-300">~₹{estCharges.toFixed(0)}</span>
            </div>
            <div className="flex justify-between border-t border-white/[0.06] pt-2">
              <span className="text-slate-400 font-sans">Max Loss at Stop-Loss</span>
              <span className="text-amber-400">
                -₹{formatINR(potentialLoss, 0)} (
                {startingCapital > 0 ? ((potentialLoss / startingCapital) * 100).toFixed(1) : '0.0'}%)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400 font-sans">Expected Profit at Target</span>
              <span className="text-emerald-400">
                +₹{formatINR(potentialProfit, 0)}
                {riskReward > 0 ? ` (1:${riskReward.toFixed(1)})` : ''}
              </span>
            </div>
          </div>

          <label className="block">
            <span className="text-xs text-slate-400">Your Trade Note (Optional)</span>
            <input
              type="text"
              maxLength={240}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Testing bullish OB retest"
              className="mt-1 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <button
            type="submit"
            disabled={placing || !selectedStock || !canAfford}
            className={`w-full py-2.5 px-4 rounded-md text-sm font-bold transition-colors disabled:opacity-45 cursor-pointer ${
              side === 'buy'
                ? 'bg-emerald-500 text-[#090D12] hover:bg-emerald-400'
                : 'bg-rose-500 text-white hover:bg-rose-400'
            }`}
          >
            {placing
              ? 'Placing Practice Order...'
              : `${side === 'buy' ? 'BUY' : 'SHORT'} ${selectedStock?.symbol ?? ''} @ ₹${formatINR(ltp)}`}
          </button>
        </form>

        {/* Right: Open Positions + Weekly Scorecard + Closed History */}
        <div className="lg:col-span-8 space-y-6">
          {/* Open Positions (Live Mark-to-Market) */}
          <section className="rounded-xl border border-white/[0.08] bg-[#0F141B] overflow-hidden">
            <div className="border-b border-white/[0.08] px-5 py-3.5 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Open Practice Positions (Live P&amp;L)
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Updates automatically with live NSE prices — click Exit anytime to sell and lock in profit/loss.
                </p>
              </div>
              <span className="text-xs font-mono-num text-slate-400">
                {openTrades.length} open
              </span>
            </div>

            {loading ? (
              <div className="px-5 py-10 text-center text-xs text-slate-400">
                Loading your practice portfolio...
              </div>
            ) : openTrades.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-1.5">
                <p className="text-sm text-slate-300">No open practice trades right now.</p>
                <p className="text-xs text-slate-500">
                  Pick any stock on the left and click BUY or SHORT to simulate your first real-time order.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[11px] font-medium text-slate-400 bg-[#0C1016]">
                      <th className="py-2.5 pl-5 pr-2 font-medium">Stock</th>
                      <th className="py-2.5 px-2 text-right font-medium">Qty</th>
                      <th className="py-2.5 px-2 text-right font-medium">Entry → Live</th>
                      <th className="py-2.5 px-2 text-right font-medium">SL / Target</th>
                      <th className="py-2.5 px-2 text-right font-medium">Live P&amp;L</th>
                      <th className="py-2.5 pl-2 pr-5 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] text-[13px]">
                    {openTrades.map((t) => {
                      const liveStock = liveMap.get(t.symbol);
                      const currentLtp = liveStock?.ltp ?? t.entryPrice;
                      const pnl =
                        (t.side === 'buy'
                          ? currentLtp - t.entryPrice
                          : t.entryPrice - currentLtp) * t.quantity;
                      const pnlPct =
                        t.entryPrice > 0
                          ? ((t.side === 'buy'
                              ? currentLtp - t.entryPrice
                              : t.entryPrice - currentLtp) /
                              t.entryPrice) *
                            100
                          : 0;

                      const hitTarget =
                        t.targetPrice > 0 &&
                        (t.side === 'buy'
                          ? currentLtp >= t.targetPrice
                          : currentLtp <= t.targetPrice);
                      const hitSl =
                        t.stopLoss > 0 &&
                        (t.side === 'buy'
                          ? currentLtp <= t.stopLoss
                          : currentLtp >= t.stopLoss);

                      return (
                        <tr key={t.id} className="hover:bg-white/[0.03] transition-colors">
                          <td className="py-3 pl-5 pr-2">
                            <div className="flex items-center gap-2.5">
                              <StockIcon symbol={t.symbol} size="sm" />
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-white">{t.symbol}</span>
                                  <span
                                    className={`text-[10.5px] font-bold ${
                                      t.side === 'buy' ? 'text-emerald-400' : 'text-rose-400'
                                    }`}
                                  >
                                    {t.side === 'buy' ? 'BUY' : 'SHORT'}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono-num">
                                  {t.openedDate}
                                  {hitTarget && (
                                    <span className="ml-1.5 text-emerald-400 font-semibold">
                                      · Target Reached
                                    </span>
                                  )}
                                  {hitSl && (
                                    <span className="ml-1.5 text-amber-400 font-semibold">
                                      · Stop-Loss Hit
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-2 text-right font-mono-num text-slate-200 whitespace-nowrap">
                            {t.quantity}
                          </td>

                          <td className="py-3 px-2 text-right font-mono-num whitespace-nowrap">
                            <div className="text-white font-semibold">
                              ₹{formatINR(currentLtp)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Avg ₹{formatINR(t.entryPrice)}
                            </div>
                          </td>

                          <td className="py-3 px-2 text-right font-mono-num text-[11px] whitespace-nowrap">
                            <div className="text-amber-400">
                              SL {t.stopLoss > 0 ? `₹${formatINR(t.stopLoss)}` : '—'}
                            </div>
                            <div className="text-emerald-400 mt-0.5">
                              T1 {t.targetPrice > 0 ? `₹${formatINR(t.targetPrice)}` : '—'}
                            </div>
                          </td>

                          <td className="py-3 px-2 text-right font-mono-num whitespace-nowrap">
                            <div
                              className={`font-semibold ${
                                pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {pnl >= 0 ? '+' : '-'}₹{formatINR(Math.abs(pnl), 2)}
                            </div>
                            <div
                              className={`text-[11px] ${
                                pnlPct >= 0 ? 'text-emerald-400/80' : 'text-rose-400/80'
                              }`}
                            >
                              {pnlPct >= 0 ? '+' : ''}
                              {pnlPct.toFixed(2)}%
                            </div>
                          </td>

                          <td className="py-3 pl-2 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {liveStock && (
                                <button
                                  type="button"
                                  onClick={() => onSelectStock(liveStock)}
                                  title="Open 5m Chart"
                                  className="p-1.5 rounded-md border border-white/[0.1] text-slate-400 hover:text-white hover:bg-white/[0.06]"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={closingId === t.id}
                                onClick={() => void handleClosePosition(t)}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors disabled:opacity-50 cursor-pointer ${
                                  hitTarget
                                    ? 'bg-emerald-500 text-[#090D12] hover:bg-emerald-400'
                                    : hitSl
                                      ? 'bg-amber-500 text-[#090D12] hover:bg-amber-400'
                                      : 'bg-white/[0.1] text-white hover:bg-white/[0.18]'
                                }`}
                              >
                                {closingId === t.id
                                  ? 'Closing...'
                                  : t.side === 'buy'
                                    ? 'Sell / Exit'
                                    : 'Buy Back'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 7-Day Strategy Performance Scorecard */}
          <section className="rounded-xl border border-white/[0.08] bg-[#0F141B] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">
                  1-Week Daily Performance Scorecard
                </h2>
              </div>
              <span className="text-xs font-mono-num text-slate-400">
                Net Realized All-Time:{' '}
                <span
                  className={
                    metrics.totalRealizedPnl >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'
                  }
                >
                  {metrics.totalRealizedPnl >= 0 ? '+' : '-'}₹
                  {formatINR(Math.abs(metrics.totalRealizedPnl), 2)}
                </span>
              </span>
            </div>

            {metrics.dailyBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500">
                Close your first practice trade to start tracking daily profit/loss and your 7-day strategy scorecard.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                {metrics.dailyBreakdown.map((day) => (
                  <div
                    key={day.date}
                    className={`rounded-lg border p-3 font-mono-num ${
                      day.pnl >= 0
                        ? 'border-emerald-500/25 bg-emerald-950/20'
                        : 'border-rose-500/25 bg-rose-950/20'
                    }`}
                  >
                    <div className="text-[10.5px] text-slate-400">{day.date.slice(5)}</div>
                    <div
                      className={`mt-1 text-sm font-bold ${
                        day.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {day.pnl >= 0 ? '+' : '-'}₹{formatINR(Math.abs(day.pnl), 0)}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-500">
                      {day.wins}/{day.count} wins
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Closed Trades History */}
          <section className="rounded-xl border border-white/[0.08] bg-[#0F141B] overflow-hidden">
            <div className="border-b border-white/[0.08] px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-slate-400" />
                <h2 className="text-sm font-semibold text-white">
                  Closed Practice Orders ({closedTrades.length})
                </h2>
              </div>
              <button
                type="button"
                disabled={closedTrades.length === 0}
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-white/[0.1] text-slate-200 hover:bg-white/[0.06] disabled:opacity-40 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>

            {closedTrades.length === 0 ? (
              <div className="px-6 py-8 text-center text-xs text-slate-500">
                Completed trades will appear here with exact entry, exit, simulated brokerage, and net ₹ profit/loss.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[11px] font-medium text-slate-400 bg-[#0C1016]">
                      <th className="py-2.5 pl-5 pr-2 font-medium">Closed</th>
                      <th className="py-2.5 px-2 font-medium">Stock</th>
                      <th className="py-2.5 px-2 text-right font-medium">Qty</th>
                      <th className="py-2.5 px-2 text-right font-medium">Entry → Exit</th>
                      <th className="py-2.5 px-2 text-right font-medium">Charges</th>
                      <th className="py-2.5 pl-2 pr-5 text-right font-medium">Net P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] text-[13px]">
                    {closedTrades.map((t) => (
                      <tr key={t.id} className="hover:bg-white/[0.03] transition-colors">
                        <td className="py-2.5 pl-5 pr-2 text-xs font-mono-num text-slate-400 whitespace-nowrap">
                          {t.closedDate || t.openedDate}
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <StockIcon symbol={t.symbol} size="xs" />
                            <span className="font-semibold text-white">{t.symbol}</span>
                            <span
                              className={`text-[10.5px] font-medium ${
                                t.side === 'buy' ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {t.side === 'buy' ? 'BUY' : 'SHORT'}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">
                          {t.quantity}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-200 whitespace-nowrap">
                          ₹{formatINR(t.entryPrice)} → ₹{formatINR(t.exitPrice)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-500 text-xs">
                          ₹{t.brokerage.toFixed(0)}
                        </td>
                        <td
                          className={`py-2.5 pl-2 pr-5 text-right font-mono-num font-semibold whitespace-nowrap ${
                            t.realizedPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {t.realizedPnl >= 0 ? '+' : '-'}₹{formatINR(Math.abs(t.realizedPnl), 2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
