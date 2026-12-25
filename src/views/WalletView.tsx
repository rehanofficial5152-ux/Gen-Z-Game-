import React, { useCallback, useEffect, useState } from 'react';
import { Coins } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchCoinTransactions,
  fetchGameSessions,
  formatCoinRsReference,
  SUPER_ADMIN_EASYPAISA,
  SUPER_ADMIN_USERNAME,
} from '../lib/db';
import { CoinTransaction, GameSession } from '../types';
import { CoinRequestForm } from '../components/CoinRequestForm';

export const WalletView: React.FC = () => {
  const { profile, activeCoins, openBuyCoinsModal } = useAuth();

  const [tab, setTab] = useState<'ledger' | 'rounds'>('ledger');
  const [txs, setTxs] = useState<CoinTransaction[]>([]);
  const [sessions, setSessions] = useState<GameSession[]>([]);
  const [loading, setLoading] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!profile) {
      setTxs([]);
      setSessions([]);
      return;
    }
    setLoading(true);
    try {
      const [txList, roundList] = await Promise.all([
        fetchCoinTransactions(35),
        fetchGameSessions(25),
      ]);
      setTxs(txList);
      setSessions(roundList);
    } catch {
      // keep existing state on transient error
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, profile?.coins]);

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

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-white">Virtual Coin Wallet</h1>
        <p className="text-sm text-slate-400">
          Entertainment points only — no real-money deposits, purchases, or withdrawals.
        </p>
      </div>

      <div className="bg-gradient-to-br from-[#191233] via-[#121026] to-[#0E0B1D] border border-white/[0.1] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="text-xs text-slate-400">Virtual coin balance</div>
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
              ? `${profile.username} · Level ${profile.level} · ${profile.totalGamesPlayed} rounds · ${profile.totalWins} wins`
              : 'New accounts start with 0 virtual coins. Coins are added only through admin authorization.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={openBuyCoinsModal}
            className={`min-h-[46px] px-5 rounded-xl font-bold text-sm inline-flex items-center gap-2 transition-colors ${
              activeCoins === 0
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-lg shadow-amber-500/30 ring-2 ring-amber-300/60'
                : 'bg-[#1A1530] hover:bg-[#251E42] border border-amber-400/30 text-amber-300'
            }`}
          >
            <Coins className="w-4 h-4" />
            BUY COINS
          </button>
        </div>
      </div>

      <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-5 sm:p-6">
        <CoinRequestForm onApproved={loadHistory} />
      </div>

      <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-300">
        <div>
          <span className="font-semibold text-white">Virtual Entertainment Points Only.</span>{' '}
          No real-money betting, deposits, purchases, or withdrawals are enabled.
        </div>
        <div className="font-mono tabular-nums text-amber-300 shrink-0">
          Admin: {SUPER_ADMIN_USERNAME} · Easypaisa {SUPER_ADMIN_EASYPAISA}
        </div>
      </div>

      {profile && (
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
                  No coin transactions recorded yet.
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
                          {tx.type === 'coin_request'
                            ? 'Coin request'
                            : tx.type === 'refill'
                            ? 'Adjustment'
                            : tx.type.replace('_', ' ')}{' '}
                          · {formatDate(tx.createdAt)}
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
