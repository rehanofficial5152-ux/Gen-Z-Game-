export type NavView = 'home' | 'games' | 'wallet' | 'ranks' | 'profile' | 'admin';

export type GameCategory = 'crash' | 'cards' | 'grid' | 'reels' | 'arcade';

export type AvatarColor = 'purple' | 'blue' | 'gold' | 'violet' | 'cyan';

export interface GameDefinition {
  id: string;
  title: string;
  subtitle: string;
  category: GameCategory;
  description: string;
  rules: string;
  minCost: number;
  maxCost: number;
  maxMultiplierLabel: string;
  accent: 'purple' | 'blue' | 'gold';
  imageUrl?: string;
  featured?: boolean;
}

export interface GameConfigDoc {
  gameId: string;
  title: string;
  category: GameCategory;
  enabled: boolean;
  featured: boolean;
  minCost: number;
  maxCost: number;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  username: string;
  avatarColor: AvatarColor;
  coins: number;
  xp: number;
  level: number;
  totalGamesPlayed: number;
  totalWins: number;
  streak: number;
  soundEnabled: boolean;
  lastDailyClaimAt?: string;
  bestScores?: Record<string, number>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserAccountPrivate {
  uid: string;
  email: string;
  role: 'player' | 'admin';
  status: 'active' | 'suspended';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardEntry {
  uid: string;
  username: string;
  avatarColor: AvatarColor;
  coins: number;
  xp: number;
  level: number;
  totalWins: number;
  updatedAt?: unknown;
}

export interface GameSession {
  id?: string;
  userId: string;
  gameId: string;
  cost: number;
  reward: number;
  multiplier: number;
  outcome: 'win' | 'loss' | 'push';
  summary: string;
  createdAt?: unknown;
}

export type CoinTxType =
  | 'welcome'
  | 'daily_bonus'
  | 'game_reward'
  | 'game_entry'
  | 'admin_bonus'
  | 'admin_adjust'
  | 'refill';

export interface CoinTransaction {
  id?: string;
  userId: string;
  type: CoinTxType;
  amount: number;
  balanceAfter: number;
  note: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface Announcement {
  id?: string;
  title: string;
  body: string;
  accent: 'purple' | 'blue' | 'gold';
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RoundSettlementInput {
  gameId: string;
  cost: number;
  reward: number;
  multiplier: number;
  outcome: 'win' | 'loss' | 'push';
  summary: string;
  scoreValue?: number;
}
