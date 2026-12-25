import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';

export type AvatarColor = 'purple' | 'blue' | 'gold' | 'violet' | 'cyan';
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

export interface StoredGameSeed {
  id: string;
  title: string;
  category: 'crash' | 'cards' | 'grid' | 'reels' | 'arcade';
  minCost: number;
  maxCost: number;
  featured: boolean;
}

export interface PublicUserProfile {
  uid: string;
  username: string;
  role: 'player';
  avatarColor: AvatarColor;
  coins: number;
  xp: number;
  level: number;
  totalGamesPlayed: number;
  totalWins: number;
  totalLosses: number;
  streak: number;
  soundEnabled: boolean;
  bestScores: Record<string, number>;
  lastActiveAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeaderboardRow {
  uid: string;
  username: string;
  avatarColor: AvatarColor;
  coins: number;
  xp: number;
  level: number;
  totalWins: number;
  updatedAt: string;
}

export interface CoinRequestRow {
  requestId: string;
  userId: string;
  username: string;
  amount: number;
  status: CoinRequestStatus;
  approvalMethod: CoinApprovalMethod;
  approvedBy?: string;
  note: string;
  approvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CoinTxRow {
  id: string;
  userId: string;
  type: CoinTxType;
  amount: number;
  balanceAfter: number;
  note: string;
  createdBy: string;
  createdAt: string;
}

export interface GameSessionRow {
  id: string;
  userId: string;
  username?: string;
  gameId: string;
  cost: number;
  reward: number;
  multiplier: number;
  outcome: 'win' | 'loss' | 'push';
  summary: string;
  createdAt: string;
}

export interface GameConfigRow {
  gameId: string;
  title: string;
  category: 'crash' | 'cards' | 'grid' | 'reels' | 'arcade';
  enabled: boolean;
  featured: boolean;
  minCost: number;
  maxCost: number;
  updatedAt: string;
}

export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  accent: 'purple' | 'blue' | 'gold';
  active: boolean;
  createdAt: string;
  updatedAt: string;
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

export const SUPER_ADMIN_USERNAME = 'Rehan090';
export const SUPER_ADMIN_USERNAME_LOWER = SUPER_ADMIN_USERNAME.toLowerCase();
export const STARTER_COINS = 0;
export const MAX_COINS = 10_000_000;

const VALID_COLORS = new Set<AvatarColor>(['purple', 'blue', 'gold', 'violet', 'cyan']);

function computeLevel(xp: number): number {
  return Math.max(1, Math.min(999, Math.floor(Math.sqrt(Math.max(0, xp) / 120)) + 1));
}

function nowIso(): string {
  return new Date().toISOString();
}

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function isValidUsername(raw: string): boolean {
  const cleaned = normalizeUsername(raw);
  return cleaned.length >= 3 && cleaned.length <= 32 && /^[a-zA-Z0-9_ -]+$/.test(cleaned);
}

export function hashPasswordScrypt(password: string, salt?: string): { salt: string; hashHex: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64);
  return { salt: actualSalt, hashHex: derived.toString('hex') };
}

export function verifyPasswordTimingSafe(candidate: string, salt: string, expectedHex: string): boolean {
  if (!candidate || candidate.length > 256) return false;
  const actual = crypto.scryptSync(candidate, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export class GameStore {
  private db: DatabaseSync;
  private gamesCatalog: StoredGameSeed[];

  constructor(dbPath: string, gamesCatalog: StoredGameSeed[]) {
    this.gamesCatalog = gamesCatalog;
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
    this.initSchema();
    this.seedGames(gamesCatalog);
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        uid TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        username_lower TEXT NOT NULL UNIQUE,
        password_salt TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'player' CHECK(role IN ('player')),
        avatar_color TEXT NOT NULL DEFAULT 'purple',
        coins INTEGER NOT NULL DEFAULT 0 CHECK(coins >= 0 AND coins <= 10000000),
        xp INTEGER NOT NULL DEFAULT 0 CHECK(xp >= 0),
        level INTEGER NOT NULL DEFAULT 1 CHECK(level >= 1 AND level <= 999),
        total_games_played INTEGER NOT NULL DEFAULT 0 CHECK(total_games_played >= 0),
        total_wins INTEGER NOT NULL DEFAULT 0 CHECK(total_wins >= 0),
        total_losses INTEGER NOT NULL DEFAULT 0 CHECK(total_losses >= 0),
        streak INTEGER NOT NULL DEFAULT 0 CHECK(streak >= 0),
        sound_enabled INTEGER NOT NULL DEFAULT 1,
        best_scores_json TEXT NOT NULL DEFAULT '{}',
        last_active_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_uid TEXT,
        username TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('player', 'admin')),
        expires_at INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_uid) REFERENCES users(uid) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

      CREATE TABLE IF NOT EXISTS coin_requests (
        request_id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        username TEXT NOT NULL,
        amount INTEGER NOT NULL CHECK(amount >= 10 AND amount <= 1000),
        status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
        approval_method TEXT NOT NULL DEFAULT 'none' CHECK(approval_method IN ('none', 'admin_panel', 'password_approval')),
        approved_by TEXT,
        note TEXT NOT NULL,
        approved_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_coin_requests_user ON coin_requests(user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_coin_requests_status ON coin_requests(status, created_at DESC);

      CREATE TABLE IF NOT EXISTS coin_transactions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL,
        amount INTEGER NOT NULL,
        balance_after INTEGER NOT NULL CHECK(balance_after >= 0 AND balance_after <= 10000000),
        note TEXT NOT NULL,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_coin_tx_user ON coin_transactions(user_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS game_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        game_id TEXT NOT NULL,
        cost INTEGER NOT NULL CHECK(cost >= 0),
        reward INTEGER NOT NULL CHECK(reward >= 0),
        multiplier REAL NOT NULL CHECK(multiplier >= 0),
        outcome TEXT NOT NULL CHECK(outcome IN ('win', 'loss', 'push')),
        summary TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(uid) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_game_sessions_user ON game_sessions(user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_game_sessions_created ON game_sessions(created_at DESC);

      CREATE TABLE IF NOT EXISTS game_configs (
        game_id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        featured INTEGER NOT NULL DEFAULT 0,
        min_cost INTEGER NOT NULL DEFAULT 10,
        max_cost INTEGER NOT NULL DEFAULT 5000,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS announcements (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        accent TEXT NOT NULL DEFAULT 'purple',
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admin_config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
  }

  private withTx<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const result = fn();
      this.db.exec('COMMIT;');
      return result;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK;');
      } catch {
        // ignore rollback error after failed transaction
      }
      throw err;
    }
  }

  private mapUser(row: Record<string, unknown>): PublicUserProfile {
    let bestScores: Record<string, number> = {};
    try {
      const parsed = JSON.parse(String(row.best_scores_json || '{}'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        bestScores = parsed as Record<string, number>;
      }
    } catch {
      bestScores = {};
    }
    const rawColor = String(row.avatar_color || 'purple') as AvatarColor;
    return {
      uid: String(row.uid),
      username: String(row.username),
      role: 'player',
      avatarColor: VALID_COLORS.has(rawColor) ? rawColor : 'purple',
      coins: Number(row.coins),
      xp: Number(row.xp),
      level: Number(row.level),
      totalGamesPlayed: Number(row.total_games_played),
      totalWins: Number(row.total_wins),
      totalLosses: Number(row.total_losses),
      streak: Number(row.streak),
      soundEnabled: Number(row.sound_enabled) === 1,
      bestScores,
      lastActiveAt: String(row.last_active_at),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  private mapCoinRequest(row: Record<string, unknown>): CoinRequestRow {
    return {
      requestId: String(row.request_id),
      userId: String(row.user_id),
      username: String(row.username),
      amount: Number(row.amount),
      status: String(row.status) as CoinRequestStatus,
      approvalMethod: String(row.approval_method) as CoinApprovalMethod,
      approvedBy: row.approved_by ? String(row.approved_by) : undefined,
      note: String(row.note),
      approvedAt: row.approved_at ? String(row.approved_at) : undefined,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  private mapCoinTx(row: Record<string, unknown>): CoinTxRow {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      type: String(row.type) as CoinTxType,
      amount: Number(row.amount),
      balanceAfter: Number(row.balance_after),
      note: String(row.note),
      createdBy: String(row.created_by),
      createdAt: String(row.created_at),
    };
  }

  private mapSession(row: Record<string, unknown>): GameSessionRow {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      username: row.username ? String(row.username) : undefined,
      gameId: String(row.game_id),
      cost: Number(row.cost),
      reward: Number(row.reward),
      multiplier: Number(row.multiplier),
      outcome: String(row.outcome) as 'win' | 'loss' | 'push',
      summary: String(row.summary),
      createdAt: String(row.created_at),
    };
  }

  private mapGameConfig(row: Record<string, unknown>): GameConfigRow {
    return {
      gameId: String(row.game_id),
      title: String(row.title),
      category: String(row.category) as GameConfigRow['category'],
      enabled: Number(row.enabled) === 1,
      featured: Number(row.featured) === 1,
      minCost: Number(row.min_cost),
      maxCost: Number(row.max_cost),
      updatedAt: String(row.updated_at),
    };
  }

  private mapAnnouncement(row: Record<string, unknown>): AnnouncementRow {
    return {
      id: String(row.id),
      title: String(row.title),
      body: String(row.body),
      accent: String(row.accent) as AnnouncementRow['accent'],
      active: Number(row.active) === 1,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  // ------------------------------------------------------------------
  // Admin Config (claimed hash fallback when SUPER_ADMIN_PASSWORD unset)
  // ------------------------------------------------------------------
  getClaimedAdminCred(): { salt: string; hashHex: string } | null {
    const saltRow = this.db
      .prepare('SELECT value FROM admin_config WHERE key = ?')
      .get('claimed_admin_salt') as { value?: string } | undefined;
    const hashRow = this.db
      .prepare('SELECT value FROM admin_config WHERE key = ?')
      .get('claimed_admin_hash') as { value?: string } | undefined;
    if (saltRow?.value && hashRow?.value) {
      return { salt: saltRow.value, hashHex: hashRow.value };
    }
    return null;
  }

  saveClaimedAdminCred(salt: string, hashHex: string): void {
    this.withTx(() => {
      const upsert = this.db.prepare(
        'INSERT INTO admin_config(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      );
      upsert.run('claimed_admin_salt', salt);
      upsert.run('claimed_admin_hash', hashHex);
    });
  }

  // ------------------------------------------------------------------
  // Sessions (persistent, SHA-256 hashed opaque tokens)
  // ------------------------------------------------------------------
  createSession(
    role: 'player' | 'admin',
    username: string,
    userUid: string | null,
    ttlMs: number
  ): { token: string; expiresAt: number } {
    const now = Date.now();
    const expiresAt = now + ttlMs;
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashSessionToken(rawToken);
    this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
    this.db
      .prepare(
        'INSERT INTO sessions(token_hash, user_uid, username, role, expires_at, created_at) VALUES(?, ?, ?, ?, ?, ?)'
      )
      .run(tokenHash, userUid, username, role, expiresAt, nowIso());
    return { token: rawToken, expiresAt };
  }

  getSession(
    rawToken: string,
    expectedRole: 'player' | 'admin'
  ): { userUid: string | null; username: string; role: 'player' | 'admin'; expiresAt: number } | null {
    if (!rawToken || rawToken.length < 16 || rawToken.length > 256) return null;
    const tokenHash = hashSessionToken(rawToken);
    const row = this.db
      .prepare(
        'SELECT user_uid, username, role, expires_at FROM sessions WHERE token_hash = ? AND role = ?'
      )
      .get(tokenHash, expectedRole) as
      | { user_uid: string | null; username: string; role: 'player' | 'admin'; expires_at: number }
      | undefined;
    if (!row || row.expires_at <= Date.now()) {
      if (row) {
        this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
      }
      return null;
    }
    return {
      userUid: row.user_uid,
      username: row.username,
      role: row.role,
      expiresAt: row.expires_at,
    };
  }

  deleteSession(rawToken: string): void {
    if (!rawToken) return;
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashSessionToken(rawToken));
  }

  // ------------------------------------------------------------------
  // Player Registration, Login & Profile (Zero Email!)
  // ------------------------------------------------------------------
  registerPlayer(rawUsername: string, password: string): PublicUserProfile {
    const username = normalizeUsername(rawUsername);
    if (!isValidUsername(username)) {
      throw new Error('Username must be 3–32 characters using letters, numbers, spaces, _ or -.');
    }
    const lower = username.toLowerCase();
    if (lower === SUPER_ADMIN_USERNAME_LOWER || lower === 'admin' || lower === 'superadmin') {
      throw new Error('This username is reserved. Please choose another username.');
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      throw new Error('Password must be between 6 and 128 characters.');
    }

    const { salt, hashHex } = hashPasswordScrypt(password);
    const uid = `usr_${crypto.randomBytes(12).toString('hex')}`;
    const ts = nowIso();

    try {
      this.db
        .prepare(
          `INSERT INTO users (
            uid, username, username_lower, password_salt, password_hash, role,
            avatar_color, coins, xp, level, total_games_played, total_wins, total_losses,
            streak, sound_enabled, best_scores_json, last_active_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, 'player', 'purple', ?, 0, 1, 0, 0, 0, 0, 1, '{}', ?, ?, ?)`
        )
        .run(uid, username, lower, salt, hashHex, STARTER_COINS, ts, ts, ts);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('UNIQUE')) {
        throw new Error('That username is already taken. Please choose a different username.');
      }
      throw err;
    }

    const created = this.getUserByUid(uid);
    if (!created) throw new Error('Could not load created player account.');
    return created;
  }

  authenticatePlayer(rawUsername: string, password: string): PublicUserProfile | null {
    const username = normalizeUsername(rawUsername);
    const lower = username.toLowerCase();
    if (!lower || !password) return null;
    const row = this.db
      .prepare('SELECT * FROM users WHERE username_lower = ?')
      .get(lower) as Record<string, unknown> | undefined;
    if (!row) {
      // Dummy scrypt computation to keep timing uniform
      hashPasswordScrypt(password);
      return null;
    }
    const ok = verifyPasswordTimingSafe(
      password,
      String(row.password_salt),
      String(row.password_hash)
    );
    if (!ok) return null;

    const ts = nowIso();
    this.db
      .prepare('UPDATE users SET last_active_at = ?, updated_at = ? WHERE uid = ?')
      .run(ts, ts, String(row.uid));
    return this.mapUser({ ...row, last_active_at: ts, updated_at: ts });
  }

  getUserByUid(uid: string): PublicUserProfile | null {
    const row = this.db
      .prepare('SELECT * FROM users WHERE uid = ?')
      .get(uid) as Record<string, unknown> | undefined;
    return row ? this.mapUser(row) : null;
  }

  touchUserActive(uid: string): void {
    this.db.prepare('UPDATE users SET last_active_at = ? WHERE uid = ?').run(nowIso(), uid);
  }

  updatePlayerPreferences(
    uid: string,
    updates: { username?: string; avatarColor?: AvatarColor; soundEnabled?: boolean }
  ): PublicUserProfile {
    return this.withTx(() => {
      const current = this.db
        .prepare('SELECT * FROM users WHERE uid = ?')
        .get(uid) as Record<string, unknown> | undefined;
      if (!current) throw new Error('Player account not found.');

      let nextUsername = String(current.username);
      let nextLower = String(current.username_lower);
      if (updates.username !== undefined) {
        const cleaned = normalizeUsername(updates.username);
        if (!isValidUsername(cleaned)) {
          throw new Error('Username must be 3–32 characters using letters, numbers, spaces, _ or -.');
        }
        const candLower = cleaned.toLowerCase();
        if (candLower === SUPER_ADMIN_USERNAME_LOWER || candLower === 'admin' || candLower === 'superadmin') {
          throw new Error('This username is reserved.');
        }
        if (candLower !== nextLower) {
          const dup = this.db
            .prepare('SELECT uid FROM users WHERE username_lower = ? AND uid != ?')
            .get(candLower, uid);
          if (dup) throw new Error('That username is already taken.');
          nextUsername = cleaned;
          nextLower = candLower;
        } else {
          nextUsername = cleaned;
        }
      }

      const nextColor =
        updates.avatarColor && VALID_COLORS.has(updates.avatarColor)
          ? updates.avatarColor
          : (String(current.avatar_color) as AvatarColor);
      const nextSound =
        updates.soundEnabled !== undefined
          ? updates.soundEnabled
            ? 1
            : 0
          : Number(current.sound_enabled);
      const ts = nowIso();

      this.db
        .prepare(
          'UPDATE users SET username = ?, username_lower = ?, avatar_color = ?, sound_enabled = ?, last_active_at = ?, updated_at = ? WHERE uid = ?'
        )
        .run(nextUsername, nextLower, nextColor, nextSound, ts, ts, uid);

      this.db
        .prepare('UPDATE coin_requests SET username = ? WHERE user_id = ?')
        .run(nextUsername, uid);

      const updated = this.getUserByUid(uid);
      if (!updated) throw new Error('Player account not found.');
      return updated;
    });
  }

  // ------------------------------------------------------------------
  // Games, Rounds & Leaderboards (Server-Authoritative Atomic Settlement)
  // ------------------------------------------------------------------
  seedGames(catalog: StoredGameSeed[]): void {
    const ts = nowIso();
    const stmt = this.db.prepare(
      `INSERT OR IGNORE INTO game_configs (game_id, title, category, enabled, featured, min_cost, max_cost, updated_at)
       VALUES (?, ?, ?, 1, ?, ?, ?, ?)`
    );
    for (const g of catalog) {
      stmt.run(g.id, g.title, g.category, g.featured ? 1 : 0, g.minCost, g.maxCost, ts);
    }
  }

  syncDefaultGameConfigs(): GameConfigRow[] {
    this.seedGames(this.gamesCatalog);
    return this.listGameConfigs();
  }

  listGameConfigs(): GameConfigRow[] {
    const rows = this.db
      .prepare('SELECT * FROM game_configs ORDER BY title ASC')
      .all() as Record<string, unknown>[];
    return rows.map((r) => this.mapGameConfig(r));
  }

  saveGameConfig(cfg: {
    gameId: string;
    title: string;
    category: GameConfigRow['category'];
    enabled: boolean;
    featured: boolean;
    minCost: number;
    maxCost: number;
  }): GameConfigRow {
    const minCost = Math.max(5, Math.min(5000, Math.round(cfg.minCost)));
    const maxCost = Math.max(minCost, Math.min(50000, Math.round(cfg.maxCost)));
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO game_configs (game_id, title, category, enabled, featured, min_cost, max_cost, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(game_id) DO UPDATE SET
           title = excluded.title,
           category = excluded.category,
           enabled = excluded.enabled,
           featured = excluded.featured,
           min_cost = excluded.min_cost,
           max_cost = excluded.max_cost,
           updated_at = excluded.updated_at`
      )
      .run(
        cfg.gameId.slice(0, 64),
        cfg.title.slice(0, 48),
        cfg.category,
        cfg.enabled ? 1 : 0,
        cfg.featured ? 1 : 0,
        minCost,
        maxCost,
        ts
      );
    const saved = this.db
      .prepare('SELECT * FROM game_configs WHERE game_id = ?')
      .get(cfg.gameId) as Record<string, unknown>;
    return this.mapGameConfig(saved);
  }

  settleGameRound(
    uid: string,
    input: {
      gameId: string;
      cost: number;
      reward: number;
      multiplier: number;
      outcome: 'win' | 'loss' | 'push';
      summary: string;
      scoreValue?: number;
    }
  ): PublicUserProfile {
    const validGame = this.gamesCatalog.find((g) => g.id === input.gameId);
    if (!validGame) {
      throw new Error('Unknown game ID.');
    }
    const safeCost = Math.max(0, Math.min(50000, Math.round(Number(input.cost) || 0)));
    const safeReward = Math.max(0, Math.min(50000, Math.round(Number(input.reward) || 0)));
    const safeMult = Number(Math.min(1000, Math.max(0, Number(input.multiplier) || 0)).toFixed(2));
    const safeOutcome: 'win' | 'loss' | 'push' =
      input.outcome === 'win' || input.outcome === 'push' ? input.outcome : 'loss';
    const safeSummary = String(input.summary || `${validGame.title} round`).slice(0, 140);

    return this.withTx(() => {
      const row = this.db
        .prepare('SELECT * FROM users WHERE uid = ?')
        .get(uid) as Record<string, unknown> | undefined;
      if (!row) throw new Error('Player account not found.');

      const currentCoins = Number(row.coins);
      if (safeCost > currentCoins) {
        throw new Error('Insufficient virtual coins.');
      }
      const effectiveCost = safeCost;
      const netDelta = safeReward - effectiveCost;
      const nextCoins = Math.max(0, Math.min(MAX_COINS, currentCoins + netDelta));
      const xpEarned = safeOutcome === 'win' ? 45 + Math.round(effectiveCost / 20) : 15;
      const nextXp = Math.min(100_000_000, Number(row.xp) + xpEarned);
      const nextLevel = computeLevel(nextXp);
      const nextGames = Number(row.total_games_played) + 1;
      const nextWins = Number(row.total_wins) + (safeOutcome === 'win' ? 1 : 0);
      const nextLosses = Number(row.total_losses) + (safeOutcome === 'loss' ? 1 : 0);

      let bestScores: Record<string, number> = {};
      try {
        bestScores = JSON.parse(String(row.best_scores_json || '{}'));
      } catch {
        bestScores = {};
      }
      const prevBest = Number(bestScores[input.gameId] || 0);
      bestScores[input.gameId] = Math.max(prevBest, Math.round(Number(input.scoreValue ?? safeReward) || 0));

      const ts = nowIso();
      this.db
        .prepare(
          `UPDATE users SET
             coins = ?, xp = ?, level = ?, total_games_played = ?,
             total_wins = ?, total_losses = ?, best_scores_json = ?,
             last_active_at = ?, updated_at = ?
           WHERE uid = ?`
        )
        .run(
          nextCoins,
          nextXp,
          nextLevel,
          nextGames,
          nextWins,
          nextLosses,
          JSON.stringify(bestScores),
          ts,
          ts,
          uid
        );

      const sessionId = `rnd_${crypto.randomBytes(10).toString('hex')}`;
      this.db
        .prepare(
          `INSERT INTO game_sessions (id, user_id, game_id, cost, reward, multiplier, outcome, summary, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(sessionId, uid, input.gameId, effectiveCost, safeReward, safeMult, safeOutcome, safeSummary, ts);

      const txId = `gt_${crypto.randomBytes(10).toString('hex')}`;
      this.db
        .prepare(
          `INSERT INTO coin_transactions (id, user_id, type, amount, balance_after, note, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          txId,
          uid,
          netDelta >= 0 ? 'game_reward' : 'game_entry',
          netDelta,
          nextCoins,
          `${input.gameId}: ${safeSummary}`.slice(0, 140),
          uid,
          ts
        );

      const updated = this.getUserByUid(uid);
      if (!updated) throw new Error('Player account not found.');
      return updated;
    });
  }

  getLeaderboard(limit = 25): LeaderboardRow[] {
    const safeLimit = Math.max(1, Math.min(100, Math.round(limit)));
    const rows = this.db
      .prepare(
        `SELECT uid, username, avatar_color, coins, xp, level, total_wins, updated_at
         FROM users
         ORDER BY coins DESC, total_wins DESC, xp DESC
         LIMIT ?`
      )
      .all(safeLimit) as Record<string, unknown>[];
    return rows.map((r) => ({
      uid: String(r.uid),
      username: String(r.username),
      avatarColor: String(r.avatar_color) as AvatarColor,
      coins: Number(r.coins),
      xp: Number(r.xp),
      level: Number(r.level),
      totalWins: Number(r.total_wins),
      updatedAt: String(r.updated_at),
    }));
  }

  listPlayerTransactions(uid: string, limit = 40): CoinTxRow[] {
    const safeLimit = Math.max(1, Math.min(100, Math.round(limit)));
    const rows = this.db
      .prepare(
        `SELECT * FROM coin_transactions WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?`
      )
      .all(uid, safeLimit) as Record<string, unknown>[];
    return rows.map((r) => this.mapCoinTx(r));
  }

  listPlayerSessions(uid: string, limit = 30): GameSessionRow[] {
    const safeLimit = Math.max(1, Math.min(100, Math.round(limit)));
    const rows = this.db
      .prepare(
        `SELECT * FROM game_sessions WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?`
      )
      .all(uid, safeLimit) as Record<string, unknown>[];
    return rows.map((r) => this.mapSession(r));
  }

  // ------------------------------------------------------------------
  // Coin Requests & Atomic Single-Credit Authorization
  // ------------------------------------------------------------------
  listUserCoinRequests(uid: string, limit = 20): CoinRequestRow[] {
    const safeLimit = Math.max(1, Math.min(100, Math.round(limit)));
    const rows = this.db
      .prepare(
        `SELECT * FROM coin_requests WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?`
      )
      .all(uid, safeLimit) as Record<string, unknown>[];
    return rows.map((r) => this.mapCoinRequest(r));
  }

  createCoinRequest(uid: string, amount: number, note: string, customRequestId?: string): CoinRequestRow {
    const safeAmount = Math.round(amount);
    if (!Number.isInteger(safeAmount) || safeAmount < 10 || safeAmount > 1000) {
      throw new Error('Coin request amount must be between 10 and 1,000.');
    }
    const user = this.getUserByUid(uid);
    if (!user) throw new Error('Player account not found.');

    const reqId =
      customRequestId && /^[a-zA-Z0-9_-]{4,64}$/.test(customRequestId)
        ? customRequestId
        : `cr_${crypto.randomBytes(10).toString('hex')}`;
    const safeNote = (note.trim() || `Request for ${safeAmount} virtual coins`).slice(0, 140);
    const ts = nowIso();

    try {
      this.db
        .prepare(
          `INSERT INTO coin_requests (
             request_id, user_id, username, amount, status, approval_method,
             note, created_at, updated_at
           ) VALUES (?, ?, ?, ?, 'pending', 'none', ?, ?, ?)`
        )
        .run(reqId, uid, user.username, safeAmount, safeNote, ts, ts);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('UNIQUE')) {
        throw new Error('A coin request with this ID already exists.');
      }
      throw err;
    }

    const row = this.db
      .prepare('SELECT * FROM coin_requests WHERE request_id = ?')
      .get(reqId) as Record<string, unknown>;
    return this.mapCoinRequest(row);
  }

  authorizeCoinRequestAtomically(
    uid: string,
    params: { requestId?: string; amount: number; note?: string },
    method: 'password_approval' | 'admin_panel',
    approvedBy: string
  ): { request: CoinRequestRow; user: PublicUserProfile; nextCoins: number } {
    return this.withTx(() => {
      const userRow = this.db
        .prepare('SELECT * FROM users WHERE uid = ?')
        .get(uid) as Record<string, unknown> | undefined;
      if (!userRow) throw new Error('Player wallet not found.');

      const reqId =
        params.requestId && /^[a-zA-Z0-9_-]{4,64}$/.test(params.requestId)
          ? params.requestId
          : `cr_${crypto.randomBytes(10).toString('hex')}`;

      let reqRow = this.db
        .prepare('SELECT * FROM coin_requests WHERE request_id = ?')
        .get(reqId) as Record<string, unknown> | undefined;

      const ts = nowIso();
      if (!reqRow) {
        if (method === 'admin_panel') {
          throw new Error('Coin request not found.');
        }
        const safeAmount = Math.round(params.amount);
        if (!Number.isInteger(safeAmount) || safeAmount < 10 || safeAmount > 1000) {
          throw new Error('Coin request amount must be between 10 and 1,000.');
        }
        const safeNote = ((params.note || '').trim() || `Request for ${safeAmount} virtual coins`).slice(0, 140);
        this.db
          .prepare(
            `INSERT INTO coin_requests (
               request_id, user_id, username, amount, status, approval_method,
               note, created_at, updated_at
             ) VALUES (?, ?, ?, ?, 'pending', 'none', ?, ?, ?)`
          )
          .run(reqId, uid, String(userRow.username), safeAmount, safeNote, ts, ts);
        reqRow = this.db
          .prepare('SELECT * FROM coin_requests WHERE request_id = ?')
          .get(reqId) as Record<string, unknown>;
      }

      if (String(reqRow.user_id) !== uid) {
        throw new Error('Unauthorized coin request.');
      }
      if (String(reqRow.status) !== 'pending') {
        throw new Error('This coin request has already been processed.');
      }

      const txId = `req_${reqId}`;
      const existingTx = this.db
        .prepare('SELECT id FROM coin_transactions WHERE id = ?')
        .get(txId);
      if (existingTx) {
        throw new Error('Coins for this request have already been credited.');
      }

      const creditAmount = Number(reqRow.amount);
      const nextCoins = Math.min(MAX_COINS, Number(userRow.coins) + creditAmount);

      this.db
        .prepare(
          `UPDATE coin_requests
           SET status = 'approved', approval_method = ?, approved_by = ?, approved_at = ?, updated_at = ?
           WHERE request_id = ? AND status = 'pending'`
        )
        .run(method, approvedBy, ts, ts, reqId);

      this.db
        .prepare('UPDATE users SET coins = ?, last_active_at = ?, updated_at = ? WHERE uid = ?')
        .run(nextCoins, ts, ts, uid);

      const noteLabel =
        method === 'admin_panel'
          ? `Admin approved request (+${creditAmount} virtual coins)`
          : `Authorized coin request (+${creditAmount} virtual coins)`;

      this.db
        .prepare(
          `INSERT INTO coin_transactions (id, user_id, type, amount, balance_after, note, created_by, created_at)
           VALUES (?, ?, 'coin_request', ?, ?, ?, ?, ?)`
        )
        .run(txId, uid, creditAmount, nextCoins, noteLabel, approvedBy, ts);

      const updatedReq = this.db
        .prepare('SELECT * FROM coin_requests WHERE request_id = ?')
        .get(reqId) as Record<string, unknown>;
      const updatedUser = this.getUserByUid(uid);
      if (!updatedUser) throw new Error('Player wallet not found.');

      return {
        request: this.mapCoinRequest(updatedReq),
        user: updatedUser,
        nextCoins,
      };
    });
  }

  adminApproveCoinRequest(requestId: string): { request: CoinRequestRow; user: PublicUserProfile; nextCoins: number } {
    const reqRow = this.db
      .prepare('SELECT user_id, amount FROM coin_requests WHERE request_id = ?')
      .get(requestId) as { user_id: string; amount: number } | undefined;
    if (!reqRow) {
      throw new Error('Coin request not found.');
    }
    return this.authorizeCoinRequestAtomically(
      reqRow.user_id,
      { requestId, amount: reqRow.amount },
      'admin_panel',
      SUPER_ADMIN_USERNAME
    );
  }

  adminRejectCoinRequest(requestId: string): CoinRequestRow {
    return this.withTx(() => {
      const reqRow = this.db
        .prepare('SELECT * FROM coin_requests WHERE request_id = ?')
        .get(requestId) as Record<string, unknown> | undefined;
      if (!reqRow) throw new Error('Coin request not found.');
      if (String(reqRow.status) !== 'pending') {
        throw new Error('This coin request has already been processed.');
      }
      const ts = nowIso();
      this.db
        .prepare(
          `UPDATE coin_requests
           SET status = 'rejected', approval_method = 'admin_panel', approved_by = ?, approved_at = ?, updated_at = ?
           WHERE request_id = ? AND status = 'pending'`
        )
        .run(SUPER_ADMIN_USERNAME, ts, ts, requestId);

      const updated = this.db
        .prepare('SELECT * FROM coin_requests WHERE request_id = ?')
        .get(requestId) as Record<string, unknown>;
      return this.mapCoinRequest(updated);
    });
  }

  adminAdjustUserCoins(uid: string, delta: number, note: string): PublicUserProfile {
    const safeDelta = Math.round(delta);
    if (!Number.isFinite(safeDelta) || safeDelta === 0 || Math.abs(safeDelta) > 500_000) {
      throw new Error('Adjustment must be a non-zero integer between -500,000 and +500,000.');
    }
    return this.withTx(() => {
      const row = this.db
        .prepare('SELECT * FROM users WHERE uid = ?')
        .get(uid) as Record<string, unknown> | undefined;
      if (!row) throw new Error('Player account not found.');

      const currentCoins = Number(row.coins);
      const nextCoins = Math.max(0, Math.min(MAX_COINS, currentCoins + safeDelta));
      const actualDelta = nextCoins - currentCoins;
      const ts = nowIso();

      this.db
        .prepare('UPDATE users SET coins = ?, updated_at = ? WHERE uid = ?')
        .run(nextCoins, ts, uid);

      const txId = `adm_${crypto.randomBytes(10).toString('hex')}`;
      this.db
        .prepare(
          `INSERT INTO coin_transactions (id, user_id, type, amount, balance_after, note, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          txId,
          uid,
          actualDelta >= 0 ? 'admin_bonus' : 'admin_adjust',
          actualDelta,
          nextCoins,
          (note.trim() || 'Super Admin virtual coin adjustment').slice(0, 140),
          SUPER_ADMIN_USERNAME,
          ts
        );

      const updated = this.getUserByUid(uid);
      if (!updated) throw new Error('Player account not found.');
      return updated;
    });
  }

  // ------------------------------------------------------------------
  // Announcements
  // ------------------------------------------------------------------
  listAnnouncements(activeOnly: boolean): AnnouncementRow[] {
    const rows = activeOnly
      ? (this.db
          .prepare('SELECT * FROM announcements WHERE active = 1 ORDER BY updated_at DESC LIMIT 10')
          .all() as Record<string, unknown>[])
      : (this.db
          .prepare('SELECT * FROM announcements ORDER BY updated_at DESC LIMIT 30')
          .all() as Record<string, unknown>[]);
    return rows.map((r) => this.mapAnnouncement(r));
  }

  createAnnouncement(input: {
    title: string;
    body: string;
    accent: 'purple' | 'blue' | 'gold';
    active: boolean;
  }): AnnouncementRow {
    const title = input.title.trim().slice(0, 80);
    const body = input.body.trim().slice(0, 240);
    if (title.length < 3 || body.length < 5) {
      throw new Error('Title (3+ chars) and message (5+ chars) are required.');
    }
    const accent =
      input.accent === 'blue' || input.accent === 'gold' ? input.accent : 'purple';
    const id = `ann_${crypto.randomBytes(8).toString('hex')}`;
    const ts = nowIso();
    this.db
      .prepare(
        `INSERT INTO announcements (id, title, body, accent, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, title, body, accent, input.active ? 1 : 0, ts, ts);
    const row = this.db
      .prepare('SELECT * FROM announcements WHERE id = ?')
      .get(id) as Record<string, unknown>;
    return this.mapAnnouncement(row);
  }

  toggleAnnouncement(id: string, active: boolean): void {
    this.db
      .prepare('UPDATE announcements SET active = ?, updated_at = ? WHERE id = ?')
      .run(active ? 1 : 0, nowIso(), id);
  }

  deleteAnnouncement(id: string): void {
    this.db.prepare('DELETE FROM announcements WHERE id = ?').run(id);
  }

  // ------------------------------------------------------------------
  // Admin Dashboard Full Analytics
  // ------------------------------------------------------------------
  getAdminDashboard(): {
    stats: AdminDashboardStats;
    users: PublicUserProfile[];
    requests: CoinRequestRow[];
    sessions: GameSessionRow[];
    gameConfigs: GameConfigRow[];
    announcements: AnnouncementRow[];
  } {
    const activeCutoffIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const userAgg = this.db
      .prepare(
        `SELECT
           COUNT(*) AS total_users,
           COALESCE(SUM(CASE WHEN last_active_at >= ? OR total_games_played > 0 THEN 1 ELSE 0 END), 0) AS active_users,
           COALESCE(SUM(coins), 0) AS total_coins_remaining,
           COALESCE(SUM(total_games_played), 0) AS total_rounds,
           COALESCE(SUM(total_wins), 0) AS total_wins,
           COALESCE(SUM(total_losses), 0) AS total_losses
         FROM users`
      )
      .get(activeCutoffIso) as Record<string, number>;

    const reqAgg = this.db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_count,
           COALESCE(SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END), 0) AS approved_count,
           COALESCE(SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END), 0) AS rejected_count
         FROM coin_requests`
      )
      .get() as Record<string, number>;

    const roundAgg = this.db
      .prepare(
        `SELECT
           COALESCE(SUM(cost), 0) AS total_coins_used,
           COALESCE(SUM(CASE WHEN outcome = 'push' THEN 1 ELSE 0 END), 0) AS total_pushes
         FROM game_sessions`
      )
      .get() as Record<string, number>;

    const txAgg = this.db
      .prepare(
        `SELECT
           COALESCE(SUM(CASE WHEN type IN ('coin_request', 'admin_bonus', 'admin_adjust') AND amount > 0 THEN amount ELSE 0 END), 0) AS total_credited,
           COALESCE(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 0) AS inflow,
           COALESCE(SUM(CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END), 0) AS outflow
         FROM coin_transactions`
      )
      .get() as Record<string, number>;

    const coinInflow = Number(txAgg.inflow || 0);
    const coinOutflow = Number(txAgg.outflow || 0);

    const userRows = this.db
      .prepare('SELECT * FROM users ORDER BY coins DESC, created_at DESC LIMIT 200')
      .all() as Record<string, unknown>[];

    const requestRows = this.db
      .prepare('SELECT * FROM coin_requests ORDER BY created_at DESC, rowid DESC LIMIT 200')
      .all() as Record<string, unknown>[];

    const sessionRows = this.db
      .prepare(
        `SELECT gs.*, u.username AS username
         FROM game_sessions gs
         LEFT JOIN users u ON u.uid = gs.user_id
         ORDER BY gs.created_at DESC, gs.rowid DESC
         LIMIT 50`
      )
      .all() as Record<string, unknown>[];

    return {
      stats: {
        totalUsers: Number(userAgg.total_users || 0),
        activeUsers: Number(userAgg.active_users || 0),
        pendingRequests: Number(reqAgg.pending_count || 0),
        approvedRequests: Number(reqAgg.approved_count || 0),
        rejectedRequests: Number(reqAgg.rejected_count || 0),
        totalCoinsCredited: Number(txAgg.total_credited || 0),
        totalCoinsUsed: Number(roundAgg.total_coins_used || 0),
        totalCoinsRemaining: Number(userAgg.total_coins_remaining || 0),
        totalGameWins: Number(userAgg.total_wins || 0),
        totalGameLosses: Number(userAgg.total_losses || 0),
        totalGamePushes: Number(roundAgg.total_pushes || 0),
        totalRoundsPlayed: Number(userAgg.total_rounds || 0),
        coinInflow,
        coinOutflow,
        netCoinFlow: coinInflow - coinOutflow,
      },
      users: userRows.map((r) => this.mapUser(r)),
      requests: requestRows.map((r) => this.mapCoinRequest(r)),
      sessions: sessionRows.map((r) => this.mapSession(r)),
      gameConfigs: this.listGameConfigs(),
      announcements: this.listAnnouncements(false),
    };
  }
}
