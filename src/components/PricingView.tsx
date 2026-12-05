import React, { useState } from 'react';
import { Check, KeyRound, ShieldAlert } from 'lucide-react';
import { formatINR } from '../data/fnoEngine';

interface PricingViewProps {
  onOpenTerminal: () => void;
}

export const PricingView: React.FC<PricingViewProps> = ({ onOpenTerminal }) => {
  const [billing, setBilling] = useState<'monthly' | 'quarterly'>('monthly');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestCode, setGuestCode] = useState('');
  const [guestStatus, setGuestStatus] = useState<'idle' | 'sent' | 'verified'>('idle');

  const handleRequestCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (guestPhone.replace(/\D/g, '').length < 10) return;
    setGuestStatus('sent');
  };

  const handleVerifyGuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (guestCode.trim().length < 4) return;
    setGuestStatus('verified');
  };

  const proPrice = billing === 'monthly' ? 1499 : 1199;
  const deskPrice = billing === 'monthly' ? 3999 : 3199;

  return (
    <div className="space-y-12 max-w-5xl">
      {/* Header + Billing Switch (placed inside Pricing view, never in top header) */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Transparent Terminal Access
          </h1>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
            Built for independent NSE F&amp;O traders and prop desks who want structured institutional price-action data without signal-group noise.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-md bg-[#0F141B] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setBilling('monthly')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
              billing === 'monthly'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBilling('quarterly')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
              billing === 'quarterly'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Quarterly (Save 20%)
          </button>
        </div>
      </div>

      {/* Pricing Tier Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {/* Tier 1: Guest Preview */}
        <div className="rounded-lg border border-white/[0.08] bg-[#0F141B] p-6 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-400">For evaluating the workflow</div>
            <h2 className="mt-1 text-lg font-bold text-white">Guest Preview</h2>
            <div className="mt-4 flex items-baseline gap-1 font-mono-num">
              <span className="text-3xl font-bold text-white">₹0</span>
              <span className="text-xs text-slate-500">/ 7-day trial</span>
            </div>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-300">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Top 10 Bullish &amp; Bearish F&amp;O stocks</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>15-minute delayed intraday refresh</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Interactive formula &amp; position sizer</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Local trade journal (up to 25 entries)</span>
              </li>
            </ul>
          </div>
          <button
            type="button"
            onClick={onOpenTerminal}
            className="mt-8 w-full rounded-md border border-white/[0.14] bg-transparent px-4 py-2.5 text-sm font-medium text-white hover:bg-white/[0.06] transition-colors"
          >
            Explore Live Demo
          </button>
        </div>

        {/* Tier 2: Intraday Pro */}
        <div className="rounded-lg border border-emerald-500/50 bg-[#111821] p-6 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-emerald-400">For active NSE F&amp;O traders</div>
            <h2 className="mt-1 text-lg font-bold text-white">Intraday Pro</h2>
            <div className="mt-4 flex items-baseline gap-1 font-mono-num">
              <span className="text-3xl font-bold text-white">₹{formatINR(proPrice, 0)}</span>
              <span className="text-xs text-slate-400">/ month</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {billing === 'quarterly' ? 'Billed ₹3,597 every 3 months (incl. GST)' : 'Billed monthly (incl. GST)'}
            </div>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-200">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>All 204 NSE F&amp;O stocks scanned every 1 min</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Full Z, S1, R1 &amp; 5m BOS candlestick popups</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Automated Sector Cap &amp; Event Risk filtering</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Unlimited Trade Journal &amp; CSV exports</span>
              </li>
            </ul>
          </div>
          <button
            type="button"
            onClick={onOpenTerminal}
            className="mt-8 w-full rounded-md bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-[#090D12] hover:bg-emerald-400 transition-colors"
          >
            Launch Pro Terminal
          </button>
        </div>

        {/* Tier 3: Desk & Prop */}
        <div className="rounded-lg border border-white/[0.08] bg-[#0F141B] p-6 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-400">For trading desks &amp; quant teams</div>
            <h2 className="mt-1 text-lg font-bold text-white">Desk &amp; Prop</h2>
            <div className="mt-4 flex items-baseline gap-1 font-mono-num">
              <span className="text-3xl font-bold text-white">₹{formatINR(deskPrice, 0)}</span>
              <span className="text-xs text-slate-500">/ month</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {billing === 'quarterly' ? 'Billed ₹9,597 every 3 months (incl. GST)' : 'Up to 5 desk seats included'}
            </div>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-300">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Everything in Intraday Pro for 5 traders</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Custom sector-cap &amp; volatility guardrails</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>End-of-day 5m OB historical replay archive</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>JSON snapshot export for desk risk tools</span>
              </li>
            </ul>
          </div>
          <button
            type="button"
            onClick={onOpenTerminal}
            className="mt-8 w-full rounded-md border border-white/[0.14] bg-transparent px-4 py-2.5 text-sm font-medium text-white hover:bg-white/[0.06] transition-colors"
          >
            Open Desk Preview
          </button>
        </div>
      </div>

      {/* Guest Login Preview (faithful to order-block.com WhatsApp guest login flow) */}
      <section className="rounded-lg border border-white/[0.08] bg-[#0F141B] p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-6 space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <KeyRound className="w-4 h-4 text-emerald-400" />
            Guest Session Preview
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Try the OrderBlock guest preview flow with a 10-digit mobile number and a 4-digit access code. No payment card is required during preview.
          </p>
        </div>

        <div className="lg:col-span-6">
          {guestStatus === 'idle' && (
            <form onSubmit={handleRequestCode} className="flex flex-wrap sm:flex-nowrap gap-2.5">
              <input
                type="tel"
                required
                placeholder="+91 98765 43210"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                className="flex-1 min-w-[180px] rounded-md border border-white/[0.1] bg-[#090D12] px-3 py-2 text-sm font-mono-num text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-md bg-emerald-500 text-[#090D12] hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
              >
                Get Preview Code
              </button>
            </form>
          )}

          {guestStatus === 'sent' && (
            <form onSubmit={handleVerifyGuest} className="space-y-2">
              <div className="text-xs text-emerald-400">
                Preview access code generated for {guestPhone} (use demo code <span className="font-mono-num font-bold">4820</span>).
              </div>
              <div className="flex gap-2.5">
                <input
                  type="text"
                  maxLength={6}
                  required
                  placeholder="Enter 4-digit code"
                  value={guestCode}
                  onChange={(e) => setGuestCode(e.target.value)}
                  className="flex-1 rounded-md border border-white/[0.1] bg-[#090D12] px-3 py-2 text-sm font-mono-num text-white focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-md bg-emerald-500 text-[#090D12] hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
                >
                  Verify &amp; Unlock
                </button>
              </div>
            </form>
          )}

          {guestStatus === 'verified' && (
            <div className="flex items-center justify-between gap-3 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
              <span>Guest session active for {guestPhone}. All live terminal boards are unlocked.</span>
              <button
                type="button"
                onClick={onOpenTerminal}
                className="font-semibold text-emerald-300 hover:underline whitespace-nowrap shrink-0"
              >
                Go to Terminal
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Regulatory & Risk Disclaimer (faithful to order-block.com legal disclosure) */}
      <section className="rounded-lg border border-white/[0.08] bg-[#0C1016] p-5 flex items-start gap-3.5 text-xs text-slate-400 leading-relaxed">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1.5">
          <div className="font-semibold text-slate-200">
            Important Regulatory &amp; Risk Disclosure
          </div>
          <p>
            OrderBlock is strictly a market analytics and educational software tool. We are not registered with SEBI as an Investment Adviser or Research Analyst. Nothing displayed on the terminal, charts, or methodology guides constitutes a buy/sell recommendation or financial advice. Trading equities, futures, and options (F&amp;O) carries substantial risk of capital loss; always apply strict position sizing and consult a qualified financial advisor before trading.
          </p>
        </div>
      </section>
    </div>
  );
};
