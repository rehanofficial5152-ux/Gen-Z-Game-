import React, { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { AuthModal } from './components/AuthModal';
import { BuyCoinsModal } from './components/BuyCoinsModal';
import { HomeView } from './views/HomeView';
import { GamesView } from './views/GamesView';
import { WalletView } from './views/WalletView';
import { RanksView } from './views/RanksView';
import { ProfileView } from './views/ProfileView';
import { AdminView } from './views/AdminView';
import { GameStage } from './games/GameStage';
import { GameDefinition, NavView } from './types';

const AppShell: React.FC = () => {
  const { toast } = useAuth();
  const [activeView, setActiveView] = useState<NavView>('home');
  const [selectedGame, setSelectedGame] = useState<GameDefinition | null>(null);

  const navigate = (view: NavView) => {
    setSelectedGame(null);
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openGame = (game: GameDefinition) => {
    setSelectedGame(game);
    setActiveView('games');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className={selectedGame ? 'w-[100vw] h-[100dvh] overflow-hidden bg-[#06050D] text-slate-100' : 'min-h-screen bg-[#07060F] neon-grid-bg text-slate-100 flex flex-col'}>
      {selectedGame ? (
        <GameStage game={selectedGame} onBack={() => setSelectedGame(null)} />
      ) : (
        <>
          <TopBar activeView={activeView} onNavigate={navigate} />

          <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8 pt-6 md:pt-8 pb-24 md:pb-14">
            {activeView === 'home' ? (
              <HomeView onSelectGame={openGame} onNavigate={navigate} />
            ) : activeView === 'games' ? (
              <GamesView onSelectGame={openGame} />
            ) : activeView === 'wallet' ? (
              <WalletView />
            ) : activeView === 'ranks' ? (
              <RanksView />
            ) : activeView === 'admin' ? (
              <AdminView />
            ) : (
              <ProfileView onNavigate={navigate} />
            )}
          </main>

          <footer className="border-t border-white/[0.06] bg-[#06050D] pb-20 md:pb-6 pt-6 px-4 md:px-8">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
              <div className="space-y-1">
                <span className="font-display font-semibold text-white">GEN Z GAME</span>
                <p>
                  Reference: 100 virtual coins = Rs. 10 (non-redeemable virtual points). Entertainment only — no real-money betting, deposits, purchases, or withdrawals.
                </p>
              </div>
              <div className="flex items-center gap-5 whitespace-nowrap">
                <button onClick={() => navigate('games')} className="hover:text-white transition-colors">
                  Games
                </button>
                <button onClick={() => navigate('wallet')} className="hover:text-white transition-colors">
                  Wallet
                </button>
                <button onClick={() => navigate('ranks')} className="hover:text-white transition-colors">
                  Rankings
                </button>
                <button onClick={() => navigate('profile')} className="hover:text-white transition-colors">
                  Account
                </button>
                <button onClick={() => navigate('admin')} className="hover:text-amber-300 transition-colors">
                  Admin
                </button>
              </div>
            </div>
          </footer>

          <BottomNav activeView={activeView} onNavigate={navigate} />
        </>
      )}

      <AuthModal />
      <BuyCoinsModal />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed ${selectedGame ? 'top-14' : 'bottom-20 md:bottom-6'} right-4 left-4 sm:left-auto sm:max-w-sm z-50 px-4 py-3 rounded-xl border text-xs font-medium backdrop-blur-md animate-pop-in ${
            toast.tone === 'gold'
              ? 'bg-[#1F170B]/95 border-amber-400/35 text-amber-200'
              : toast.tone === 'blue'
              ? 'bg-[#0C192E]/95 border-sky-400/35 text-sky-200'
              : toast.tone === 'rose'
              ? 'bg-[#26111B]/95 border-rose-400/35 text-rose-200'
              : 'bg-[#18102C]/95 border-purple-400/35 text-purple-200'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
