import React, { useEffect, useState } from 'react';
import { ArrowLeft, Coins, HelpCircle, Volume2, VolumeX, X } from 'lucide-react';
import { GameDefinition } from '../types';
import { useAuth } from '../context/AuthContext';
import {
  NeonReelsGame,
  PegDropGame,
  PlayableGameProps,
  SkyRocketGame,
  StarGridGame,
} from './ArcadeGamesA';
import {
  CrownWheelGame,
  HiLoCardsGame,
  PulseDiceGame,
  VelvetBlackjackGame,
} from './ArcadeGamesB';
import {
  EchoMatchGame,
  NovaKenoGame,
  OrbitFlipGame,
  VaultClimbGame,
} from './ArcadeGamesC';

interface GameStageProps {
  game: GameDefinition;
  onBack: () => void;
}

export const GameStage: React.FC<GameStageProps> = ({ game, onBack }) => {
  const {
    activeCoins,
    soundEnabled,
    toggleSound,
    recordRound,
    gameConfigs,
    firebaseUser,
    openAuthModal,
    openBuyCoinsModal,
  } = useAuth();
  const [showRules, setShowRules] = useState(false);

  // Lock background scrolling while inside the full-screen game stage
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const cfg = gameConfigs[game.id];
  const minCost = cfg?.minCost ?? game.minCost;
  const maxCost = cfg?.maxCost ?? game.maxCost;
  const enabled = cfg ? cfg.enabled : true;

  const commonProps: PlayableGameProps = {
    gameId: game.id,
    minCost,
    maxCost,
    balance: activeCoins,
    soundEnabled,
    onSettle: recordRound,
  };

  const renderGame = () => {
    if (!enabled) {
      return (
        <div className="h-full flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#120F22] border border-white/[0.08] rounded-2xl p-6 text-center space-y-3">
            <h3 className="text-lg font-semibold text-white">Temporarily paused</h3>
            <p className="text-sm text-slate-400">
              An administrator has paused {game.title} for maintenance. Please choose another game.
            </p>
            <button
              onClick={onBack}
              className="min-h-[44px] px-5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold"
            >
              Back to Lobby
            </button>
          </div>
        </div>
      );
    }

    switch (game.id) {
      case 'sky-rocket':
        return <SkyRocketGame {...commonProps} />;
      case 'star-grid':
        return <StarGridGame {...commonProps} />;
      case 'neon-reels':
        return <NeonReelsGame {...commonProps} />;
      case 'peg-drop':
        return <PegDropGame {...commonProps} />;
      case 'velvet-blackjack':
        return <VelvetBlackjackGame {...commonProps} />;
      case 'hi-lo-cards':
        return <HiLoCardsGame {...commonProps} />;
      case 'pulse-dice':
        return <PulseDiceGame {...commonProps} />;
      case 'crown-wheel':
        return <CrownWheelGame {...commonProps} />;
      case 'orbit-flip':
        return <OrbitFlipGame {...commonProps} />;
      case 'nova-keno':
        return <NovaKenoGame {...commonProps} />;
      case 'vault-climb':
        return <VaultClimbGame {...commonProps} />;
      case 'echo-match':
      default:
        return <EchoMatchGame {...commonProps} />;
    }
  };

  return (
    <div className="fixed inset-0 z-40 w-[100vw] h-[100dvh] overflow-hidden game-stage-bg flex flex-col animate-game-enter">
      {/* Minimal Full-Screen HUD Header */}
      <header className="shrink-0 game-safe-top game-safe-x border-b border-white/[0.07] bg-[#07060F]/80 backdrop-blur-md">
        <div className="h-12 md:h-14 max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onBack}
              aria-label="Back to game lobby"
              className="min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden xs:inline sm:inline">Back</span>
            </button>
            <h1 className="font-display text-sm sm:text-base md:text-lg font-bold text-white truncate">
              {game.title}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => (activeCoins === 0 ? openBuyCoinsModal() : !firebaseUser ? openAuthModal('signin') : undefined)}
              aria-label={`Virtual coin balance ${activeCoins.toLocaleString()}`}
              className={`min-h-[36px] px-2.5 sm:px-3 rounded-xl border flex items-center gap-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap ${
                activeCoins === 0
                  ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                  : 'bg-[#16112B] border-amber-400/30 text-amber-300'
              }`}
            >
              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
              <span className="font-mono tabular-nums">{activeCoins.toLocaleString()}</span>
            </button>

            <button
              onClick={() => setShowRules(true)}
              aria-label="Game rules"
              className="min-h-[36px] min-w-[36px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-slate-300"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              onClick={toggleSound}
              aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              className="min-h-[36px] min-w-[36px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-slate-300"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-sky-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Zero Balance BUY COINS Prompt */}
      {activeCoins === 0 && (
        <div className="shrink-0 game-safe-x py-2 bg-gradient-to-r from-[#2A190B] via-[#1C1230] to-[#111936] border-b border-amber-400/40">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-semibold text-amber-100 truncate">
              You have 0 virtual coins left.
            </span>
            <button
              type="button"
              onClick={openBuyCoinsModal}
              className="min-h-[38px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              BUY COINS
            </button>
          </div>
        </div>
      )}

      {/* Full-Screen Playable Area (Portrait & Landscape Responsive) */}
      <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden game-safe-x game-safe-bottom py-2.5 md:py-4">
        <div className="max-w-6xl mx-auto h-full flex flex-col justify-center min-h-0">
          {renderGame()}
        </div>
      </main>

      {/* Floating Rules Overlay (never pushes game off-screen) */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="max-w-sm w-full bg-[#120F22] border border-white/10 rounded-2xl p-5 space-y-3 animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white">{game.title} Rules</h2>
              <button
                onClick={() => setShowRules(false)}
                aria-label="Close rules"
                className="min-h-[36px] min-w-[36px] rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">{game.rules}</p>
            <p className="text-xs text-slate-400 pt-2 border-t border-white/[0.08]">
              {game.subtitle} · {game.maxMultiplierLabel} · Virtual coins only (100 coins = Rs. 10 non-redeemable reference).
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
