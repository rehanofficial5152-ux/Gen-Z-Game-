import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  AvatarColor,
  GameStore,
  hashPasswordScrypt,
  StoredGameSeed,
  SUPER_ADMIN_USERNAME,
  verifyPasswordTimingSafe,
} from './server/store.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DB_PATH = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.resolve(__dirname, IS_PROD ? '../data/genzgame.db' : 'data/genzgame.db');

const SUPER_ADMIN_EASYPAISA = '03444953386';
const PLAYER_SESSION_COOKIE = 'genz_player_session';
const ADMIN_SESSION_COOKIE = 'genz_admin_session';
const PLAYER_SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const ADMIN_SESSION_TTL_MS = 4 * 60 * 60 * 1000;

const ENV_ADMIN_PASSWORD = (process.env.SUPER_ADMIN_PASSWORD || '').trim();
const ENV_COIN_AUTH_PASSWORD = (process.env.COIN_AUTH_PASSWORD || '').trim();

const GAMES_CATALOG: StoredGameSeed[] = [
  { id: 'sky-rocket', title: 'Sky Rocket', category: 'crash', minCost: 10, maxCost: 5000, featured: true },
  { id: 'star-grid', title: 'Star Grid', category: 'grid', minCost: 10, maxCost: 5000, featured: true },
  { id: 'neon-reels', title: 'Neon Reels', category: 'reels', minCost: 15, maxCost: 2500, featured: true },
  { id: 'peg-drop', title: 'Peg Drop', category: 'arcade', minCost: 10, maxCost: 2500, featured: true },
  { id: 'velvet-blackjack', title: 'Velvet Blackjack', category: 'cards', minCost: 20, maxCost: 5000, featured: true },
  { id: 'hi-lo-cards', title: 'Hi-Lo Cards', category: 'cards', minCost: 10, maxCost: 2500, featured: true },
  { id: 'pulse-dice', title: 'Pulse Dice', category: 'arcade', minCost: 10, maxCost: 5000, featured: false },
  { id: 'crown-wheel', title: 'Crown Wheel', category: 'arcade', minCost: 15, maxCost: 2500, featured: false },
  { id: 'orbit-flip', title: 'Orbit Flip', category: 'arcade', minCost: 10, maxCost: 5000, featured: false },
  { id: 'nova-keno', title: 'Nova Keno', category: 'grid', minCost: 10, maxCost: 2000, featured: false },
  { id: 'vault-climb', title: 'Vault Climb', category: 'grid', minCost: 15, maxCost: 2500, featured: false },
  { id: 'echo-match', title: 'Echo Match', category: 'cards', minCost: 15, maxCost: 1500, featured: false },
];

const store = new GameStore(DB_PATH, GAMES_CATALOG);

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxHits = 12, windowMs = 5 * 60 * 1000): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxHits) {
    return false;
  }
  entry.count += 1;
  return true;
}

function verifyCoinAuthPassword(candidate: string): boolean {
  if (!candidate || candidate.length > 256 || ENV_COIN_AUTH_PASSWORD.length === 0) {
    return false;
  }
  const temp = hashPasswordScrypt(ENV_COIN_AUTH_PASSWORD);
  return verifyPasswordTimingSafe(candidate, temp.salt, temp.hashHex);
}

function verifySuperAdminPassword(candidate: string): boolean {
  if (!candidate || candidate.length > 256) return false;
  if (ENV_ADMIN_PASSWORD.length > 0) {
    const temp = hashPasswordScrypt(ENV_ADMIN_PASSWORD);
    return verifyPasswordTimingSafe(candidate, temp.salt, temp.hashHex);
  }
  const claimed = store.getClaimedAdminCred();
  if (claimed) {
    return verifyPasswordTimingSafe(candidate, claimed.salt, claimed.hashHex);
  }
  return false;
}

function readCookieValue(req: express.Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function extractToken(req: express.Request, cookieName: string): string | null {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return readCookieValue(req, cookieName);
}

function isHttpsRequest(req: express.Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') {
    return true;
  }
  return Boolean(req.secure);
}

function appendCookie(
  req: express.Request,
  res: express.Response,
  name: string,
  value: string,
  maxAgeSec: number
): void {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', `Max-Age=${maxAgeSec}`];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function setSessionCookie(
  req: express.Request,
  res: express.Response,
  name: string,
  token: string,
  expiresAt: number
): void {
  const maxAgeSec = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
  appendCookie(req, res, name, token, maxAgeSec);
}

function clearSessionCookie(req: express.Request, res: express.Response, name: string): void {
  appendCookie(req, res, name, '', 0);
}

function requirePlayer(
  req: express.Request,
  res: express.Response
): { uid: string; username: string; token: string } | null {
  const token = extractToken(req, PLAYER_SESSION_COOKIE);
  if (!token) {
    res.status(401).json({ error: 'Please sign in with your username and password first.' });
    return null;
  }
  const session = store.getSession(token, 'player');
  if (!session || !session.userUid) {
    clearSessionCookie(req, res, PLAYER_SESSION_COOKIE);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return null;
  }
  return { uid: session.userUid, username: session.username, token };
}

function requireAdmin(
  req: express.Request,
  res: express.Response
): { username: string; token: string } | null {
  const token = extractToken(req, ADMIN_SESSION_COOKIE);
  if (!token) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return null;
  }
  const session = store.getSession(token, 'admin');
  if (!session || session.role !== 'admin' || session.username !== SUPER_ADMIN_USERNAME) {
    clearSessionCookie(req, res, ADMIN_SESSION_COOKIE);
    res.status(403).json({ error: 'Admin access denied.' });
    return null;
  }
  return { username: session.username, token };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // ------------------------------------------------------------------
  // Public Health, Policy & Zero-PII Catalog Routes
  // ------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'GEN Z GAME',
      authMode: 'username-password',
      database: 'sqlite',
      entertainmentOnly: true,
      gameCount: GAMES_CATALOG.length,
    });
  });

  app.get('/api/games', (_req, res) => {
    res.json({ games: GAMES_CATALOG });
  });

  app.get('/api/policy', (_req, res) => {
    res.json({
      virtualCurrencyOnly: true,
      realMoneyWagering: false,
      depositsSupported: false,
      withdrawalsSupported: false,
      purchasesSupported: false,
      starterCoins: 0,
      coinsPerTenRupees: 100,
      referenceConversion: '100 virtual coins = Rs. 10 (non-redeemable virtual points)',
      superAdminUsername: SUPER_ADMIN_USERNAME,
      superAdminEasypaisa: SUPER_ADMIN_EASYPAISA,
    });
  });

  app.get('/api/leaderboard', (req, res) => {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    res.json({ entries: store.getLeaderboard(limit) });
  });

  app.get('/api/game-configs', (_req, res) => {
    res.json({ configs: store.listGameConfigs() });
  });

  app.get('/api/announcements', (_req, res) => {
    res.json({ announcements: store.listAnnouncements(true) });
  });

  // ------------------------------------------------------------------
  // Player Username + Password Auth (Zero Email Required!)
  // ------------------------------------------------------------------
  app.post('/api/auth/register', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`reg:${ip}`, 10, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many registration attempts. Please wait a few minutes.' });
      return;
    }
    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    try {
      const user = store.registerPlayer(username, password);
      const session = store.createSession('player', user.username, user.uid, PLAYER_SESSION_TTL_MS);
      setSessionCookie(req, res, PLAYER_SESSION_COOKIE, session.token, session.expiresAt);
      res.status(201).json({
        user,
        token: session.token,
        expiresAt: session.expiresAt,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      const status = msg.includes('already taken') || msg.includes('reserved') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`login:${ip}`, 15, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }
    const username = typeof req.body?.username === 'string' ? req.body.username : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username.trim() || !password) {
      res.status(400).json({ error: 'Enter both username and password.' });
      return;
    }
    const user = store.authenticatePlayer(username, password);
    if (!user) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }
    const session = store.createSession('player', user.username, user.uid, PLAYER_SESSION_TTL_MS);
    setSessionCookie(req, res, PLAYER_SESSION_COOKIE, session.token, session.expiresAt);
    res.json({
      user,
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractToken(req, PLAYER_SESSION_COOKIE);
    if (token) store.deleteSession(token);
    clearSessionCookie(req, res, PLAYER_SESSION_COOKIE);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const auth = requirePlayer(req, res);
    if (!auth) return;
    const user = store.getUserByUid(auth.uid);
    if (!user) {
      clearSessionCookie(req, res, PLAYER_SESSION_COOKIE);
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    store.touchUserActive(user.uid);
    res.json({ user });
  });

  // ------------------------------------------------------------------
  // Player Wallet, Preferences, Rounds & History (Owner-Isolated)
  // ------------------------------------------------------------------
  app.patch('/api/player/preferences', (req, res) => {
    const auth = requirePlayer(req, res);
    if (!auth) return;
    try {
      const updates: { username?: string; avatarColor?: AvatarColor; soundEnabled?: boolean } = {};
      if (typeof req.body?.username === 'string') updates.username = req.body.username;
      if (typeof req.body?.avatarColor === 'string') updates.avatarColor = req.body.avatarColor as AvatarColor;
      if (typeof req.body?.soundEnabled === 'boolean') updates.soundEnabled = req.body.soundEnabled;
      const user = store.updatePlayerPreferences(auth.uid, updates);
      res.json({ user });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update preferences.';
      res.status(msg.includes('taken') || msg.includes('reserved') ? 409 : 400).json({ error: msg });
    }
  });

  app.post('/api/player/rounds', (req, res) => {
    const auth = requirePlayer(req, res);
    if (!auth) return;
    try {
      const user = store.settleGameRound(auth.uid, {
        gameId: typeof req.body?.gameId === 'string' ? req.body.gameId : '',
        cost: Number(req.body?.cost),
        reward: Number(req.body?.reward),
        multiplier: Number(req.body?.multiplier),
        outcome:
          req.body?.outcome === 'win' || req.body?.outcome === 'push' ? req.body.outcome : 'loss',
        summary: typeof req.body?.summary === 'string' ? req.body.summary : '',
        scoreValue: req.body?.scoreValue !== undefined ? Number(req.body.scoreValue) : undefined,
      });
      res.json({ user });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Could not record round.' });
    }
  });

  app.get('/api/player/transactions', (req, res) => {
    const auth = requirePlayer(req, res);
    if (!auth) return;
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));
    res.json({ transactions: store.listPlayerTransactions(auth.uid, limit) });
  });

  app.get('/api/player/sessions', (req, res) => {
    const auth = requirePlayer(req, res);
    if (!auth) return;
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    res.json({ sessions: store.listPlayerSessions(auth.uid, limit) });
  });

  // ------------------------------------------------------------------
  // Coin Requests & Server-Side Authorization Password (Atomic Credit)
  // ------------------------------------------------------------------
  app.get('/api/coin-requests/auth-status', (_req, res) => {
    res.json({ configured: ENV_COIN_AUTH_PASSWORD.length > 0 });
  });

  app.get('/api/player/coin-requests', (req, res) => {
    const auth = requirePlayer(req, res);
    if (!auth) return;
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    res.json({ requests: store.listUserCoinRequests(auth.uid, limit) });
  });

  app.post('/api/coin-requests', (req, res) => {
    const auth = requirePlayer(req, res);
    if (!auth) return;
    const amount = Number(req.body?.amount);
    const note = typeof req.body?.note === 'string' ? req.body.note : '';
    const customId = typeof req.body?.requestId === 'string' ? req.body.requestId.trim() : undefined;
    try {
      const request = store.createCoinRequest(auth.uid, amount, note, customId);
      res.status(201).json({ request });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid coin request.' });
    }
  });

  app.post('/api/coin-requests/authorize', (req, res) => {
    const auth = requirePlayer(req, res);
    if (!auth) return;

    const rateKey = `coinauth:${req.ip || 'unknown'}:${auth.uid}`;
    if (!checkRateLimit(rateKey, 8, 5 * 60 * 1000)) {
      res.status(429).json({
        error: 'Too many authorization attempts. Please wait a few minutes.',
      });
      return;
    }

    if (ENV_COIN_AUTH_PASSWORD.length === 0) {
      res.status(503).json({
        error:
          'Admin Authorization Password is not configured on the server. Set COIN_AUTH_PASSWORD in Settings → Secrets or approve via the Admin Panel.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyCoinAuthPassword(password)) {
      res.status(401).json({ error: 'Invalid authorization password' });
      return;
    }

    const requestId = typeof req.body?.requestId === 'string' ? req.body.requestId.trim() : undefined;
    const amount = Number(req.body?.amount);
    const note = typeof req.body?.note === 'string' ? req.body.note : '';

    try {
      const result = store.authorizeCoinRequestAtomically(
        auth.uid,
        { requestId, amount, note },
        'password_approval',
        'server_auth_password'
      );
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not authorize coin request.';
      const status = msg.includes('already') ? 409 : msg.includes('Unauthorized') ? 403 : 400;
      res.status(status).json({ error: msg });
    }
  });

  // ------------------------------------------------------------------
  // Separate Secure Admin Login (Username: Rehan090, Zero Email!)
  // ------------------------------------------------------------------
  app.get('/api/admin/status', (_req, res) => {
    const hasClaimed = store.getClaimedAdminCred() !== null;
    const source = ENV_ADMIN_PASSWORD.length > 0 ? 'env' : hasClaimed ? 'claimed' : 'unconfigured';
    res.json({
      username: SUPER_ADMIN_USERNAME,
      configured: source !== 'unconfigured',
      source,
      easypaisa: SUPER_ADMIN_EASYPAISA,
    });
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`admin-boot:${ip}`, 8, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many setup attempts. Please wait a few minutes.' });
      return;
    }
    if (ENV_ADMIN_PASSWORD.length > 0) {
      res.status(409).json({
        error: 'Super Admin password is already configured via server environment secrets.',
      });
      return;
    }
    if (store.getClaimedAdminCred()) {
      res.status(409).json({
        error: 'Super Admin password has already been initialized. Please sign in.',
      });
      return;
    }
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (username !== SUPER_ADMIN_USERNAME) {
      res.status(400).json({ error: `Username must be ${SUPER_ADMIN_USERNAME}.` });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    const hashed = hashPasswordScrypt(password);
    store.saveClaimedAdminCred(hashed.salt, hashed.hashHex);
    const session = store.createSession('admin', SUPER_ADMIN_USERNAME, null, ADMIN_SESSION_TTL_MS);
    setSessionCookie(req, res, ADMIN_SESSION_COOKIE, session.token, session.expiresAt);
    res.status(201).json({
      valid: true,
      username: SUPER_ADMIN_USERNAME,
      easypaisa: SUPER_ADMIN_EASYPAISA,
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`admin-login:${ip}`, 10, 5 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }
    if (ENV_ADMIN_PASSWORD.length === 0 && !store.getClaimedAdminCred()) {
      res.status(409).json({
        error: 'Super Admin password is not initialized yet. Use first-time setup.',
        needsSetup: true,
      });
      return;
    }
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (username !== SUPER_ADMIN_USERNAME || !verifySuperAdminPassword(password)) {
      res.status(401).json({ valid: false, error: 'Invalid Super Admin username or password.' });
      return;
    }
    const session = store.createSession('admin', SUPER_ADMIN_USERNAME, null, ADMIN_SESSION_TTL_MS);
    setSessionCookie(req, res, ADMIN_SESSION_COOKIE, session.token, session.expiresAt);
    res.json({
      valid: true,
      username: SUPER_ADMIN_USERNAME,
      easypaisa: SUPER_ADMIN_EASYPAISA,
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/admin/session', (req, res) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const session = store.getSession(admin.token, 'admin');
    res.json({
      valid: true,
      username: admin.username,
      easypaisa: SUPER_ADMIN_EASYPAISA,
      expiresAt: session?.expiresAt || Date.now() + ADMIN_SESSION_TTL_MS,
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractToken(req, ADMIN_SESSION_COOKIE);
    if (token) store.deleteSession(token);
    clearSessionCookie(req, res, ADMIN_SESSION_COOKIE);
    res.json({ ok: true });
  });

  // ------------------------------------------------------------------
  // Protected Admin Dashboard & Management APIs (Admin Session ONLY!)
  // ------------------------------------------------------------------
  app.get('/api/admin/dashboard', (req, res) => {
    if (!requireAdmin(req, res)) return;
    res.json(store.getAdminDashboard());
  });

  app.post('/api/admin/coin-requests/:requestId/approve', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const requestId = String(req.params.requestId || '').trim();
    try {
      const result = store.adminApproveCoinRequest(requestId);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not approve request.';
      const status = msg.includes('already') ? 409 : msg.includes('not found') ? 404 : 400;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/admin/coin-requests/:requestId/reject', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const requestId = String(req.params.requestId || '').trim();
    try {
      const request = store.adminRejectCoinRequest(requestId);
      res.json({ request });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not reject request.';
      const status = msg.includes('already') ? 409 : msg.includes('not found') ? 404 : 400;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/admin/users/:uid/adjust-coins', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const uid = String(req.params.uid || '').trim();
    const delta = Number(req.body?.delta);
    const note = typeof req.body?.note === 'string' ? req.body.note : '';
    try {
      const user = store.adminAdjustUserCoins(uid, delta, note);
      res.json({ user });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not adjust coins.';
      res.status(msg.includes('not found') ? 404 : 400).json({ error: msg });
    }
  });

  app.get('/api/admin/users/:uid/transactions', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const uid = String(req.params.uid || '').trim();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));
    res.json({ transactions: store.listPlayerTransactions(uid, limit) });
  });

  app.post('/api/admin/game-configs/sync', (req, res) => {
    if (!requireAdmin(req, res)) return;
    res.json({ configs: store.syncDefaultGameConfigs() });
  });

  app.put('/api/admin/game-configs/:gameId', (req, res) => {
    if (!requireAdmin(req, res)) return;
    const gameId = String(req.params.gameId || '').trim();
    const base = GAMES_CATALOG.find((g) => g.id === gameId);
    if (!base) {
      res.status(404).json({ error: 'Game not found.' });
      return;
    }
    const config = store.saveGameConfig({
      gameId: base.id,
      title: typeof req.body?.title === 'string' ? req.body.title : base.title,
      category: base.category,
      enabled: Boolean(req.body?.enabled),
      featured: Boolean(req.body?.featured),
      minCost: Number(req.body?.minCost ?? base.minCost),
      maxCost: Number(req.body?.maxCost ?? base.maxCost),
    });
    res.json({ config });
  });

  app.post('/api/admin/announcements', (req, res) => {
    if (!requireAdmin(req, res)) return;
    try {
      const announcement = store.createAnnouncement({
        title: typeof req.body?.title === 'string' ? req.body.title : '',
        body: typeof req.body?.body === 'string' ? req.body.body : '',
        accent:
          req.body?.accent === 'blue' || req.body?.accent === 'gold' ? req.body.accent : 'purple',
        active: req.body?.active !== false,
      });
      res.status(201).json({ announcement });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid announcement.' });
    }
  });

  app.patch('/api/admin/announcements/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    store.toggleAnnouncement(String(req.params.id || ''), Boolean(req.body?.active));
    res.json({ ok: true });
  });

  app.delete('/api/admin/announcements/:id', (req, res) => {
    if (!requireAdmin(req, res)) return;
    store.deleteAnnouncement(String(req.params.id || ''));
    res.json({ ok: true });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname);
    const publicDir = fs.existsSync(path.join(distDir, 'index.html'))
      ? distDir
      : path.resolve(__dirname, 'dist');
    app.use(express.static(publicDir, { index: false }));
    app.use('/src/assets', express.static(path.join(publicDir, 'src/assets')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(publicDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GEN Z GAME server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
