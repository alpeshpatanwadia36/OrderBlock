import React from 'react';
import { Lock, LogOut, ShieldCheck, ShieldOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AuthGateView: React.FC = () => {
  const { user, authReady, accessLoading, authError, signingIn, signInWithGoogle, signOutUser, memberRecord } =
    useAuth();

  if (!authReady || (user && accessLoading)) {
    return (
      <div className="min-h-screen bg-[#090D12] text-[#E6EDF3] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="font-display text-xl font-bold tracking-tight text-white">
            OrderBlock
          </div>
          <p className="text-xs text-slate-400">Verifying authorized Gmail session...</p>
        </div>
      </div>
    );
  }

  // Signed in with Google, but email is NOT in allowed_users or was revoked
  if (user) {
    const isRevoked = memberRecord?.status === 'revoked';
    return (
      <div className="min-h-screen bg-[#090D12] text-[#E6EDF3] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-xl border border-white/[0.1] bg-[#0F141B] p-7 space-y-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <span className="font-display text-lg font-bold tracking-tight text-white">
              OrderBlock
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
              <ShieldOff className="w-3.5 h-3.5" />
              {isRevoked ? 'Access Revoked' : 'Invite Required'}
            </span>
          </div>

          <div className="space-y-2.5">
            <h1 className="font-display text-xl font-bold text-white tracking-tight">
              {isRevoked ? 'Your dashboard access has been paused' : 'This terminal is private'}
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Signed in as{' '}
              <span className="font-mono-num text-slate-100 font-medium">
                {user.email}
              </span>
              .{' '}
              {isRevoked
                ? 'The administrator has revoked access for this Gmail account.'
                : 'Your Gmail address has not been added to the approved access list yet. Ask the administrator to grant you access.'}
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-white/[0.08] text-white hover:bg-white/[0.14] border border-white/[0.1] transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out &amp; Switch Gmail Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Unauthenticated Gmail Login Gate
  return (
    <div className="min-h-screen bg-[#090D12] text-[#E6EDF3] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-white/[0.1] bg-[#0F141B] p-7 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-display text-xl font-bold tracking-tight text-white">
              OrderBlock
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
              <Lock className="w-3.5 h-3.5" />
              Gmail Access Only
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white pt-2">
            Sign in to NSE F&amp;O Terminal
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Access live NSE institutional Order Block boards and intraday analytics using an authorized Google account.
          </p>
        </div>

        {authError && (
          <div className="rounded-lg border border-amber-500/35 bg-amber-950/35 px-3.5 py-3 text-xs text-amber-200 leading-relaxed">
            {authError}
          </div>
        )}

        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          disabled={signingIn}
          className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold rounded-md bg-white text-[#090D12] hover:bg-slate-100 disabled:opacity-60 transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          {signingIn ? 'Connecting to Google...' : 'Continue with Google (Gmail)'}
        </button>

        <div className="border-t border-white/[0.08] pt-4 space-y-2 text-xs text-slate-400">
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-200 font-medium">Admin accounts</strong> get full access to Top-10 pipeline, Z/S1/R1 levels, Sector Flow, Journal, Position Sizer, and Gmail user management.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-200 font-medium">Invited Basic accounts</strong> can view live Bullish &amp; Bearish boards and intraday price action only.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
