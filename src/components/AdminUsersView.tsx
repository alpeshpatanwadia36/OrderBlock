import React, { useEffect, useState } from 'react';
import {
  Check,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  ALLOWED_USERS_COLLECTION,
  db,
  EMAIL_PATTERN,
  emailToDocId,
  handleFirestoreError,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_EMAIL_LENGTH,
  normalizeEmail,
  OperationType,
  PRIMARY_ADMIN_EMAIL,
} from '../lib/firebase';
import { AllowedUserRecord, useAuth } from '../context/AuthContext';

export const AdminUsersView: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const [members, setMembers] = useState<AllowedUserRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [roleInput, setRoleInput] = useState<'basic' | 'admin'>('basic');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin || !user) return;

    const q = query(
      collection(db, ALLOWED_USERS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: AllowedUserRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AllowedUserRecord, 'id'>),
        }));
        setMembers(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, ALLOWED_USERS_COLLECTION);
      }
    );

    return unsubscribe;
  }, [isAdmin, user]);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid || !user.email) return;
    setFeedback(null);

    const normalized = normalizeEmail(emailInput);
    const trimmedName = nameInput.trim().slice(0, MAX_DISPLAY_NAME_LENGTH);

    if (!normalized || normalized.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(normalized)) {
      setFeedback({ type: 'err', text: 'Enter a valid Gmail / Google email address.' });
      return;
    }

    if (normalized === PRIMARY_ADMIN_EMAIL) {
      setFeedback({
        type: 'err',
        text: `${PRIMARY_ADMIN_EMAIL} is already the primary administrator.`,
      });
      return;
    }

    const docId = emailToDocId(normalized);
    const path = `${ALLOWED_USERS_COLLECTION}/${docId}`;
    const existing = members.find((m) => m.id === docId);

    setSubmitting(true);
    try {
      if (existing) {
        await updateDoc(doc(db, ALLOWED_USERS_COLLECTION, docId), {
          displayName: trimmedName || existing.displayName,
          role: roleInput,
          status: 'active',
          updatedAt: serverTimestamp(),
        });
        setFeedback({
          type: 'ok',
          text: `Updated ${normalized} to ${roleInput === 'admin' ? 'Admin' : 'Basic'} (Active).`,
        });
      } else {
        await setDoc(doc(db, ALLOWED_USERS_COLLECTION, docId), {
          email: normalized,
          displayName: trimmedName,
          role: roleInput,
          status: 'active',
          addedByUid: user.uid,
          addedByEmail: normalizeEmail(user.email),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setFeedback({
          type: 'ok',
          text: `Granted ${roleInput === 'admin' ? 'Admin' : 'Basic'} access to ${normalized}.`,
        });
      }
      setEmailInput('');
      setNameInput('');
      setRoleInput('basic');
    } catch (error) {
      handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (member: AllowedUserRecord) => {
    const nextStatus = member.status === 'active' ? 'revoked' : 'active';
    const path = `${ALLOWED_USERS_COLLECTION}/${member.id}`;
    setBusyId(member.id);
    setFeedback(null);
    try {
      await updateDoc(doc(db, ALLOWED_USERS_COLLECTION, member.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  };

  const handleChangeRole = async (member: AllowedUserRecord, nextRole: 'basic' | 'admin') => {
    if (member.role === nextRole) return;
    const path = `${ALLOWED_USERS_COLLECTION}/${member.id}`;
    setBusyId(member.id);
    setFeedback(null);
    try {
      await updateDoc(doc(db, ALLOWED_USERS_COLLECTION, member.id), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMember = async (member: AllowedUserRecord) => {
    const path = `${ALLOWED_USERS_COLLECTION}/${member.id}`;
    setBusyId(member.id);
    setFeedback(null);
    try {
      await deleteDoc(doc(db, ALLOWED_USERS_COLLECTION, member.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    } finally {
      setBusyId(null);
    }
  };

  const activeBasicCount = members.filter((m) => m.role === 'basic' && m.status === 'active').length;
  const activeAdminCount = 1 + members.filter((m) => m.role === 'admin' && m.status === 'active').length;
  const revokedCount = members.filter((m) => m.status === 'revoked').length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">
            Gmail Access Control &amp; Roles
          </h1>
          <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
            Add approved Gmail addresses to grant Basic Viewer access or full Admin access. Revoking or removing a user locks out their session immediately.
          </p>
        </div>

        <div className="flex items-center gap-6 text-xs font-mono-num">
          <div>
            <div className="text-slate-500">Admins</div>
            <div className="text-base font-semibold text-emerald-400">{activeAdminCount}</div>
          </div>
          <div>
            <div className="text-slate-500">Basic Users</div>
            <div className="text-base font-semibold text-white">{activeBasicCount}</div>
          </div>
          <div>
            <div className="text-slate-500">Revoked</div>
            <div className="text-base font-semibold text-amber-400">{revokedCount}</div>
          </div>
        </div>
      </div>

      {/* Add Gmail User Form */}
      <form
        onSubmit={handleAddUser}
        className="rounded-lg border border-white/[0.1] bg-[#0F141B] p-5 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <UserPlus className="w-4 h-4 text-emerald-400" />
          Add Authorized Gmail User
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <label className="md:col-span-5 block">
            <span className="text-xs text-slate-400">Gmail / Google Account Email</span>
            <input
              type="email"
              required
              maxLength={MAX_EMAIL_LENGTH}
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="trader@gmail.com"
              className="mt-1.5 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="md:col-span-3 block">
            <span className="text-xs text-slate-400">Name (Optional)</span>
            <input
              type="text"
              maxLength={MAX_DISPLAY_NAME_LENGTH}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Client / Desk Member"
              className="mt-1.5 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <label className="md:col-span-2 block">
            <span className="text-xs text-slate-400">Access Level</span>
            <select
              value={roleInput}
              onChange={(e) => setRoleInput(e.target.value as 'basic' | 'admin')}
              className="mt-1.5 w-full rounded-md border border-white/[0.1] bg-[#090D12] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="basic">Basic Viewer</option>
              <option value="admin">Admin (Full)</option>
            </select>
          </label>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-md bg-emerald-500 text-[#090D12] hover:bg-emerald-400 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Check className="w-4 h-4" />
              {submitting ? 'Saving...' : 'Grant Access'}
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`text-xs px-3 py-2 rounded-md border ${
              feedback.type === 'ok'
                ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-300'
                : 'border-amber-500/35 bg-amber-950/30 text-amber-200'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </form>

      {/* Approved Users Table */}
      <section className="rounded-lg border border-white/[0.08] bg-[#0F141B] overflow-hidden">
        <div className="border-b border-white/[0.08] px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Approved Gmail Directory</h2>
          <span className="text-xs text-slate-400 font-mono-num">
            {members.length + 1} total accounts
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] text-[11px] font-medium text-slate-400 bg-[#0C1016]">
                <th className="py-2.5 pl-5 pr-3 font-medium">Gmail Account</th>
                <th className="py-2.5 px-3 font-medium">Role</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium">Added</th>
                <th className="py-2.5 pl-3 pr-5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-[13px]">
              {/* Primary Bootstrapped Admin Row */}
              <tr className="bg-emerald-950/15">
                <td className="py-3 pl-5 pr-3">
                  <div className="font-mono-num font-semibold text-white">
                    {PRIMARY_ADMIN_EMAIL}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Primary Owner · Bootstrapped Administrator
                  </div>
                </td>
                <td className="py-3 px-3 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Primary Admin
                  </span>
                </td>
                <td className="py-3 px-3 whitespace-nowrap text-xs text-emerald-400 font-medium">
                  Active
                </td>
                <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-500 font-mono-num">
                  System Owner
                </td>
                <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap text-xs text-slate-500">
                  Protected
                </td>
              </tr>

              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                    Loading approved Gmail accounts...
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                    No additional Gmail users added yet. Add a Gmail address above to invite a Basic Viewer or Admin.
                  </td>
                </tr>
              ) : (
                members.map((member) => {
                  const isBusy = busyId === member.id;
                  const createdLabel = member.createdAt?.toDate
                    ? member.createdAt.toDate().toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'Just now';

                  return (
                    <tr key={member.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="py-3 pl-5 pr-3">
                        <div className="font-mono-num font-medium text-white">
                          {member.email}
                        </div>
                        {member.displayName && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {member.displayName}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <select
                          aria-label={`Role for ${member.email}`}
                          disabled={isBusy}
                          value={member.role}
                          onChange={(e) =>
                            void handleChangeRole(member, e.target.value as 'basic' | 'admin')
                          }
                          className="rounded-md border border-white/[0.1] bg-[#090D12] px-2.5 py-1 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none disabled:opacity-50"
                        >
                          <option value="basic">Basic Viewer</option>
                          <option value="admin">Admin (Full)</option>
                        </select>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            member.status === 'active' ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {member.status === 'active' ? 'Active' : 'Revoked'}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-400 font-mono-num">
                        {createdLabel}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleStatus(member)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-white/[0.1] text-slate-200 hover:bg-white/[0.06] disabled:opacity-50 transition-colors"
                          >
                            {member.status === 'active' ? (
                              <>
                                <UserX className="w-3.5 h-3.5 text-amber-400" />
                                Revoke
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                                Restore
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteMember(member)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-50 transition-colors"
                            aria-label={`Remove ${member.email}`}
                            title="Remove user permanently"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Role Access Comparison */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="rounded-lg border border-emerald-500/25 bg-[#0A1315] p-5 space-y-2.5">
          <div className="flex items-center gap-2 font-semibold text-emerald-300 text-sm">
            <ShieldCheck className="w-4 h-4" />
            Admin Access (Full Features)
          </div>
          <p className="text-slate-300 leading-relaxed">
            Live Top-10 Institutional Pipeline, full Bullish &amp; Bearish Boards with exact Z / S1 / R1 / BOS / 2R–3R levels, Official Pick &amp; Sector Cap gates, Sector Flow, Trade Journal with CSV export, Position Sizer drawer, and Gmail User Management.
          </p>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#0F141B] p-5 space-y-2.5">
          <div className="flex items-center gap-2 font-semibold text-slate-200 text-sm">
            <Shield className="w-4 h-4 text-slate-400" />
            Basic Viewer Access (Limited Features)
          </div>
          <p className="text-slate-400 leading-relaxed">
            Live NSE Date/Time bar, NIFTY / BANK NIFTY / VIX indices, F&amp;O Breadth, Bullish &amp; Bearish stock list with live LTP, % change, and basic intraday price chart preview. Top-10 Pipeline, Z/S1/R1 institutional levels, Sector Flow, Journal, Position Sizer, and User Management are hidden.
          </p>
        </div>
      </section>
    </div>
  );
};
