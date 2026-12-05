import React, { useState } from 'react';
import { formatINR } from '../data/fnoEngine';

export const MethodologyView: React.FC = () => {
  // Interactive Strength Score & One-Sided Filter Playground
  const [openPrice, setOpenPrice] = useState(2500);
  const [currentPrice, setCurrentPrice] = useState(2592);
  const [oppositeExcursion, setOppositeExcursion] = useState(18);
  const [avgDailyMove50d, setAvgDailyMove50d] = useState(44);

  const primaryMove = Math.abs(currentPrice - openPrice);
  const side = currentPrice >= openPrice ? 'Bullish' : 'Bearish';
  const ratio = oppositeExcursion > 0 ? primaryMove / oppositeExcursion : primaryMove;
  const passesOneSided = ratio > 2.0 && primaryMove > 0;
  const computedScore = passesOneSided
    ? primaryMove / Math.max(1, avgDailyMove50d)
    : 0;

  return (
    <div className="space-y-12 max-w-5xl">
      {/* Intro */}
      <div className="max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
          Data, Not Tips: The OrderBlock Formula &amp; Five-Step Routine
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-400 leading-relaxed">
          Every rank, order block zone (Z), and invalidation boundary (S1 / R1) on OrderBlock comes from deterministic market mathematics—never opaque signals or discretionary stock tips.
        </p>
      </div>

      {/* Interactive Strength Formula Playground */}
      <section className="rounded-lg border border-white/[0.08] bg-[#0F141B] p-6 space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.06] pb-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              Intraday Strength Score Calculator
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Test how the one-directional filter separates institutional trend days from noisy two-sided chop.
            </p>
          </div>
          <div className="font-mono-num text-xs text-slate-300">
            Score = One-Directional Move ÷ 50D Avg Daily Move
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Controls */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Session Open (₹)</span>
                <span className="font-mono-num text-slate-200">₹{formatINR(openPrice, 0)}</span>
              </div>
              <input
                type="range"
                min={1000}
                max={4000}
                step={10}
                value={openPrice}
                onChange={(e) => setOpenPrice(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Current LTP (₹)</span>
                <span className="font-mono-num text-slate-200">₹{formatINR(currentPrice, 0)}</span>
              </div>
              <input
                type="range"
                min={openPrice - 200}
                max={openPrice + 200}
                step={2}
                value={currentPrice}
                onChange={(e) => setCurrentPrice(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Opposite Side Excursion (₹)</span>
                <span className="font-mono-num text-slate-200">₹{formatINR(oppositeExcursion, 0)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={120}
                step={2}
                value={oppositeExcursion}
                onChange={(e) => setOppositeExcursion(Number(e.target.value))}
                className="mt-2 w-full accent-amber-400"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-slate-400">
                <span>50-Day Avg Daily Move (₹)</span>
                <span className="font-mono-num text-slate-200">₹{formatINR(avgDailyMove50d, 0)}</span>
              </div>
              <input
                type="range"
                min={15}
                max={120}
                step={1}
                value={avgDailyMove50d}
                onChange={(e) => setAvgDailyMove50d(Number(e.target.value))}
                className="mt-2 w-full accent-sky-400"
              />
            </label>
          </div>

          {/* Live Formula Output */}
          <div className="lg:col-span-5 rounded-lg border border-white/[0.08] bg-[#090D12] p-4 space-y-3 font-mono-num">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Assigned Board</span>
              <span
                className={
                  !passesOneSided
                    ? 'text-amber-400 font-semibold'
                    : side === 'Bullish'
                      ? 'text-emerald-400 font-semibold'
                      : 'text-red-400 font-semibold'
                }
              >
                {passesOneSided ? `${side} Board` : 'Filtered Out (Choppy)'}
              </span>
            </div>

            <div className="flex items-baseline justify-between border-t border-white/[0.06] pt-3">
              <span className="text-xs text-slate-400 font-sans">Strength Score</span>
              <span className="text-2xl font-bold text-white">
                {computedScore.toFixed(2)}x
              </span>
            </div>

            <div className="text-xs text-slate-400 space-y-1 border-t border-white/[0.06] pt-3">
              <div className="flex justify-between">
                <span>Primary Move</span>
                <span className="text-slate-200">₹{primaryMove.toFixed(0)}</span>
              </div>
              <div className="flex justify-between">
                <span>One-Sided Ratio</span>
                <span className={passesOneSided ? 'text-emerald-400' : 'text-amber-400'}>
                  {ratio.toFixed(2)} : 1 {passesOneSided ? '(> 2:1 Pass)' : '(≤ 2:1 Zeroed)'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Visual Anatomy of Bullish & Bearish Order Blocks */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-white">
          Anatomy of an Order Block (Z, S1, and R1)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Bullish OB Diagram */}
          <div className="rounded-lg border border-white/[0.08] bg-[#0F141B] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-emerald-400">
                Bullish Order Block (Z &amp; S1)
              </h3>
              <span className="text-xs text-slate-400">Demand Zone</span>
            </div>
            <svg viewBox="0 0 380 175" className="w-full h-auto rounded-md bg-[#090D12] border border-white/[0.06]">
              {/* Shaded Z Zone */}
              <rect x="92" y="102" width="270" height="28" fill="rgba(16,185,129,0.16)" stroke="rgba(16,185,129,0.5)" strokeWidth="1" />
              <text x="278" y="119" fill="#34D399" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">Z · OB ZONE</text>
              {/* S1 Invalidation Line */}
              <line x1="80" y1="142" x2="362" y2="142" stroke="#F59E0B" strokeDasharray="4 3" strokeWidth="1.2" />
              <text x="278" y="156" fill="#F59E0B" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">S1 · INVALIDATION</text>
              {/* Prior Swing BOS */}
              <line x1="28" y1="74" x2="215" y2="74" stroke="#38BDF8" strokeDasharray="3 2" strokeWidth="1" />
              <text x="165" y="68" fill="#38BDF8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">BOS</text>

              {/* Candles */}
              {/* 1-3 prior climb */}
              <rect x="34" y="88" width="12" height="24" fill="#10B981" />
              <rect x="54" y="76" width="12" height="20" fill="#10B981" />
              <rect x="74" y="86" width="12" height="18" fill="#EF4444" />
              {/* 4: OB Candle (Last Red Candle) */}
              <rect x="94" y="102" width="14" height="28" fill="#EF4444" stroke="#34D399" strokeWidth="1.3" />
              {/* 5-7: Impulsive Rally breaking BOS */}
              <rect x="118" y="82" width="14" height="36" fill="#10B981" />
              <rect x="142" y="54" width="14" height="32" fill="#10B981" />
              <rect x="166" y="42" width="14" height="22" fill="#10B981" />
              {/* 8-10: Pullback retesting Z */}
              <rect x="190" y="56" width="12" height="24" fill="#EF4444" />
              <rect x="210" y="78" width="12" height="26" fill="#EF4444" />
              <rect x="230" y="102" width="12" height="16" fill="#10B981" />
              <rect x="250" y="74" width="12" height="30" fill="#10B981" />
              <text x="218" y="96" fill="#E2E8F0" fontSize="9" fontFamily="JetBrains Mono, monospace">Retest</text>
            </svg>
            <p className="text-xs text-slate-400 leading-relaxed">
              The last opposing red 5-minute candle before an impulsive rally breaks a prior swing high (BOS). Unfilled institutional buy limits cluster inside <strong className="text-slate-200">Z</strong>. A close below <strong className="text-amber-400">S1</strong> invalidates demand.
            </p>
          </div>

          {/* Bearish OB Diagram */}
          <div className="rounded-lg border border-white/[0.08] bg-[#0F141B] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-red-400">
                Bearish Order Block (Z &amp; R1)
              </h3>
              <span className="text-xs text-slate-400">Supply Zone</span>
            </div>
            <svg viewBox="0 0 380 175" className="w-full h-auto rounded-md bg-[#090D12] border border-white/[0.06]">
              {/* Shaded Z Zone */}
              <rect x="92" y="44" width="270" height="28" fill="rgba(239,68,68,0.16)" stroke="rgba(239,68,68,0.5)" strokeWidth="1" />
              <text x="278" y="61" fill="#F87171" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">Z · OB ZONE</text>
              {/* R1 Invalidation Line */}
              <line x1="80" y1="30" x2="362" y2="30" stroke="#F59E0B" strokeDasharray="4 3" strokeWidth="1.2" />
              <text x="278" y="23" fill="#F59E0B" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">R1 · INVALIDATION</text>
              {/* Prior Swing BOS */}
              <line x1="28" y1="102" x2="215" y2="102" stroke="#38BDF8" strokeDasharray="3 2" strokeWidth="1" />
              <text x="165" y="114" fill="#38BDF8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">BOS</text>

              {/* Candles */}
              <rect x="34" y="66" width="12" height="24" fill="#EF4444" />
              <rect x="54" y="80" width="12" height="20" fill="#EF4444" />
              <rect x="74" y="68" width="12" height="18" fill="#10B981" />
              {/* 4: OB Candle (Last Green Candle) */}
              <rect x="94" y="44" width="14" height="28" fill="#10B981" stroke="#F87171" strokeWidth="1.3" />
              {/* 5-7: Impulsive Drop breaking BOS */}
              <rect x="118" y="56" width="14" height="36" fill="#EF4444" />
              <rect x="142" y="88" width="14" height="32" fill="#EF4444" />
              <rect x="166" y="112" width="14" height="22" fill="#EF4444" />
              {/* 8-10: Pullback retesting Z */}
              <rect x="190" y="96" width="12" height="24" fill="#10B981" />
              <rect x="210" y="72" width="12" height="26" fill="#10B981" />
              <rect x="230" y="56" width="12" height="18" fill="#EF4444" />
              <rect x="250" y="74" width="12" height="30" fill="#EF4444" />
              <text x="218" y="88" fill="#E2E8F0" fontSize="9" fontFamily="JetBrains Mono, monospace">Retest</text>
            </svg>
            <p className="text-xs text-slate-400 leading-relaxed">
              The last opposing green 5-minute candle before an impulsive breakdown clears a swing low (BOS). Institutional supply defends <strong className="text-slate-200">Z</strong>. A close above <strong className="text-amber-400">R1</strong> invalidates the bearish structure.
            </p>
          </div>
        </div>
      </section>

      {/* Five-Step Institutional Routine */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-white">
          The Five-Step Trading Routine
        </h2>
        <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#0F141B]">
          {[
            {
              step: '01. Read the Market',
              body: 'Check NIFTY 50, BANK NIFTY, and the 204-stock F&O breadth strip before touching a single chart. Know whether the session is broad-based accumulation, distribution, or two-sided balance.',
            },
            {
              step: '02. Choose a Side',
              body: 'Align with dominant sector flow rather than fighting tape momentum. Focus on the Bullish board when breadth and leading sectors expand upward; focus on the Bearish board on distribution days.',
            },
            {
              step: '03. Shortlist from the Live Board',
              body: 'Filter for Official Picks that pass both the 2-pick sector concentration cap and the event-risk volatility guard. Ignore choppy stocks whose one-sided ratio falls below 2:1.',
            },
            {
              step: '04. Wait for the Zone (Z)',
              body: 'Never chase an extended candle far from its order block. Let price pull back into Z so your risk distance to S1 or R1 remains compact and structurally defined.',
            },
            {
              step: '05. Size and Log Every Trade',
              body: 'Calculate exact share quantity from Z to S1/R1 using fixed percentage risk (0.5%–1.0% per trade), then log the plan in the Trade Journal to audit expectancy over 50+ setups.',
            },
          ].map((item) => (
            <div key={item.step} className="p-5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-6">
              <div className="md:col-span-4 text-sm font-semibold text-white">
                {item.step}
              </div>
              <div className="md:col-span-8 text-sm text-slate-400 leading-relaxed">
                {item.body}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
