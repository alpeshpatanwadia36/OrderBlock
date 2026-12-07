import React from 'react';
import { ArrowRight, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { SectorSummary } from '../types/market';
import { StockIcon } from './StockIcon';

interface SectorFlowViewProps {
  sectors: SectorSummary[];
  onInspectSector: (sector: string) => void;
}

export const SectorFlowView: React.FC<SectorFlowViewProps> = ({
  sectors,
  onInspectSector,
}) => {
  const maxAbs = Math.max(2.5, ...sectors.map((s) => Math.abs(s.avgStrength)));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Sector Flow &amp; Concentration Caps
        </h1>
        <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
          Institutional capital moves in sector waves. Read net directional strength first, choose the dominant side, and monitor where the 2-pick-per-sector cap is active to avoid correlated exposure.
        </p>
      </div>

      {/* Diverging Strength Visualization */}
      <section className="rounded-lg border border-white/[0.08] bg-[#0F141B] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h2 className="text-sm font-semibold text-white">
            Mean Directional Strength by Sector
          </h2>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="text-red-400">← Bearish Flow</span>
            <span className="text-slate-600">|</span>
            <span className="text-emerald-400">Bullish Flow →</span>
          </div>
        </div>

        <div className="space-y-3">
          {sectors.map((sec) => {
            const pct = Math.min(100, (Math.abs(sec.avgStrength) / maxAbs) * 100);
            const isPos = sec.avgStrength >= 0;
            return (
              <div
                key={sec.sector}
                className="grid grid-cols-12 items-center gap-3 text-xs"
              >
                <button
                  type="button"
                  onClick={() => onInspectSector(sec.sector)}
                  className="col-span-4 sm:col-span-3 text-left font-medium text-slate-200 hover:text-emerald-300 transition-colors truncate"
                >
                  {sec.sector}
                </button>

                {/* Diverging Bar */}
                <div className="col-span-6 sm:col-span-7 grid grid-cols-2 items-center">
                  {/* Left (Negative) Half */}
                  <div className="flex justify-end pr-0.5 border-r border-white/[0.15] h-5 items-center">
                    {!isPos && (
                      <div
                        className="h-3 bg-red-500/80 rounded-l-xs transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    )}
                  </div>
                  {/* Right (Positive) Half */}
                  <div className="flex justify-start pl-0.5 h-5 items-center">
                    {isPos && (
                      <div
                        className="h-3 bg-emerald-500/85 rounded-r-xs transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    )}
                  </div>
                </div>

                {/* Numeric Score */}
                <div
                  className={`col-span-2 text-right font-mono-num font-semibold ${
                    isPos ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {isPos ? '+' : ''}
                  {sec.avgStrength.toFixed(2)}x
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sector Matrix Table */}
      <section className="rounded-lg border border-white/[0.08] bg-[#0F141B] overflow-hidden">
        <div className="border-b border-white/[0.08] px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">
            Sector Breakdown &amp; Pick Cap Audit
          </h2>
          <span className="text-xs text-slate-400">Max 2 official picks per sector per side</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] text-[11px] font-medium text-slate-400 bg-[#0C1016]">
                <th className="py-2.5 pl-5 pr-3 font-medium">Sector</th>
                <th className="py-2.5 px-3 text-right font-medium">Bullish / Bearish</th>
                <th className="py-2.5 px-3 text-right font-medium">Net Strength</th>
                <th className="py-2.5 px-3 text-right font-medium">Bullish Cap</th>
                <th className="py-2.5 px-3 text-right font-medium">Bearish Cap</th>
                <th className="py-2.5 px-3 font-medium">Lead Mover</th>
                <th className="py-2.5 pl-3 pr-5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-[13px]">
              {sectors.map((sec) => {
                const isPos = sec.avgStrength >= 0;
                const bullCapped = sec.bullishPicksUsed >= sec.pickCap;
                const bearCapped = sec.bearishPicksUsed >= sec.pickCap;
                return (
                  <tr key={sec.sector} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-3 pl-5 pr-3 font-medium text-white whitespace-nowrap">
                      {sec.sector}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      <span className="text-emerald-400">{sec.bullishCount}</span>
                      <span className="text-slate-600 mx-1">/</span>
                      <span className="text-red-400">{sec.bearishCount}</span>
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                        isPos ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {isPos ? '+' : ''}
                      {sec.avgStrength.toFixed(2)}x
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      <span className={bullCapped ? 'text-amber-400 font-semibold' : 'text-slate-300'}>
                        {sec.bullishPicksUsed}/{sec.pickCap}
                      </span>
                      {bullCapped && (
                        <span className="ml-1.5 text-[11px] text-amber-400/90 font-sans">
                          Capped
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                      <span className={bearCapped ? 'text-amber-400 font-semibold' : 'text-slate-300'}>
                        {sec.bearishPicksUsed}/{sec.pickCap}
                      </span>
                      {bearCapped && (
                        <span className="ml-1.5 text-[11px] text-amber-400/90 font-sans">
                          Capped
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <StockIcon symbol={sec.topSymbol} size="sm" />
                        <span className="font-mono-num font-medium text-slate-200">
                          {sec.topSymbol}
                        </span>
                        <span
                          className={`text-xs font-mono-num inline-flex items-center ${
                            sec.topChangePct >= 0 ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {sec.topChangePct >= 0 ? (
                            <ArrowUpRight className="w-3 h-3" />
                          ) : (
                            <ArrowDownRight className="w-3 h-3" />
                          )}
                          {sec.topChangePct >= 0 ? '+' : ''}
                          {sec.topChangePct.toFixed(2)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectSector(sec.sector)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
                      >
                        Filter Board
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
