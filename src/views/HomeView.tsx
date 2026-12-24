import React, { useState } from 'react';
import { ArrowRight, Gift, ShieldCheck, Trophy } from 'lucide-react';
import { GAMES_CATALOG, HERO_BANNER_IMAGE } from '../data/games';
import { GameDefinition, NavView } from '../types';
import { GameArtwork } from '../components/GameArtwork';
import { useAuth } from '../context/AuthContext';
import { todayKey } from '../lib/db';

interface HomeViewProps {
  onSelectGame: (game: GameDefinition) => void;
  onNavigate: (view: NavView) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onSelectGame, onNavigate }) => {
  const {
    firebaseUser,
    profile,
    activeCoins,
    gameConfigs,
    announcements,
    openAuthModal,
    claimDailyBonus,
    openBuyCoinsModal,
    showToast,
  } = useAuth();
  const [heroImgError, setHeroImgError] = useState(false);
  const [claiming, setClaiming] = useState(false);

  const featuredGames = GAMES_CATALOG.filter((g) => {
    const cfg = gameConfigs[g.id];
    return cfg ? cfg.featured : g.featured;
  }).slice(0, 6);

  const arcadeGames = GAMES_CATALOG.filter((g) => !featuredGames.some((f) => f.id === g.id));
  const alreadyClaimedToday = profile?.lastDailyClaimAt === todayKey();

  const handleDailyClaim = async () => {
    if (!firebaseUser) {
      openAuthModal('signup');
      return;
    }
    setClaiming(true);
    try {
      await claimDailyBonus();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to claim daily bonus.', 'rose');
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="space-y-12 md:space-y-16">
      {activeCoins === 0 && (
        <div className="bg-gradient-to-r from-[#26180B] via-[#1B122E] to-[#121630] border border-amber-400/40 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-white">Your virtual coin balance is 0</div>
            <div className="text-xs text-slate-300">
              Open the 100 Virtual Coins package to get free entertainment points and keep playing.
            </div>
          </div>
          <button
            onClick={openBuyCoinsModal}
            className="min-h-[46px] px-6 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold whitespace-nowrap shrink-0 transition-colors"
          >
            BUY COINS
          </button>
        </div>
      )}

      {/* Live Admin Announcements */}
      {announcements.length > 0 && (
        <div className="bg-[#120F22] border border-purple-500/20 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="space-y-0.5">
            <span className="font-semibold text-white">{announcements[0].title}</span>
            <span className="hidden sm:inline text-slate-500 mx-2">·</span>
            <span className="block sm:inline text-slate-300">{announcements[0].body}</span>
          </div>
          <button
            onClick={() => onNavigate('games')}
            className="text-sky-400 hover:text-sky-300 font-semibold whitespace-nowrap self-start sm:self-center"
          >
            Browse games
          </button>
        </div>
      )}

      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6 py-2 lg:py-8">
          <p className="text-xs font-medium text-sky-400 tracking-wide">
            Virtual Entertainment Arena · 12 Original Games
          </p>
          <h1
            className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.08] text-white"
            style={{ textWrap: 'balance' }}
          >
            Play neon arcade classics with virtual coins.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
            Built for fast mobile play and desktop focus. Launch Sky Rocket, sweep Star Grid, spin Neon Reels, or challenge the Velvet Blackjack table using free entertainment points.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={() => onSelectGame(GAMES_CATALOG[0])}
              className="min-h-[48px] px-6 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              Play Sky Rocket
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate('games')}
              className="min-h-[48px] px-5 rounded-xl bg-[#141026] hover:bg-[#1E1838] border border-white/10 text-slate-200 text-sm font-medium transition-colors whitespace-nowrap"
            >
              Explore All 12 Games
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-white/[0.08] bg-[#110E20] min-h-[240px] sm:min-h-[320px] lg:min-h-[380px] relative">
          {!heroImgError ? (
            <img
              src={HERO_BANNER_IMAGE}
              alt="GEN Z GAME geometric neon arcade centerpiece"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#1C1036] via-[#0B1228] to-[#1D150A] flex items-center justify-center p-8 text-center">
              <span className="font-display text-3xl font-bold text-white">GEN Z GAME</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#07060F]/80 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-4 text-xs text-slate-200">
            <span>Zero real-money wagering · Entertainment only</span>
            <span className="font-mono tabular-nums text-amber-300 font-semibold">
              {activeCoins.toLocaleString()} coins
            </span>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Stat Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#110E20] border border-white/[0.07] rounded-2xl p-4 sm:p-5 space-y-1">
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white">12</div>
          <div className="text-xs text-slate-400">Playable arcade games</div>
        </div>
        <div className="bg-[#110E20] border border-white/[0.07] rounded-2xl p-4 sm:p-5 space-y-1">
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-amber-300">
            {activeCoins.toLocaleString()}
          </div>
          <div className="text-xs text-slate-400">
            {firebaseUser ? 'Your virtual coin balance' : 'Preview coin balance'}
          </div>
        </div>
        <div className="bg-[#110E20] border border-white/[0.07] rounded-2xl p-4 sm:p-5 space-y-1">
          <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-sky-300">
            {profile ? `Lv.${profile.level}` : '100 = Rs. 10'}
          </div>
          <div className="text-xs text-slate-400">
            {profile ? `${profile.totalWins} total wins` : 'Non-redeemable reference'}
          </div>
        </div>
        <div className="bg-[#110E20] border border-white/[0.07] rounded-2xl p-4 sm:p-5 space-y-1 flex flex-col justify-between">
          <button
            onClick={handleDailyClaim}
            disabled={claiming || alreadyClaimedToday}
            className="text-left group disabled:opacity-60"
          >
            <div className="flex items-center gap-2 text-purple-300 font-semibold text-sm">
              <Gift className="w-4 h-4 shrink-0" />
              <span>
                {!firebaseUser
                  ? 'Join for Bonus'
                  : alreadyClaimedToday
                  ? 'Claimed Today'
                  : 'Claim Daily Coins'}
              </span>
            </div>
            <div className="text-xs text-slate-400 mt-1">
              {!firebaseUser
                ? 'Save wallet & rank globally'
                : alreadyClaimedToday
                ? `Streak: Day ${profile?.streak ?? 1}`
                : '+250 to +1,000 virtual coins'}
            </div>
          </button>
        </div>
      </section>

      {/* Featured Games Grid */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Featured Arena
            </h2>
            <p className="text-sm text-slate-400">
              Hand-crafted flagship games ready for instant play.
            </p>
          </div>
          <button
            onClick={() => onNavigate('games')}
            className="text-sm font-medium text-sky-400 hover:text-sky-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            View all
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {featuredGames.map((game) => {
            const paused = gameConfigs[game.id]?.enabled === false;
            return (
              <button
                key={game.id}
                onClick={() => onSelectGame(game)}
                className="group text-left bg-[#110E20] hover:bg-[#16122A] border border-white/[0.08] hover:border-purple-500/40 rounded-2xl overflow-hidden transition-colors flex flex-col"
              >
                <GameArtwork game={game} className="aspect-[4/3] w-full" />
                <div className="p-4 sm:p-5 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <h3 className="text-lg font-semibold text-white">{game.title}</h3>
                    <p className="text-xs text-slate-400 line-clamp-2">{game.description}</p>
                  </div>
                  <div className="pt-3 flex items-center justify-between text-xs text-slate-400">
                    <span>
                      {game.subtitle} · {game.maxMultiplierLabel}
                    </span>
                    <span className={paused ? 'text-rose-400' : 'text-amber-300 font-medium'}>
                      {paused ? 'Paused' : 'Play'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* More Arcade Classics */}
      <section className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            More Originals
          </h2>
          <p className="text-sm text-slate-400">
            Quick-session strategy, dice, cards, and memory challenges.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {arcadeGames.map((game) => (
            <button
              key={game.id}
              onClick={() => onSelectGame(game)}
              className="group text-left bg-[#110E20] hover:bg-[#16122A] border border-white/[0.08] hover:border-sky-400/40 rounded-2xl overflow-hidden transition-colors"
            >
              <GameArtwork game={game} className="aspect-[4/3] w-full" />
              <div className="p-3.5 space-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-white truncate">
                  {game.title}
                </h3>
                <p className="text-xs text-slate-400 truncate">
                  {game.subtitle} · {game.maxMultiplierLabel}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Bottom Trust / Action Band */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-white/[0.07] pt-10">
        <div className="space-y-2">
          <ShieldCheck className="w-5 h-5 text-purple-400" />
          <h3 className="text-base font-semibold text-white">Virtual Entertainment Only</h3>
          <p className="text-sm text-slate-400">
            Coins carry zero real-world monetary value. No deposits, withdrawals, or real-money wagering exist on this platform.
          </p>
        </div>
        <div className="space-y-2">
          <Gift className="w-5 h-5 text-amber-400" />
          <h3 className="text-base font-semibold text-white">Daily Free Coin Check-Ins</h3>
          <p className="text-sm text-slate-400">
            Build daily streaks to collect up to 1,000 bonus coins per day, or open the 100 Virtual Coins package anytime your balance hits zero.
          </p>
        </div>
        <div className="space-y-2">
          <Trophy className="w-5 h-5 text-sky-400" />
          <h3 className="text-base font-semibold text-white">Verified Cloud Leaderboards</h3>
          <p className="text-sm text-slate-400">
            Sign in with Google or email to sync your virtual coin wallet, personal bests, and global rank across every device.
          </p>
        </div>
      </section>
    </div>
  );
};
