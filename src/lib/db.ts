import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { GAMES_CATALOG } from '../data/games';
import {
  Announcement,
  AvatarColor,
  CoinTransaction,
  CoinTxType,
  GameConfigDoc,
  GameSession,
  LeaderboardEntry,
  RoundSettlementInput,
  UserAccountPrivate,
  UserProfile,
} from '../types';

export const STARTER_COINS = 100;
export const DAILY_BONUS_BASE = 250;
export const REFILL_THRESHOLD = 25;
export const REFILL_AMOUNT = 100;
export const SUPER_ADMIN_USERNAME = 'Rehan090';
export const SUPER_ADMIN_EASYPAISA = '03444953386';
export const COINS_PER_10_RS = 100;

export function formatCoinRsReference(coins: number): string {
  const rs = coins / 10;
  return `Rs. ${Number.isInteger(rs) ? rs.toLocaleString() : rs.toFixed(1)}`;
}

export function computeLevel(xp: number): number {
  return Math.max(1, Math.min(999, Math.floor(Math.sqrt(Math.max(0, xp) / 120)) + 1));
}

export function sanitizeUsername(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_ -]/g, '').slice(0, 32);
  return cleaned.length >= 2 ? cleaned : 'Player';
}

export function todayKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
}

export async function ensureUserDocuments(
  firebaseUser: User,
  preferredUsername?: string
): Promise<{ profile: UserProfile; account: UserAccountPrivate | null }> {
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'account');
  const lbRef = doc(db, 'leaderboard', uid);

  try {
    const snap = await getDoc(userRef);
    const privSnap = await getDoc(privateRef);
    if (snap.exists()) {
      return {
        profile: snap.data() as UserProfile,
        account: privSnap.exists() ? (privSnap.data() as UserAccountPrivate) : null,
      };
    }

    const baseName =
      preferredUsername ||
      firebaseUser.displayName ||
      firebaseUser.email?.split('@')[0] ||
      'Player';
    const username = sanitizeUsername(baseName);
    const isBootAdmin =
      firebaseUser.emailVerified && firebaseUser.email === ADMIN_EMAIL;

    const now = serverTimestamp();
    const profilePayload: UserProfile = {
      uid,
      username,
      avatarColor: 'purple',
      coins: STARTER_COINS,
      xp: 0,
      level: 1,
      totalGamesPlayed: 0,
      totalWins: 0,
      streak: 0,
      soundEnabled: true,
      bestScores: {},
      createdAt: now,
      updatedAt: now,
    };
    const privatePayload: UserAccountPrivate = {
      uid,
      email: firebaseUser.email || '',
      role: isBootAdmin ? 'admin' : 'player',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    const leaderboardPayload: LeaderboardEntry = {
      uid,
      username,
      avatarColor: 'purple',
      coins: STARTER_COINS,
      xp: 0,
      level: 1,
      totalWins: 0,
      updatedAt: now,
    };
    const txRef = doc(collection(db, 'coinTransactions'));
    const welcomeTx: CoinTransaction = {
      userId: uid,
      type: 'welcome',
      amount: STARTER_COINS,
      balanceAfter: STARTER_COINS,
      note: 'One-time welcome bonus: 100 free virtual coins',
      createdBy: uid,
      createdAt: now,
    };

    const batch = writeBatch(db);
    batch.set(userRef, profilePayload);
    batch.set(privateRef, privatePayload);
    batch.set(lbRef, leaderboardPayload);
    batch.set(txRef, welcomeTx);
    await batch.commit();

    return {
      profile: {
        ...profilePayload,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      account: {
        ...privatePayload,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updatePlayerPreferences(
  uid: string,
  profile: UserProfile,
  updates: { username?: string; avatarColor?: AvatarColor; soundEnabled?: boolean }
): Promise<UserProfile> {
  const userRef = doc(db, 'users', uid);
  const lbRef = doc(db, 'leaderboard', uid);
  const username =
    updates.username !== undefined ? sanitizeUsername(updates.username) : profile.username;
  const avatarColor = updates.avatarColor ?? profile.avatarColor;
  const soundEnabled = updates.soundEnabled ?? profile.soundEnabled;

  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      username,
      avatarColor,
      soundEnabled,
      updatedAt: serverTimestamp(),
    });
    batch.update(lbRef, {
      username,
      avatarColor,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { ...profile, username, avatarColor, soundEnabled };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function claimDailyCoins(
  uid: string,
  profile: UserProfile
): Promise<{ profile: UserProfile; bonus: number; streak: number }> {
  const today = todayKey();
  if (profile.lastDailyClaimAt === today) {
    throw new Error('Daily bonus already claimed today.');
  }
  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yKey = `${yesterday.getUTCFullYear()}-${String(yesterday.getUTCMonth() + 1).padStart(
    2,
    '0'
  )}-${String(yesterday.getUTCDate()).padStart(2, '0')}`;

  const nextStreak = profile.lastDailyClaimAt === yKey ? Math.min(30, profile.streak + 1) : 1;
  const bonus = Math.min(1000, DAILY_BONUS_BASE + (nextStreak - 1) * 50);
  const nextCoins = Math.min(10000000, profile.coins + bonus);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      coins: nextCoins,
      streak: nextStreak,
      lastDailyClaimAt: today,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', uid), {
      coins: nextCoins,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'coinTransactions')), {
      userId: uid,
      type: 'daily_bonus' as CoinTxType,
      amount: bonus,
      balanceAfter: nextCoins,
      note: `Day ${nextStreak} virtual coin check-in`,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      bonus,
      streak: nextStreak,
      profile: {
        ...profile,
        coins: nextCoins,
        streak: nextStreak,
        lastDailyClaimAt: today,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function claimFreeRefill(
  uid: string,
  profile: UserProfile
): Promise<UserProfile> {
  if (profile.coins >= REFILL_THRESHOLD) {
    throw new Error(`Free refill unlocks below ${REFILL_THRESHOLD} coins.`);
  }
  const nextCoins = Math.min(10000000, profile.coins + REFILL_AMOUNT);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      coins: nextCoins,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', uid), {
      coins: nextCoins,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'coinTransactions')), {
      userId: uid,
      type: 'refill' as CoinTxType,
      amount: REFILL_AMOUNT,
      balanceAfter: nextCoins,
      note: 'Free entertainment wallet refill',
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { ...profile, coins: nextCoins };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function settleGameRound(
  uid: string,
  profile: UserProfile,
  input: RoundSettlementInput
): Promise<UserProfile> {
  const safeCost = Math.max(0, Math.min(50000, Math.round(input.cost)));
  const safeReward = Math.max(0, Math.min(50000, Math.round(input.reward)));
  const netDelta = safeReward - safeCost;
  const nextCoins = Math.max(0, Math.min(10000000, profile.coins + netDelta));
  const xpEarned = input.outcome === 'win' ? 45 + Math.round(safeCost / 20) : 15;
  const nextXp = Math.min(100000000, profile.xp + xpEarned);
  const nextLevel = computeLevel(nextXp);
  const nextGamesPlayed = profile.totalGamesPlayed + 1;
  const nextWins = profile.totalWins + (input.outcome === 'win' ? 1 : 0);

  const prevBest = profile.bestScores?.[input.gameId] ?? 0;
  const candidateBest = Math.round(input.scoreValue ?? safeReward);
  const nextBestScores = {
    ...(profile.bestScores || {}),
    [input.gameId]: Math.max(prevBest, candidateBest),
  };

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      coins: nextCoins,
      xp: nextXp,
      level: nextLevel,
      totalGamesPlayed: nextGamesPlayed,
      totalWins: nextWins,
      bestScores: nextBestScores,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', uid), {
      coins: nextCoins,
      xp: nextXp,
      level: nextLevel,
      totalWins: nextWins,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'gameSessions')), {
      userId: uid,
      gameId: input.gameId,
      cost: safeCost,
      reward: safeReward,
      multiplier: Number(Math.min(1000, Math.max(0, input.multiplier)).toFixed(2)),
      outcome: input.outcome,
      summary: input.summary.slice(0, 140),
      createdAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'coinTransactions')), {
      userId: uid,
      type: (netDelta >= 0 ? 'game_reward' : 'game_entry') as CoinTxType,
      amount: netDelta,
      balanceAfter: nextCoins,
      note: `${input.gameId}: ${input.summary}`.slice(0, 140),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      ...profile,
      coins: nextCoins,
      xp: nextXp,
      level: nextLevel,
      totalGamesPlayed: nextGamesPlayed,
      totalWins: nextWins,
      bestScores: nextBestScores,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gameSessions/${uid}`);
  }
}

export async function fetchCoinTransactions(uid: string, maxRows = 40): Promise<CoinTransaction[]> {
  try {
    const q = query(
      collection(db, 'coinTransactions'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as CoinTransaction) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'coinTransactions');
  }
}

export async function fetchGameSessions(uid: string, maxRows = 30): Promise<GameSession[]> {
  try {
    const q = query(
      collection(db, 'gameSessions'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as GameSession) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'gameSessions');
  }
}

export async function fetchLeaderboard(maxRows = 25): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('coins', '>=', 0),
      orderBy('coins', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}

export async function fetchGameConfigs(): Promise<Record<string, GameConfigDoc>> {
  try {
    const q = query(
      collection(db, 'gameConfigs'),
      where('enabled', 'in', [true, false]),
      limit(30)
    );
    const snap = await getDocs(q);
    const map: Record<string, GameConfigDoc> = {};
    snap.docs.forEach((d) => {
      const data = d.data() as GameConfigDoc;
      map[data.gameId] = data;
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'gameConfigs');
  }
}

export async function fetchActiveAnnouncements(): Promise<Announcement[]> {
  try {
    const q = query(
      collection(db, 'announcements'),
      where('active', '==', true),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Announcement) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'announcements');
  }
}

// ------------------------------------------------------------------
// Administrator Operations (Enforced server-side by firestore.rules)
// ------------------------------------------------------------------
export async function adminListUsers(maxRows = 50): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), orderBy('coins', 'desc'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminAdjustUserCoins(
  adminUid: string,
  targetUser: UserProfile,
  delta: number,
  note: string
): Promise<UserProfile> {
  const safeDelta = Math.round(delta);
  const nextCoins = Math.max(0, Math.min(10000000, targetUser.coins + safeDelta));
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', targetUser.uid), {
      coins: nextCoins,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', targetUser.uid), {
      coins: nextCoins,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'coinTransactions')), {
      userId: targetUser.uid,
      type: (safeDelta >= 0 ? 'admin_bonus' : 'admin_adjust') as CoinTxType,
      amount: safeDelta,
      balanceAfter: nextCoins,
      note: (note.trim() || 'Administrator virtual coin adjustment').slice(0, 140),
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { ...targetUser, coins: nextCoins };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function adminSeedGameConfigs(): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const g of GAMES_CATALOG) {
      batch.set(doc(db, 'gameConfigs', g.id), {
        gameId: g.id,
        title: g.title,
        category: g.category,
        enabled: true,
        featured: Boolean(g.featured),
        minCost: g.minCost,
        maxCost: g.maxCost,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'gameConfigs');
  }
}

export async function adminSaveGameConfig(cfg: GameConfigDoc): Promise<void> {
  try {
    await setDoc(doc(db, 'gameConfigs', cfg.gameId), {
      gameId: cfg.gameId,
      title: cfg.title.slice(0, 48),
      category: cfg.category,
      enabled: cfg.enabled,
      featured: cfg.featured,
      minCost: Math.max(5, Math.min(5000, Math.round(cfg.minCost))),
      maxCost: Math.max(cfg.minCost, Math.min(50000, Math.round(cfg.maxCost))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `gameConfigs/${cfg.gameId}`);
  }
}

export async function adminListAllAnnouncements(): Promise<Announcement[]> {
  try {
    const q = query(collection(db, 'announcements'), orderBy('updatedAt', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Announcement) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'announcements');
  }
}

export async function adminCreateAnnouncement(
  input: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    const ref = doc(collection(db, 'announcements'));
    await setDoc(ref, {
      title: input.title.trim().slice(0, 80),
      body: input.body.trim().slice(0, 240),
      accent: input.accent,
      active: input.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'announcements');
  }
}

export async function adminToggleAnnouncement(id: string, active: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'announcements', id), {
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `announcements/${id}`);
  }
}

export async function adminDeleteAnnouncement(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
  }
}

export async function adminListRecentSessions(maxRows = 30): Promise<GameSession[]> {
  try {
    const q = query(collection(db, 'gameSessions'), orderBy('createdAt', 'desc'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as GameSession) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'gameSessions');
  }
}
