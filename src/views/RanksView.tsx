import React, { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { fetchLeaderboard } from '../lib/db';
import { LeaderboardEntry } from '../types';
import { AVATAR_GRADIENTS } from '../data/games';
import { useAuth } from '../context/AuthContext';

export const RanksView: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchLeaderboard(25)
      .then((rows) => {
        if (active) setEntries(rows);
      })
      .catch(() => {
        if (active) setError('Leaderboard could not be loaded right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-white">Global Rankings</h1>
        <p className="text-sm text-slate-400">
          Top players ranked by virtual entertainment coin balance. No private data is shown.
        </p>
      </div>

      <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-400">Loading rankings...</div>
        ) : error ? (
          <div className="p-10 text-center text-sm text-rose-300">{error}</div>
        ) : entries.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Trophy className="w-8 h-8 text-amber-400 mx-auto" />
            <p className="text-sm text-slate-300">No ranked players yet.</p>
            <p className="text-xs text-slate-500">Sign in and play a round to claim the #1 spot.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                  <th className="py-3.5 px-4 font-medium">Rank</th>
                  <th className="py-3.5 px-4 font-medium">Player</th>
                  <th className="py-3.5 px-4 font-medium text-right">Level</th>
                  <th className="py-3.5 px-4 font-medium text-right">Wins</th>
                  <th className="py-3.5 px-4 font-medium text-right">Virtual Coins</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-sm">
                {entries.map((entry, idx) => {
                  const isYou = firebaseUser?.uid === entry.uid;
                  const grad = AVATAR_GRADIENTS[entry.avatarColor] || AVATAR_GRADIENTS.purple;
                  return (
                    <tr
                      key={entry.uid}
                      className={isYou ? 'bg-purple-500/10' : 'hover:bg-white/[0.02]'}
                    >
                      <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-slate-300">
                        <span className={idx < 3 ? 'text-amber-300' : ''}>#{idx + 1}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-8 h-8 rounded-lg bg-gradient-to-br ${grad} flex items-center justify-center text-xs font-bold text-white shrink-0`}
                          >
                            {entry.username.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="font-medium text-white truncate max-w-[160px]">
                            {entry.username}
                            {isYou && (
                              <span className="text-xs text-sky-400 ml-1.5">(You)</span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-300">
                        {entry.level}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-300">
                        {entry.totalWins}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-amber-300">
                        {entry.coins.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
