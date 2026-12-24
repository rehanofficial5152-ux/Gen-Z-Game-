import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Dices } from 'lucide-react';
import { BetControls } from './BetControls';
import { PlayableGameProps } from './ArcadeGamesA';
import { soundFx } from '../lib/sound';

interface Card {
  rank: string;
  value: number;
  suit: string;
  red: boolean;
}

const RANKS = [
  { r: 'A', v: 11 },
  { r: '2', v: 2 },
  { r: '3', v: 3 },
  { r: '4', v: 4 },
  { r: '5', v: 5 },
  { r: '6', v: 6 },
  { r: '7', v: 7 },
  { r: '8', v: 8 },
  { r: '9', v: 9 },
  { r: '10', v: 10 },
  { r: 'J', v: 10 },
  { r: 'Q', v: 10 },
  { r: 'K', v: 10 },
];
const SUITS = [
  { s: '♠', red: false },
  { s: '♥', red: true },
  { s: '♦', red: true },
  { s: '♣', red: false },
];

function drawCard(): Card {
  const rank = RANKS[Math.floor(Math.random() * RANKS.length)];
  const suit = SUITS[Math.floor(Math.random() * SUITS.length)];
  return { rank: rank.r, value: rank.v, suit: suit.s, red: suit.red };
}

function scoreHand(cards: Card[]): number {
  let total = cards.reduce((sum, c) => sum + c.value, 0);
  let aces = cards.filter((c) => c.rank === 'A').length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

const CardFace: React.FC<{ card?: Card; hidden?: boolean }> = ({ card, hidden }) => {
  if (hidden || !card) {
    return (
      <div className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl bg-gradient-to-br from-purple-900/70 to-[#120F22] border border-purple-400/30 flex items-center justify-center">
        <div className="w-10 h-16 rounded-lg border border-amber-400/30" />
      </div>
    );
  }
  return (
    <div className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl bg-[#161327] border border-amber-300/45 p-2 flex flex-col justify-between">
      <span className={`font-mono font-bold text-sm leading-none ${card.red ? 'text-sky-300' : 'text-amber-300'}`}>
        {card.rank}
      </span>
      <span className={`text-2xl text-center ${card.red ? 'text-sky-400' : 'text-amber-300'}`}>
        {card.suit}
      </span>
      <span className={`font-mono font-bold text-sm leading-none self-end rotate-180 ${card.red ? 'text-sky-300' : 'text-amber-300'}`}>
        {card.rank}
      </span>
    </div>
  );
};

// =========================================================================
// 5. VELVET BLACKJACK (21 Table)
// =========================================================================
export const VelvetBlackjackGame: React.FC<PlayableGameProps> = ({
  gameId,
  minCost,
  maxCost,
  balance,
  soundEnabled,
  onSettle,
}) => {
  const [cost, setCost] = useState(Math.max(minCost, 50));
  const [playerHand, setPlayerHand] = useState<Card[]>([]);
  const [dealerHand, setDealerHand] = useState<Card[]>([]);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready');
  const [message, setMessage] = useState('Deal a hand to begin.');

  const finishHand = async (pHand: Card[], dHand: Card[], natural = false) => {
    const pScore = scoreHand(pHand);
    const dScore = scoreHand(dHand);
    let reward = 0;
    let outcome: 'win' | 'loss' | 'push' = 'loss';
    let summary = '';

    if (natural) {
      reward = Math.round(cost * 2.5);
      outcome = 'win';
      summary = 'Natural Blackjack (2.5×)';
    } else if (pScore > 21) {
      summary = `Bust at ${pScore}`;
    } else if (dScore > 21 || pScore > dScore) {
      reward = cost * 2;
      outcome = 'win';
      summary = `Beat dealer ${pScore} vs ${dScore}`;
    } else if (pScore === dScore) {
      reward = cost;
      outcome = 'push';
      summary = `Push at ${pScore}`;
    } else {
      summary = `Dealer won ${dScore} vs ${pScore}`;
    }

    setPhase('done');
    setMessage(`${summary}${reward > 0 ? ` · Returned ${reward.toLocaleString()} coins.` : '.'}`);
    if (outcome === 'win') soundFx.win(soundEnabled);
    else if (outcome === 'loss') soundFx.loss(soundEnabled);
    else soundFx.flip(soundEnabled);

    await onSettle({
      gameId,
      cost,
      reward,
      multiplier: cost > 0 ? reward / cost : 0,
      outcome,
      summary,
      scoreValue: reward,
    });
  };

  const deal = () => {
    if (cost > balance || cost < minCost) return;
    soundFx.flip(soundEnabled);
    const p = [drawCard(), drawCard()];
    const d = [drawCard(), drawCard()];
    setPlayerHand(p);
    setDealerHand(d);
    if (scoreHand(p) === 21) {
      finishHand(p, d, true);
    } else {
      setPhase('playing');
      setMessage('Hit to draw another card or Stand to hold.');
    }
  };

  const hit = () => {
    if (phase !== 'playing') return;
    soundFx.flip(soundEnabled);
    const next = [...playerHand, drawCard()];
    setPlayerHand(next);
    if (scoreHand(next) > 21) {
      finishHand(next, dealerHand);
    }
  };

  const stand = () => {
    if (phase !== 'playing') return;
    const d = [...dealerHand];
    while (scoreHand(d) < 17) {
      d.push(drawCard());
    }
    setDealerHand(d);
    finishHand(playerHand, d);
  };

  return (
    <div className="game-layout-grid">
      <div className="bg-[#0B0917] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 min-h-[240px]">
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-slate-400">
            <span>Dealer</span>
            <span className="font-mono tabular-nums text-white">
              {dealerHand.length === 0
                ? '—'
                : phase === 'playing'
                ? `${dealerHand[0].value}+`
                : scoreHand(dealerHand)}
            </span>
          </div>
          <div className="flex gap-2.5 flex-wrap min-h-[96px] sm:min-h-[112px]">
            {dealerHand.length > 0 ? (
              dealerHand.map((c, i) => (
                <CardFace key={i} card={c} hidden={phase === 'playing' && i === 1} />
              ))
            ) : (
              <CardFace hidden />
            )}
          </div>
        </div>

        <p className="text-sm text-center text-slate-200">{message}</p>

        <div className="space-y-2">
          <div className="flex justify-between text-xs text-slate-400">
            <span>Your hand</span>
            <span className="font-mono tabular-nums text-amber-300">
              {playerHand.length === 0 ? '—' : scoreHand(playerHand)}
            </span>
          </div>
          <div className="flex gap-2.5 flex-wrap min-h-[96px] sm:min-h-[112px]">
            {playerHand.length > 0 ? (
              playerHand.map((c, i) => <CardFace key={i} card={c} />)
            ) : (
              <CardFace hidden />
            )}
          </div>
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
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={hit}
              className="min-h-[52px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors"
            >
              Hit
            </button>
            <button
              type="button"
              onClick={stand}
              className="min-h-[52px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition-colors"
            >
              Stand
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={deal}
            disabled={cost > balance || cost < minCost}
            className="w-full min-h-[52px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm transition-colors disabled:opacity-50"
          >
            {phase === 'ready' ? 'Deal Hand' : 'Deal Again'}
          </button>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// 6. HI-LO CARDS (Streak Predictor)
// =========================================================================
const HILO_RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const rankLabel = (v: number) =>
  v === 11 ? 'J' : v === 12 ? 'Q' : v === 13 ? 'K' : v === 14 ? 'A' : String(v);

function drawHiLoCard(): Card {
  const v = HILO_RANKS[Math.floor(Math.random() * HILO_RANKS.length)];
  const suit = SUITS[Math.floor(Math.random() * SUITS.length)];
  return { rank: rankLabel(v), value: v, suit: suit.s, red: suit.red };
}

export const HiLoCardsGame: React.FC<PlayableGameProps> = ({
  gameId,
  minCost,
  maxCost,
  balance,
  soundEnabled,
  onSettle,
}) => {
  const [cost, setCost] = useState(Math.max(minCost, 50));
  const [phase, setPhase] = useState<'ready' | 'playing' | 'won' | 'lost'>('ready');
  const [current, setCurrent] = useState<Card>(() => drawHiLoCard());
  const [streak, setStreak] = useState(0);
  const [multiplier, setMultiplier] = useState(1);
  const [status, setStatus] = useState('Start a streak and predict Higher or Lower.');

  const start = () => {
    if (cost > balance || cost < minCost) return;
    setCurrent(drawHiLoCard());
    setStreak(0);
    setMultiplier(1);
    setPhase('playing');
    setStatus('Will the next card be Higher or Lower?');
    soundFx.flip(soundEnabled);
  };

  const guess = async (dir: 'hi' | 'lo') => {
    if (phase !== 'playing') return;
    const next = drawHiLoCard();
    const prev = current;
    setCurrent(next);

    const win =
      (dir === 'hi' && next.value >= prev.value) ||
      (dir === 'lo' && next.value <= prev.value);

    if (!win) {
      setPhase('lost');
      setStatus(`Drew ${next.rank}${next.suit}. Streak ended.`);
      soundFx.loss(soundEnabled);
      await onSettle({
        gameId,
        cost,
        reward: 0,
        multiplier: 0,
        outcome: 'loss',
        summary: `Ended after ${streak} correct calls`,
        scoreValue: 0,
      });
      return;
    }

    const stepMult = dir === 'hi'
      ? Math.max(1.18, 12 / Math.max(2, 14 - prev.value + 1))
      : Math.max(1.18, 12 / Math.max(2, prev.value - 1));
    const nextMult = Number(Math.min(18, multiplier * Math.min(2.4, stepMult)).toFixed(2));
    setStreak((s) => s + 1);
    setMultiplier(nextMult);
    setStatus(`Correct! ${next.rank}${next.suit} · Current ${nextMult.toFixed(2)}×.`);
    soundFx.flip(soundEnabled);
  };

  const collect = async () => {
    if (phase !== 'playing' || streak === 0) return;
    const reward = Math.round(cost * multiplier);
    setPhase('won');
    setStatus(`Collected +${reward.toLocaleString()} coins (${streak} streak).`);
    soundFx.win(soundEnabled);
    await onSettle({
      gameId,
      cost,
      reward,
      multiplier,
      outcome: 'win',
      summary: `${streak}-card streak (${multiplier}×)`,
      scoreValue: reward,
    });
  };

  return (
    <div className="game-layout-grid">
      <div className="bg-[#0B0917] border border-white/[0.08] rounded-2xl p-4 sm:p-6 flex flex-col items-center justify-center gap-4 min-h-[210px]">
        <div className="flex items-center gap-6 text-xs text-slate-400">
          <span>
            Streak <strong className="font-mono text-white">{streak}</strong>
          </span>
          <span>
            Multiplier <strong className="font-mono text-amber-300">{multiplier.toFixed(2)}×</strong>
          </span>
        </div>
        <div className="scale-125 my-2">
          <CardFace card={current} />
        </div>
        <p className="text-sm text-slate-300 text-center">{status}</p>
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
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => guess('hi')}
                className="min-h-[48px] rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5"
              >
                <ArrowUp className="w-4 h-4" />
                Higher
              </button>
              <button
                type="button"
                onClick={() => guess('lo')}
                className="min-h-[48px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm flex items-center justify-center gap-1.5"
              >
                <ArrowDown className="w-4 h-4" />
                Lower
              </button>
            </div>
            <button
              type="button"
              disabled={streak === 0}
              onClick={collect}
              className="w-full min-h-[48px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm disabled:opacity-40"
            >
              Collect {Math.round(cost * multiplier).toLocaleString()} Coins
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={start}
            disabled={cost > balance || cost < minCost}
            className="w-full min-h-[52px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm disabled:opacity-50"
          >
            {phase === 'ready' ? 'Start Streak' : 'Play Again'}
          </button>
        )}
      </div>
    </div>
  );
};

// =========================================================================
// 7. PULSE DICE (1-100 Over/Under Slider)
// =========================================================================
export const PulseDiceGame: React.FC<PlayableGameProps> = ({
  gameId,
  minCost,
  maxCost,
  balance,
  soundEnabled,
  onSettle,
}) => {
  const [cost, setCost] = useState(Math.max(minCost, 50));
  const [target, setTarget] = useState(50);
  const [direction, setDirection] = useState<'under' | 'over'>('under');
  const [lastRoll, setLastRoll] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);

  const winChance = direction === 'under' ? target : 100 - target;
  const multiplier = Number(Math.min(19, Math.max(1.05, 96 / Math.max(5, winChance))).toFixed(2));
  const wonLast =
    lastRoll !== null &&
    ((direction === 'under' && lastRoll <= target) ||
      (direction === 'over' && lastRoll > target));

  const roll = () => {
    if (rolling || cost > balance || cost < minCost) return;
    setRolling(true);
    soundFx.click(soundEnabled);

    setTimeout(async () => {
      const value = Math.floor(Math.random() * 100) + 1;
      setLastRoll(value);
      setRolling(false);
      const win =
        (direction === 'under' && value <= target) ||
        (direction === 'over' && value > target);
      const reward = win ? Math.round(cost * multiplier) : 0;
      if (win) soundFx.win(soundEnabled);
      else soundFx.loss(soundEnabled);

      await onSettle({
        gameId,
        cost,
        reward,
        multiplier: win ? multiplier : 0,
        outcome: win ? 'win' : 'loss',
        summary: `Rolled ${value} (${direction} ${target})`,
        scoreValue: reward,
      });
    }, 320);
  };

  return (
    <div className="game-layout-grid">
      <div className="bg-[#0B0917] border border-white/[0.08] rounded-2xl p-4 sm:p-6 flex flex-col justify-between gap-4 min-h-[210px]">
        <div className="flex items-center justify-around text-center">
          <div>
            <div className="text-xs text-slate-400">Multiplier</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-amber-300">
              {multiplier.toFixed(2)}×
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Win chance</div>
            <div className="font-mono tabular-nums text-2xl font-bold text-sky-300">
              {winChance}%
            </div>
          </div>
        </div>

        <div className="text-center space-y-2">
          <div
            className={`font-mono tabular-nums text-6xl font-bold ${
              lastRoll === null
                ? 'text-slate-500'
                : wonLast
                ? 'text-amber-300'
                : 'text-rose-400'
            }`}
          >
            {rolling ? '...' : lastRoll ?? '--'}
          </div>
          <p className="text-xs text-slate-400">
            {lastRoll === null
              ? `Roll ${direction === 'under' ? `1–${target}` : `${target + 1}–100`} to win`
              : wonLast
              ? `Hit! +${Math.round(cost * multiplier).toLocaleString()} coins`
              : 'Missed target range. Adjust or roll again.'}
          </p>
        </div>

        <div className="space-y-2">
          <input
            type="range"
            min={5}
            max={95}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            aria-label="Target roll threshold"
            className="w-full accent-purple-500 cursor-pointer"
          />
          <div className="flex justify-between font-mono tabular-nums text-xs text-slate-400">
            <span>1</span>
            <span className="text-white">Target: {target}</span>
            <span>100</span>
          </div>
        </div>
      </div>

      <div className="bg-[#120F22] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
        <div className="space-y-5">
          <BetControls
            cost={cost}
            minCost={minCost}
            maxCost={maxCost}
            balance={balance}
            disabled={rolling}
            onChange={setCost}
          />
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0A0815] border border-white/[0.06]">
            {(['under', 'over'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDirection(d)}
                className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${
                  direction === d ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {d === 'under' ? `Roll ≤ ${target}` : `Roll > ${target}`}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={roll}
          disabled={rolling || cost > balance || cost < minCost}
          className="w-full min-h-[52px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Dices className="w-4 h-4" />
          {rolling ? 'Rolling...' : 'Roll Dice'}
        </button>
      </div>
    </div>
  );
};

// =========================================================================
// 8. CROWN WHEEL (12-Segment Spin Wheel)
// =========================================================================
const WHEEL_SEGMENTS = [
  { label: '0×', mult: 0, color: '#1E1B33' },
  { label: '1.5×', mult: 1.5, color: '#0284C7' },
  { label: '0×', mult: 0, color: '#1E1B33' },
  { label: '2×', mult: 2, color: '#7C3AED' },
  { label: '0.5×', mult: 0.5, color: '#334155' },
  { label: '5×', mult: 5, color: '#D97706' },
  { label: '0×', mult: 0, color: '#1E1B33' },
  { label: '1.5×', mult: 1.5, color: '#0369A1' },
  { label: '0.5×', mult: 0.5, color: '#334155' },
  { label: '3×', mult: 3, color: '#9333EA' },
  { label: '0×', mult: 0, color: '#1E1B33' },
  { label: '10×', mult: 10, color: '#F59E0B' },
];

export const CrownWheelGame: React.FC<PlayableGameProps> = ({
  gameId,
  minCost,
  maxCost,
  balance,
  soundEnabled,
  onSettle,
}) => {
  const [cost, setCost] = useState(Math.max(minCost, 50));
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [resultText, setResultText] = useState('Spin the wheel for up to 10×.');

  const spin = () => {
    if (spinning || cost > balance || cost < minCost) return;
    setSpinning(true);
    setResultText('Spinning...');
    soundFx.click(soundEnabled);

    const winIndex = Math.floor(Math.random() * WHEEL_SEGMENTS.length);
    const segAngle = 360 / WHEEL_SEGMENTS.length;
    const centerOfSeg = winIndex * segAngle + segAngle / 2;
    const targetMod = (360 - centerOfSeg) % 360;
    const currentMod = rotation % 360;
    const extra = ((targetMod - currentMod + 360) % 360) + 360 * 5;
    setRotation((r) => r + extra);

    setTimeout(async () => {
      const seg = WHEEL_SEGMENTS[winIndex];
      const reward = Math.round(cost * seg.mult);
      setSpinning(false);
      setResultText(
        reward > 0
          ? `Landed on ${seg.label} — +${reward.toLocaleString()} coins.`
          : 'Landed on 0×. Give it another spin.'
      );
      if (reward >= cost) soundFx.win(soundEnabled);
      else soundFx.loss(soundEnabled);

      await onSettle({
        gameId,
        cost,
        reward,
        multiplier: seg.mult,
        outcome: reward >= cost ? 'win' : 'loss',
        summary: `Wheel hit ${seg.label}`,
        scoreValue: reward,
      });
    }, 2400);
  };

  return (
    <div className="game-layout-grid">
      <div className="bg-[#0B0917] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col items-center justify-center gap-3.5 min-h-0">
        <div className="relative w-48 h-48 sm:w-64 sm:h-64">
          <div className="absolute left-1/2 -top-2.5 -translate-x-1/2 z-20 w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-t-[16px] border-t-amber-300" />
          <svg
            viewBox="0 0 200 200"
            className="w-full h-full rounded-full border-4 border-white/10"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: spinning ? 'transform 2.4s cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
            }}
          >
            {WHEEL_SEGMENTS.map((seg, i) => {
              const startAngle = (i * 30 - 90) * (Math.PI / 180);
              const endAngle = ((i + 1) * 30 - 90) * (Math.PI / 180);
              const x1 = 100 + 98 * Math.cos(startAngle);
              const y1 = 100 + 98 * Math.sin(startAngle);
              const x2 = 100 + 98 * Math.cos(endAngle);
              const y2 = 100 + 98 * Math.sin(endAngle);
              const mid = ((i + 0.5) * 30 - 90) * (Math.PI / 180);
              const tx = 100 + 68 * Math.cos(mid);
              const ty = 100 + 68 * Math.sin(mid);
              return (
                <g key={i}>
                  <path
                    d={`M100,100 L${x1},${y1} A98,98 0 0,1 ${x2},${y2} Z`}
                    fill={seg.color}
                    stroke="#07060F"
                    strokeWidth="1.5"
                  />
                  <text
                    x={tx}
                    y={ty}
                    fill="#F8FAFC"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                    textAnchor="middle"
                    dominantBaseline="central"
                    transform={`rotate(${i * 30 + 15}, ${tx}, ${ty})`}
                  >
                    {seg.label}
                  </text>
                </g>
              );
            })}
            <circle cx="100" cy="100" r="16" fill="#0B0917" stroke="#FACC15" strokeWidth="2.5" />
          </svg>
        </div>
        <p className="text-sm text-slate-300 text-center">{resultText}</p>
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
          className="w-full min-h-[52px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm disabled:opacity-50"
        >
          {spinning ? 'Spinning...' : 'Spin Wheel'}
        </button>
      </div>
    </div>
  );
};
