import React, { useState } from 'react';
import { Coins, Gift, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FREE_COIN_PACKAGE_AMOUNT } from '../lib/db';

export const BuyCoinsModal: React.FC = () => {
  const {
    buyCoinsModalOpen,
    closeBuyCoinsModal,
    activeCoins,
    grantFreeCoins,
    showToast,
  } = useAuth();
  const [granting, setGranting] = useState(false);

  if (!buyCoinsModalOpen) return null;

  const handleGetFreeCoins = async () => {
    if (granting) return;
    setGranting(true);
    try {
      await grantFreeCoins();
      closeBuyCoinsModal();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not add virtual coins right now.',
        'rose'
      );
    } finally {
      setGranting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={closeBuyCoinsModal}
    >
      <div
        className="w-full sm:max-w-md bg-[#110E20] border border-white/12 rounded-t-3xl sm:rounded-2xl p-6 space-y-5 animate-pop-in"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="buy-coins-title"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 id="buy-coins-title" className="font-display text-xl font-bold text-white">
              Virtual Coin Package
            </h2>
            <p className="text-xs text-slate-400">
              Current balance:{' '}
              <span className="font-mono tabular-nums text-amber-300 font-semibold">
                {activeCoins.toLocaleString()} coins
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={closeBuyCoinsModal}
            aria-label="Close virtual coin package dialog"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 100 Virtual Coins Package Card */}
        <div className="bg-gradient-to-br from-[#1E143B] via-[#151129] to-[#23190B] border border-amber-400/35 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center shrink-0">
              <Coins className="w-7 h-7 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-2xl font-bold text-white leading-tight">
                {FREE_COIN_PACKAGE_AMOUNT} Virtual Coins
              </div>
              <div className="text-xs text-slate-300 mt-0.5">
                Instant entertainment gameplay pack
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono text-sm font-bold text-amber-300">Free</div>
            <div className="text-[11px] font-mono text-slate-400">Ref. Rs. 10</div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGetFreeCoins}
          disabled={granting}
          className="w-full min-h-[52px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
        >
          <Gift className="w-4 h-4" />
          {granting ? 'Adding Coins...' : 'GET FREE COINS'}
        </button>

        <div className="bg-[#0B0917] border border-white/[0.08] rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-slate-400 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <span>
            These coins are strictly virtual, non-transferable, and non-redeemable entertainment points. No real-money payments, Easypaisa deposits, or cash withdrawals exist in this app.
          </span>
        </div>
      </div>
    </div>
  );
};
