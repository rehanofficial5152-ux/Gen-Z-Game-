import React, { useEffect, useRef, useState } from 'react';
import { Bomb, Crown, Diamond, Flame, Rocket, Star, Zap } from 'lucide-react';
import { BetControls } from './BetControls';
import { soundFx } from '../lib/sound';
import { RoundSettlementInput } from '../types';

export interface PlayableGameProps {
  gameId: string;
  minCost: number;
  maxCost: number;
  balance: number;
  soundEnabled: boolean;
  onSettle: (input: RoundSettlementInput) => Promise<number>;
}

// =========================================================================
// 1. SKY ROCKET (Crash Multiplier)
// =========================================================================
export const SkyRocketGame: React.FC<PlayableGameProps> = ({
  gameId,
  minCost,
  maxCost,
  balance,
  soundEnabled,
  onSettle,
}) => {
  const [cost, setCost] = useState(Math.max(minCost, 50));
  const [phase, setPhase] = useState<'ready' | 'flying' | 'cashed' | 'crashed'>('ready');
  const [multiplier, setMultiplier] = useState(1.0);
  const [history, setHistory] = useState<number[]>([2.41, 1.38, 4.12, 1.85]);
  const [statusText, setStatusText] = useState('Ready for launch.');
  const crashPointRef = useRef(2.0);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const settledRef = useRef(false);

  const stopLoop = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => () => stopLoop(), []);

  const launch = () => {
    if (cost > balance || cost < minCost) return;
    soundFx.click(soundEnabled);
    const r = Math.random();
    const target = r < 0.08 ? 1.04 : Math.min(50, Math.max(1.12, 0.96 / (1 - r)));
    crashPointRef.current = Number(target.toFixed(2));
    settledRef.current = false;
    startTimeRef.current = performance.now();
    setMultiplier(1.0);
    setPhase('flying');
    setStatusText('Ascending — collect before stall.');

    const tick = (now: number) => {
      const elapsed = (now - startTimeRef.current) / 1000;
      const nextMult = Number(Math.pow(Math.E, elapsed * 0.28).toFixed(2));
      if (nextMult >= crashPointRef.current) {
        setMultiplier(crashPointRef.current);
        setPhase('crashed');
        setHistory((h) => [crashPointRef.current, ...h.slice(0, 5)]);
        setStatusText(`Stalled at ${crashPointRef.current.toFixed(2)}×.`);
        soundFx.loss(soundEnabled);
        if (!settledRef.current) {
          settledRef.current = true;
          onSettle({
            gameId,
            cost,
            reward: 0,
            multiplier: 0,
            outcome: 'loss',
            summary: `Stalled at ${crashPointRef.current.toFixed(2)}×`,
            scoreValue: 0,
          });
        }
        return;
      }
      setMultiplier(nextMult);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const collect = async () => {
    if (phase !== 'flying' || settledRef.current) return;
    settledRef.current = true;
    stopLoop();
    const locked = multiplier;
    const reward = Math.round(cost * locked);
    setPhase('cashed');
    setHistory((h) => [locked, ...h.slice(0, 5)]);
    setStatusText(`Collected +${reward.toLocaleString()} coins at ${locked.toFixed(2)}×.`);
    soundFx.win(soundEnabled);
    await onSettle({
      gameId,
      cost,
      reward,
      multiplier: locked,
      outcome: 'win',
      summary: `Collected at ${locked.toFixed(2)}×`,
      scoreValue: reward,
    });
  };

  const progress = Math.min(1, (Math.log(Math.max(1, multiplier)) / Math.log(10)));
  const rocketX = 14 + progress * 72;
  const rocketY = 82 - progress * 64;

  return (
    <div className="game-layout-grid">
      <div className="bg-[#0B0917] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between min-h-[210px] sm:min-h-[270px] relative overflow-hidden">
        <div className="flex items-center justify-between gap-2 relative z-10">
          <span className="text-xs text-slate-400">Recent flights</span>
          <div className="flex items-center gap-2 font-mono tabular-nums text-xs">
            {history.map((val, idx) => (
              <span
                key={idx}
                className={val >= 2 ? 'text-amber-300' : 'text-slate-400'}
              >
                {val.toFixed(2)}×
              </span>
            ))}
          </div>
        </div>

        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
          <defs>
            <linearGradient id="rocketTrail" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#9333EA" stopOpacity="0.1" />
              <stop offset="100%" stopColor={phase === 'crashed' ? '#F43F5E' : '#38BDF8'} stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <path
            d={`M 10 86 Q ${10 + progress * 35} 86 ${rocketX} ${rocketY}`}
            fill="none"
            stroke="url(#rocketTrail)"
            strokeWidth="1.6"
          />
          <circle
            cx={rocketX}
            cy={rocketY}
            r="2.4"
            fill={phase === 'crashed' ? '#F43F5E' : '#FACC15'}
          />
        </svg>

        <div className="my-auto text-center relative z-10 space-y-2 py-8">
          <div
            className={`font-mono tabular-nums text-5xl sm:text-6xl font-bold tracking-tight transition-colors ${
              phase === 'crashed'
                ? 'text-rose-400'
                : phase === 'cashed'
                ? 'text-amber-300'
                : 'text-white'
            }`}
          >
            {multiplier.toFixed(2)}×
          </div>
          <p className="text-sm text-slate-300">{statusText}</p>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400 relative z-10">
          <span className="inline-flex items-center gap-1.5">
            <Rocket className="w-3.5 h-3.5 text-sky-400" />
            {phase === 'flying' ? 'In flight' : phase === 'cashed' ? 'Landed safely' : phase === 'crashed' ? 'Stalled' : 'On launchpad'}
          </span>
          <span className="font-mono tabular-nums text-amber-300">
            Est. {Math.round(cost * multiplier).toLocaleString()} coins
          </span>
        </div>
      </div>

      <div className="bg-[#120F22] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
        <BetControls
          cost={cost}
          minCost={minCost}
          maxCost={maxCost}
          balance={balance}
          disabled={phase === 'flying'}
          onChange={setCost}
        />

        {phase === 'flying' ? (
          <button
            type="button"
            onClick={collect}
            className="w-full min-h-[52px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-colors"
          >
            Collect {Math.round(cost * multiplier).toLocaleString()} Coins
          </button>
        ) : (
          <button
            type="button"
            onClick={launch}
            disabled={cost > balance || cost < minCost}
            className="w-full min-h-[52px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm transition-colors disabled:opacity-50"
          >
            {phase === 'ready' ? 'Launch Rocket' : 'Launch Again'}
          </button>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// 2. STAR GRID (5x5 Crystal Sweeper)
// =========================================================================
export const StarGridGame: React.FC<PlayableGameProps> = ({
  gameId,
  minCost,
  maxCost,
  balance,
  soundEnabled,
  onSettle,
}) => {
  const [cost, setCost] = useState(Math.max(minCost, 50));
  const [trapCount, setTrapCount] = useState(5);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'won' | 'lost'>('ready');
  const [traps, setTraps] = useState<Set<number>>(new Set());
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [message, setMessage] = useState('Choose trap count and start.');

  const calcMultiplier = (safePicks: number, trapsNum: number) => {
    if (safePicks === 0) return 1;
    let mult = 0.96;
    for (let i = 0; i < safePicks; i++) {
      mult *= (25 - i) / (25 - trapsNum - i);
    }
    return Number(Math.min(24, mult).toFixed(2));
  };

  const startGame = () => {
    if (cost > balance || cost < minCost) return;
    const nextTraps = new Set<number>();
    while (nextTraps.size < trapCount) {
      nextTraps.add(Math.floor(Math.random() * 25));
    }
    setTraps(nextTraps);
    setRevealed(new Set());
    setPhase('playing');
    setMessage('Reveal golden stars — avoid hidden bombs.');
    soundFx.click(soundEnabled);
  };

  const pickTile = async (idx: number) => {
    if (phase !== 'playing' || revealed.has(idx)) return;
    const nextRev = new Set(revealed);
    nextRev.add(idx);
    setRevealed(nextRev);

    if (traps.has(idx)) {
      setPhase('lost');
      setMessage('Hit a trap! Round over.');
      soundFx.loss(soundEnabled);
      await onSettle({
        gameId,
        cost,
        reward: 0,
        multiplier: 0,
        outcome: 'loss',
        summary: `Hit trap after ${revealed.size} safe tiles`,
        scoreValue: 0,
      });
      return;
    }

    soundFx.flip(soundEnabled);
    const maxSafe = 25 - trapCount;
    if (nextRev.size === maxSafe) {
      const m = calcMultiplier(nextRev.size, trapCount);
      const reward = Math.round(cost * m);
      setPhase('won');
      setMessage(`Board cleared! +${reward.toLocaleString()} coins.`);
      soundFx.win(soundEnabled);
      await onSettle({
        gameId,
        cost,
        reward,
        multiplier: m,
        outcome: 'win',
        summary: `Cleared ${nextRev.size} stars (${m}×)`,
        scoreValue: reward,
      });
    } else {
      const m = calcMultiplier(nextRev.size, trapCount);
      setMessage(`Safe star! Current multiplier ${m.toFixed(2)}×.`);
    }
  };

  const collect = async () => {
    if (phase !== 'playing' || revealed.size === 0) return;
    const m = calcMultiplier(revealed.size, trapCount);
    const reward = Math.round(cost * m);
    setPhase('won');
    setMessage(`Collected +${reward.toLocaleString()} coins at ${m.toFixed(2)}×.`);
    soundFx.win(soundEnabled);
    await onSettle({
      gameId,
      cost,
      reward,
      multiplier: m,
      outcome: 'win',
      summary: `${revealed.size} stars collected (${m}×)`,
      scoreValue: reward,
    });
  };

  const curMult = calcMultiplier(revealed.size, trapCount);

  return (
    <div className="game-layout-grid">
      <div className="bg-[#0B0917] border border-white/[0.08] rounded-2xl p-3.5 sm:p-5 flex flex-col justify-center gap-3 min-h-0">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300">{message}</span>
          <span className="font-mono tabular-nums text-amber-300 font-semibold">
            {curMult.toFixed(2)}×
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2 w-full max-w-[340px] mx-auto">
          {Array.from({ length: 25 }).map((_, idx) => {
            const isRev = revealed.has(idx);
            const isTrap = traps.has(idx);
            const showEnd = phase === 'lost' || phase === 'won';
            return (
              <button
                key={idx}
                type="button"
                disabled={phase !== 'playing' || isRev}
                onClick={() => pickTile(idx)}
                aria-label={`Tile ${idx + 1}`}
                className={`aspect-square min-h-[38px] sm:min-h-[44px] rounded-xl border flex items-center justify-center transition-transform active:scale-95 ${
                  isRev && isTrap
                    ? 'bg-rose-500/25 border-rose-400 text-rose-300'
                    : isRev
                    ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                    : showEnd && isTrap
                    ? 'bg-rose-950/50 border-rose-500/30 text-rose-400/70'
                    : showEnd
                    ? 'bg-white/[0.03] border-white/[0.06] text-amber-400/40'
                    : 'bg-[#17132B] hover:bg-[#221C3E] border-white/[0.09]'
                }`}
              >
                {(isRev || showEnd) &&
                  (isTrap ? (
                    <Bomb className="w-5 h-5" />
                  ) : (
                    <Star className="w-5 h-5 fill-current" />
                  ))}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-[#120F22] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
        <div className="space-y-5">
          <BetControls
            cost={cost}
            minCost={minCost}
            maxCost={maxCost}
            balance={balance}
            disabled={phase === 'playing'}
            onChange={setCost}
          />
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-slate-400">
              <span>Hidden traps</span>
              <span className="font-mono tabular-nums text-white">{trapCount} traps</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[3, 5, 8, 12].map((count) => (
                <button
                  key={count}
                  type="button"
                  disabled={phase === 'playing'}
                  onClick={() => setTrapCount(count)}
                  className={`min-h-[40px] rounded-xl text-xs font-mono font-semibold transition-colors ${
                    trapCount === count
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.09]'
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>
        </div>

        {phase === 'playing' ? (
          <button
            type="button"
            disabled={revealed.size === 0}
            onClick={collect}
            className="w-full min-h-[52px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-colors disabled:opacity-40"
          >
            Collect {Math.round(cost * curMult).toLocaleString()} Coins
          </button>
        ) : (
          <button
            type="button"
            disabled={cost > balance || cost < minCost}
            onClick={startGame}
            className="w-full min-h-[52px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm transition-colors disabled:opacity-50"
          >
            {phase === 'ready' ? 'Start Round' : 'Play Again'}
          </button>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// 3. NEON REELS (3-Reel Gem Spinner)
// =========================================================================
const REEL_SYMBOLS = [
  { id: 'crown', label: 'Crown', icon: Crown, color: 'text-amber-300', mult3: 40, weight: 1 },
  { id: 'diamond', label: 'Diamond', icon: Diamond, color: 'text-purple-300', mult3: 15, weight: 2 },
  { id: 'star', label: 'Star', icon: Star, color: 'text-sky-300', mult3: 8, weight: 3 },
  { id: 'flame', label: 'Flame', icon: Flame, color: 'text-rose-400', mult3: 5, weight: 4 },
  { id: 'bolt', label: 'Bolt', icon: Zap, color: 'text-cyan-300', mult3: 3, weight: 5 },
];

function drawSymbol() {
  const pool = REEL_SYMBOLS.flatMap((s) => Array.from({ length: s.weight }, () => s));
  return pool[Math.floor(Math.random() * pool.length)];
}

export const NeonReelsGame: React.FC<PlayableGameProps> = ({
  gameId,
  minCost,
  maxCost,
  balance,
  soundEnabled,
  onSettle,
}) => {
  const [cost, setCost] = useState(Math.max(minCost, 50));
  const [reels, setReels] = useState([REEL_SYMBOLS[1], REEL_SYMBOLS[0], REEL_SYMBOLS[2]]);
  const [spinning, setSpinning] = useState(false);
  const [status, setStatus] = useState('Spin to align three matching emblems.');

  const spin = () => {
    if (spinning || cost > balance || cost < minCost) return;
    setSpinning(true);
    setStatus('Spinning...');
    soundFx.click(soundEnabled);

    const interval = setInterval(() => {
      setReels([drawSymbol(), drawSymbol(), drawSymbol()]);
      soundFx.tick(soundEnabled);
    }, 80);

    setTimeout(async () => {
      clearInterval(interval);
      const final = [drawSymbol(), drawSymbol(), drawSymbol()];
      setReels(final);
      setSpinning(false);

      let mult = 0;
      let summary = 'No match';
      if (final[0].id === final[1].id && final[1].id === final[2].id) {
        mult = final[0].mult3;
        summary = `Triple ${final[0].label} (${mult}×)`;
      } else if (final.filter((s) => s.id === 'crown').length === 2) {
        mult = 2.5;
        summary = 'Double Crown (2.5×)';
      } else if (
        final[0].id === final[1].id ||
        final[1].id === final[2].id ||
        final[0].id === final[2].id
      ) {
        mult = 1.4;
        summary = 'Matched pair (1.4×)';
      }

      const reward = Math.round(cost * mult);
      if (reward > 0) {
        soundFx.win(soundEnabled);
        setStatus(`${summary} — +${reward.toLocaleString()} coins.`);
      } else {
        soundFx.loss(soundEnabled);
        setStatus('No match on this spin. Try again.');
      }

      await onSettle({
        gameId,
        cost,
        reward,
        multiplier: mult,
        outcome: reward >= cost ? 'win' : 'loss',
        summary,
        scoreValue: reward,
      });
    }, 760);
  };

  return (
    <div className="game-layout-grid">
      <div className="bg-[#0B0917] border border-white/[0.08] rounded-2xl p-4 sm:p-6 flex flex-col justify-between gap-4 min-h-0">
        <div className="grid grid-cols-3 gap-3 sm:gap-4 my-auto">
          {reels.map((sym, idx) => {
            const Icon = sym.icon;
            return (
              <div
                key={idx}
                className={`aspect-square rounded-2xl bg-[#141026] border border-white/10 flex flex-col items-center justify-center gap-2 transition-transform ${
                  spinning ? 'scale-95 opacity-80' : 'scale-100'
                }`}
              >
                <Icon className={`w-10 h-10 sm:w-12 sm:h-12 ${sym.color}`} />
                <span className="text-xs text-slate-400">{sym.label}</span>
              </div>
            );
          })}
        </div>
        <div className="text-center space-y-3">
          <p className="text-sm text-slate-200">{status}</p>
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-400 font-mono tabular-nums">
            {REEL_SYMBOLS.map((s) => (
              <span key={s.id}>
                {s.label} {s.mult3}×
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-[#120F22] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
        <BetControls
          cost={cost}
          minCost={minCost}
          maxCost={maxCost}
          balance={balance}
          disabled={spinning}
          onChange={setCost}
        />
        <button
          type="button"
          onClick={spin}
          disabled={spinning || cost > balance || cost < minCost}
          className="w-full min-h-[52px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm transition-colors disabled:opacity-50"
        >
          {spinning ? 'Spinning...' : 'Spin Reels'}
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// 4. PEG DROP (Plinko Board)
// =========================================================================
const PLINKO_SLOTS: Record<'classic' | 'high', number[]> = {
  classic: [4, 2, 1.4, 1, 0.5, 1, 1.4, 2, 4],
  high: [16, 4, 1.5, 0.5, 0.2, 0.5, 1.5, 4, 16],
};

export const PegDropGame: React.FC<PlayableGameProps> = ({
  gameId,
  minCost,
  maxCost,
  balance,
  soundEnabled,
  onSettle,
}) => {
  const [cost, setCost] = useState(Math.max(minCost, 50));
  const [mode, setMode] = useState<'classic' | 'high'>('classic');
  const [dropping, setDropping] = useState(false);
  const [activeRow, setActiveRow] = useState(-1);
  const [ballX, setBallX] = useState(50);
  const [landedIdx, setLandedIdx] = useState<number | null>(null);
  const [status, setStatus] = useState('Drop a golden sphere through the pins.');

  const slots = PLINKO_SLOTS[mode];

  const dropBall = () => {
    if (dropping || cost > balance || cost < minCost) return;
    setDropping(true);
    setLandedIdx(null);
    setStatus('Dropping...');
    soundFx.click(soundEnabled);

    const rows = 8;
    let rights = 0;
    let step = 0;
    setActiveRow(0);
    setBallX(50);

    const timer = setInterval(async () => {
      step += 1;
      const goRight = Math.random() >= 0.5;
      if (goRight) rights += 1;
      setActiveRow(step);
      setBallX(50 + (rights - step / 2) * 8.5);
      soundFx.tick(soundEnabled);

      if (step >= rows) {
        clearInterval(timer);
        const mult = slots[rights];
        const reward = Math.round(cost * mult);
        setLandedIdx(rights);
        setDropping(false);
        setStatus(`Landed in ${mult}× slot — +${reward.toLocaleString()} coins.`);
        if (reward >= cost) soundFx.win(soundEnabled);
        else soundFx.loss(soundEnabled);

        await onSettle({
          gameId,
          cost,
          reward,
          multiplier: mult,
          outcome: reward >= cost ? 'win' : 'loss',
          summary: `Landed in ${mult}× slot`,
          scoreValue: reward,
        });
      }
    }, 135);
  };

  return (
    <div className="game-layout-grid">
      <div className="bg-[#0B0917] border border-white/[0.08] rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between gap-3 min-h-0">
        <div className="relative h-48 sm:h-64 flex flex-col justify-between py-1">
          {Array.from({ length: 8 }).map((_, rowIdx) => (
            <div key={rowIdx} className="flex justify-center gap-4 sm:gap-6">
              {Array.from({ length: rowIdx + 2 }).map((__, colIdx) => (
                <span
                  key={colIdx}
                  className="w-2 h-2 rounded-full bg-sky-400/70"
                />
              ))}
            </div>
          ))}
          {activeRow >= 0 && (
            <span
              className="w-4 h-4 rounded-full bg-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.8)] absolute transition-all duration-150 -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${Math.max(10, Math.min(90, ballX))}%`,
                top: `${Math.min(92, 6 + activeRow * 10.8)}%`,
              }}
            />
          )}
        </div>

        <div className="grid grid-cols-9 gap-1 sm:gap-1.5">
          {slots.map((m, i) => (
            <div
              key={i}
              className={`py-2 rounded-lg text-center font-mono tabular-nums text-[10px] sm:text-xs font-semibold border transition-colors ${
                landedIdx === i
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : m >= 4
                  ? 'bg-purple-500/25 border-purple-400/35 text-purple-200'
                  : m >= 1
                  ? 'bg-sky-500/15 border-sky-400/25 text-sky-200'
                  : 'bg-white/[0.04] border-white/[0.06] text-slate-400'
              }`}
            >
              {m}×
            </div>
          ))}
        </div>
        <p className="text-xs text-center text-slate-300">{status}</p>
      </div>

      <div className="bg-[#120F22] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
        <div className="space-y-5">
          <BetControls
            cost={cost}
            minCost={minCost}
            maxCost={maxCost}
            balance={balance}
            disabled={dropping}
            onChange={setCost}
          />
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0A0815] border border-white/[0.06]">
            {(['classic', 'high'] as const).map((level) => (
              <button
                key={level}
                type="button"
                disabled={dropping}
                onClick={() => setMode(level)}
                className={`min-h-[40px] rounded-lg text-xs font-semibold capitalize transition-colors ${
                  mode === level ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {level === 'classic' ? 'Balanced (4×)' : 'Bold (16×)'}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={dropBall}
          disabled={dropping || cost > balance || cost < minCost}
          className="w-full min-h-[52px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm transition-colors disabled:opacity-50"
        >
          {dropping ? 'Dropping...' : 'Drop Sphere'}
        </button>
      </div>
    </div>
  );
};
