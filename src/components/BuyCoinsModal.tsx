import React from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CoinRequestForm } from './CoinRequestForm';

export const BuyCoinsModal: React.FC = () => {
  const { buyCoinsModalOpen, closeBuyCoinsModal, activeCoins } = useAuth();

  if (!buyCoinsModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 overflow-y-auto"
      onClick={closeBuyCoinsModal}
    >
      <div
        className="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain bg-[#110E20] border border-white/12 rounded-t-3xl sm:rounded-2xl p-6 pb-8 sm:pb-6 space-y-5 animate-pop-in"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="buy-coins-title"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 id="buy-coins-title" className="font-display text-xl font-bold text-white">
              Request Virtual Coins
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
            aria-label="Close coin request dialog"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <CoinRequestForm compact onApproved={closeBuyCoinsModal} />

        <div className="bg-[#0B0917] border border-white/[0.08] rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-slate-400 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <span>
            Requests stay pending until approved by the admin or verified with the Admin Authorization Password. Coins are virtual, non-transferable, and non-redeemable with no real-money deposits, payments, or withdrawals.
          </span>
        </div>
      </div>
    </div>
  );
};
