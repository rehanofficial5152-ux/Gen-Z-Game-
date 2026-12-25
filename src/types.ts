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
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  username: string;
  role?: 'player';
  avatarColor: AvatarColor;
  coins: number;
  xp: number;
  level: number;
  totalGamesPlayed: number;
  totalWins: number;
  totalLosses: number;
  streak: number;
  soundEnabled: boolean;
  bestScores?: Record<string, number>;
  lastActiveAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LeaderboardEntry {
  uid: string;
  username: string;
  avatarColor: AvatarColor;
  coins: number;
  xp: number;
  level: number;
  totalWins: number;
  updatedAt?: string;
}

export interface GameSession {
  id?: string;
  userId: string;
  username?: string;
  gameId: string;
  cost: number;
  reward: number;
  multiplier: number;
  outcome: 'win' | 'loss' | 'push';
  summary: string;
  createdAt?: string;
}

export type CoinTxType =
  | 'welcome'
  | 'daily_bonus'
  | 'game_reward'
  | 'game_entry'
  | 'admin_bonus'
  | 'admin_adjust'
  | 'refill'
  | 'coin_request';

export type CoinRequestStatus = 'pending' | 'approved' | 'rejected';

export type CoinApprovalMethod = 'none' | 'admin_panel' | 'password_approval';

export interface CoinRequest {
  requestId: string;
  userId: string;
  username: string;
  amount: number;
  status: CoinRequestStatus;
  approvalMethod: CoinApprovalMethod;
  approvedBy?: string;
  note: string;
  approvedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CoinTransaction {
  id?: string;
  userId: string;
  type: CoinTxType;
  amount: number;
  balanceAfter: number;
  note: string;
  createdBy: string;
  createdAt?: string;
}

export interface Announcement {
  id?: string;
  title: string;
  body: string;
  accent: 'purple' | 'blue' | 'gold';
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminDashboardStats {
  totalUsers: number;
  activeUsers: number;
  pendingRequests: number;
  approvedRequests: number;
  rejectedRequests: number;
  totalCoinsCredited: number;
  totalCoinsUsed: number;
  totalCoinsRemaining: number;
  totalGameWins: number;
  totalGameLosses: number;
  totalGamePushes: number;
  totalRoundsPlayed: number;
  coinInflow: number;
  coinOutflow: number;
  netCoinFlow: number;
}

export interface AdminDashboardPayload {
  stats: AdminDashboardStats;
  users: UserProfile[];
  requests: CoinRequest[];
  sessions: GameSession[];
  gameConfigs: GameConfigDoc[];
  announcements: Announcement[];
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
