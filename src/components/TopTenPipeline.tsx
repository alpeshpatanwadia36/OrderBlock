import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, AlertTriangle, ShieldAlert } from 'lucide-react';
import { StockSignal } from '../types/market';
import { formatINR } from '../data/fnoEngine';

interface TopTenPipelineProps {
  stocks: StockSignal[];
  onSelectStock: (stock: StockSignal) => void;
}

type PipelineStage = 'all' | 'scan' | 'top10' | 'rules' | 'picks';

const STAGE_INFO: Record<PipelineStage, { title: string; rule: string }> = {
  all: {
    title: 'Full Top-10 Calculation Pipeline',
    rule: '204 NSE F&O stocks → Strength Score (Move ÷ 50D Avg) → Top 10 per side → OI & 2:1 Filter → Sector Cap (2/sector) & Event Risk Gate → Official OB Picks.',
  },
  scan: {
    title: 'Stage 1 · 204-Stock Intraday Normalization',
    rule: 'Every minute from 09:15 IST, each stock’s move from open is divided by its 50-day average daily move so ₹150 and ₹6,500 stocks compete on an equal volatility scale.',
  },
  top10: {
    title: 'Stage 2 · Top 10 Rank & One-Sided Filter',
    rule: 'Only cleanly directional trends where primary excursion exceeds 2× opposite excursion register a score. Top 10 bullish (p99.8↓) and top 10 bearish (p0.2↑) enter the funnel.',
  },
  rules: {
    title: 'Stage 3 · Sector Cap (2/2) & Event Risk Guard',
    rule: 'Prevents correlated blowups: max 2 official picks per sector per side, and abnormal volatility spikes (>3.6× 50D avg) are flagged as Event Risk with levels withheld.',
  },
  picks: {
    title: 'Stage 4 · 5-Minute Order Block (Z, S1, R1) Qualification',
    rule: 'Top qualified setups map the last opposing 5m candle before Break of Structure (BOS) as Zone Z, with structural stop S1 (bull) or R1 (bear) and 2R/3R liquidity targets.',
  },
};

/** Compact inline 5m OB sparkline chart for the right-side Official Pick cards */
const MiniPickChart: React.FC<{ stock: StockSignal }> = ({ stock }) => {
  const isBull = stock.side === 'bullish';
  const levels = stock.levels;
  const w = 186;
  const h = 66;
  const padX = 4;
  const padY = 6;

  // Use last 26 candles for crisp mini-structure
  const slice = stock.candles.slice(-26);
  const { lo, hi } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const c of slice) {
      if (c.low < min) min = c.low;
      if (c.high > max) max = c.high;
    }
    if (levels) {
      min = Math.min(min, levels.invalidation, levels.zLow);
      max = Math.max(max, levels.invalidation, levels.zHigh);
    }
    const span = Math.max(0.2, max - min);
    return { lo: min - span * 0.1, hi: max + span * 0.1 };
  }, [slice, levels]);

  const yOf = (p: number) =>
    padY + ((hi - p) / Math.max(0.01, hi - lo)) * (h - padY * 2);
  const xOf = (i: number) =>
    padX + (i / Math.max(1, slice.length - 1)) * (w - padX * 2 - 22);

  const linePoints = slice
    .map((c, i) => `${xOf(i).toFixed(1)},${yOf(c.close).toFixed(1)}`)
    .join(' ');

  const areaPoints = `${xOf(0).toFixed(1)},${h - padY} ${linePoints} ${xOf(slice.length - 1).toFixed(1)},${h - padY}`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-full h-[66px] rounded-md bg-[#05080C]/90 border border-white/[0.07]"
      aria-hidden="true"
    >
      {/* Subtle horizontal grid */}
      {[0.25, 0.5, 0.75].map((r) => (
        <line
          key={r}
          x1={0}
          x2={w}
          y1={h * r}
          y2={h * r}
          stroke="rgba(255,255,255,0.04)"
          strokeWidth="1"
        />
      ))}

      {/* Shaded Order Block Zone Z */}
      {levels && (
        <g>
          <rect
            x={padX}
            y={yOf(levels.zHigh)}
            width={w - padX * 2 - 18}
            height={Math.max(4, yOf(levels.zLow) - yOf(levels.zHigh))}
            fill={isBull ? 'rgba(16,185,129,0.2)' : 'rgba(244,63,94,0.2)'}
            stroke={isBull ? 'rgba(52,211,153,0.55)' : 'rgba(251,113,133,0.55)'}
            strokeWidth="0.8"
          />
          <text
            x={w - 17}
            y={yOf(levels.zMid) + 3}
            fill={isBull ? '#34D399' : '#FB7185'}
            fontSize="7.5"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            Z
          </text>

          {/* Invalidation Line S1 / R1 */}
          <line
            x1={padX}
            x2={w - 20}
            y1={yOf(levels.invalidation)}
            y2={yOf(levels.invalidation)}
            stroke="#F59E0B"
            strokeDasharray="3 2"
            strokeWidth="1"
          />
          <text
            x={w - 17}
            y={yOf(levels.invalidation) + 3}
            fill="#F59E0B"
            fontSize="7.5"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {levels.invalidationLabel}
          </text>
        </g>
      )}

      {/* Area fill & close curve */}
      <polygon
        points={areaPoints}
        fill={isBull ? 'rgba(16,185,129,0.12)' : 'rgba(244,63,94,0.12)'}
      />
      <polyline
        fill="none"
        stroke={isBull ? '#34D399' : '#FB7185'}
        strokeWidth="1.4"
        points={linePoints}
      />

      {/* Mini candlestick ticks along path */}
      {slice.map((c, i) => {
        if (i % 2 !== 0) return null;
        const cx = xOf(i);
        return (
          <line
            key={i}
            x1={cx}
            x2={cx}
            y1={yOf(c.high)}
            y2={yOf(c.low)}
            stroke={c.close >= c.open ? '#10B981' : '#F43F5E'}
            strokeWidth="1"
            strokeOpacity="0.6"
          />
        );
      })}
    </svg>
  );
};

export const TopTenPipeline: React.FC<TopTenPipelineProps> = ({
  stocks,
  onSelectStock,
}) => {
  const [hoveredSymbol, setHoveredSymbol] = useState<string | null>(null);
  const [activeStage, setActiveStage] = useState<PipelineStage>('all');

  const bullishAll = useMemo(
    () =>
      stocks
        .filter((s) => s.side === 'bullish')
        .sort((a, b) => b.strengthScore - a.strengthScore),
    [stocks]
  );

  const bearishAll = useMemo(
    () =>
      stocks
        .filter((s) => s.side === 'bearish')
        .sort((a, b) => b.strengthScore - a.strengthScore),
    [stocks]
  );

  const bullTop10 = bullishAll.slice(0, 10);
  const bearTop10 = bearishAll.slice(0, 10);

  // Stage 2: Top 6 after 2:1 & OI filter
  const bullStage2 = bullTop10.slice(0, 6);
  const bearStage2 = bearTop10.slice(0, 6);

  // Stage 3: Sector Cap & Event Risk Gate (shows passed + visibly flagged items from top 6)
  const bullStage3 = bullTop10.slice(0, 5);
  const bearStage3 = bearTop10.slice(0, 5);

  // Stage 4: Top 3 Official Picks per side for the right-side showcase cards
  const bullPicks = useMemo(
    () => bullishAll.filter((s) => s.ruleStatus === 'pick').slice(0, 3),
    [bullishAll]
  );
  const bearPicks = useMemo(
    () => bearishAll.filter((s) => s.ruleStatus === 'pick').slice(0, 3),
    [bearishAll]
  );

  const hoveredStock = useMemo(
    () => stocks.find((s) => s.symbol === hoveredSymbol) ?? null,
    [stocks, hoveredSymbol]
  );

  // Trajectory Fan SVG geometry
  const fanW = 460;
  const fanH = 580;
  const fanMidY = fanH / 2;
  const fanStartX = 96;
  const fanSpineX = 372;
  const fanMaxScore = 3.2;

  const scoreToFanY = (signedScore: number) => {
    const clamped = Math.max(-fanMaxScore, Math.min(fanMaxScore, signedScore));
    return fanMidY - (clamped / fanMaxScore) * (fanH * 0.43);
  };

  // Build smooth SVG path for a stock trajectory
  const buildCurvePath = (s: StockSignal) => {
    const pts = s.trajectory;
    const coords = pts.map((val, idx) => {
      const t = idx / Math.max(1, pts.length - 1);
      const x = fanStartX + t * (fanSpineX - fanStartX);
      // Slight radial spread toward end rank
      const y = scoreToFanY(val);
      return { x, y };
    });

    if (coords.length < 2) return '';
    let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const curr = coords[i];
      const cx = ((prev.x + curr.x) / 2).toFixed(1);
      d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)}, ${cx} ${((prev.y + curr.y) / 2).toFixed(1)}`;
    }
    const last = coords[coords.length - 1];
    d += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    return d;
  };

  const renderPickCard = (stock: StockSignal) => {
    const isBull = stock.side === 'bullish';
    const levels = stock.levels;
    const isHighlighted = hoveredSymbol === stock.symbol;

    // Position of LTP along [invalidation -> target1] for the range track
    let trackPct = 50;
    let zoneStartPct = 20;
    let zoneWidthPct = 22;
    if (levels) {
      const span = Math.max(0.1, Math.abs(levels.t1 - levels.invalidation));
      const pos = isBull
        ? (stock.ltp - levels.invalidation) / span
        : (levels.invalidation - stock.ltp) / span;
      trackPct = Math.max(5, Math.min(95, pos * 100));

      const zStart = isBull
        ? (levels.zLow - levels.invalidation) / span
        : (levels.invalidation - levels.zHigh) / span;
      const zEnd = isBull
        ? (levels.zHigh - levels.invalidation) / span
        : (levels.invalidation - levels.zLow) / span;
      zoneStartPct = Math.max(4, Math.min(85, zStart * 100));
      zoneWidthPct = Math.max(8, Math.min(45, (zEnd - zStart) * 100));
    }

    return (
      <div
        key={stock.symbol}
        role="button"
        tabIndex={0}
        onClick={() => onSelectStock(stock)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectStock(stock);
          }
        }}
        onMouseEnter={() => setHoveredSymbol(stock.symbol)}
        onMouseLeave={() => setHoveredSymbol(null)}
        className={`group relative rounded-lg border p-3 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 ${
          isBull
            ? isHighlighted
              ? 'border-emerald-400/80 bg-gradient-to-br from-emerald-950/75 via-[#0B1615] to-[#080E12]'
              : 'border-emerald-500/35 bg-gradient-to-br from-emerald-950/50 via-[#0A1314] to-[#080C10] hover:border-emerald-400/70'
            : isHighlighted
              ? 'border-rose-400/80 bg-gradient-to-br from-rose-950/75 via-[#180C11] to-[#0D090D]'
              : 'border-rose-500/35 bg-gradient-to-br from-rose-950/50 via-[#150B10] to-[#0B090C] hover:border-rose-400/70'
        }`}
      >
        {/* Top Row: Identity + Mini OB Chart */}
        <div className="grid grid-cols-12 gap-2.5 items-center">
          {/* Left Identity */}
          <div className="col-span-5 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-sm font-bold tracking-tight text-white truncate">
                {stock.symbol}
              </span>
              <span className="font-mono-num text-[10px] text-slate-400 shrink-0">
                #{stock.rank}
              </span>
            </div>

            <div className="mt-1 flex items-center gap-1.5">
              <span
                className={`px-1.5 py-0.5 text-[10px] font-bold tracking-wider rounded-xs font-mono-num ${
                  isBull
                    ? 'bg-emerald-500 text-[#05100D]'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {isBull ? 'BULL' : 'BEAR'}
              </span>
              <span className="text-[10px] text-slate-400 truncate">
                {stock.sector}
              </span>
            </div>

            <div className="mt-2 font-mono-num">
              <div className="text-sm font-semibold text-white leading-none">
                ₹{formatINR(stock.ltp, stock.ltp >= 1000 ? 1 : 2)}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                <span
                  className={`inline-flex items-center font-medium ${
                    isBull ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {isBull ? (
                    <ArrowUpRight className="w-3 h-3" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3" />
                  )}
                  {stock.changePct >= 0 ? '+' : ''}
                  {stock.changePct.toFixed(2)}%
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-300">{stock.strengthScore.toFixed(2)}x</span>
              </div>
            </div>
          </div>

          {/* Right Mini OB Chart + Build-up Overlay Header */}
          <div className="col-span-7 space-y-1">
            <div className="flex items-center justify-between text-[9.5px] font-mono-num">
              <span
                className={`font-semibold tracking-wide ${
                  isBull ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {stock.buildupType}
              </span>
              <span className="text-slate-400">
                OI +{stock.oiChangePct.toFixed(1)}%
              </span>
            </div>
            <MiniPickChart stock={stock} />
          </div>
        </div>

        {/* Bottom Levels Bar: S1 · ZONE · R1 · R2 · RISK (Bull) / R1 · ZONE · S1 · S2 · RISK (Bear) */}
        {levels && (
          <div className="mt-2.5 pt-2 border-t border-white/[0.08]">
            <div className="grid grid-cols-5 gap-1 font-mono-num text-[10px]">
              <div>
                <div className="text-[9px] text-amber-400/90">
                  {isBull ? 'S1' : 'R1'}
                </div>
                <div className="text-amber-200 font-semibold truncate">
                  {formatINR(levels.invalidation, 0)}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-[9px] text-slate-400">ZONE (Z)</div>
                <div
                  className={`font-semibold truncate ${
                    isBull ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {formatINR(levels.zLow, 0)}–{formatINR(levels.zHigh, 0)}
                </div>
              </div>
              <div>
                <div className="text-[9px] text-slate-400">
                  {isBull ? 'R1' : 'S1'}
                </div>
                <div className="text-slate-200 font-medium truncate">
                  {formatINR(levels.t1, 0)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[9px] text-slate-400">RISK</div>
                <div className="text-slate-200 font-medium">
                  {levels.riskPct.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* Live Price Range Slider relative to Stop -> Z -> Target */}
            <div className="mt-2 relative h-1.5 w-full rounded-xs bg-white/[0.07] overflow-hidden">
              {/* OB Zone Segment */}
              <div
                className={`absolute top-0 bottom-0 ${
                  isBull ? 'bg-emerald-500/45' : 'bg-rose-500/45'
                }`}
                style={{ left: `${zoneStartPct}%`, width: `${zoneWidthPct}%` }}
              />
              {/* Current LTP Marker */}
              <div
                className="absolute top-0 bottom-0 w-1 bg-white shadow-xs"
                style={{ left: `calc(${trackPct}% - 2px)` }}
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="rounded-xl border border-white/[0.09] bg-[#06090E] overflow-hidden">
      {/* Pipeline Interactive Header & Stage Selector */}
      <div className="border-b border-white/[0.08] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-[#090D14]">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-sm sm:text-base font-bold text-white tracking-tight">
              {STAGE_INFO[activeStage].title}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-400 max-w-3xl">
            {STAGE_INFO[activeStage].rule}
          </p>
        </div>

        {/* Interactive Stage Highlight Controls */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#05080C] border border-white/[0.08]">
          {(
            [
              { id: 'all', label: 'Full Flow' },
              { id: 'scan', label: '1. 204 Scan' },
              { id: 'top10', label: '2. Top 10' },
              { id: 'rules', label: '3. Cap & Risk' },
              { id: 'picks', label: '4. OB Picks' },
            ] as { id: PipelineStage; label: string }[]
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveStage(st.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                activeStage === st.id
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main 3-Zone Visual Pipeline Canvas */}
      <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-white/[0.07]">
        {/* ZONE A: Left Diverging Trajectory Fan + Top 10 Selection Brackets (4 cols) */}
        <div
          className={`xl:col-span-4 relative p-3.5 bg-gradient-to-b from-[#071011] via-[#06090E] to-[#11080B] transition-opacity ${
            activeStage !== 'all' && activeStage !== 'scan' && activeStage !== 'top10'
              ? 'opacity-55'
              : 'opacity-100'
          }`}
        >
          {/* Top Breadth Pulse Header */}
          <div className="flex items-center justify-between text-[11px] font-mono-num mb-2">
            <span className="text-slate-400">204 F&amp;O Trajectories (09:15 → Now)</span>
            <div className="flex items-center gap-2.5">
              <span className="text-emerald-400 font-semibold">▲ BULLISH</span>
              <span className="text-rose-400 font-semibold">▼ BEARISH</span>
            </div>
          </div>

          {/* Diverging SVG Canvas */}
          <div className="relative">
            <svg
              viewBox={`0 0 ${fanW} ${fanH}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Diverging intraday strength trajectories of NSE F&O stocks feeding into Top 10 bullish and bearish brackets"
            >
              <defs>
                <linearGradient id="bullGlow" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.15" />
                  <stop offset="100%" stopColor="#34D399" stopOpacity="0.95" />
                </linearGradient>
                <linearGradient id="bearGlow" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.15" />
                  <stop offset="100%" stopColor="#FB7185" stopOpacity="0.95" />
                </linearGradient>
              </defs>

              {/* Left vertical emerald/crimson strength axis */}
              <rect x="8" y="24" width="3" height={fanMidY - 26} fill="#10B981" rx="1.5" />
              <rect x="8" y={fanMidY + 2} width="3" height={fanMidY - 26} fill="#F43F5E" rx="1.5" />
              <rect x="5" y={fanMidY - 2} width="9" height="4" fill="#E2E8F0" rx="1" />

              {/* Left Margin Ticker Benchmarks (Top 7 Bullish / Top 7 Bearish) */}
              {bullTop10.slice(0, 7).map((s, idx) => {
                const y = 36 + idx * 32;
                const active = hoveredSymbol === s.symbol;
                return (
                  <g
                    key={`lbl-b-${s.symbol}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    onClick={() => onSelectStock(s)}
                  >
                    <rect
                      x="18"
                      y={y - 9}
                      width="70"
                      height="17"
                      rx="2"
                      fill={active ? 'rgba(16,185,129,0.28)' : 'rgba(16,185,129,0.08)'}
                      stroke={active ? '#34D399' : 'rgba(16,185,129,0.2)'}
                      strokeWidth="0.7"
                    />
                    <text
                      x="22"
                      y={y + 3}
                      fill={active ? '#FFFFFF' : '#A7F3D0'}
                      fontSize="8.5"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {s.symbol.slice(0, 8)}
                    </text>
                  </g>
                );
              })}

              {bearTop10.slice(0, 7).map((s, idx) => {
                const y = fanMidY + 34 + idx * 32;
                const active = hoveredSymbol === s.symbol;
                return (
                  <g
                    key={`lbl-s-${s.symbol}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    onClick={() => onSelectStock(s)}
                  >
                    <rect
                      x="18"
                      y={y - 9}
                      width="70"
                      height="17"
                      rx="2"
                      fill={active ? 'rgba(244,63,94,0.28)' : 'rgba(244,63,94,0.08)'}
                      stroke={active ? '#FB7185' : 'rgba(244,63,94,0.2)'}
                      strokeWidth="0.7"
                    />
                    <text
                      x="22"
                      y={y + 3}
                      fill={active ? '#FFFFFF' : '#FECDD3'}
                      fontSize="8.5"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {s.symbol.slice(0, 8)}
                    </text>
                  </g>
                );
              })}

              {/* Center Open Baseline (0.00x) */}
              <line
                x1={fanStartX}
                x2={fanW}
                y1={fanMidY}
                y2={fanMidY}
                stroke="rgba(226,232,240,0.35)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <circle cx={fanStartX} cy={fanMidY} r="3.5" fill="#F8FAFC" />

              {/* Subtle Horizontal Guide Lines */}
              {[1.0, 2.0, -1.0, -2.0].map((lvl) => (
                <line
                  key={lvl}
                  x1={fanStartX}
                  x2={fanSpineX}
                  y1={scoreToFanY(lvl)}
                  y2={scoreToFanY(lvl)}
                  stroke="rgba(255,255,255,0.05)"
                  strokeWidth="1"
                />
              ))}

              {/* All 44 Stock Trajectory Curves */}
              {stocks.map((s) => {
                const isBull = s.side === 'bullish';
                const isTop10 = s.rank <= 10;
                const isHovered = hoveredSymbol === s.symbol;
                const dimmed = hoveredSymbol !== null && !isHovered;
                return (
                  <path
                    key={`curve-${s.symbol}`}
                    d={buildCurvePath(s)}
                    fill="none"
                    stroke={
                      isHovered
                        ? isBull
                          ? '#6EE7B7'
                          : '#FDA4AF'
                        : isBull
                          ? 'url(#bullGlow)'
                          : 'url(#bearGlow)'
                    }
                    strokeWidth={isHovered ? 2.6 : isTop10 ? 1.25 : 0.65}
                    strokeOpacity={dimmed ? 0.14 : isHovered ? 1 : isTop10 ? 0.72 : 0.28}
                    className="cursor-pointer transition-opacity"
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    onClick={() => onSelectStock(s)}
                  />
                );
              })}

              {/* Vertical Ranked Distribution Spine (all 44 stocks ranked top to bottom) */}
              {[...bullishAll, ...[...bearishAll].reverse()].map((s, idx, arr) => {
                const y = 32 + (idx / Math.max(1, arr.length - 1)) * (fanH - 64);
                const barLen = Math.min(28, (s.strengthScore / 3.0) * 26);
                const isBull = s.side === 'bullish';
                const isHovered = hoveredSymbol === s.symbol;
                return (
                  <rect
                    key={`spine-${s.symbol}`}
                    x={fanSpineX + 2}
                    y={y - 1.5}
                    width={barLen}
                    height={isHovered ? 3.5 : 2}
                    fill={
                      s.ruleStatus === 'event_risk'
                        ? '#F59E0B'
                        : isBull
                          ? '#34D399'
                          : '#FB7185'
                    }
                    fillOpacity={isHovered ? 1 : s.rank <= 10 ? 0.85 : 0.35}
                  />
                );
              })}

              {/* TOP 10 BULLISH Selection Bracket Box */}
              <g>
                <rect
                  x={fanSpineX - 2}
                  y={24}
                  width={36}
                  height={112}
                  rx="3"
                  fill="rgba(16,185,129,0.09)"
                  stroke="#34D399"
                  strokeWidth={activeStage === 'top10' ? '1.8' : '1.2'}
                />
                <text
                  x={fanSpineX + 16}
                  y={17}
                  textAnchor="middle"
                  fill="#34D399"
                  fontSize="8.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  TOP 10
                </text>
              </g>

              {/* TOP 10 BEARISH Selection Bracket Box */}
              <g>
                <rect
                  x={fanSpineX - 2}
                  y={fanH - 136}
                  width={36}
                  height={112}
                  rx="3"
                  fill="rgba(244,63,94,0.09)"
                  stroke="#FB7185"
                  strokeWidth={activeStage === 'top10' ? '1.8' : '1.2'}
                />
                <text
                  x={fanSpineX + 16}
                  y={fanH - 12}
                  textAnchor="middle"
                  fill="#FB7185"
                  fontSize="8.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  TOP 10
                </text>
              </g>

              {/* Flowing Bezier Connectors from Top-10 Brackets to Funnel Stage 2 */}
              {bullTop10.slice(0, 6).map((s, idx) => {
                const y1 = 36 + idx * 17;
                const y2 = 44 + idx * 38;
                const isHovered = hoveredSymbol === s.symbol;
                return (
                  <path
                    key={`flow-b-${s.symbol}`}
                    d={`M ${fanSpineX + 34} ${y1} C ${fanSpineX + 62} ${y1}, ${fanW - 26} ${y2}, ${fanW} ${y2}`}
                    fill="none"
                    stroke={isHovered ? '#6EE7B7' : '#10B981'}
                    strokeWidth={isHovered ? 2 : 0.95}
                    strokeOpacity={isHovered ? 0.95 : 0.42}
                  />
                );
              })}

              {bearTop10.slice(0, 6).map((s, idx) => {
                const y1 = fanH - 124 + idx * 17;
                const y2 = fanMidY + 34 + idx * 38;
                const isHovered = hoveredSymbol === s.symbol;
                return (
                  <path
                    key={`flow-s-${s.symbol}`}
                    d={`M ${fanSpineX + 34} ${y1} C ${fanSpineX + 62} ${y1}, ${fanW - 26} ${y2}, ${fanW} ${y2}`}
                    fill="none"
                    stroke={isHovered ? '#FDA4AF' : '#F43F5E'}
                    strokeWidth={isHovered ? 2 : 0.95}
                    strokeOpacity={isHovered ? 0.95 : 0.42}
                  />
                );
              })}

              {/* Time Axis Labels */}
              <text x={fanStartX} y={fanH - 4} fill="#64748B" fontSize="9" fontFamily="JetBrains Mono, monospace">
                09:15
              </text>
              <text x={(fanStartX + fanSpineX) / 2 - 12} y={fanH - 4} fill="#64748B" fontSize="9" fontFamily="JetBrains Mono, monospace">
                11:15
              </text>
              <text x={fanSpineX - 18} y={fanH - 4} fill="#94A3B8" fontSize="9" fontFamily="JetBrains Mono, monospace">
                NOW
              </text>
            </svg>

            {/* Live Hover Inspection Readout Pill-Free Bar */}
            <div className="mt-2 min-h-[28px] px-2.5 py-1.5 rounded-md bg-[#0B1018] border border-white/[0.06] flex items-center justify-between text-[11px] font-mono-num">
              {hoveredStock ? (
                <>
                  <span className="text-white font-semibold">
                    {hoveredStock.symbol}{' '}
                    <span className="text-slate-400 font-normal">
                      · #{hoveredStock.rank} ({hoveredStock.sector})
                    </span>
                  </span>
                  <span
                    className={
                      hoveredStock.side === 'bullish' ? 'text-emerald-400' : 'text-rose-400'
                    }
                  >
                    Score {hoveredStock.strengthScore.toFixed(2)}x · OI +
                    {hoveredStock.oiChangePct.toFixed(1)}%
                  </span>
                </>
              ) : (
                <span className="text-slate-500 font-sans">
                  Hover any curve or card to trace its path through the Top-10 calculation funnel.
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ZONE B: Middle Multi-Stage Top-10 Filtering Matrix (4 cols) */}
        <div className="xl:col-span-4 p-3.5 bg-[#070B11] flex flex-col justify-between gap-3">
          {/* Column Step Headers */}
          <div className="grid grid-cols-3 gap-2 text-[10px] font-mono-num text-slate-400 border-b border-white/[0.07] pb-2">
            <div>
              <div className="text-slate-200 font-semibold">TOP 10 RANK</div>
              <div className="text-slate-500">Move ÷ 50D Avg</div>
            </div>
            <div>
              <div className="text-slate-200 font-semibold">2:1 &amp; OI GATE</div>
              <div className="text-slate-500">Build-Up Check</div>
            </div>
            <div>
              <div className="text-slate-200 font-semibold">CAP &amp; OB GATE</div>
              <div className="text-slate-500">Max 2/Sector</div>
            </div>
          </div>

          {/* UPPER HALF: BULLISH PIPELINE MATRIX */}
          <div className="grid grid-cols-3 gap-2 flex-1">
            {/* Col 1: Top 10 Bullish Compact Micro-List */}
            <div
              className={`space-y-1 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'top10' ? 'opacity-45' : 'opacity-100'
              }`}
            >
              {bullTop10.map((s) => {
                const active = hoveredSymbol === s.symbol;
                return (
                  <button
                    key={`t10-b-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`w-full text-left px-2 py-1 rounded-sm border transition-colors ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/20'
                        : 'border-emerald-500/20 bg-emerald-950/25 hover:border-emerald-400/55'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono-num">
                      <span className="font-semibold text-emerald-100 truncate">
                        {s.rank}. {s.symbol}
                      </span>
                      <span className="text-emerald-400 shrink-0 ml-1">
                        {s.strengthScore.toFixed(1)}x
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Col 2: OI Build-Up & One-Sided > 2:1 Filter (6 cards) */}
            <div
              className={`space-y-1.5 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'top10' ? 'opacity-45' : 'opacity-100'
              }`}
            >
              {bullStage2.map((s) => {
                const active = hoveredSymbol === s.symbol;
                return (
                  <button
                    key={`s2-b-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`w-full text-left p-1.5 rounded-sm border transition-colors ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/20'
                        : 'border-emerald-500/25 bg-[#0A1615] hover:border-emerald-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono-num">
                      <span className="font-semibold text-white truncate">{s.symbol}</span>
                      <span className="text-emerald-400 text-[9.5px]">
                        +{s.oiChangePct.toFixed(0)}% OI
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[9px] font-mono-num text-slate-400">
                      <span>{s.oneSidedRatio.toFixed(1)}:1 Dir</span>
                      <span className="text-emerald-300/80">{s.volumeRatio.toFixed(1)}x V</span>
                    </div>
                    {/* Mini Footprint Density Bar */}
                    <div className="mt-1 h-1 w-full bg-white/[0.06] rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-emerald-400/80"
                        style={{ width: `${Math.min(100, (s.oiChangePct / 24) * 100)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Col 3: Sector Cap & OB Qualification Gate (5 cards showing PASS vs CAPPED) */}
            <div
              className={`space-y-1.5 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'rules' ? 'opacity-45' : 'opacity-100'
              }`}
            >
              {bullStage3.map((s) => {
                const active = hoveredSymbol === s.symbol;
                const isCapped = s.ruleStatus === 'sector_cap';
                return (
                  <button
                    key={`s3-b-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`w-full text-left p-2 rounded-sm border transition-colors ${
                      isCapped
                        ? 'border-amber-500/35 bg-amber-950/20 opacity-80 hover:opacity-100'
                        : active
                          ? 'border-emerald-300 bg-emerald-500/25'
                          : 'border-emerald-500/40 bg-emerald-950/40 hover:border-emerald-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10.5px] font-mono-num">
                      <span className={`font-bold truncate ${isCapped ? 'text-amber-200 line-through' : 'text-white'}`}>
                        {s.symbol}
                      </span>
                      {isCapped && <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />}
                    </div>
                    <div
                      className={`mt-0.5 text-[9px] font-mono-num font-semibold ${
                        isCapped ? 'text-amber-400' : 'text-emerald-300'
                      }`}
                    >
                      {isCapped ? 'SECTOR CAP 2/2' : 'LONG BUILD-UP'}
                    </div>
                    {/* 5-segment conviction bar */}
                    <div className="mt-1.5 flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <span
                          key={n}
                          className={`h-1 flex-1 rounded-xs ${
                            n <= s.convictionScore
                              ? isCapped
                                ? 'bg-amber-400/70'
                                : 'bg-emerald-400'
                              : 'bg-white/[0.1]'
                          }`}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Luminous Center Split Divider between Bullish and Bearish Funnels */}
          <div className="relative py-1 flex items-center gap-2">
            <div className="h-px flex-1 bg-gradient-to-r from-emerald-500/30 via-slate-400/50 to-rose-500/30" />
            <span className="text-[9.5px] font-mono-num text-slate-400 tracking-wider">
              OPEN BASELINE · 0.00x
            </span>
            <div className="h-px flex-1 bg-gradient-to-r from-rose-500/30 via-slate-400/50 to-emerald-500/30" />
          </div>

          {/* LOWER HALF: BEARISH PIPELINE MATRIX */}
          <div className="grid grid-cols-3 gap-2 flex-1">
            {/* Col 1: Top 10 Bearish Compact Micro-List */}
            <div
              className={`space-y-1 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'top10' ? 'opacity-45' : 'opacity-100'
              }`}
            >
              {bearTop10.map((s) => {
                const active = hoveredSymbol === s.symbol;
                const isEvent = s.ruleStatus === 'event_risk';
                return (
                  <button
                    key={`t10-s-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`w-full text-left px-2 py-1 rounded-sm border transition-colors ${
                      active
                        ? 'border-rose-400 bg-rose-500/20'
                        : isEvent
                          ? 'border-amber-500/35 bg-amber-950/20'
                          : 'border-rose-500/20 bg-rose-950/25 hover:border-rose-400/55'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono-num">
                      <span className="font-semibold text-rose-100 truncate">
                        {s.rank}. {s.symbol}
                      </span>
                      <span className={`shrink-0 ml-1 ${isEvent ? 'text-amber-400' : 'text-rose-400'}`}>
                        {s.strengthScore.toFixed(1)}x
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Col 2: OI Build-Up & One-Sided Filter */}
            <div
              className={`space-y-1.5 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'top10' ? 'opacity-45' : 'opacity-100'
              }`}
            >
              {bearStage2.map((s) => {
                const active = hoveredSymbol === s.symbol;
                return (
                  <button
                    key={`s2-s-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`w-full text-left p-1.5 rounded-sm border transition-colors ${
                      active
                        ? 'border-rose-400 bg-rose-500/20'
                        : 'border-rose-500/25 bg-[#160A0F] hover:border-rose-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-mono-num">
                      <span className="font-semibold text-white truncate">{s.symbol}</span>
                      <span className="text-rose-400 text-[9.5px]">
                        +{s.oiChangePct.toFixed(0)}% OI
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[9px] font-mono-num text-slate-400">
                      <span>{s.oneSidedRatio.toFixed(1)}:1 Dir</span>
                      <span className="text-rose-300/80">{s.volumeRatio.toFixed(1)}x V</span>
                    </div>
                    <div className="mt-1 h-1 w-full bg-white/[0.06] rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-rose-400/80"
                        style={{ width: `${Math.min(100, (s.oiChangePct / 28) * 100)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Col 3: Sector Cap & Event Risk Gate */}
            <div
              className={`space-y-1.5 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'rules' ? 'opacity-45' : 'opacity-100'
              }`}
            >
              {bearStage3.map((s) => {
                const active = hoveredSymbol === s.symbol;
                const isEvent = s.ruleStatus === 'event_risk';
                const isCapped = s.ruleStatus === 'sector_cap';
                const filteredOut = isEvent || isCapped;
                return (
                  <button
                    key={`s3-s-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`w-full text-left p-2 rounded-sm border transition-colors ${
                      filteredOut
                        ? 'border-amber-500/35 bg-amber-950/20 opacity-85 hover:opacity-100'
                        : active
                          ? 'border-rose-300 bg-rose-500/25'
                          : 'border-rose-500/40 bg-rose-950/40 hover:border-rose-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10.5px] font-mono-num">
                      <span className={`font-bold truncate ${filteredOut ? 'text-amber-200 line-through' : 'text-white'}`}>
                        {s.symbol}
                      </span>
                      {isEvent && <ShieldAlert className="w-3 h-3 text-amber-400 shrink-0" />}
                      {isCapped && <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />}
                    </div>
                    <div
                      className={`mt-0.5 text-[9px] font-mono-num font-semibold ${
                        filteredOut ? 'text-amber-400' : 'text-rose-300'
                      }`}
                    >
                      {isEvent
                        ? 'EVENT RISK'
                        : isCapped
                          ? 'SECTOR CAP 2/2'
                          : 'SHORT BUILD-UP'}
                    </div>
                    <div className="mt-1.5 flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <span
                          key={n}
                          className={`h-1 flex-1 rounded-xs ${
                            n <= s.convictionScore
                              ? filteredOut
                                ? 'bg-amber-400/70'
                                : 'bg-rose-400'
                              : 'bg-white/[0.1]'
                          }`}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ZONE C: Right Official Pick Showcase Cards (3 Bullish + 3 Bearish) (4 cols) */}
        <div
          className={`xl:col-span-4 p-3.5 bg-[#080C12] flex flex-col justify-between gap-3 transition-opacity ${
            activeStage !== 'all' && activeStage !== 'picks' ? 'opacity-50' : 'opacity-100'
          }`}
        >
          {/* Bullish Top 3 Official Picks */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-mono-num">
              <span className="text-emerald-400 font-semibold">
                OFFICIAL BULLISH PICKS
              </span>
              <span className="text-slate-500">Click card for 5m OB chart</span>
            </div>
            {bullPicks.map(renderPickCard)}
          </div>

          {/* Subtle Divider */}
          <div className="h-px bg-white/[0.07]" />

          {/* Bearish Top 3 Official Picks */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-mono-num">
              <span className="text-rose-400 font-semibold">
                OFFICIAL BEARISH PICKS
              </span>
              <span className="text-slate-500">Z &amp; R1 structural levels</span>
            </div>
            {bearPicks.map(renderPickCard)}
          </div>
        </div>
      </div>
    </section>
  );
};
