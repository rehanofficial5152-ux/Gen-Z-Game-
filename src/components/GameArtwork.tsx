import React, { useState } from 'react';
import {
  ArrowUpDown,
  CircleDot,
  Coins,
  Crown,
  Dices,
  Grid3x3,
  Layers,
  Rocket,
  Shield,
  Sparkles,
  Spade,
  Star,
} from 'lucide-react';
import { GameDefinition } from '../types';

const ACCENT_STYLES = {
  purple: {
    bg: 'from-[#1D1138] via-[#120C28] to-[#0B0917]',
    stroke: '#A855F7',
    glow: 'rgba(168,85,247,0.28)',
    icon: 'text-purple-300',
  },
  blue: {
    bg: 'from-[#0C1D3A] via-[#0B1228] to-[#080B18]',
    stroke: '#38BDF8',
    glow: 'rgba(56,189,248,0.28)',
    icon: 'text-sky-300',
  },
  gold: {
    bg: 'from-[#2A1C0B] via-[#171110] to-[#0C0913]',
    stroke: '#F59E0B',
    glow: 'rgba(245,158,11,0.26)',
    icon: 'text-amber-300',
  },
};

function renderCustomSvg(gameId: string, stroke: string) {
  switch (gameId) {
    case 'hi-lo-cards':
      return (
        <svg viewBox="0 0 240 160" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="hiloCard" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>
          <rect x="64" y="28" width="60" height="88" rx="10" transform="rotate(-12 94 72)" fill="url(#hiloCard)" stroke={stroke} strokeOpacity="0.65" strokeWidth="2" />
          <rect x="112" y="34" width="62" height="90" rx="10" transform="rotate(9 143 79)" fill="#131024" stroke="#F59E0B" strokeOpacity="0.85" strokeWidth="2" />
          <path d="M143 60 L153 76 L143 92 L133 76 Z" fill="#F59E0B" fillOpacity="0.9" />
          <path d="M84 58 L94 46 L104 58" fill="none" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M84 82 L94 94 L104 82" fill="none" stroke="#A855F7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'pulse-dice':
      return (
        <svg viewBox="0 0 240 160" className="w-full h-full" aria-hidden="true">
          <line x1="36" y1="112" x2="204" y2="112" stroke="#1E293B" strokeWidth="8" strokeLinecap="round" />
          <line x1="36" y1="112" x2="148" y2="112" stroke="#38BDF8" strokeWidth="8" strokeLinecap="round" />
          <circle cx="148" cy="112" r="10" fill="#F59E0B" />
          <rect x="82" y="26" width="52" height="52" rx="12" transform="rotate(-10 108 52)" fill="#141328" stroke="#38BDF8" strokeWidth="2.2" />
          <circle cx="96" cy="40" r="3.8" fill="#F1F5F9" />
          <circle cx="120" cy="40" r="3.8" fill="#F1F5F9" />
          <circle cx="108" cy="52" r="3.8" fill="#F59E0B" />
          <circle cx="96" cy="64" r="3.8" fill="#F1F5F9" />
          <circle cx="120" cy="64" r="3.8" fill="#F1F5F9" />
          <rect x="134" y="42" width="38" height="38" rx="9" transform="rotate(14 153 61)" fill="#1A1230" stroke="#A855F7" strokeWidth="2" />
          <circle cx="153" cy="61" r="4" fill="#A855F7" />
        </svg>
      );
    case 'crown-wheel':
      return (
        <svg viewBox="0 0 240 160" className="w-full h-full" aria-hidden="true">
          <circle cx="120" cy="84" r="56" fill="#0F0C20" stroke="#F59E0B" strokeWidth="3" />
          <path d="M120 84 L120 28 A56 56 0 0 1 168 56 Z" fill="#9333EA" fillOpacity="0.65" />
          <path d="M120 84 L168 56 A56 56 0 0 1 168 112 Z" fill="#0284C7" fillOpacity="0.6" />
          <path d="M120 84 L168 112 A56 56 0 0 1 120 140 Z" fill="#D97706" fillOpacity="0.7" />
          <path d="M120 84 L120 140 A56 56 0 0 1 72 112 Z" fill="#6D28D9" fillOpacity="0.6" />
          <path d="M120 84 L72 112 A56 56 0 0 1 72 56 Z" fill="#1D4ED8" fillOpacity="0.55" />
          <path d="M120 84 L72 56 A56 56 0 0 1 120 28 Z" fill="#B45309" fillOpacity="0.65" />
          <circle cx="120" cy="84" r="14" fill="#0B0917" stroke="#FACC15" strokeWidth="2.5" />
          <polygon points="120,16 112,32 128,32" fill="#FACC15" />
        </svg>
      );
    case 'orbit-flip':
      return (
        <svg viewBox="0 0 240 160" className="w-full h-full" aria-hidden="true">
          <ellipse cx="120" cy="82" rx="76" ry="26" transform="rotate(-14 120 82)" fill="none" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="2" />
          <circle cx="120" cy="80" r="42" fill="#1C140A" stroke="#F59E0B" strokeWidth="3.5" />
          <circle cx="120" cy="80" r="32" fill="none" stroke="#FACC15" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="4 4" />
          <path d="M120 56 L127 72 L144 74 L131 85 L134 102 L120 93 L106 102 L109 85 L96 74 L113 72 Z" fill="#FACC15" />
          <circle cx="182" cy="60" r="5" fill="#A855F7" />
          <circle cx="62" cy="100" r="4" fill="#38BDF8" />
        </svg>
      );
    case 'nova-keno':
      return (
        <svg viewBox="0 0 240 160" className="w-full h-full" aria-hidden="true">
          {Array.from({ length: 15 }).map((_, i) => {
            const col = i % 5;
            const row = Math.floor(i / 5);
            const active = [1, 3, 7, 10, 13].includes(i);
            return (
              <rect
                key={i}
                x={54 + col * 28}
                y={34 + row * 32}
                width="22"
                height="24"
                rx="6"
                fill={active ? (i % 2 === 0 ? '#A855F7' : '#F59E0B') : '#17142B'}
                stroke={active ? '#F8FAFC' : '#334155'}
                strokeOpacity={active ? '0.65' : '0.45'}
                strokeWidth="1.5"
              />
            );
          })}
        </svg>
      );
    case 'vault-climb':
      return (
        <svg viewBox="0 0 240 160" className="w-full h-full" aria-hidden="true">
          {[0, 1, 2, 3].map((row) => {
            const y = 114 - row * 28;
            const chosen = [1, 2, 0, 1][row];
            return (
              <g key={row}>
                {[0, 1, 2].map((col) => (
                  <rect
                    key={col}
                    x={68 + col * 38}
                    y={y}
                    width="30"
                    height="20"
                    rx="5"
                    fill={col === chosen ? '#7C3AED' : '#151228'}
                    stroke={col === chosen ? '#FACC15' : '#475569'}
                    strokeOpacity={col === chosen ? '0.9' : '0.35'}
                    strokeWidth="1.6"
                  />
                ))}
              </g>
            );
          })}
          <circle cx="121" cy="18" r="6" fill="#FACC15" />
        </svg>
      );
    case 'echo-match':
    default:
      return (
        <svg viewBox="0 0 240 160" className="w-full h-full" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const col = i % 3;
            const row = Math.floor(i / 3);
            const lit = i === 1 || i === 4;
            return (
              <g key={i}>
                <rect
                  x={64 + col * 40}
                  y={32 + row * 50}
                  width="32"
                  height="42"
                  rx="8"
                  fill={lit ? '#23163B' : '#121024'}
                  stroke={lit ? '#F59E0B' : stroke}
                  strokeOpacity={lit ? '0.95' : '0.4'}
                  strokeWidth="2"
                />
                {lit && (
                  <circle cx={80 + col * 40} cy={53 + row * 50} r="7" fill="#FACC15" />
                )}
              </g>
            );
          })}
        </svg>
      );
  }
}

export function getGameIcon(gameId: string) {
  switch (gameId) {
    case 'sky-rocket':
      return Rocket;
    case 'star-grid':
      return Star;
    case 'neon-reels':
      return Sparkles;
    case 'peg-drop':
      return CircleDot;
    case 'velvet-blackjack':
      return Spade;
    case 'hi-lo-cards':
      return ArrowUpDown;
    case 'pulse-dice':
      return Dices;
    case 'crown-wheel':
      return Crown;
    case 'orbit-flip':
      return Coins;
    case 'nova-keno':
      return Grid3x3;
    case 'vault-climb':
      return Shield;
    case 'echo-match':
    default:
      return Layers;
  }
}

interface GameArtworkProps {
  game: GameDefinition;
  className?: string;
}

export const GameArtwork: React.FC<GameArtworkProps> = ({ game, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const style = ACCENT_STYLES[game.accent];
  const Icon = getGameIcon(game.id);

  if (game.imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-gradient-to-br ${style.bg} ${className}`}>
        <img
          src={game.imageUrl}
          alt={`${game.title} arcade cover`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0917]/85 via-transparent to-transparent" />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${style.bg} flex items-center justify-center ${className}`}
    >
      <div
        className="w-40 h-40 rounded-full blur-2xl absolute opacity-60 pointer-events-none"
        style={{ backgroundColor: style.glow }}
      />
      <div className="relative z-10 w-full h-full p-2 transition-transform duration-300 group-hover:scale-105">
        {renderCustomSvg(game.id, style.stroke)}
      </div>
      <div className={`sr-only ${style.icon}`}>
        <Icon />
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0917]/80 via-transparent to-transparent pointer-events-none" />
    </div>
  );
};
