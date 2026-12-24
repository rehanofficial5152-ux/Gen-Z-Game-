import React, { useState } from 'react';
import {
  Coins,
  Crown,
  Diamond,
  Flame,
  Lock,
  Moon,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Zap,
} from 'lucide-react';
import { BetControls } from './BetControls';
import { PlayableGameProps } from './ArcadeGamesA';
import { soundFx } from '../lib/sound';

// =========================================================================
// 9. ORBIT FLIP (Heads / Tails 50/50 Toss)
// =========================================================================
export const OrbitFlipGame: React.FC<PlayableGameProps> = ({
  gameId,
  minCost,
  maxCost,
  balance,
  soundEnabled,
  onSettle,
}) => {
  const [cost, setCost] = useState(Math.max(minCost, 50));
  const [pick, setPick] = useState<'solar' | 'nova'>('solar');
  const [flipping, setFlipping] = useState(false);
  const [result, setResult] = useState<'solar' | 'nova' | null>(null);
  const [streak, setStreak] = useState(0);

  const flip = () => {
    if (flipping || cost > balance || cost < minCost) return;
    setFlipping(true);
    soundFx.click(soundEnabled);

    setTimeout(async () => {
      const landed: 'solar' | 'nova' = Math.random() < 0.5 ? 'solar' : 'nova';
      const win = landed === pick;
      const reward = win ? Math.round(cost * 1.96) : 0;
      setResult(landed);
      setStreak((s) => (win ? s + 1 : 0));
      setFlipping(false);
      if (win) soundFx.win(soundEnabled);
      else soundFx.loss(soundEnabled);

      await onSettle({
        gameId,
        cost,
        reward,
        multiplier: win ? 1.96 : 0,
        outcome: win ? 'win' : 'loss',
        summary: `Landed ${landed === 'solar' ? 'Solar' : 'Nova'}`,
        scoreValue: reward,
      });
    }, 550);
  };

  const displayFace = result ?? pick;

  return (
    <div className="game-layout-grid">
      <div className="bg-[#0B0917] border border-white/[0.08] rounded-2xl p-4 sm:p-6 flex flex-col items-center justify-center gap-4 min-h-[210px]">
        <div
          className={`w-28 h-28 sm:w-36 sm:h-36 rounded-full border-4 flex flex-col items-center justify-center gap-1 transition-transform duration-500 ${
            flipping ? 'scale-90 rotate-180' : 'scale-100'
          } ${
            displayFace === 'solar'
              ? 'bg-amber-500/15 border-amber-400 text-amber-300'
              : 'bg-purple-500/20 border-purple-400 text-purple-200'
          }`}
        >
          {displayFace === 'solar' ? <Sun className="w-12 h-12" /> : <Moon className="w-12 h-12" />}
          <span className="text-xs font-semibold">
            {displayFace === 'solar' ? 'Solar' : 'Nova'}
          </span>
        </div>
        <div className="text-center space-y-1">
          <p className="text-sm text-slate-200">
            {result === null
              ? 'Choose Solar or Nova for a 1.96× return.'
              : result === pick
              ? `Matched ${result === 'solar' ? 'Solar' : 'Nova'}! +${Math.round(cost * 1.96).toLocaleString()} coins.`
              : `Landed on ${result === 'solar' ? 'Solar' : 'Nova'}. Try again.`}
          </p>
          <p className="text-xs font-mono tabular-nums text-amber-300">Streak: {streak}</p>
        </div>
      </div>

      <div className="bg-[#120F22] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
        <div className="space-y-5">
          <BetControls
            cost={cost}
            minCost={minCost}
            maxCost={maxCost}
            balance={balance}
            disabled={flipping}
            onChange={setCost}
          />
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={flipping}
              onClick={() => setPick('solar')}
              className={`min-h-[48px] rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                pick === 'solar'
                  ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                  : 'bg-white/[0.03] border-white/10 text-slate-400'
              }`}
            >
              <Sun className="w-4 h-4" />
              Solar
            </button>
            <button
              type="button"
              disabled={flipping}
              onClick={() => setPick('nova')}
              className={`min-h-[48px] rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                pick === 'nova'
                  ? 'bg-purple-500/25 border-purple-400 text-purple-200'
                  : 'bg-white/[0.03] border-white/10 text-slate-400'
              }`}
            >
              <Moon className="w-4 h-4" />
              Nova
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={flip}
          disabled={flipping || cost > balance || cost < minCost}
          className="w-full min-h-[52px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Coins className="w-4 h-4" />
          {flipping ? 'Flipping...' : 'Flip Coin'}
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// 10. NOVA KENO (25-Number Pick 5)
// =========================================================================
const KENO_PAYTABLE: Record<number, number> = { 0: 0, 1: 0, 2: 1.5, 3: 4, 4: 12, 5: 35 };

export const NovaKenoGame: React.FC<PlayableGameProps> = ({
  gameId,
  minCost,
  maxCost,
  balance,
  soundEnabled,
  onSettle,
}) => {
  const [cost, setCost] = useState(Math.max(minCost, 50));
  const [picked, setPicked] = useState<number[]>([3, 7, 13, 18, 22]);
  const [drawn, setDrawn] = useState<number[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [status, setStatus] = useState('Pick 5 numbers from 1–25 and draw.');

  const toggle = (n: number) => {
    if (drawing) return;
    soundFx.click(soundEnabled);
    setDrawn([]);
    setPicked((prev) => {
      if (prev.includes(n)) return prev.filter((x) => x !== n);
      if (prev.length >= 5) return [...prev.slice(1), n];
      return [...prev, n];
    });
  };

  const quickPick = () => {
    if (drawing) return;
    const pool = new Set<number>();
    while (pool.size < 5) pool.add(Math.floor(Math.random() * 25) + 1);
    setPicked(Array.from(pool));
    setDrawn([]);
    soundFx.flip(soundEnabled);
  };

  const startDraw = () => {
    if (drawing || picked.length !== 5 || cost > balance || cost < minCost) return;
    setDrawing(true);
    setDrawn([]);
    const pool = new Set<number>();
    while (pool.size < 7) pool.add(Math.floor(Math.random() * 25) + 1);
    const list = Array.from(pool);

    let i = 0;
    const timer = setInterval(async () => {
      i += 1;
      const slice = list.slice(0, i);
      setDrawn(slice);
      soundFx.tick(soundEnabled);
      if (i >= list.length) {
        clearInterval(timer);
        setDrawing(false);
        const hits = picked.filter((n) => list.includes(n)).length;
        const mult = KENO_PAYTABLE[hits] || 0;
        const reward = Math.round(cost * mult);
        if (reward > 0) soundFx.win(soundEnabled);
        else soundFx.loss(soundEnabled);
        setStatus(
          `Matched ${hits} of 5 · ${mult}×${reward > 0 ? ` (+${reward.toLocaleString()} coins)` : ''}`
        );
        await onSettle({
          gameId,
          cost,
          reward,
          multiplier: mult,
          outcome: reward >= cost ? 'win' : 'loss',
          summary: `${hits}/5 Keno matches (${mult}×)`,
          scoreValue: reward,
        });
      }
    }, 150);
  };

  return (
    <div className="game-layout-grid">
      <div className="bg-[#0B0917] border border-white/[0.08] rounded-2xl p-3.5 sm:p-5 flex flex-col justify-center gap-3 min-h-0">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300">{status}</span>
          <button
            type="button"
            onClick={quickPick}
            disabled={drawing}
            className="text-sky-400 hover:text-sky-300 font-semibold whitespace-nowrap"
          >
            Quick Pick
          </button>
        </div>
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2 w-full max-w-[330px] mx-auto">
          {Array.from({ length: 25 }).map((_, i) => {
            const n = i + 1;
            const isPicked = picked.includes(n);
            const isDrawn = drawn.includes(n);
            const isHit = isPicked && isDrawn;
            return (
              <button
                key={n}
                type="button"
                onClick={() => toggle(n)}
                disabled={drawing}
                className={`aspect-square min-h-[38px] sm:min-h-[42px] rounded-xl font-mono tabular-nums text-xs sm:text-sm font-semibold border transition-colors ${
                  isHit
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : isDrawn
                    ? 'bg-sky-500/25 text-sky-200 border-sky-400/50'
                    : isPicked
                    ? 'bg-purple-600/35 text-white border-purple-400'
                    : 'bg-[#17132B] text-slate-300 border-white/[0.08] hover:bg-[#221C3E]'
                }`}
              >
                {n}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-400">
          <span>2 hits: 1.5×</span>
          <span>3 hits: 4×</span>
          <span>4 hits: 12×</span>
          <span className="text-amber-300">5 hits: 35×</span>
        </div>
      </div>

      <div className="bg-[#120F22] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
        <BetControls
          cost={cost}
          minCost={minCost}
          maxCost={maxCost}
          balance={balance}
          disabled={drawing}
          onChange={setCost}
        />
        <button
          type="button"
          onClick={startDraw}
          disabled={drawing || picked.length !== 5 || cost > balance || cost < minCost}
          className="w-full min-h-[52px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm disabled:opacity-50"
        >
          {drawing ? 'Drawing...' : `Draw 7 Orbs (${picked.length}/5 picked)`}
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// 11. VAULT CLIMB (6-Floor Safe Door Tower)
// =========================================================================
const FLOOR_MULTS = [1.45, 2.2, 3.3, 5.1, 8.2, 15.0];

export const VaultClimbGame: React.FC<PlayableGameProps> = ({
  gameId,
  minCost,
  maxCost,
  balance,
  soundEnabled,
  onSettle,
}) => {
  const [cost, setCost] = useState(Math.max(minCost, 50));
  const [phase, setPhase] = useState<'ready' | 'playing' | 'won' | 'lost'>('ready');
  const [floor, setFloor] = useState(0); // 0 to 6 cleared
  const [traps, setTraps] = useState<number[]>([]);
  const [picks, setPicks] = useState<number[]>([]);
  const [status, setStatus] = useState('Reach the summit by choosing safe vault doors.');

  const start = () => {
    if (cost > balance || cost < minCost) return;
    setTraps(Array.from({ length: 6 }, () => Math.floor(Math.random() * 3)));
    setPicks([]);
    setFloor(0);
    setPhase('playing');
    setStatus('Pick 1 of 3 doors on Floor 1.');
    soundFx.click(soundEnabled);
  };

  const chooseDoor = async (floorIdx: number, doorIdx: number) => {
    if (phase !== 'playing' || floorIdx !== floor) return;
    const nextPicks = [...picks, doorIdx];
    setPicks(nextPicks);

    if (traps[floorIdx] === doorIdx) {
      setPhase('lost');
      setStatus(`Locked on Floor ${floorIdx + 1}. Round over.`);
      soundFx.loss(soundEnabled);
      await onSettle({
        gameId,
        cost,
        reward: 0,
        multiplier: 0,
        outcome: 'loss',
        summary: `Locked on floor ${floorIdx + 1}`,
        scoreValue: 0,
      });
      return;
    }

    soundFx.flip(soundEnabled);
    const nextFloor = floor + 1;
    setFloor(nextFloor);
    if (nextFloor >= 6) {
      const m = FLOOR_MULTS[5];
      const reward = Math.round(cost * m);
      setPhase('won');
      setStatus(`Summit cleared! +${reward.toLocaleString()} coins (${m}×).`);
      soundFx.win(soundEnabled);
      await onSettle({
        gameId,
        cost,
        reward,
        multiplier: m,
        outcome: 'win',
        summary: `Cleared all 6 floors (${m}×)`,
        scoreValue: reward,
      });
    } else {
      setStatus(`Safe! Ready for Floor ${nextFloor + 1} (${FLOOR_MULTS[nextFloor]}×).`);
    }
  };

  const collect = async () => {
    if (phase !== 'playing' || floor === 0) return;
    const m = FLOOR_MULTS[floor - 1];
    const reward = Math.round(cost * m);
    setPhase('won');
    setStatus(`Collected +${reward.toLocaleString()} coins at Floor ${floor}.`);
    soundFx.win(soundEnabled);
    await onSettle({
      gameId,
      cost,
      reward,
      multiplier: m,
      outcome: 'win',
      summary: `Collected on floor ${floor} (${m}×)`,
      scoreValue: reward,
    });
  };

  const curMult = floor > 0 ? FLOOR_MULTS[floor - 1] : 1;

  return (
    <div className="game-layout-grid">
      <div className="bg-[#0B0917] border border-white/[0.08] rounded-2xl p-3.5 sm:p-5 flex flex-col justify-center gap-2.5 min-h-0">
        <p className="text-xs text-slate-300 text-center">{status}</p>
        <div className="space-y-1.5 w-full max-w-[360px] mx-auto">
          {[5, 4, 3, 2, 1, 0].map((fIdx) => {
            const isActive = phase === 'playing' && floor === fIdx;
            const pickedDoor = picks[fIdx];
            const trapDoor = traps[fIdx];
            const revealed = fIdx < picks.length || phase === 'lost' || phase === 'won';
            return (
              <div key={fIdx} className="grid grid-cols-[54px_1fr_1fr_1fr] gap-2 items-center">
                <span className="font-mono tabular-nums text-xs text-slate-400">
                  {FLOOR_MULTS[fIdx]}×
                </span>
                {[0, 1, 2].map((dIdx) => {
                  const isTrap = revealed && trapDoor === dIdx;
                  const isSafePick = pickedDoor === dIdx && trapDoor !== dIdx;
                  return (
                    <button
                      key={dIdx}
                      type="button"
                      disabled={!isActive}
                      onClick={() => chooseDoor(fIdx, dIdx)}
                      className={`min-h-[44px] rounded-xl border flex items-center justify-center transition-colors ${
                        isSafePick
                          ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                          : isTrap && pickedDoor === dIdx
                          ? 'bg-rose-500/25 border-rose-400 text-rose-300'
                          : isTrap
                          ? 'bg-rose-950/40 border-rose-500/20 text-rose-400/60'
                          : isActive
                          ? 'bg-purple-600/20 hover:bg-purple-600/35 border-purple-400/50 text-purple-200'
                          : 'bg-[#151228] border-white/[0.06] text-slate-600'
                      }`}
                    >
                      {isSafePick ? (
                        <ShieldCheck className="w-4 h-4" />
                      ) : isTrap ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        <span className="text-xs font-mono">{dIdx + 1}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-[#120F22] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
        <BetControls
          cost={cost}
          minCost={minCost}
          maxCost={maxCost}
          balance={balance}
          disabled={phase === 'playing'}
          onChange={setCost}
        />

        {phase === 'playing' ? (
          <button
            type="button"
            disabled={floor === 0}
            onClick={collect}
            className="w-full min-h-[52px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm disabled:opacity-40"
          >
            Collect {Math.round(cost * curMult).toLocaleString()} Coins
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            disabled={cost > balance || cost < minCost}
            className="w-full min-h-[52px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm disabled:opacity-50"
          >
            {phase === 'ready' ? 'Start Climb' : 'Climb Again'}
          </button>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// 12. ECHO MATCH (6-Pair Memory Sprint)
// =========================================================================
const PAIR_ICONS = [
  { id: 'crown', icon: Crown, color: 'text-amber-300' },
  { id: 'diamond', icon: Diamond, color: 'text-purple-300' },
  { id: 'star', icon: Star, color: 'text-sky-300' },
  { id: 'flame', icon: Flame, color: 'text-rose-400' },
  { id: 'zap', icon: Zap, color: 'text-cyan-300' },
  { id: 'sparkles', icon: Sparkles, color: 'text-fuchsia-300' },
];

interface MemTile {
  key: number;
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

function buildDeck(): MemTile[] {
  const doubled = [...PAIR_ICONS, ...PAIR_ICONS].map((item, idx) => ({
    key: idx,
    ...item,
  }));
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled;
}

const MAX_MOVES = 14;

export const EchoMatchGame: React.FC<PlayableGameProps> = ({
  gameId,
  minCost,
  maxCost,
  balance,
  soundEnabled,
  onSettle,
}) => {
  const [cost, setCost] = useState(Math.max(minCost, 50));
  const [phase, setPhase] = useState<'ready' | 'playing' | 'won' | 'lost'>('ready');
  const [deck, setDeck] = useState<MemTile[]>(() => buildDeck());
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [status, setStatus] = useState('Match all 6 pairs within 14 flips.');

  const start = () => {
    if (cost > balance || cost < minCost) return;
    setDeck(buildDeck());
    setOpen([]);
    setMatched([]);
    setMoves(0);
    setPhase('playing');
    setStatus('Find all 6 matching pairs. Under 10 flips pays 4.5×.');
    soundFx.click(soundEnabled);
  };

  const flipTile = (idx: number) => {
    if (phase !== 'playing' || open.length === 2) return;
    const tile = deck[idx];
    if (open.includes(idx) || matched.includes(tile.id)) return;
    soundFx.flip(soundEnabled);

    const nextOpen = [...open, idx];
    setOpen(nextOpen);

    if (nextOpen.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const a = deck[nextOpen[0]];
      const b = deck[nextOpen[1]];

      if (a.id === b.id) {
        const nextMatched = [...matched, a.id];
        setMatched(nextMatched);
        setOpen([]);
        if (nextMatched.length === PAIR_ICONS.length) {
          const mult = nextMoves <= 9 ? 4.5 : 1.8;
          const reward = Math.round(cost * mult);
          setPhase('won');
          setStatus(`Cleared in ${nextMoves} flips · +${reward.toLocaleString()} coins (${mult}×).`);
          soundFx.win(soundEnabled);
          onSettle({
            gameId,
            cost,
            reward,
            multiplier: mult,
            outcome: 'win',
            summary: `Matched 6 pairs in ${nextMoves} flips`,
            scoreValue: reward,
          });
        }
      } else {
        setTimeout(async () => {
          setOpen([]);
          if (nextMoves >= MAX_MOVES) {
            setPhase('lost');
            setStatus(`Out of flips (${MAX_MOVES}/${MAX_MOVES}). Try again.`);
            soundFx.loss(soundEnabled);
            await onSettle({
              gameId,
              cost,
              reward: 0,
              multiplier: 0,
              outcome: 'loss',
              summary: `Matched ${matched.length}/6 pairs`,
              scoreValue: 0,
            });
          }
        }, 500);
      }
    }
  };

  return (
    <div className="game-layout-grid">
      <div className="bg-[#0B0917] border border-white/[0.08] rounded-2xl p-3.5 sm:p-5 flex flex-col justify-center gap-3 min-h-0">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300">{status}</span>
          <span className="font-mono tabular-nums text-amber-300 shrink-0 ml-2">
            {moves}/{MAX_MOVES} flips
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2 w-full max-w-[340px] mx-auto">
          {deck.map((tile, idx) => {
            const Icon = tile.icon;
            const visible = open.includes(idx) || matched.includes(tile.id) || phase === 'lost';
            return (
              <button
                key={tile.key}
                type="button"
                disabled={phase !== 'playing'}
                onClick={() => flipTile(idx)}
                aria-label={`Memory tile ${idx + 1}`}
                className={`aspect-square min-h-[46px] sm:min-h-[54px] rounded-xl border flex items-center justify-center transition-transform active:scale-95 ${
                  matched.includes(tile.id)
                    ? 'bg-amber-400/15 border-amber-400/55'
                    : visible
                    ? 'bg-[#1D1738] border-purple-400'
                    : 'bg-[#141026] hover:bg-[#1E183A] border-white/[0.09]'
                }`}
              >
                {visible ? (
                  <Icon className={`w-6 h-6 ${tile.color}`} />
                ) : (
                  <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-[#120F22] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
        <div className="space-y-4">
          <BetControls
            cost={cost}
            minCost={minCost}
            maxCost={maxCost}
            balance={balance}
            disabled={phase === 'playing'}
            onChange={setCost}
          />
          <p className="text-xs text-slate-400">
            Clear all 6 pairs in 9 flips or fewer for <span className="text-amber-300 font-mono">4.5×</span>, or within 14 flips for <span className="text-sky-300 font-mono">1.8×</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={start}
          disabled={phase === 'playing' || cost > balance || cost < minCost}
          className="w-full min-h-[52px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm disabled:opacity-50"
        >
          {phase === 'playing' ? 'Matching...' : phase === 'ready' ? 'Start Sprint' : 'Play Again'}
        </button>
      </div>
    </div>
  );
};
