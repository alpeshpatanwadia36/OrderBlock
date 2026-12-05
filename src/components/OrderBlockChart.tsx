import React, { useMemo, useState } from 'react';
import { StockSignal } from '../types/market';
import { formatINR } from '../data/fnoEngine';

interface OrderBlockChartProps {
  stock: StockSignal;
  showVwap: boolean;
  showOpeningRange: boolean;
  showBos: boolean;
  showTargets: boolean;
}

export const OrderBlockChart: React.FC<OrderBlockChartProps> = ({
  stock,
  showVwap,
  showOpeningRange,
  showBos,
  showTargets,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 820;
  const height = 400;
  const padLeft = 14;
  const padRight = 78;
  const padTop = 36;
  const padBottom = 34;
  const volHeight = 56;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom - volHeight - 10;

  const { minPrice, maxPrice, maxVol } = useMemo(() => {
    let lo = Infinity;
    let hi = -Infinity;
    let mv = 1;
    for (const c of stock.candles) {
      if (c.low < lo) lo = c.low;
      if (c.high > hi) hi = c.high;
      if (c.volume > mv) mv = c.volume;
    }
    if (stock.levels) {
      lo = Math.min(lo, stock.levels.invalidation, stock.levels.zLow);
      hi = Math.max(hi, stock.levels.invalidation, stock.levels.zHigh);
      if (showTargets) {
        lo = Math.min(lo, stock.levels.t1);
        hi = Math.max(hi, stock.levels.t1);
      }
    }
    const span = Math.max(0.5, hi - lo);
    return {
      minPrice: lo - span * 0.08,
      maxPrice: hi + span * 0.08,
      maxVol: mv,
    };
  }, [stock, showTargets]);

  const priceToY = (p: number) => {
    const ratio = (maxPrice - p) / Math.max(0.01, maxPrice - minPrice);
    return padTop + ratio * plotH;
  };

  const count = stock.candles.length;
  const stepX = plotW / Math.max(1, count);
  const candleW = Math.max(4, Math.min(11, stepX * 0.64));
  const indexToX = (i: number) => padLeft + i * stepX + stepX / 2;

  // Horizontal price gridlines (5 levels)
  const priceTicks = useMemo(() => {
    const ticks: number[] = [];
    const steps = 5;
    for (let i = 0; i <= steps; i++) {
      ticks.push(minPrice + ((maxPrice - minPrice) * i) / steps);
    }
    return ticks;
  }, [minPrice, maxPrice]);

  // VWAP polyline points
  const vwapPath = useMemo(() => {
    return stock.candles
      .map((c, i) => `${indexToX(i).toFixed(1)},${priceToY(c.vwap).toFixed(1)}`)
      .join(' ');
  }, [stock.candles, minPrice, maxPrice]);

  const activeCandle =
    hoverIdx !== null ? stock.candles[hoverIdx] : stock.candles[stock.candles.length - 1];

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const idx = Math.floor((relX - padLeft) / stepX);
    if (idx >= 0 && idx < count) {
      setHoverIdx(idx);
    } else {
      setHoverIdx(null);
    }
  };

  const isBull = stock.side === 'bullish';
  const levels = stock.levels;
  const volTop = padTop + plotH + 10;

  return (
    <div className="relative w-full select-none rounded-lg border border-white/[0.08] bg-[#090D12] overflow-hidden">
      {/* Live OHLCV HUD Strip */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-white/[0.06] px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-mono-num text-slate-300">
          <span className="text-slate-400">{activeCandle.time} IST</span>
          <span>
            <span className="text-slate-500">O </span>
            {formatINR(activeCandle.open)}
          </span>
          <span>
            <span className="text-slate-500">H </span>
            {formatINR(activeCandle.high)}
          </span>
          <span>
            <span className="text-slate-500">L </span>
            {formatINR(activeCandle.low)}
          </span>
          <span
            className={
              activeCandle.close >= activeCandle.open ? 'text-emerald-400' : 'text-red-400'
            }
          >
            <span className="text-slate-500">C </span>
            {formatINR(activeCandle.close)}
          </span>
          <span className="text-slate-400">
            <span className="text-slate-500">Vol </span>
            {(activeCandle.volume / 1000).toFixed(1)}k
          </span>
          {showVwap && (
            <span className="text-sky-400">
              <span className="text-slate-500">VWAP </span>
              {formatINR(activeCandle.vwap)}
            </span>
          )}
        </div>
        <div className="text-[11px] text-slate-500 font-mono-num">
          5m Completed Candles
        </div>
      </div>

      {/* Main SVG Canvas */}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block cursor-crosshair"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIdx(null)}
        role="img"
        aria-label={`${stock.symbol} 5-minute candlestick chart with order block zones`}
      >
        {/* Opening Range (first 3 candles: 09:15–09:30) */}
        {showOpeningRange && (
          <g>
            <rect
              x={padLeft}
              y={padTop}
              width={stepX * 3}
              height={plotH}
              fill="rgba(148, 163, 184, 0.05)"
            />
            <line
              x1={padLeft + stepX * 3}
              x2={padLeft + stepX * 3}
              y1={padTop}
              y2={padTop + plotH}
              stroke="rgba(148, 163, 184, 0.22)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <text
              x={padLeft + 4}
              y={padTop + 12}
              fill="#64748B"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
            >
              OR 15m
            </text>
          </g>
        )}

        {/* Horizontal Price Grid */}
        {priceTicks.map((tick, idx) => {
          const y = priceToY(tick);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                x2={padLeft + plotW}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.05)"
                strokeWidth="1"
              />
              <text
                x={width - padRight + 8}
                y={y + 3.5}
                fill="#64748B"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatINR(tick, tick >= 500 ? 1 : 2)}
              </text>
            </g>
          );
        })}

        {/* Day Open Reference Line */}
        <line
          x1={padLeft}
          x2={padLeft + plotW}
          y1={priceToY(stock.open)}
          y2={priceToY(stock.open)}
          stroke="rgba(148, 163, 184, 0.28)"
          strokeDasharray="2 4"
          strokeWidth="1"
        />

        {/* Order Block Zone (Z) Rectangle & Levels */}
        {levels && (
          <g>
            {/* Shaded Z Zone from OB candle to right edge */}
            <rect
              x={indexToX(levels.obCandleIndex) - candleW / 2}
              y={priceToY(levels.zHigh)}
              width={padLeft + plotW - (indexToX(levels.obCandleIndex) - candleW / 2)}
              height={Math.max(4, priceToY(levels.zLow) - priceToY(levels.zHigh))}
              fill={isBull ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)'}
              stroke={isBull ? 'rgba(16, 185, 129, 0.55)' : 'rgba(239, 68, 68, 0.55)'}
              strokeWidth="1"
            />

            {/* Zone Z label inside zone */}
            <text
              x={indexToX(levels.obCandleIndex) + 4}
              y={priceToY(levels.zHigh) - 5}
              fill={isBull ? '#34D399' : '#F87171'}
              fontSize="10"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              OB ZONE (Z) · {levels.obCandleTime}
            </text>

            {/* Right Axis Z Tag */}
            <g transform={`translate(${padLeft + plotW + 2}, ${priceToY(levels.zMid) - 9})`}>
              <rect
                width={padRight - 6}
                height={18}
                rx={3}
                fill={isBull ? '#065F46' : '#7F1D1D'}
              />
              <text
                x={5}
                y={12.5}
                fill="#FFFFFF"
                fontSize="9.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                Z {formatINR(levels.zMid, 1)}
              </text>
            </g>

            {/* Invalidation Line (S1 or R1) */}
            <line
              x1={indexToX(levels.obCandleIndex) - candleW}
              x2={padLeft + plotW}
              y1={priceToY(levels.invalidation)}
              y2={priceToY(levels.invalidation)}
              stroke="#F59E0B"
              strokeDasharray="5 3"
              strokeWidth="1.25"
            />
            <g transform={`translate(${padLeft + plotW + 2}, ${priceToY(levels.invalidation) - 9})`}>
              <rect width={padRight - 6} height={18} rx={3} fill="#92400E" />
              <text
                x={5}
                y={12.5}
                fill="#FEF3C7"
                fontSize="9.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {levels.invalidationLabel} {formatINR(levels.invalidation, 1)}
              </text>
            </g>

            {/* Break of Structure (BOS) Line */}
            {showBos && (
              <g>
                <line
                  x1={indexToX(Math.max(0, levels.obCandleIndex - 6))}
                  x2={indexToX(levels.bosCandleIndex + 2)}
                  y1={priceToY(levels.bosLevel)}
                  y2={priceToY(levels.bosLevel)}
                  stroke="rgba(56, 189, 248, 0.7)"
                  strokeDasharray="3 2"
                  strokeWidth="1"
                />
                <text
                  x={indexToX(levels.bosCandleIndex) - 10}
                  y={priceToY(levels.bosLevel) + (isBull ? -5 : 11)}
                  fill="#38BDF8"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  BOS
                </text>
              </g>
            )}

            {/* Target T1 (1:2 R:R) */}
            {showTargets && priceToY(levels.t1) >= padTop && priceToY(levels.t1) <= padTop + plotH && (
              <g>
                <line
                  x1={indexToX(levels.obCandleIndex)}
                  x2={padLeft + plotW}
                  y1={priceToY(levels.t1)}
                  y2={priceToY(levels.t1)}
                  stroke="rgba(148, 163, 184, 0.45)"
                  strokeDasharray="2 3"
                  strokeWidth="1"
                />
                <g transform={`translate(${padLeft + plotW + 2}, ${priceToY(levels.t1) - 8})`}>
                  <rect width={padRight - 6} height={16} rx={3} fill="#1E293B" />
                  <text
                    x={5}
                    y={11}
                    fill="#CBD5E1"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    T1 {formatINR(levels.t1, 1)}
                  </text>
                </g>
              </g>
            )}
          </g>
        )}

        {/* VWAP Curve */}
        {showVwap && (
          <polyline
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.35"
            strokeOpacity="0.8"
            points={vwapPath}
          />
        )}

        {/* Volume Bars */}
        {stock.candles.map((c, i) => {
          const x = indexToX(i) - candleW / 2;
          const barH = Math.max(2, (c.volume / maxVol) * volHeight);
          const up = c.close >= c.open;
          return (
            <rect
              key={`v-${i}`}
              x={x}
              y={volTop + volHeight - barH}
              width={candleW}
              height={barH}
              fill={up ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}
            />
          );
        })}

        {/* 5m OHLC Candlesticks */}
        {stock.candles.map((c, i) => {
          const cx = indexToX(i);
          const up = c.close >= c.open;
          const color = up ? '#10B981' : '#EF4444';
          const yHigh = priceToY(c.high);
          const yLow = priceToY(c.low);
          const yTop = priceToY(Math.max(c.open, c.close));
          const yBot = priceToY(Math.min(c.open, c.close));
          const bodyH = Math.max(1.5, yBot - yTop);

          return (
            <g key={`c-${i}`}>
              {/* Subtle highlight ring around the Order Block origin candle */}
              {c.isOrderBlock && levels && (
                <rect
                  x={cx - candleW / 2 - 2}
                  y={yHigh - 2}
                  width={candleW + 4}
                  height={Math.max(6, yLow - yHigh + 4)}
                  rx={2}
                  fill="none"
                  stroke={isBull ? '#34D399' : '#F87171'}
                  strokeWidth="1.2"
                />
              )}
              <line x1={cx} x2={cx} y1={yHigh} y2={yLow} stroke={color} strokeWidth="1.2" />
              <rect
                x={cx - candleW / 2}
                y={yTop}
                width={candleW}
                height={bodyH}
                fill={color}
                rx={0.5}
              />
            </g>
          );
        })}

        {/* Current LTP Line & Right-Axis Pill */}
        <line
          x1={padLeft}
          x2={padLeft + plotW}
          y1={priceToY(stock.ltp)}
          y2={priceToY(stock.ltp)}
          stroke={isBull ? '#10B981' : '#EF4444'}
          strokeDasharray="2 2"
          strokeWidth="1"
          strokeOpacity="0.65"
        />
        <g transform={`translate(${padLeft + plotW + 2}, ${priceToY(stock.ltp) - 9})`}>
          <rect
            width={padRight - 6}
            height={18}
            rx={3}
            fill={isBull ? '#10B981' : '#EF4444'}
          />
          <text
            x={5}
            y={12.5}
            fill="#090D12"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {formatINR(stock.ltp, 1)}
          </text>
        </g>

        {/* X-Axis Timestamps (every 8 candles) */}
        {stock.candles.map((c, i) => {
          if (i % 8 !== 0 && i !== count - 1) return null;
          return (
            <text
              key={`t-${i}`}
              x={indexToX(i)}
              y={height - 10}
              textAnchor="middle"
              fill="#64748B"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {c.time}
            </text>
          );
        })}

        {/* Interactive Hover Crosshair */}
        {hoverIdx !== null && (
          <g pointerEvents="none">
            <line
              x1={indexToX(hoverIdx)}
              x2={indexToX(hoverIdx)}
              y1={padTop}
              y2={volTop + volHeight}
              stroke="rgba(226, 232, 240, 0.35)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <line
              x1={padLeft}
              x2={padLeft + plotW}
              y1={priceToY(stock.candles[hoverIdx].close)}
              y2={priceToY(stock.candles[hoverIdx].close)}
              stroke="rgba(226, 232, 240, 0.25)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          </g>
        )}
      </svg>

      {/* Event Risk Overlay Banner inside Chart if levels withheld */}
      {!levels && (
        <div className="border-t border-amber-500/30 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200 flex items-center justify-between gap-3">
          <span>
            Event risk triggered — Z and {isBull ? 'S1' : 'R1'} trading levels are intentionally withheld due to abnormal session volatility.
          </span>
        </div>
      )}
    </div>
  );
};
