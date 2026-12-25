import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  KeyRound,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  authorizeCoinRequestWithPassword,
  COIN_REQUEST_AMOUNTS,
  createCoinRequest,
  fetchCoinAuthStatus,
  fetchUserCoinRequests,
  formatCoinRsReference,
  generateCoinRequestId,
} from '../lib/db';
import { CoinRequest } from '../types';

interface CoinRequestFormProps {
  compact?: boolean;
  onApproved?: () => void;
}

export const CoinRequestForm: React.FC<CoinRequestFormProps> = ({
  compact = false,
  onApproved,
}) => {
  const { profile, applyProfileUpdate, openAuthModal, showToast } = useAuth();

  const [step, setStep] = useState<'amount' | 'authorize'>('amount');
  const [amountInput, setAmountInput] = useState<string>('100');
  const [note, setNote] = useState('');
  const [draftRequestId, setDraftRequestId] = useState<string>('');
  const [selectedPending, setSelectedPending] = useState<CoinRequest | null>(null);

  const [requests, setRequests] = useState<CoinRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [authPassword, setAuthPassword] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);

  const parsedAmount = Math.round(Number(amountInput));
  const isValidAmount = Number.isFinite(parsedAmount) && parsedAmount >= 10 && parsedAmount <= 1000;
  const activeAmount = selectedPending ? selectedPending.amount : parsedAmount;

  const loadRequests = useCallback(async () => {
    if (!profile) {
      setRequests([]);
      return;
    }
    setLoading(true);
    try {
      const list = await fetchUserCoinRequests(12);
      setRequests(list);
    } catch {
      // keep existing state on transient error
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    let active = true;
    fetchCoinAuthStatus()
      .then((configured) => {
        if (active) setServerConfigured(configured);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleNext = (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg('');
    setNoticeMsg('');
    if (!isValidAmount) {
      setErrorMsg('Enter a valid virtual coin quantity between 10 and 1,000.');
      return;
    }
    setSelectedPending(null);
    setDraftRequestId(generateCoinRequestId());
    setAuthPassword('');
    setStep('authorize');
  };

  const handleOpenPending = (req: CoinRequest) => {
    setErrorMsg('');
    setNoticeMsg('');
    setSelectedPending(req);
    setDraftRequestId(req.requestId);
    setAmountInput(String(req.amount));
    setAuthPassword('');
    setStep('authorize');
  };

  const handleBackToAmount = () => {
    setErrorMsg('');
    setNoticeMsg('');
    setAuthPassword('');
    setSelectedPending(null);
    setDraftRequestId('');
    setStep('amount');
  };

  const handleAuthorizeAndApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNoticeMsg('');

    if (!authPassword) {
      setErrorMsg('Enter the Admin Authorization Password, or tap "Send Authorization to Admin".');
      return;
    }
    if (!profile) {
      setAuthPassword('');
      setNoticeMsg('Please sign in with your username and password first to credit coins to your wallet.');
      return;
    }
    if (verifying) return;

    setVerifying(true);
    try {
      const reqId = selectedPending
        ? selectedPending.requestId
        : draftRequestId || generateCoinRequestId();
      if (!selectedPending && !draftRequestId) setDraftRequestId(reqId);

      const result = await authorizeCoinRequestWithPassword({
        requestId: reqId,
        amount: activeAmount,
        note: note || `Request for ${activeAmount} virtual coins`,
        password: authPassword,
      });

      setAuthPassword('');
      applyProfileUpdate(result.user);
      setNote('');
      setSelectedPending(null);
      setDraftRequestId('');
      setStep('amount');
      showToast(`Approved +${activeAmount.toLocaleString()} virtual coins!`, 'gold');
      await loadRequests();
      onApproved?.();
    } catch (err) {
      setAuthPassword('');
      const msg = err instanceof Error ? err.message : 'Invalid authorization password';
      setErrorMsg(msg);
      showToast(msg, 'rose');
    } finally {
      setVerifying(false);
    }
  };

  const handleSendToAdmin = async () => {
    setErrorMsg('');
    setNoticeMsg('');
    if (selectedPending) {
      setNoticeMsg('This request is already pending in the Admin Panel.');
      return;
    }
    if (!profile) {
      setNoticeMsg('Please sign in with your username and password first to send a coin request.');
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      const reqId = draftRequestId || generateCoinRequestId();
      const created = await createCoinRequest(
        activeAmount,
        note || `Request for ${activeAmount} virtual coins`,
        reqId
      );
      setAuthPassword('');
      setNote('');
      setSelectedPending(created);
      setRequests((prev) => [created, ...prev.filter((r) => r.requestId !== created.requestId)]);
      setNoticeMsg(`Request for +${created.amount.toLocaleString()} virtual coins sent to Admin Panel.`);
      showToast(`Request sent to Admin Panel (+${created.amount} coins pending).`, 'blue');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send request to Admin Panel.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (val?: string) => {
    if (!val) return 'Just now';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return 'Recent';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const methodLabel = (method: CoinRequest['approvalMethod']) => {
    if (method === 'admin_panel') return 'Admin Panel';
    if (method === 'password_approval') return 'Password Approval';
    return 'Pending approval';
  };

  const passwordInputId = compact ? 'modal-admin-auth-password' : 'wallet-admin-auth-password';

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-purple-300 shrink-0" />
            <h3 className="font-display text-base font-bold text-white">
              Coin Authorization Request
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            {step === 'amount'
              ? 'Step 1 of 2: Enter the virtual coin quantity you want to request.'
              : 'Step 2 of 2: Optional admin password approval or send to Admin Panel.'}
          </p>
        </div>
        {step === 'authorize' && (
          <button
            type="button"
            onClick={handleBackToAmount}
            className="min-h-[36px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
        )}
      </div>

      {step === 'amount' ? (
        <form onSubmit={handleNext} className="space-y-3.5">
          <label className="block space-y-1.5">
            <span className="flex items-center justify-between text-xs font-medium text-slate-300">
              <span>Requested virtual coins</span>
              <span className="font-mono text-[11px] text-slate-400">
                {isValidAmount ? `${formatCoinRsReference(parsedAmount)} ref.` : '10 – 1,000'}
              </span>
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={10}
              max={1000}
              step={10}
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Enter quantity (10–1000)"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#0B0917] border border-white/12 focus:border-purple-500 focus:outline-none font-mono tabular-nums text-base text-white placeholder:text-slate-500 touch-manipulation"
            />
          </label>

          <div className="grid grid-cols-4 gap-2">
            {COIN_REQUEST_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => {
                  setAmountInput(String(amt));
                  setErrorMsg('');
                }}
                className={`min-h-[42px] rounded-xl border font-mono text-xs font-semibold transition-colors ${
                  parsedAmount === amt
                    ? 'bg-purple-600/30 border-purple-400 text-white'
                    : 'bg-[#0B0917] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                +{amt}
              </button>
            ))}
          </div>

          {!compact && (
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={140}
              placeholder="Optional note for admin (virtual points only)"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0917] border border-white/10 focus:border-purple-500 focus:outline-none text-base sm:text-sm text-white placeholder:text-slate-500 touch-manipulation"
            />
          )}

          {errorMsg && (
            <p
              role="alert"
              className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3.5 py-2.5"
            >
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors touch-manipulation"
          >
            Next
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-[#1A1334] to-[#11152A] border border-purple-400/30 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-slate-400">
                {selectedPending ? 'Pending coin request' : 'New coin request'}
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-white">
                +{activeAmount.toLocaleString()} coins
              </div>
            </div>
            <div className="text-right font-mono text-xs text-amber-300 shrink-0">
              <div>{formatCoinRsReference(activeAmount)}</div>
              <div className="text-[11px] text-slate-400">Non-redeemable</div>
            </div>
          </div>

          <form
            onSubmit={handleAuthorizeAndApprove}
            autoComplete="off"
            className="bg-[#0B0917] border border-amber-400/25 rounded-2xl p-4 space-y-3"
          >
            <label
              htmlFor={passwordInputId}
              className="text-xs font-semibold text-slate-100 flex items-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              Admin Authorization Password
              <span className="text-[11px] font-normal text-slate-400">(optional)</span>
            </label>

            <input
              id={passwordInputId}
              name="coin-admin-auth-code"
              type="password"
              inputMode="text"
              autoComplete="new-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              value={authPassword}
              onChange={(e) => {
                setAuthPassword(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Enter Admin Authorization Password"
              className="relative z-10 pointer-events-auto w-full min-h-[50px] px-3.5 rounded-xl bg-[#131024] border border-white/15 focus:border-amber-400 focus:outline-none text-base text-white caret-amber-400 placeholder:text-slate-500 touch-manipulation"
            />

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Only the admin should enter the secret password here. Input stays masked and is verified securely on the server.
            </p>

            {errorMsg && (
              <p
                role="alert"
                className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3.5 py-2.5"
              >
                {errorMsg}
              </p>
            )}

            {noticeMsg && (
              <div className="text-xs text-sky-200 bg-sky-500/10 border border-sky-400/25 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3">
                <span className="leading-relaxed">{noticeMsg}</span>
                {!profile && (
                  <button
                    type="button"
                    onClick={() => openAuthModal('signin')}
                    className="min-h-[34px] px-3 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold whitespace-nowrap shrink-0"
                  >
                    Sign In
                  </button>
                )}
              </div>
            )}

            {serverConfigured === false && (
              <p className="text-[11px] text-amber-200/80">
                Set COIN_AUTH_PASSWORD in Settings → Secrets to activate server password verification. You can still send the request to the Admin Panel below.
              </p>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="w-full min-h-[50px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm tracking-wide flex items-center justify-center gap-2 transition-colors disabled:opacity-55 touch-manipulation"
            >
              <CheckCircle2 className="w-4 h-4" />
              {verifying ? 'Verifying...' : 'AUTHORIZE & APPROVE'}
            </button>
          </form>

          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <div className="h-px flex-1 bg-white/10" />
            <span>or leave password blank</span>
            <div className="h-px flex-1 bg-white/10" />
          </div>

          <button
            type="button"
            onClick={handleSendToAdmin}
            disabled={submitting || Boolean(selectedPending)}
            className="w-full min-h-[48px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 touch-manipulation"
          >
            <Send className="w-4 h-4" />
            {selectedPending
              ? 'Pending in Admin Panel'
              : submitting
              ? 'Sending Request...'
              : 'Send Authorization to Admin'}
          </button>
        </div>
      )}

      {profile && (loading || requests.length > 0) && (
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-medium text-slate-400">Recent requests</div>
          {loading && requests.length === 0 ? (
            <div className="text-xs text-slate-500 py-2">Loading requests...</div>
          ) : (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
              {requests.slice(0, compact ? 4 : 10).map((req) => {
                const isPending = req.status === 'pending';
                return (
                  <div
                    key={req.requestId}
                    className="bg-[#0B0917] border border-white/[0.07] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-semibold text-white">
                        +{req.amount.toLocaleString()} coins{' '}
                        <span className="font-normal text-slate-500">
                          ({formatCoinRsReference(req.amount)})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {methodLabel(req.approvalMethod)} · {formatDate(req.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isPending && (
                        <button
                          type="button"
                          onClick={() => handleOpenPending(req)}
                          className="min-h-[30px] px-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-200 text-[11px] font-semibold"
                        >
                          Authorize
                        </button>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold shrink-0 ${
                          req.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                            : req.status === 'rejected'
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                            : 'bg-amber-400/15 text-amber-300 border border-amber-400/25'
                        }`}
                      >
                        {req.status === 'approved' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : req.status === 'rejected' ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        <span className="capitalize">{req.status}</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
