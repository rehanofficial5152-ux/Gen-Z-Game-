import React from 'react';
import { Coins } from 'lucide-react';
import { NavView } from '../types';
import { useAuth } from '../context/AuthContext';

interface TopBarProps {
  activeView: NavView;
  onNavigate: (view: NavView) => void;
}

export const TopBar: React.FC<TopBarProps> = ({ activeView, onNavigate }) => {
  const { firebaseUser, activeCoins, isAdmin, superAdminSession, openAuthModal } = useAuth();

  const links: { id: NavView; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'games', label: 'Games' },
    { id: 'wallet', label: 'Wallet' },
    { id: 'ranks', label: 'Ranks' },
    ...(isAdmin || superAdminSession ? [{ id: 'admin' as NavView, label: 'Admin' }] : []),
  ];

  return (
    <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#07060F]/88 backdrop-blur-md border-b border-white/[0.07]">
      <div className="max-w-7xl mx-auto h-full px-4 md:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          onClick={() => onNavigate('home')}
          className="font-display text-lg md:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 rounded-md"
        >
          GEN Z GAME
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {links.map((link) => {
            const active = activeView === link.id;
            return (
              <button
                key={link.id}
                onClick={() => onNavigate(link.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {link.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[20px] h-[2px] bg-gradient-to-r from-purple-500 via-sky-400 to-amber-400" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action control */}
        <div className="flex items-center shrink-0">
          {firebaseUser ? (
            <button
              onClick={() => onNavigate('wallet')}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#141026] hover:bg-[#1B1633] border border-amber-400/25 flex items-center gap-2 text-amber-300 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              aria-label="Open virtual coin wallet"
            >
              <Coins className="w-4 h-4 shrink-0 text-amber-400" />
              <span className="font-mono tabular-nums">{activeCoins.toLocaleString()}</span>
            </button>
          ) : (
            <button
              onClick={() => openAuthModal('signin')}
              className="min-h-[40px] px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
