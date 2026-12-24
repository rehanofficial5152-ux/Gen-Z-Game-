import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
    if (typeof parsed.projectId === 'string') {
      FIREBASE_PROJECT_ID = parsed.projectId;
    }
  } catch {
    // ignore malformed optional config read
  }
}

const ADMIN_EMAIL = 'rehandg090@gmail.com';
const SUPER_ADMIN_USERNAME = (process.env.SUPER_ADMIN_USERNAME || 'Rehan090').trim();
const SUPER_ADMIN_EASYPAISA = '03444953386';
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const ENV_ADMIN_PASSWORD = (process.env.SUPER_ADMIN_PASSWORD || '').trim();
let claimedAdminCred: { salt: string; hashHex: string } | null = null;
const revokedJtis = new Set<string>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function hashPasswordScrypt(password: string, salt?: string): { salt: string; hashHex: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64);
  return { salt: actualSalt, hashHex: derived.toString('hex') };
}

function verifyPasswordTimingSafe(candidate: string, salt: string, expectedHex: string): boolean {
  const actual = crypto.scryptSync(candidate, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function verifySuperAdminPassword(candidate: string): boolean {
  if (!candidate || candidate.length > 256) return false;
  if (ENV_ADMIN_PASSWORD.length > 0) {
    const temp = hashPasswordScrypt(ENV_ADMIN_PASSWORD);
    return verifyPasswordTimingSafe(candidate, temp.salt, temp.hashHex);
  }
  if (claimedAdminCred) {
    return verifyPasswordTimingSafe(candidate, claimedAdminCred.salt, claimedAdminCred.hashHex);
  }
  return false;
}

function signAdminSessionToken(username: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 4 * 60 * 60 * 1000;
  const payload = {
    sub: username,
    role: 'super_admin',
    jti: crypto.randomBytes(12).toString('hex'),
    exp: expiresAt,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  return { token: `${payloadB64}.${sig}`, expiresAt };
}

function verifyAdminSessionToken(token: string): { sub: string; jti: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: string;
      jti?: string;
      exp?: number;
    };
    if (
      parsed.role !== 'super_admin' ||
      !parsed.sub ||
      !parsed.jti ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now() ||
      revokedJtis.has(parsed.jti)
    ) {
      return null;
    }
    return { sub: parsed.sub, jti: parsed.jti, exp: parsed.exp };
  } catch {
    return null;
  }
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 12) {
    return false;
  }
  entry.count += 1;
  return true;
}

const GAMES_METADATA = [
  { id: 'sky-rocket', title: 'Sky Rocket', category: 'crash', minCost: 10, maxCost: 5000, maxMultiplier: 50 },
  { id: 'star-grid', title: 'Star Grid', category: 'grid', minCost: 10, maxCost: 5000, maxMultiplier: 24 },
  { id: 'neon-reels', title: 'Neon Reels', category: 'reels', minCost: 15, maxCost: 2500, maxMultiplier: 40 },
  { id: 'peg-drop', title: 'Peg Drop', category: 'arcade', minCost: 10, maxCost: 2500, maxMultiplier: 16 },
  { id: 'velvet-blackjack', title: 'Velvet Blackjack', category: 'cards', minCost: 20, maxCost: 5000, maxMultiplier: 2.5 },
  { id: 'hi-lo-cards', title: 'Hi-Lo Cards', category: 'cards', minCost: 10, maxCost: 2500, maxMultiplier: 18 },
  { id: 'pulse-dice', title: 'Pulse Dice', category: 'arcade', minCost: 10, maxCost: 5000, maxMultiplier: 19 },
  { id: 'crown-wheel', title: 'Crown Wheel', category: 'arcade', minCost: 15, maxCost: 2500, maxMultiplier: 10 },
  { id: 'orbit-flip', title: 'Orbit Flip', category: 'arcade', minCost: 10, maxCost: 5000, maxMultiplier: 1.96 },
  { id: 'nova-keno', title: 'Nova Keno', category: 'grid', minCost: 10, maxCost: 2000, maxMultiplier: 35 },
  { id: 'vault-climb', title: 'Vault Climb', category: 'grid', minCost: 15, maxCost: 2500, maxMultiplier: 15 },
  { id: 'echo-match', title: 'Echo Match', category: 'cards', minCost: 15, maxCost: 1500, maxMultiplier: 4.5 },
];

// Cached Google public X.509 certificates for verifying Firebase ID tokens server-side
let cachedCerts: { keys: Record<string, string>; expiresAt: number } | null = null;

async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.keys;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase public verification certificates');
  }
  const keys = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  cachedCerts = { keys, expiresAt: now + Math.min(ttlMs, 6 * 3600 * 1000) };
  return keys;
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

interface VerifiedTokenPayload {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  isAdmin: boolean;
  expiresAt: number;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedTokenPayload> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Firebase project ID not configured');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token format');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token header');
  }
  const certs = await getGoogleSecureTokenCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown signing key');
  }
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureValid = verifier.verify(certPem, base64UrlDecode(signatureB64));
  if (!signatureValid) {
    throw new Error('Invalid token signature');
  }

  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (payload.aud !== FIREBASE_PROJECT_ID || payload.iss !== expectedIss) {
    throw new Error('Token issuer or audience mismatch');
  }
  if (!payload.sub || typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Token expired');
  }
  if (typeof payload.iat === 'number' && payload.iat > nowSec + 300) {
    throw new Error('Token issued in the future');
  }

  const email = typeof payload.email === 'string' ? payload.email : null;
  const emailVerified = payload.email_verified === true;
  return {
    uid: payload.sub,
    email,
    emailVerified,
    isAdmin: emailVerified && email === ADMIN_EMAIL,
    expiresAt: payload.exp * 1000,
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'GEN Z GAME',
      entertainmentOnly: true,
      gameCount: GAMES_METADATA.length,
    });
  });

  app.get('/api/games', (_req, res) => {
    res.json({ games: GAMES_METADATA });
  });

  app.get('/api/policy', (_req, res) => {
    res.json({
      virtualCurrencyOnly: true,
      realMoneyWagering: false,
      depositsSupported: false,
      withdrawalsSupported: false,
      purchasesSupported: false,
      starterCoins: 100,
      coinsPerTenRupees: 100,
      referenceConversion: '100 virtual coins = Rs. 10 (non-redeemable virtual points)',
      dailyBonusBase: 250,
      superAdminUsername: SUPER_ADMIN_USERNAME,
      superAdminEasypaisa: SUPER_ADMIN_EASYPAISA,
      message:
        'All coins in GEN Z GAME are non-redeemable virtual entertainment points (100 virtual coins = Rs. 10 reference value) with no real-money betting, deposits, purchases, or withdrawals.',
    });
  });

  // Super Admin Server-Side Auth Endpoints (Never exposes password or hash)
  app.get('/api/admin/status', (_req, res) => {
    const source = ENV_ADMIN_PASSWORD.length > 0 ? 'env' : claimedAdminCred ? 'claimed' : 'unconfigured';
    res.json({
      username: SUPER_ADMIN_USERNAME,
      configured: source !== 'unconfigured',
      source,
      easypaisa: SUPER_ADMIN_EASYPAISA,
    });
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    if (ENV_ADMIN_PASSWORD.length > 0) {
      res.status(409).json({
        error: 'Super Admin password is already configured via server environment secrets.',
      });
      return;
    }
    if (claimedAdminCred) {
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
    claimedAdminCred = hashPasswordScrypt(password);
    const session = signAdminSessionToken(SUPER_ADMIN_USERNAME);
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
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }
    if (ENV_ADMIN_PASSWORD.length === 0 && !claimedAdminCred) {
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
    const session = signAdminSessionToken(SUPER_ADMIN_USERNAME);
    res.json({
      valid: true,
      username: SUPER_ADMIN_USERNAME,
      easypaisa: SUPER_ADMIN_EASYPAISA,
      token: session.token,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/admin/session', (req, res) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ valid: false, error: 'Missing admin session token.' });
      return;
    }
    const verified = verifyAdminSessionToken(authHeader.slice(7).trim());
    if (!verified) {
      res.status(401).json({ valid: false, error: 'Invalid or expired admin session.' });
      return;
    }
    res.json({
      valid: true,
      username: verified.sub,
      easypaisa: SUPER_ADMIN_EASYPAISA,
      expiresAt: verified.exp,
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const verified = verifyAdminSessionToken(authHeader.slice(7).trim());
      if (verified) revokedJtis.add(verified.jti);
    }
    res.json({ ok: true });
  });

  app.post('/api/auth/verify', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ valid: false, error: 'Missing bearer token' });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!token || token.length > 4096) {
      res.status(400).json({ valid: false, error: 'Malformed token' });
      return;
    }
    try {
      const verified = await verifyFirebaseIdToken(token);
      res.json({ valid: true, ...verified });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Verification failed';
      res.status(401).json({ valid: false, error: message });
    }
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
