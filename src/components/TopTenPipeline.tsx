import React, { useMemo, useState } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { StockSignal } from '../types/market';
import { formatINR } from '../data/fnoEngine';
import { StockIcon } from './StockIcon';

interface TopTenPipelineProps {
  stocks: StockSignal[];
  autoScan?: boolean;
  onSelectStock: (stock: StockSignal) => void;
}

type PipelineStage = 'all' | 'scan' | 'top10' | 'rules' | 'picks';

const STAGE_INFO: Record<PipelineStage, { title: string; rule: string }> = {
  all: {
    title: 'Live Top-10 Institutional Order Block Pipeline',
    rule: '204 NSE F&O stocks normalized from 09:15 open → Top 10 Bracket → 2:1 One-Sided & OI Build-Up → Sector Cap (2/2) & Event Risk Gate → Official OB Picks.',
  },
  scan: {
    title: 'Stage 1 · 204-Stock Intraday Normalization',
    rule: 'Move from session open divided by 50-day average daily move puts every F&O stock on a single institutional volatility scale.',
  },
  top10: {
    title: 'Stage 2 · Top-10 Bracket & Directional OI Filter',
    rule: 'Top 10 bullish (p99.8↓) and bearish (p0.2↑) trajectories with >2:1 one-sided ratio and rising Open Interest advance into the 4-stage funnel.',
  },
  rules: {
    title: 'Stage 3 · Sector Cap (2/2) & Event Risk Guard',
    rule: 'Limits concentration to 2 official picks per sector per side and flags abnormal >3.6× volatility drops as Event Risk with levels withheld.',
  },
  picks: {
    title: 'Stage 4 · Qualified 5m Order Block Picks (Z, S1, R1)',
    rule: 'Maps the last opposing 5-minute candle before Break of Structure (BOS) as Zone Z, with structural stop S1 (bull) or R1 (bear) and 2R/3R targets.',
  },
};

/** Circular concentric strength dial next to BULL / BEAR label */
const MomentumDial: React.FC<{ score: number; side: 'bullish' | 'bearish' }> = ({
  score,
  side,
}) => {
  const isBull = side === 'bullish';
  const pct = Math.min(1, score / 2.8);
  const r = 9.5;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - pct);
  const strokeColor = isBull ? '#34D399' : '#FB7185';

  return (
    <svg viewBox="0 0 26 26" className="w-6 h-6 shrink-0" aria-hidden="true">
      <circle
        cx="13"
        cy="13"
        r={r}
        fill="rgba(0,0,0,0.4)"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="2.2"
      />
      <circle
        cx="13"
        cy="13"
        r={r}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={dashOffset}
        transform="rotate(-90 13 13)"
      />
      <circle cx="13" cy="13" r="3.2" fill={strokeColor} fillOpacity="0.85" />
    </svg>
  );
};

/** High-precision embedded 5m OHLC candlestick + OB Zone + right-edge VAP mini chart */
const RealisticMiniOBChart: React.FC<{ stock: StockSignal }> = ({ stock }) => {
  const isBull = stock.side === 'bullish';
  const levels = stock.levels;
  const w = 236;
  const h = 84;
  const padL = 4;
  const padR = 34;
  const padT = 14;
  const padB = 6;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const slice = stock.candles.slice(-28);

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
    return { lo: min - span * 0.12, hi: max + span * 0.12 };
  }, [slice, levels]);

  const yOf = (p: number) =>
    padT + ((hi - p) / Math.max(0.01, hi - lo)) * plotH;
  const stepX = plotW / Math.max(1, slice.length);
  const candleW = Math.max(2.4, stepX * 0.56);

  // Subtle right-edge VAP profile bars
  const vapBins = useMemo(() => {
    const bins = 12;
    const arr = new Array(bins).fill(0);
    for (const c of slice) {
      const idx = Math.min(
        bins - 1,
        Math.max(0, Math.floor(((hi - c.close) / Math.max(0.01, hi - lo)) * bins))
      );
      arr[idx] += c.volume;
    }
    const maxV = Math.max(1, ...arr);
    return arr.map((v) => v / maxV);
  }, [slice, lo, hi]);

  const trendLine = slice
    .map((c, i) => `${(padL + i * stepX + stepX / 2).toFixed(1)},${yOf(c.close).toFixed(1)}`)
    .join(' ');

  return (
    <div className="relative rounded-md border border-white/[0.09] bg-[#04070B]/95 overflow-hidden">
      {/* Top Floating Telemetry Bar inside Chart */}
      <div className="flex items-center justify-between px-2 py-0.5 border-b border-white/[0.06] bg-black/40 text-[8.5px] font-mono-num">
        <span
          className={`font-bold tracking-wider ${
            isBull ? 'text-emerald-300' : 'text-rose-300'
          }`}
        >
          {stock.buildupType}
        </span>
        <span className="text-slate-300">
          OI <span className={isBull ? 'text-emerald-400' : 'text-rose-400'}>+{stock.oiChangePct.toFixed(1)}%</span> · Δ {stock.strengthScore.toFixed(2)}x
        </span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-[84px] block"
        aria-hidden="true"
      >
        {/* Subtle horizontal & vertical micro-grid */}
        {[0.25, 0.5, 0.75].map((r) => (
          <line
            key={`hg-${r}`}
            x1={padL}
            x2={w - padR}
            y1={padT + plotH * r}
            y2={padT + plotH * r}
            stroke="rgba(255,255,255,0.045)"
            strokeWidth="0.7"
          />
        ))}
        {[0.25, 0.5, 0.75].map((r) => (
          <line
            key={`vg-${r}`}
            x1={padL + plotW * r}
            x2={padL + plotW * r}
            y1={padT}
            y2={padT + plotH}
            stroke="rgba(255,255,255,0.035)"
            strokeWidth="0.7"
          />
        ))}

        {/* Right-edge Mini Volume Profile Histogram */}
        {vapBins.map((ratio, idx) => {
          const binH = plotH / vapBins.length;
          const barW = Math.max(2, ratio * 22);
          return (
            <rect
              key={`vap-${idx}`}
              x={w - padR + 2}
              y={padT + idx * binH + 0.5}
              width={barW}
              height={Math.max(1.5, binH - 1.2)}
              fill={isBull ? 'rgba(52,211,153,0.3)' : 'rgba(251,113,133,0.3)'}
            />
          );
        })}

        {/* Order Block Zone (Z), Invalidation (S1/R1), Target (R1/S1) */}
        {levels && (
          <g>
            {/* Shaded Z Zone */}
            <rect
              x={padL}
              y={yOf(levels.zHigh)}
              width={plotW}
              height={Math.max(4, yOf(levels.zLow) - yOf(levels.zHigh))}
              fill={isBull ? 'rgba(16,185,129,0.22)' : 'rgba(244,63,94,0.22)'}
              stroke={isBull ? 'rgba(52,211,153,0.65)' : 'rgba(251,113,133,0.65)'}
              strokeWidth="0.8"
            />
            <text
              x={w - padR + 4}
              y={yOf(levels.zMid) + 2.5}
              fill={isBull ? '#6EE7B7' : '#FDA4AF'}
              fontSize="7.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              OB Z
            </text>

            {/* Invalidation S1 / R1 dashed amber line */}
            <line
              x1={padL}
              x2={w - padR}
              y1={yOf(levels.invalidation)}
              y2={yOf(levels.invalidation)}
              stroke="#F59E0B"
              strokeDasharray="3 2"
              strokeWidth="1"
            />
            <text
              x={w - padR + 4}
              y={yOf(levels.invalidation) + 2.5}
              fill="#FBBF24"
              fontSize="7.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {levels.invalidationLabel}
            </text>

            {/* Target T1 dashed cyan/slate line */}
            {yOf(levels.t1) >= padT - 2 && yOf(levels.t1) <= padT + plotH + 2 && (
              <g>
                <line
                  x1={padL}
                  x2={w - padR}
                  y1={yOf(levels.t1)}
                  y2={yOf(levels.t1)}
                  stroke="rgba(148,163,184,0.5)"
                  strokeDasharray="2 2"
                  strokeWidth="0.8"
                />
                <text
                  x={w - padR + 4}
                  y={yOf(levels.t1) + 2.5}
                  fill="#94A3B8"
                  fontSize="7"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {isBull ? 'R1' : 'S1'}
                </text>
              </g>
            )}
          </g>
        )}

        {/* Luminous Close Curve Backdrop */}
        <polyline
          fill="none"
          stroke={isBull ? '#34D399' : '#FB7185'}
          strokeWidth="1.1"
          strokeOpacity="0.45"
          points={trendLine}
        />

        {/* Real 5m OHLC Candlesticks */}
        {slice.map((c, i) => {
          const cx = padL + i * stepX + stepX / 2;
          const up = c.close >= c.open;
          const color = up ? '#10B981' : '#F43F5E';
          const yTop = yOf(Math.max(c.open, c.close));
          const yBot = yOf(Math.min(c.open, c.close));
          return (
            <g key={i}>
              <line
                x1={cx}
                x2={cx}
                y1={yOf(c.high)}
                y2={yOf(c.low)}
                stroke={color}
                strokeWidth="0.9"
              />
              <rect
                x={cx - candleW / 2}
                y={yTop}
                width={candleW}
                height={Math.max(1.4, yBot - yTop)}
                fill={color}
              />
            </g>
          );
        })}

        {/* Current LTP Marker Dot */}
        <circle
          cx={padL + (slice.length - 1) * stepX + stepX / 2}
          cy={yOf(stock.ltp)}
          r="2.4"
          fill="#FFFFFF"
        />
      </svg>
    </div>
  );
};

export const TopTenPipeline: React.FC<TopTenPipelineProps> = ({
  stocks,
  autoScan = true,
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

  // 4 progressive narrowing stages per side (matching the 4 funnel columns in the video)
  const bullCol1 = bullishAll.slice(0, 8);
  const bullCol2 = bullishAll.slice(0, 6);
  const bullCol3 = bullishAll.slice(0, 5);
  const bullPicks = useMemo(
    () => bullishAll.filter((s) => s.ruleStatus === 'pick').slice(0, 3),
    [bullishAll]
  );

  const bearCol1 = bearishAll.slice(0, 8);
  const bearCol2 = bearishAll.slice(0, 6);
  const bearCol3 = bearishAll.slice(0, 5);
  const bearPicks = useMemo(
    () => bearishAll.filter((s) => s.ruleStatus === 'pick').slice(0, 3),
    [bearishAll]
  );

  const hoveredStock = useMemo(
    () => stocks.find((s) => s.symbol === hoveredSymbol) ?? null,
    [stocks, hoveredSymbol]
  );

  // Trajectory Fan SVG Coordinate Space
  const fanW = 500;
  const fanH = 660;
  const fanMidY = fanH / 2;
  const fanStartX = 110;
  const fanSpineX = 398;
  const fanMaxScore = 3.2;

  const scoreToFanY = (signedScore: number) => {
    const clamped = Math.max(-fanMaxScore, Math.min(fanMaxScore, signedScore));
    return fanMidY - (clamped / fanMaxScore) * (fanH * 0.435);
  };

  // Smooth trajectory Bezier curve for any stock
  const buildCurvePath = (pts: number[], ySpreadBias = 0) => {
    const coords = pts.map((val, idx) => {
      const t = idx / Math.max(1, pts.length - 1);
      const x = fanStartX + t * (fanSpineX - fanStartX);
      const y = scoreToFanY(val + ySpreadBias * t);
      return { x, y };
    });

    if (coords.length < 2) return '';
    let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const curr = coords[i];
      const cx = ((prev.x + curr.x) / 2).toFixed(1);
      const cy = ((prev.y + curr.y) / 2).toFixed(1);
      d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)}, ${cx} ${cy}`;
    }
    const last = coords[coords.length - 1];
    d += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    return d;
  };

  // Subtle background universe harmonic filaments so the fan reflects all 204 F&O stocks
  const backgroundFilaments = useMemo(() => {
    return stocks.slice(0, 28).map((s, idx) => {
      const sign = s.side === 'bullish' ? 1 : -1;
      const scale = 0.42 + ((idx % 5) * 0.11);
      const pts = s.trajectory.map((v, i) => v * scale + sign * Math.sin(i * 0.5 + idx) * 0.08);
      return {
        key: `bg-${s.symbol}`,
        d: buildCurvePath(pts),
        isBull: s.side === 'bullish',
      };
    });
  }, [stocks]);

  // Top-left mini impulse histogram data (28 bars across top)
  const impulseBars = useMemo(() => {
    return [
      -0.35, -0.5, -0.22, -0.45, -0.62, -0.38, -0.25, -0.18, -0.42, -0.28, -0.14,
      0.22, 0.48, 0.85, 0.62, 0.94, 0.78, 0.55, 0.68, 0.44, 0.32, 0.52, 0.28, 0.36, 0.19,
    ];
  }, []);

  const renderOfficialPickCard = (stock: StockSignal) => {
    const isBull = stock.side === 'bullish';
    const levels = stock.levels;
    const isHighlighted = hoveredSymbol === stock.symbol;

    // Price position along [Invalidation -> Target1]
    let trackPct = 52;
    let zoneStartPct = 18;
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
      zoneStartPct = Math.max(4, Math.min(82, zStart * 100));
      zoneWidthPct = Math.max(10, Math.min(44, (zEnd - zStart) * 100));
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
        className={`relative rounded-lg border p-2.5 transition-all cursor-pointer overflow-hidden focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 ${
          isBull
            ? isHighlighted
              ? 'border-emerald-300/90 shadow-[0_0_24px_rgba(16,185,129,0.22)]'
              : 'border-emerald-400/45 hover:border-emerald-300/80 shadow-[0_0_16px_rgba(16,185,129,0.1)]'
            : isHighlighted
              ? 'border-rose-300/90 shadow-[0_0_24px_rgba(244,63,94,0.22)]'
              : 'border-rose-400/45 hover:border-rose-300/80 shadow-[0_0_16px_rgba(244,63,94,0.1)]'
        }`}
        style={{
          background: isBull
            ? 'radial-gradient(circle at 18% 35%, rgba(16,185,129,0.32) 0%, rgba(7,26,22,0.88) 48%, rgba(5,10,14,0.98) 100%)'
            : 'radial-gradient(circle at 18% 35%, rgba(244,63,94,0.32) 0%, rgba(30,10,16,0.88) 48%, rgba(10,6,9,0.98) 100%)',
        }}
      >
        {/* Top Main Split: Left Identity + Dial | Right Live Mini 5m OB Chart */}
        <div className="grid grid-cols-12 gap-2.5 items-center">
          {/* Left Identity */}
          <div className="col-span-5 min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <StockIcon symbol={stock.symbol} size="sm" />
              <span className="font-display text-sm font-extrabold tracking-tight text-white truncate">
                {stock.symbol}
              </span>
            </div>

            {/* BULL / BEAR Plate + Concentric Strength Ring Dial */}
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 text-[11px] font-extrabold tracking-wider rounded-[3px] font-mono-num ${
                  isBull
                    ? 'bg-emerald-400 text-[#03120D]'
                    : 'bg-rose-500 text-white'
                }`}
              >
                {isBull ? 'BULL' : 'BEAR'}
              </span>
              <MomentumDial score={stock.strengthScore} side={stock.side} />
            </div>

            {/* Price & % Change */}
            <div className="font-mono-num">
              <div className="text-[13px] font-bold text-white leading-tight">
                ₹{formatINR(stock.ltp, stock.ltp >= 1000 ? 1 : 2)}
              </div>
              <div className="flex items-center gap-1.5 text-[10.5px] mt-0.5">
                <span className={isBull ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                  {stock.changePct >= 0 ? '+' : ''}
                  {stock.changePct.toFixed(2)}%
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-300">p{stock.percentile.toFixed(1)}</span>
              </div>
            </div>
          </div>

          {/* Right Mini 5m Candlestick & OB Zone Chart */}
          <div className="col-span-7">
            <RealisticMiniOBChart stock={stock} />
          </div>
        </div>

        {/* Bottom Telemetry Strip: S1 · ZONE · R1 · R2 · RISK / R:R */}
        {levels && (
          <div className="mt-2 pt-1.5 border-t border-white/[0.1]">
            <div className="grid grid-cols-12 gap-1 font-mono-num text-[9.5px] items-end">
              <div className="col-span-2">
                <div className="text-[8.5px] text-amber-400 font-semibold">
                  {isBull ? 'S1' : 'R1'}
                </div>
                <div className="text-amber-200 font-bold truncate">
                  {formatINR(levels.invalidation, 0)}
                </div>
              </div>
              <div className="col-span-4">
                <div className="text-[8.5px] text-slate-400">ZONE (Z)</div>
                <div
                  className={`font-bold truncate ${
                    isBull ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {formatINR(levels.zLow, 0)}–{formatINR(levels.zHigh, 0)}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-[8.5px] text-slate-400">
                  {isBull ? 'R1' : 'S1'}
                </div>
                <div className="text-slate-100 font-semibold truncate">
                  {formatINR(levels.t1, 0)}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-[8.5px] text-slate-400">
                  {isBull ? 'R2' : 'S2'}
                </div>
                <div className="text-slate-200 truncate">
                  {formatINR(levels.t2, 0)}
                </div>
              </div>
              <div className="col-span-2 text-right">
                <div className="text-[8.5px] text-slate-400">RISK</div>
                <div className="text-slate-100 font-semibold">
                  {levels.riskPct.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* Glowing Price Position Slider Bar */}
            <div className="mt-1.5 relative h-1 w-full rounded-full bg-white/[0.1] overflow-hidden">
              <div
                className={`absolute top-0 bottom-0 ${
                  isBull ? 'bg-emerald-400/70' : 'bg-rose-400/70'
                }`}
                style={{ left: `${zoneStartPct}%`, width: `${zoneWidthPct}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-1.5 rounded-full bg-white shadow-[0_0_6px_#fff]"
                style={{ left: `calc(${trackPct}% - 3px)` }}
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="rounded-xl border border-white/[0.1] bg-[#03060A] overflow-hidden shadow-2xl">
      {/* Compact Interactive Stage Header */}
      <div className="border-b border-white/[0.08] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#070B12]">
        <div className="min-w-0">
          <h2 className="font-display text-sm sm:text-base font-bold text-white tracking-tight">
            {STAGE_INFO[activeStage].title}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400 max-w-3xl">
            {STAGE_INFO[activeStage].rule}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#03060A] border border-white/[0.08]">
          {(
            [
              { id: 'all', label: 'Full Pipeline' },
              { id: 'scan', label: '1. 204 Scan' },
              { id: 'top10', label: '2. Top 10' },
              { id: 'rules', label: '3. Filter Gates' },
              { id: 'picks', label: '4. Official Picks' },
            ] as { id: PipelineStage; label: string }[]
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveStage(st.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                activeStage === st.id
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Seamless Edge-to-Edge Live Pipeline Canvas */}
      <div className="relative grid grid-cols-1 xl:grid-cols-12 bg-[radial-gradient(ellipse_at_25%_18%,rgba(16,185,129,0.08),transparent_50%),radial-gradient(ellipse_at_25%_82%,rgba(244,63,94,0.08),transparent_50%),linear-gradient(180deg,#03060A_0%,#05090F_100%)]">
        {/* ZONE 1 (4.5 cols -> xl:col-span-4): 204-Stock Animated Trajectory Fan + Arched Ranked Spine */}
        <div
          className={`xl:col-span-4 relative p-3 flex flex-col justify-between transition-opacity ${
            activeStage !== 'all' && activeStage !== 'scan' && activeStage !== 'top10'
              ? 'opacity-45'
              : 'opacity-100'
          }`}
        >
          {/* Top Breadth Impulse Sparkline Bar (matching top-left of recording) */}
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/[0.05]">
            <div className="flex items-center gap-[2px] h-5 flex-1 max-w-[240px]">
              {impulseBars.map((val, idx) => {
                const pos = val >= 0;
                const pct = Math.min(100, Math.abs(val) * 100);
                return (
                  <div key={idx} className="flex-1 h-full flex flex-col justify-center">
                    <div
                      className={`w-full rounded-[1px] ${
                        pos ? 'bg-emerald-400/80' : 'bg-rose-400/80'
                      }`}
                      style={{
                        height: `${Math.max(15, pct * 0.6)}%`,
                        transform: pos ? 'translateY(-20%)' : 'translateY(20%)',
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono-num shrink-0">
              <span className="text-emerald-400 font-bold">▲ BULLISH</span>
              <span className="text-rose-400 font-bold">▼ BEARISH</span>
            </div>
          </div>

          {/* Full-Height Live Diverging Trajectory SVG */}
          <svg
            viewBox={`0 0 ${fanW} ${fanH}`}
            className="w-full h-auto block select-none my-auto"
            role="img"
            aria-label="Live diverging 204-stock F&O trajectories flowing into Top 10 bullish and bearish selection brackets"
          >
            <defs>
              <linearGradient id="obBullStrand" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.18" />
                <stop offset="65%" stopColor="#10B981" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#6EE7B7" stopOpacity="0.98" />
              </linearGradient>
              <linearGradient id="obBearStrand" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.18" />
                <stop offset="65%" stopColor="#F43F5E" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#FDA4AF" stopOpacity="0.98" />
              </linearGradient>
              <linearGradient id="obBlueShelf" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0" />
                <stop offset="35%" stopColor="#38BDF8" stopOpacity="0.42" />
                <stop offset="85%" stopColor="#38BDF8" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Subtle Background Liquidity Shelf Beams (cyan-blue horizontal markers like recording) */}
            <rect x="44" y={scoreToFanY(1.9)} width="356" height="2.2" fill="url(#obBlueShelf)" />
            <rect x="44" y={scoreToFanY(0.85)} width="356" height="2.6" fill="url(#obBlueShelf)" />
            <rect x="44" y={scoreToFanY(-1.1)} width="356" height="1.8" fill="url(#obBlueShelf)" />

            {/* Far-Left Vertical Bull/Bear Axis Bar */}
            <rect x="6" y="20" width="2.8" height={fanMidY - 24} fill="#10B981" rx="1.4" />
            <rect x="6" y={fanMidY + 4} width="2.8" height={fanMidY - 24} fill="#F43F5E" rx="1.4" />
            <rect x="3" y={fanMidY - 2} width="9" height="4" fill="#F8FAFC" rx="1" />

            {/* Left Column: 8 Top Bullish & 8 Top Bearish Live Ticker Tags */}
            {bullCol1.map((s, idx) => {
              const y = 34 + idx * 34;
              const active = hoveredSymbol === s.symbol;
              return (
                <g
                  key={`lt-b-${s.symbol}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredSymbol(s.symbol)}
                  onMouseLeave={() => setHoveredSymbol(null)}
                  onClick={() => onSelectStock(s)}
                >
                  <rect
                    x="16"
                    y={y - 9}
                    width="86"
                    height="17"
                    rx="2"
                    fill={active ? 'rgba(16,185,129,0.32)' : 'rgba(16,185,129,0.09)'}
                    stroke={active ? '#6EE7B7' : 'rgba(16,185,129,0.22)'}
                    strokeWidth="0.7"
                  />
                  <text
                    x="20"
                    y={y + 3}
                    fill={active ? '#FFFFFF' : '#A7F3D0'}
                    fontSize="8"
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {s.symbol.slice(0, 7)}
                  </text>
                  <text
                    x="99"
                    y={y + 3}
                    textAnchor="end"
                    fill="#34D399"
                    fontSize="7.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    +{s.changePct.toFixed(1)}%
                  </text>
                </g>
              );
            })}

            {bearCol1.map((s, idx) => {
              const y = fanMidY + 34 + idx * 34;
              const active = hoveredSymbol === s.symbol;
              return (
                <g
                  key={`lt-s-${s.symbol}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredSymbol(s.symbol)}
                  onMouseLeave={() => setHoveredSymbol(null)}
                  onClick={() => onSelectStock(s)}
                >
                  <rect
                    x="16"
                    y={y - 9}
                    width="86"
                    height="17"
                    rx="2"
                    fill={active ? 'rgba(244,63,94,0.32)' : 'rgba(244,63,94,0.09)'}
                    stroke={active ? '#FDA4AF' : 'rgba(244,63,94,0.22)'}
                    strokeWidth="0.7"
                  />
                  <text
                    x="20"
                    y={y + 3}
                    fill={active ? '#FFFFFF' : '#FECDD3'}
                    fontSize="8"
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {s.symbol.slice(0, 7)}
                  </text>
                  <text
                    x="99"
                    y={y + 3}
                    textAnchor="end"
                    fill="#FB7185"
                    fontSize="7.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {s.changePct.toFixed(1)}%
                  </text>
                </g>
              );
            })}

            {/* Background Harmonic Universe Filaments (204-stock visual density) */}
            {backgroundFilaments.map((f) => (
              <path
                key={f.key}
                d={f.d}
                fill="none"
                stroke={f.isBull ? '#10B981' : '#F43F5E'}
                strokeWidth="0.55"
                strokeOpacity="0.16"
              />
            ))}

            {/* 44 Live Interactive F&O Stock Trajectory Curves */}
            {stocks.map((s) => {
              const isBull = s.side === 'bullish';
              const isTop10 = s.rank <= 10;
              const isHovered = hoveredSymbol === s.symbol;
              const dimmed = hoveredSymbol !== null && !isHovered;
              const d = buildCurvePath(s.trajectory);
              return (
                <g key={`strand-${s.symbol}`}>
                  <path
                    d={d}
                    fill="none"
                    stroke={
                      isHovered
                        ? isBull
                          ? '#A7F3D0'
                          : '#FECDD3'
                        : isBull
                          ? 'url(#obBullStrand)'
                          : 'url(#obBearStrand)'
                    }
                    strokeWidth={isHovered ? 2.6 : isTop10 ? 1.3 : 0.7}
                    strokeOpacity={dimmed ? 0.12 : isHovered ? 1 : isTop10 ? 0.8 : 0.3}
                    className="cursor-pointer transition-opacity"
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    onClick={() => onSelectStock(s)}
                  />
                  {/* Live Animated Data Pulse traveling along top 4 curves per side */}
                  {autoScan && s.rank <= 4 && !dimmed && (
                    <path
                      d={d}
                      fill="none"
                      stroke={isBull ? '#A7F3D0' : '#FECDD3'}
                      strokeWidth="1.5"
                      strokeOpacity="0.85"
                      className="animate-ob-flow-slow pointer-events-none"
                    />
                  )}
                </g>
              );
            })}

            {/* Center Open Baseline + Sweeping Luminous Divider Conduit into Funnel Seam */}
            <path
              d={`M ${fanStartX} ${fanMidY} L ${fanSpineX + 36} ${fanMidY} C ${fanSpineX + 62} ${fanMidY}, ${fanW - 30} ${fanMidY}, ${fanW} ${fanMidY}`}
              fill="none"
              stroke="rgba(226,232,240,0.48)"
              strokeWidth="1.25"
            />
            {autoScan && (
              <path
                d={`M ${fanStartX} ${fanMidY} L ${fanW} ${fanMidY}`}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="1.5"
                strokeOpacity="0.7"
                className="animate-ob-flow pointer-events-none"
              />
            )}
            <circle cx={fanStartX} cy={fanMidY} r="4" fill="#FFFFFF" />
            <circle cx={fanStartX} cy={fanMidY} r="8" fill="#FFFFFF" fillOpacity="0.16" />

            {/* Concave Arched Ranked Distribution Spine (all 204 stocks represented as tapered horizontal bars) */}
            <rect
              x={fanSpineX - 1}
              y="22"
              width="34"
              height={fanH - 44}
              fill="rgba(2,5,9,0.75)"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="0.8"
            />
            {Array.from({ length: 82 }, (_, i) => {
              const t = i / 81;
              const y = 26 + t * (fanH - 52);
              const distFromCenter = Math.abs(t - 0.5) * 2; // 1 at top/bottom, 0 at middle
              const isUpper = t < 0.5;
              const barW = 4 + Math.pow(distFromCenter, 1.45) * 27;
              return (
                <rect
                  key={`arch-${i}`}
                  x={fanSpineX + 1}
                  y={y}
                  width={barW}
                  height="2.1"
                  fill={isUpper ? '#34D399' : '#FB7185'}
                  fillOpacity={0.22 + distFromCenter * 0.65}
                />
              );
            })}

            {/* Glowing TOP 10 BULLISH Bracket Box */}
            <rect
              x={fanSpineX - 3}
              y="20"
              width="38"
              height="108"
              rx="2.5"
              fill="rgba(16,185,129,0.12)"
              stroke="#34D399"
              strokeWidth={activeStage === 'top10' ? '2' : '1.3'}
            />
            <text
              x={fanSpineX + 16}
              y="14"
              textAnchor="middle"
              fill="#6EE7B7"
              fontSize="8.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              TOP 10
            </text>

            {/* Glowing TOP 10 BEARISH Bracket Box */}
            <rect
              x={fanSpineX - 3}
              y={fanH - 128}
              width="38"
              height="108"
              rx="2.5"
              fill="rgba(244,63,94,0.12)"
              stroke="#FB7185"
              strokeWidth={activeStage === 'top10' ? '2' : '1.3'}
            />
            <text
              x={fanSpineX + 16}
              y={fanH - 8}
              textAnchor="middle"
              fill="#FDA4AF"
              fontSize="8.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              TOP 10
            </text>

            {/* Luminous Bezier Routing Cables from Top-10 Brackets into Funnel Col 1 */}
            {bullCol1.map((s, idx) => {
              const y1 = 28 + idx * 12.5;
              const y2 = 28 + idx * 36;
              const active = hoveredSymbol === s.symbol;
              const pathD = `M ${fanSpineX + 35} ${y1} C ${fanSpineX + 64} ${y1}, ${fanW - 30} ${y2}, ${fanW} ${y2}`;
              return (
                <g key={`cable-b-${s.symbol}`}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={active ? '#A7F3D0' : '#10B981'}
                    strokeWidth={active ? 2 : 0.95}
                    strokeOpacity={active ? 1 : 0.45}
                  />
                  {autoScan && idx < 4 && (
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#A7F3D0"
                      strokeWidth="1.3"
                      strokeOpacity="0.8"
                      className="animate-ob-flow pointer-events-none"
                    />
                  )}
                </g>
              );
            })}

            {bearCol1.map((s, idx) => {
              const y1 = fanH - 118 + idx * 12.5;
              const y2 = fanMidY + 26 + idx * 36;
              const active = hoveredSymbol === s.symbol;
              const pathD = `M ${fanSpineX + 35} ${y1} C ${fanSpineX + 64} ${y1}, ${fanW - 30} ${y2}, ${fanW} ${y2}`;
              return (
                <g key={`cable-s-${s.symbol}`}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={active ? '#FECDD3' : '#F43F5E'}
                    strokeWidth={active ? 2 : 0.95}
                    strokeOpacity={active ? 1 : 0.45}
                  />
                  {autoScan && idx < 4 && (
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#FECDD3"
                      strokeWidth="1.3"
                      strokeOpacity="0.8"
                      className="animate-ob-flow pointer-events-none"
                    />
                  )}
                </g>
              );
            })}

            {/* Time Axis Footer */}
            <text x={fanStartX} y={fanH - 4} fill="#64748B" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
              09:15
            </text>
            <text x="200" y={fanH - 4} fill="#64748B" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
              10:30
            </text>
            <text x="290" y={fanH - 4} fill="#64748B" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
              12:00
            </text>
            <text x={fanSpineX - 18} y={fanH - 4} fill="#94A3B8" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
              NOW
            </text>
          </svg>

          {/* Bottom Interactive Hover Readout Strip */}
          <div className="mt-1.5 min-h-[26px] px-2.5 py-1 rounded-md bg-[#080C14]/90 border border-white/[0.06] flex items-center justify-between text-[11px] font-mono-num">
            {hoveredStock ? (
              <>
                <span className="text-white font-semibold truncate">
                  {hoveredStock.symbol}{' '}
                  <span className="text-slate-400 font-normal">
                    #{hoveredStock.rank} · {hoveredStock.sector}
                  </span>
                </span>
                <span
                  className={
                    hoveredStock.side === 'bullish' ? 'text-emerald-400' : 'text-rose-400'
                  }
                >
                  {hoveredStock.strengthScore.toFixed(2)}x · OI +{hoveredStock.oiChangePct.toFixed(1)}%
                </span>
              </>
            ) : (
              <span className="text-slate-500 font-sans text-[11px]">
                Hover any strand or card to trace live calculation; click to open full 5m chart.
              </span>
            )}
          </div>
        </div>

        {/* ZONE 2 (4 cols): 4-Column Progressive Narrowing Funnel Matrix with Live Rates & Previous Close */}
        <div className="xl:col-span-4 p-2.5 flex flex-col justify-between gap-2 border-y xl:border-y-0 xl:border-x border-white/[0.06]">
          {/* 4-Stage Column Micro-Labels */}
          <div className="grid grid-cols-4 gap-1.5 text-[9.5px] font-mono-num text-slate-400 px-0.5">
            <div className="truncate">
              <span className="text-slate-200 font-semibold">1. TOP 10</span>
            </div>
            <div className="truncate">
              <span className="text-slate-200 font-semibold">2. 2:1 + OI</span>
            </div>
            <div className="truncate">
              <span className="text-slate-200 font-semibold">3. CAP GATE</span>
            </div>
            <div className="truncate">
              <span className="text-emerald-300 font-semibold">4. OB LEVELS</span>
            </div>
          </div>

          {/* UPPER HALF: 4-COLUMN BULLISH FUNNEL */}
          <div className="grid grid-cols-4 gap-1.5 flex-1 items-stretch">
            {/* Col 1: Top 8 Ranked — Live LTP vs Prev Close */}
            <div
              className={`flex flex-col gap-1 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'top10' ? 'opacity-40' : 'opacity-100'
              }`}
            >
              {bullCol1.map((s) => {
                const active = hoveredSymbol === s.symbol;
                return (
                  <button
                    key={`b1-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`w-full flex-1 text-left px-1.5 py-1 rounded-[3px] border transition-colors flex flex-col justify-center ${
                      active
                        ? 'border-emerald-300 bg-emerald-500/25'
                        : 'border-emerald-500/25 bg-[#071412]/90 hover:border-emerald-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[9px] font-mono-num leading-tight">
                      <span className="font-bold text-emerald-50 truncate">{s.symbol}</span>
                      <span className="text-emerald-400 font-semibold ml-0.5">{s.strengthScore.toFixed(1)}x</span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[8.5px] font-mono-num leading-tight">
                      <span className="text-white font-medium">₹{formatINR(s.ltp, 0)}</span>
                      <span className="text-slate-400">P {formatINR(s.prevClose, 0)}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Col 2: 2:1 One-Sided & OI Build-Up — Open -> LTP & Move */}
            <div
              className={`flex flex-col gap-1 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'top10' ? 'opacity-40' : 'opacity-100'
              }`}
            >
              {bullCol2.map((s) => {
                const active = hoveredSymbol === s.symbol;
                return (
                  <button
                    key={`b2-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`w-full flex-1 text-left p-1.5 rounded-[3px] border transition-colors flex flex-col justify-between ${
                      active
                        ? 'border-emerald-300 bg-emerald-500/25'
                        : 'border-emerald-500/30 bg-[#081715]/90 hover:border-emerald-400/65'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[9px] font-mono-num leading-tight">
                      <span className="font-bold text-white truncate">{s.symbol}</span>
                      <span className="text-emerald-400 text-[8.5px] font-semibold">+{s.changePct.toFixed(1)}%</span>
                    </div>
                    <div className="mt-1 space-y-0.5 text-[8px] font-mono-num leading-tight">
                      <div className="flex justify-between text-slate-300">
                        <span className="text-slate-500">LTP</span>
                        <span className="font-semibold text-white">₹{formatINR(s.ltp, 0)}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span className="text-slate-500">Open</span>
                        <span>₹{formatINR(s.open, 0)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-300/90">
                        <span>OI +{s.oiChangePct.toFixed(0)}%</span>
                        <span>{s.oneSidedRatio.toFixed(1)}:1</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Col 3: Sector Cap & Build-Up Gate — Actual Rate, Prev Close & Sector */}
            <div
              className={`flex flex-col gap-1.5 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'rules' ? 'opacity-40' : 'opacity-100'
              }`}
            >
              {bullCol3.map((s) => {
                const active = hoveredSymbol === s.symbol;
                const isCapped = s.ruleStatus === 'sector_cap';
                return (
                  <button
                    key={`b3-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`w-full flex-1 text-left p-1.5 rounded-[3px] border transition-colors flex flex-col justify-between ${
                      isCapped
                        ? 'border-amber-500/40 bg-amber-950/25 opacity-80 hover:opacity-100'
                        : active
                          ? 'border-emerald-300 bg-emerald-500/25'
                          : 'border-emerald-500/35 bg-[#091B18]/90 hover:border-emerald-400'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-0.5 text-[9.5px] font-mono-num">
                        <span className={`font-bold truncate ${isCapped ? 'text-amber-200 line-through' : 'text-white'}`}>
                          {s.symbol}
                        </span>
                        {isCapped && <AlertTriangle className="w-2.5 h-2.5 text-amber-400 shrink-0" />}
                      </div>
                      <div
                        className={`text-[7.5px] font-mono-num font-bold tracking-tight mt-0.5 ${
                          isCapped ? 'text-amber-400' : 'text-emerald-300'
                        }`}
                      >
                        {isCapped ? 'CAP 2/2' : 'LONG BUILD-UP'}
                      </div>
                    </div>
                    <div className="mt-1 space-y-0.5 text-[8px] font-mono-num leading-tight pt-1 border-t border-white/[0.06]">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Rate</span>
                        <span className="text-white font-semibold">₹{formatINR(s.ltp, 0)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Prev</span>
                        <span className="text-slate-300">₹{formatINR(s.prevClose, 0)}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span className="truncate max-w-[48px]">{s.sector}</span>
                        <span className={isCapped ? 'text-amber-300' : 'text-emerald-400'}>
                          +{s.changePct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Col 4: 3 Qualified Official Pick Rate & OB Level Cards */}
            <div
              className={`flex flex-col gap-2 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'picks' && activeStage !== 'rules'
                  ? 'opacity-40'
                  : 'opacity-100'
              }`}
            >
              {bullPicks.map((s) => {
                const active = hoveredSymbol === s.symbol;
                const lvl = s.levels;
                return (
                  <button
                    key={`b4-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`relative w-full flex-1 text-left p-2 rounded-[4px] border transition-colors flex flex-col justify-between ${
                      active
                        ? 'border-emerald-300 bg-emerald-500/25 shadow-[0_0_14px_rgba(16,185,129,0.22)]'
                        : 'border-emerald-400/50 bg-gradient-to-b from-[#0A201B] to-[#05100E] hover:border-emerald-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num">
                        <span className="inline-flex items-center gap-1 min-w-0">
                          <StockIcon symbol={s.symbol} size="xs" />
                          <span className="font-extrabold text-white truncate">{s.symbol}</span>
                        </span>
                        <span className="text-[8.5px] text-emerald-300 font-semibold shrink-0">
                          +{s.changePct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="text-[7.5px] font-mono-num font-bold text-emerald-300 mt-0.5">
                        LONG BUILD-UP
                      </div>
                      <div className="mt-1 flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((dot) => (
                          <span
                            key={dot}
                            className={`w-1.5 h-1.5 rounded-full ${
                              dot <= s.convictionScore ? 'bg-emerald-300' : 'bg-white/15'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Actual Rate, Previous Close, Open & OB Levels */}
                    <div className="my-1.5 space-y-1 text-[8.5px] font-mono-num">
                      <div className="flex justify-between">
                        <span className="text-slate-400">LTP</span>
                        <span className="text-white font-bold">₹{formatINR(s.ltp, 0)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Prev</span>
                        <span className="text-slate-300">₹{formatINR(s.prevClose, 0)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Open</span>
                        <span className="text-slate-300">₹{formatINR(s.open, 0)}</span>
                      </div>
                      {lvl && (
                        <>
                          <div className="flex justify-between pt-0.5 border-t border-emerald-500/15">
                            <span className="text-emerald-400">Z</span>
                            <span className="text-emerald-200 font-semibold">₹{formatINR(lvl.zMid, 0)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-amber-400">S1</span>
                            <span className="text-amber-200 font-semibold">₹{formatINR(lvl.invalidation, 0)}</span>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[8px] font-mono-num pt-1 border-t border-emerald-500/20 text-emerald-300">
                      <span>OI +{s.oiChangePct.toFixed(0)}%</span>
                      <span>5m Chart →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Luminous Center Split Conduit with Glowing White Junction Node */}
          <div className="relative py-1 flex items-center">
            <div className="h-[1.5px] flex-1 bg-gradient-to-r from-slate-300/60 via-slate-200/75 to-white/95" />
            <div className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_12px_3px_rgba(255,255,255,0.85)] shrink-0" />
          </div>

          {/* LOWER HALF: 4-COLUMN BEARISH FUNNEL */}
          <div className="grid grid-cols-4 gap-1.5 flex-1 items-stretch">
            {/* Col 1: Top 8 Bearish — Live LTP vs Prev Close */}
            <div
              className={`flex flex-col gap-1 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'top10' ? 'opacity-40' : 'opacity-100'
              }`}
            >
              {bearCol1.map((s) => {
                const active = hoveredSymbol === s.symbol;
                const isEv = s.ruleStatus === 'event_risk';
                return (
                  <button
                    key={`s1-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`w-full flex-1 text-left px-1.5 py-1 rounded-[3px] border transition-colors flex flex-col justify-center ${
                      active
                        ? 'border-rose-300 bg-rose-500/25'
                        : isEv
                          ? 'border-amber-500/35 bg-amber-950/25'
                          : 'border-rose-500/25 bg-[#16070C]/90 hover:border-rose-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[9px] font-mono-num leading-tight">
                      <span className="font-bold text-rose-50 truncate">{s.symbol}</span>
                      <span className={`font-semibold ml-0.5 ${isEv ? 'text-amber-400' : 'text-rose-400'}`}>
                        {s.strengthScore.toFixed(1)}x
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between text-[8.5px] font-mono-num leading-tight">
                      <span className="text-white font-medium">₹{formatINR(s.ltp, 0)}</span>
                      <span className="text-slate-400">P {formatINR(s.prevClose, 0)}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Col 2: 2:1 One-Sided & OI Build-Up — Open -> LTP & Move */}
            <div
              className={`flex flex-col gap-1 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'top10' ? 'opacity-40' : 'opacity-100'
              }`}
            >
              {bearCol2.map((s) => {
                const active = hoveredSymbol === s.symbol;
                const isEv = s.ruleStatus === 'event_risk';
                return (
                  <button
                    key={`s2-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`w-full flex-1 text-left p-1.5 rounded-[3px] border transition-colors flex flex-col justify-between ${
                      active
                        ? 'border-rose-300 bg-rose-500/25'
                        : isEv
                          ? 'border-amber-500/35 bg-amber-950/25'
                          : 'border-rose-500/30 bg-[#1A080E]/90 hover:border-rose-400/65'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[9px] font-mono-num leading-tight">
                      <span className="font-bold text-white truncate">{s.symbol}</span>
                      <span className="text-rose-400 text-[8.5px] font-semibold">{s.changePct.toFixed(1)}%</span>
                    </div>
                    <div className="mt-1 space-y-0.5 text-[8px] font-mono-num leading-tight">
                      <div className="flex justify-between text-slate-300">
                        <span className="text-slate-500">LTP</span>
                        <span className="font-semibold text-white">₹{formatINR(s.ltp, 0)}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span className="text-slate-500">Open</span>
                        <span>₹{formatINR(s.open, 0)}</span>
                      </div>
                      <div className="flex justify-between text-rose-300/90">
                        <span>OI +{s.oiChangePct.toFixed(0)}%</span>
                        <span>{s.oneSidedRatio.toFixed(1)}:1</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Col 3: Sector Cap & Event Risk Gate — Actual Rate, Prev Close & Sector */}
            <div
              className={`flex flex-col gap-1.5 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'rules' ? 'opacity-40' : 'opacity-100'
              }`}
            >
              {bearCol3.map((s) => {
                const active = hoveredSymbol === s.symbol;
                const isEvent = s.ruleStatus === 'event_risk';
                const isCapped = s.ruleStatus === 'sector_cap';
                const filteredOut = isEvent || isCapped;
                return (
                  <button
                    key={`s3-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`w-full flex-1 text-left p-1.5 rounded-[3px] border transition-colors flex flex-col justify-between ${
                      filteredOut
                        ? 'border-amber-500/40 bg-amber-950/25 opacity-80 hover:opacity-100'
                        : active
                          ? 'border-rose-300 bg-rose-500/25'
                          : 'border-rose-500/35 bg-[#1E0911]/90 hover:border-rose-400'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-0.5 text-[9.5px] font-mono-num">
                        <span className={`font-bold truncate ${filteredOut ? 'text-amber-200 line-through' : 'text-white'}`}>
                          {s.symbol}
                        </span>
                        {isEvent && <ShieldAlert className="w-2.5 h-2.5 text-amber-400 shrink-0" />}
                        {isCapped && <AlertTriangle className="w-2.5 h-2.5 text-amber-400 shrink-0" />}
                      </div>
                      <div
                        className={`text-[7.5px] font-mono-num font-bold tracking-tight mt-0.5 ${
                          filteredOut ? 'text-amber-400' : 'text-rose-300'
                        }`}
                      >
                        {isEvent ? 'EVENT RISK' : isCapped ? 'CAP 2/2' : 'SHORT BUILD-UP'}
                      </div>
                    </div>
                    <div className="mt-1 space-y-0.5 text-[8px] font-mono-num leading-tight pt-1 border-t border-white/[0.06]">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Rate</span>
                        <span className="text-white font-semibold">₹{formatINR(s.ltp, 0)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Prev</span>
                        <span className="text-slate-300">₹{formatINR(s.prevClose, 0)}</span>
                      </div>
                      <div className="flex justify-between text-slate-400">
                        <span className="truncate max-w-[48px]">{s.sector}</span>
                        <span className={filteredOut ? 'text-amber-300' : 'text-rose-400'}>
                          {s.changePct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Col 4: 3 Qualified Official Bearish Pick Rate & OB Level Cards */}
            <div
              className={`flex flex-col gap-2 transition-opacity ${
                activeStage !== 'all' && activeStage !== 'picks' && activeStage !== 'rules'
                  ? 'opacity-40'
                  : 'opacity-100'
              }`}
            >
              {bearPicks.map((s) => {
                const active = hoveredSymbol === s.symbol;
                const lvl = s.levels;
                return (
                  <button
                    key={`s4-${s.symbol}`}
                    type="button"
                    onClick={() => onSelectStock(s)}
                    onMouseEnter={() => setHoveredSymbol(s.symbol)}
                    onMouseLeave={() => setHoveredSymbol(null)}
                    className={`relative w-full flex-1 text-left p-2 rounded-[4px] border transition-colors flex flex-col justify-between ${
                      active
                        ? 'border-rose-300 bg-rose-500/25 shadow-[0_0_14px_rgba(244,63,94,0.22)]'
                        : 'border-rose-400/50 bg-gradient-to-b from-[#240A13] to-[#120509] hover:border-rose-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num">
                        <span className="inline-flex items-center gap-1 min-w-0">
                          <StockIcon symbol={s.symbol} size="xs" />
                          <span className="font-extrabold text-white truncate">{s.symbol}</span>
                        </span>
                        <span className="text-[8.5px] text-rose-300 font-semibold shrink-0">
                          {s.changePct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="text-[7.5px] font-mono-num font-bold text-rose-300 mt-0.5">
                        SHORT BUILD-UP
                      </div>
                      <div className="mt-1 flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((dot) => (
                          <span
                            key={dot}
                            className={`w-1.5 h-1.5 rounded-full ${
                              dot <= s.convictionScore ? 'bg-rose-300' : 'bg-white/15'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Actual Rate, Previous Close, Open & OB Levels */}
                    <div className="my-1.5 space-y-1 text-[8.5px] font-mono-num">
                      <div className="flex justify-between">
                        <span className="text-slate-400">LTP</span>
                        <span className="text-white font-bold">₹{formatINR(s.ltp, 0)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Prev</span>
                        <span className="text-slate-300">₹{formatINR(s.prevClose, 0)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Open</span>
                        <span className="text-slate-300">₹{formatINR(s.open, 0)}</span>
                      </div>
                      {lvl && (
                        <>
                          <div className="flex justify-between pt-0.5 border-t border-rose-500/15">
                            <span className="text-rose-400">Z</span>
                            <span className="text-rose-200 font-semibold">₹{formatINR(lvl.zMid, 0)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-amber-400">R1</span>
                            <span className="text-amber-200 font-semibold">₹{formatINR(lvl.invalidation, 0)}</span>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[8px] font-mono-num pt-1 border-t border-rose-500/20 text-rose-300">
                      <span>OI +{s.oiChangePct.toFixed(0)}%</span>
                      <span>5m Chart →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ZONE 3 (4 cols): 6 Glowing Institutional Official Pick Cards (3 Bullish + 3 Bearish) */}
        <div
          className={`xl:col-span-4 p-3 flex flex-col justify-between gap-2.5 transition-opacity ${
            activeStage !== 'all' && activeStage !== 'picks' ? 'opacity-45' : 'opacity-100'
          }`}
        >
          {/* Bullish Top 3 Cards */}
          <div className="space-y-2">
            {bullPicks.map(renderOfficialPickCard)}
          </div>

          <div className="h-px bg-white/[0.08]" />

          {/* Bearish Top 3 Cards */}
          <div className="space-y-2">
            {bearPicks.map(renderOfficialPickCard)}
          </div>
        </div>
      </div>
    </section>
  );
};
