import React, { useCallback, useEffect, useState } from 'react';
import { Coins, Gift, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchCoinTransactions,
  fetchGameSessions,
  formatCoinRsReference,
  REFILL_THRESHOLD,
  SUPER_ADMIN_EASYPAISA,
  SUPER_ADMIN_USERNAME,
  todayKey,
} from '../lib/db';
import { CoinTransaction, GameSession } from '../types';

export const WalletView: React.FC = () => {
  const {
    firebaseUser,
    isVerified,
    profile,
    activeCoins,
    openAuthModal,
    claimDailyBonus,
    claimRefill,
    showToast,
  } = useAuth();

  const [tab, setTab] = useState<'ledger' | 'rounds'>('ledger');
  const [txs, setTxs] = useState<CoinTransaction[]>([]);
  const [sessions, setSessions] = useState<GameSession[]>([]);
  const [loading, setLoading] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!firebaseUser || !isVerified) return;
    setLoading(true);
    try {
      const [txList, roundList] = await Promise.all([
        fetchCoinTransactions(firebaseUser.uid, 35),
        fetchGameSessions(firebaseUser.uid, 25),
      ]);
      setTxs(txList);
      setSessions(roundList);
    } catch {
      // ignore offline display
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, isVerified]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, profile?.coins]);

  const claimedToday = profile?.lastDailyClaimAt === todayKey();
  const canRefill = !firebaseUser || !isVerified ? true : activeCoins < REFILL_THRESHOLD;

  const handleDaily = async () => {
    try {
      await claimDailyBonus();
      await loadHistory();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to claim bonus.', 'rose');
    }
  };

  const handleRefill = async () => {
    try {
      await claimRefill();
      await loadHistory();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Refill unavailable right now.', 'rose');
    }
  };

  const formatDate = (val: unknown) => {
    if (!val || typeof val !== 'object') return 'Just now';
    const ts = val as { toDate?: () => Date };
    if (typeof ts.toDate === 'function') {
      return ts.toDate().toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return 'Recent';
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-white">Virtual Coin Wallet</h1>
        <p className="text-sm text-slate-400">
          Entertainment points only — no real-money deposits, purchases, or withdrawals.
        </p>
      </div>

      {/* Balance Card */}
      <div className="bg-gradient-to-br from-[#191233] via-[#121026] to-[#0E0B1D] border border-white/[0.1] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="text-xs text-slate-400">
            {firebaseUser && isVerified ? 'Synced cloud balance' : 'Preview virtual balance'}
          </div>
          <div className="flex items-center gap-3">
            <Coins className="w-8 h-8 text-amber-400 shrink-0" />
            <span className="font-mono tabular-nums text-4xl sm:text-5xl font-bold text-white">
              {activeCoins.toLocaleString()}
            </span>
          </div>
          <p className="text-xs text-slate-300 font-mono tabular-nums">
            Reference value: {formatCoinRsReference(activeCoins)} (100 virtual coins = Rs. 10 · non-redeemable virtual points)
          </p>
          <p className="text-xs text-slate-400">
            {profile
              ? `Level ${profile.level} · ${profile.totalGamesPlayed} rounds · ${profile.totalWins} wins · Day ${profile.streak} streak`
              : 'New verified accounts receive exactly 100 free virtual coins once for entertainment gameplay.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {firebaseUser && isVerified ? (
            <button
              onClick={handleDaily}
              disabled={claimedToday}
              className="min-h-[46px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 transition-colors disabled:opacity-45"
            >
              <Gift className="w-4 h-4" />
              {claimedToday ? 'Daily Claimed' : 'Claim Daily Bonus'}
            </button>
          ) : (
            <button
              onClick={() => openAuthModal('signin')}
              className="min-h-[46px] px-5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm transition-colors"
            >
              Sign In to Sync Wallet
            </button>
          )}
          <button
            onClick={handleRefill}
            disabled={!canRefill}
            className="min-h-[46px] px-4 rounded-xl bg-[#1A1530] hover:bg-[#251E42] border border-white/10 text-slate-200 text-sm font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-40"
          >
            <RefreshCw className="w-4 h-4" />
            {!firebaseUser || !isVerified ? 'Reset Preview' : 'Free Refill'}
          </button>
        </div>
      </div>

      {/* Policy & Admin Contact Note */}
      <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-300">
        <div>
          <span className="font-semibold text-white">Virtual Entertainment Points Only.</span>{' '}
          No real-money betting, deposits, purchases, or withdrawals are enabled.
        </div>
        <div className="font-mono tabular-nums text-amber-300 shrink-0">
          Admin: {SUPER_ADMIN_USERNAME} · Easypaisa {SUPER_ADMIN_EASYPAISA}
        </div>
      </div>

      {/* Activity Tabs */}
      {firebaseUser && isVerified && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 p-1 rounded-xl bg-[#110E20] border border-white/[0.06] w-fit">
            <button
              onClick={() => setTab('ledger')}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors ${
                tab === 'ledger' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Coin Ledger
            </button>
            <button
              onClick={() => setTab('rounds')}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors ${
                tab === 'rounds' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Recent Rounds
            </button>
          </div>

          <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-400">Loading history...</div>
            ) : tab === 'ledger' ? (
              txs.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No coin transactions recorded yet. Play a game to start your ledger.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {txs.map((tx) => (
                    <div
                      key={tx.id}
                      className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-white truncate">{tx.note}</div>
                        <div className="text-xs text-slate-400">
                          {tx.type.replace('_', ' ')} · {formatDate(tx.createdAt)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className={`font-mono tabular-nums font-semibold ${
                            tx.amount >= 0 ? 'text-amber-300' : 'text-slate-400'
                          }`}
                        >
                          {tx.amount >= 0 ? `+${tx.amount.toLocaleString()}` : tx.amount.toLocaleString()}
                        </div>
                        <div className="font-mono tabular-nums text-[11px] text-slate-500">
                          Bal {tx.balanceAfter.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : sessions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No completed rounds yet. Launch any of the 12 games to record history.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-white truncate capitalize">
                        {s.gameId.replace(/-/g, ' ')} — {s.summary}
                      </div>
                      <div className="text-xs text-slate-400">
                        Entry {s.cost} · {s.multiplier}× · {formatDate(s.createdAt)}
                      </div>
                    </div>
                    <div
                      className={`font-mono tabular-nums font-semibold shrink-0 ${
                        s.outcome === 'win'
                          ? 'text-amber-300'
                          : s.outcome === 'push'
                          ? 'text-sky-300'
                          : 'text-slate-400'
                      }`}
                    >
                      {s.reward > 0 ? `+${s.reward.toLocaleString()}` : '0'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
