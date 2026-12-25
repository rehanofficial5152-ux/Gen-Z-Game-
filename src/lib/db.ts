import {
  AdminDashboardPayload,
  Announcement,
  AvatarColor,
  CoinRequest,
  CoinTransaction,
  GameConfigDoc,
  GameSession,
  LeaderboardEntry,
  RoundSettlementInput,
  UserProfile,
} from '../types';

export const STARTER_COINS = 0;
export const COIN_REQUEST_AMOUNTS = [100, 250, 500, 1000] as const;
export const SUPER_ADMIN_USERNAME = 'Rehan090';
export const SUPER_ADMIN_EASYPAISA = '03444953386';
export const COINS_PER_10_RS = 100;

export const PLAYER_TOKEN_KEY = 'genz_player_token';
export const ADMIN_TOKEN_KEY = 'genz_admin_token';

export function formatCoinRsReference(coins: number): string {
  const rs = coins / 10;
  return `Rs. ${Number.isInteger(rs) ? rs.toLocaleString() : rs.toFixed(1)}`;
}

export function computeLevel(xp: number): number {
  return Math.max(1, Math.min(999, Math.floor(Math.sqrt(Math.max(0, xp) / 120)) + 1));
}

export function generateCoinRequestId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `cr_${Date.now().toString(36)}_${rand}`;
}

function getStoredToken(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function setStoredToken(key: string, token: string | null): void {
  try {
    if (typeof window === 'undefined') return;
    if (token) window.sessionStorage.setItem(key, token);
    else window.sessionStorage.removeItem(key);
  } catch {
    // ignore storage errors on restricted browsers
  }
}

async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    authKind?: 'none' | 'player' | 'admin';
    tokenOverride?: string | null;
  } = {}
): Promise<T> {
  const { method = 'GET', body, authKind = 'none', tokenOverride } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const token =
    tokenOverride !== undefined
      ? tokenOverride
      : authKind === 'player'
        ? getStoredToken(PLAYER_TOKEN_KEY)
        : authKind === 'admin'
          ? getStoredToken(ADMIN_TOKEN_KEY)
          : null;
  if (token && token !== 'cookie') {
    headers.Authorization = `Bearer ${token}`;
  }

  const resp = await fetch(path, {
    method,
    credentials: 'include',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || `Request failed (${resp.status})`);
  }
  return data;
}

// ------------------------------------------------------------------
// Public Zero-PII Reads
// ------------------------------------------------------------------
export async function fetchLeaderboard(maxRows = 25): Promise<LeaderboardEntry[]> {
  const data = await apiRequest<{ entries: LeaderboardEntry[] }>(
    `/api/leaderboard?limit=${maxRows}`
  );
  return data.entries || [];
}

export async function fetchGameConfigs(): Promise<Record<string, GameConfigDoc>> {
  const data = await apiRequest<{ configs: GameConfigDoc[] }>('/api/game-configs');
  const map: Record<string, GameConfigDoc> = {};
  for (const cfg of data.configs || []) {
    map[cfg.gameId] = cfg;
  }
  return map;
}

export async function fetchActiveAnnouncements(): Promise<Announcement[]> {
  const data = await apiRequest<{ announcements: Announcement[] }>('/api/announcements');
  return data.announcements || [];
}

// ------------------------------------------------------------------
// Player Auth & Wallet APIs (Username + Password Only)
// ------------------------------------------------------------------
export async function registerPlayerAccount(
  username: string,
  password: string
): Promise<{ user: UserProfile; token: string }> {
  return apiRequest<{ user: UserProfile; token: string }>('/api/auth/register', {
    method: 'POST',
    body: { username, password },
  });
}

export async function loginPlayerAccount(
  username: string,
  password: string
): Promise<{ user: UserProfile; token: string }> {
  return apiRequest<{ user: UserProfile; token: string }>('/api/auth/login', {
    method: 'POST',
    body: { username, password },
  });
}

export async function logoutPlayerAccount(): Promise<void> {
  await apiRequest('/api/auth/logout', { method: 'POST', authKind: 'player' }).catch(() => {});
}

export async function fetchCurrentPlayer(): Promise<UserProfile | null> {
  try {
    const data = await apiRequest<{ user: UserProfile }>('/api/auth/me', { authKind: 'player' });
    return data.user || null;
  } catch {
    return null;
  }
}

export async function updatePlayerPreferences(updates: {
  username?: string;
  avatarColor?: AvatarColor;
  soundEnabled?: boolean;
}): Promise<UserProfile> {
  const data = await apiRequest<{ user: UserProfile }>('/api/player/preferences', {
    method: 'PATCH',
    authKind: 'player',
    body: updates,
  });
  return data.user;
}

export async function settleGameRound(input: RoundSettlementInput): Promise<UserProfile> {
  const data = await apiRequest<{ user: UserProfile }>('/api/player/rounds', {
    method: 'POST',
    authKind: 'player',
    body: input,
  });
  return data.user;
}

export async function fetchCoinTransactions(maxRows = 40): Promise<CoinTransaction[]> {
  const data = await apiRequest<{ transactions: CoinTransaction[] }>(
    `/api/player/transactions?limit=${maxRows}`,
    { authKind: 'player' }
  );
  return data.transactions || [];
}

export async function fetchGameSessions(maxRows = 30): Promise<GameSession[]> {
  const data = await apiRequest<{ sessions: GameSession[] }>(
    `/api/player/sessions?limit=${maxRows}`,
    { authKind: 'player' }
  );
  return data.sessions || [];
}

// ------------------------------------------------------------------
// Coin Authorization Requests
// ------------------------------------------------------------------
export async function fetchCoinAuthStatus(): Promise<boolean> {
  const data = await apiRequest<{ configured: boolean }>('/api/coin-requests/auth-status');
  return Boolean(data.configured);
}

export async function fetchUserCoinRequests(maxRows = 20): Promise<CoinRequest[]> {
  const data = await apiRequest<{ requests: CoinRequest[] }>(
    `/api/player/coin-requests?limit=${maxRows}`,
    { authKind: 'player' }
  );
  return data.requests || [];
}

export async function createCoinRequest(
  amount: number,
  note: string,
  requestId?: string
): Promise<CoinRequest> {
  const data = await apiRequest<{ request: CoinRequest }>('/api/coin-requests', {
    method: 'POST',
    authKind: 'player',
    body: { amount, note, requestId },
  });
  return data.request;
}

export async function authorizeCoinRequestWithPassword(params: {
  requestId?: string;
  amount: number;
  note?: string;
  password: string;
}): Promise<{ request: CoinRequest; user: UserProfile; nextCoins: number }> {
  return apiRequest<{ request: CoinRequest; user: UserProfile; nextCoins: number }>(
    '/api/coin-requests/authorize',
    {
      method: 'POST',
      authKind: 'player',
      body: params,
    }
  );
}

// ------------------------------------------------------------------
// Admin Auth & Dashboard APIs (Rehan090 + Server Password)
// ------------------------------------------------------------------
export async function fetchAdminStatus(): Promise<{
  username: string;
  configured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
  easypaisa: string;
}> {
  return apiRequest('/api/admin/status');
}

export async function loginAdminAccount(
  username: string,
  password: string
): Promise<{ username: string; easypaisa: string; token: string; expiresAt: number }> {
  return apiRequest('/api/admin/login', {
    method: 'POST',
    body: { username, password },
  });
}

export async function bootstrapAdminAccount(
  username: string,
  password: string
): Promise<{ username: string; easypaisa: string; token: string; expiresAt: number }> {
  return apiRequest('/api/admin/bootstrap', {
    method: 'POST',
    body: { username, password },
  });
}

export async function checkAdminSession(): Promise<{
  username: string;
  easypaisa: string;
  expiresAt: number;
} | null> {
  try {
    return await apiRequest('/api/admin/session', {
      method: 'POST',
      authKind: 'admin',
    });
  } catch {
    return null;
  }
}

export async function logoutAdminAccount(): Promise<void> {
  await apiRequest('/api/admin/logout', { method: 'POST', authKind: 'admin' }).catch(() => {});
}

export async function fetchAdminDashboard(): Promise<AdminDashboardPayload> {
  return apiRequest<AdminDashboardPayload>('/api/admin/dashboard', { authKind: 'admin' });
}

export async function adminApproveCoinRequest(
  requestId: string
): Promise<{ request: CoinRequest; user: UserProfile; nextCoins: number }> {
  return apiRequest(`/api/admin/coin-requests/${encodeURIComponent(requestId)}/approve`, {
    method: 'POST',
    authKind: 'admin',
  });
}

export async function adminRejectCoinRequest(requestId: string): Promise<CoinRequest> {
  const data = await apiRequest<{ request: CoinRequest }>(
    `/api/admin/coin-requests/${encodeURIComponent(requestId)}/reject`,
    {
      method: 'POST',
      authKind: 'admin',
    }
  );
  return data.request;
}

export async function adminAdjustUserCoins(
  uid: string,
  delta: number,
  note: string
): Promise<UserProfile> {
  const data = await apiRequest<{ user: UserProfile }>(
    `/api/admin/users/${encodeURIComponent(uid)}/adjust-coins`,
    {
      method: 'POST',
      authKind: 'admin',
      body: { delta, note },
    }
  );
  return data.user;
}

export async function adminFetchUserTransactions(
  uid: string,
  maxRows = 40
): Promise<CoinTransaction[]> {
  const data = await apiRequest<{ transactions: CoinTransaction[] }>(
    `/api/admin/users/${encodeURIComponent(uid)}/transactions?limit=${maxRows}`,
    { authKind: 'admin' }
  );
  return data.transactions || [];
}

export async function adminSeedGameConfigs(): Promise<GameConfigDoc[]> {
  const data = await apiRequest<{ configs: GameConfigDoc[] }>('/api/admin/game-configs/sync', {
    method: 'POST',
    authKind: 'admin',
  });
  return data.configs || [];
}

export async function adminSaveGameConfig(cfg: GameConfigDoc): Promise<GameConfigDoc> {
  const data = await apiRequest<{ config: GameConfigDoc }>(
    `/api/admin/game-configs/${encodeURIComponent(cfg.gameId)}`,
    {
      method: 'PUT',
      authKind: 'admin',
      body: cfg,
    }
  );
  return data.config;
}

export async function adminCreateAnnouncement(
  input: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'>
): Promise<Announcement> {
  const data = await apiRequest<{ announcement: Announcement }>('/api/admin/announcements', {
    method: 'POST',
    authKind: 'admin',
    body: input,
  });
  return data.announcement;
}

export async function adminToggleAnnouncement(id: string, active: boolean): Promise<void> {
  await apiRequest(`/api/admin/announcements/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    authKind: 'admin',
    body: { active },
  });
}

export async function adminDeleteAnnouncement(id: string): Promise<void> {
  await apiRequest(`/api/admin/announcements/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    authKind: 'admin',
  });
}
