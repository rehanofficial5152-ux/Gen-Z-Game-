import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { GAMES_CATALOG } from '../data/games';
import { GameCategory, GameDefinition } from '../types';
import { GameArtwork } from '../components/GameArtwork';
import { useAuth } from '../context/AuthContext';

interface GamesViewProps {
  onSelectGame: (game: GameDefinition) => void;
}

const CATEGORIES: { id: 'all' | GameCategory; label: string }[] = [
  { id: 'all', label: 'All (12)' },
  { id: 'crash', label: 'Crash' },
  { id: 'cards', label: 'Cards' },
  { id: 'grid', label: 'Grid' },
  { id: 'reels', label: 'Reels' },
  { id: 'arcade', label: 'Arcade' },
];

export const GamesView: React.FC<GamesViewProps> = ({ onSelectGame }) => {
  const { gameConfigs } = useAuth();
  const [filter, setFilter] = useState<'all' | GameCategory>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GAMES_CATALOG.filter((g) => {
      const catMatch = filter === 'all' || g.category === filter;
      const textMatch =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [filter, search]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-white">All Games</h1>
        <p className="text-sm text-slate-400">
          Twelve original virtual coin games optimized for mobile and desktop play.
        </p>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setFilter(cat.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filter === cat.id
                  ? 'bg-purple-600 text-white'
                  : 'bg-[#120F22] text-slate-400 hover:text-white border border-white/[0.06]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative md:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search games..."
            className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-[#120F22] border border-white/10 focus:border-purple-500 focus:outline-none text-sm text-white placeholder:text-slate-500"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm text-slate-300">No games match your filter.</p>
          <button
            onClick={() => {
              setFilter('all');
              setSearch('');
            }}
            className="text-xs text-sky-400 hover:text-sky-300 font-semibold"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filtered.map((game) => {
            const cfg = gameConfigs[game.id];
            const paused = cfg?.enabled === false;
            const minCost = cfg?.minCost ?? game.minCost;
            return (
              <button
                key={game.id}
                onClick={() => onSelectGame(game)}
                className="group text-left bg-[#110E20] hover:bg-[#16122A] border border-white/[0.08] hover:border-purple-500/40 rounded-2xl overflow-hidden transition-colors flex flex-col"
              >
                <GameArtwork game={game} className="aspect-[4/3] w-full" />
                <div className="p-4 sm:p-5 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <h2 className="text-lg font-semibold text-white">{game.title}</h2>
                    <p className="text-xs text-slate-400 line-clamp-2">{game.description}</p>
                  </div>
                  <div className="pt-2 flex items-center justify-between text-xs text-slate-400">
                    <span className="font-mono tabular-nums">
                      Min {minCost} · {game.maxMultiplierLabel}
                    </span>
                    <span className={paused ? 'text-rose-400 font-medium' : 'text-amber-300 font-medium'}>
                      {paused ? 'Paused' : 'Play'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
