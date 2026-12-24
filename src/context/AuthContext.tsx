import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  ADMIN_EMAIL,
  auth,
  googleProvider,
  testConnection,
} from '../lib/firebase';
import {
  claimDailyCoins,
  computeLevel,
  ensureUserDocuments,
  fetchActiveAnnouncements,
  fetchGameConfigs,
  FREE_COIN_PACKAGE_AMOUNT,
  grantFreeVirtualCoins,
  settleGameRound,
  STARTER_COINS,
  updatePlayerPreferences,
} from '../lib/db';
import {
  Announcement,
  AvatarColor,
  GameConfigDoc,
  RoundSettlementInput,
  UserAccountPrivate,
  UserProfile,
} from '../types';

interface SuperAdminSession {
  token: string;
  username: string;
  easypaisa: string;
  expiresAt: number;
}

interface AuthContextValue {
  firebaseUser: User | null;
  authReady: boolean;
  isVerified: boolean;
  isAdmin: boolean;
  serverVerified: boolean;
  superAdminSession: SuperAdminSession | null;
  loginSuperAdmin: (username: string, password: string) => Promise<void>;
  bootstrapSuperAdmin: (username: string, password: string) => Promise<void>;
  logoutSuperAdmin: () => Promise<void>;
  profile: UserProfile | null;
  account: UserAccountPrivate | null;
  guestCoins: number;
  guestSound: boolean;
  activeCoins: number;
  soundEnabled: boolean;
  gameConfigs: Record<string, GameConfigDoc>;
  announcements: Announcement[];
  authModalOpen: boolean;
  authModalMode: 'signin' | 'signup';
  openAuthModal: (mode?: 'signin' | 'signup') => void;
  closeAuthModal: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, username: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  toggleSound: () => Promise<void>;
  updatePreferences: (updates: {
    username?: string;
    avatarColor?: AvatarColor;
    soundEnabled?: boolean;
  }) => Promise<void>;
  buyCoinsModalOpen: boolean;
  openBuyCoinsModal: () => void;
  closeBuyCoinsModal: () => void;
  claimDailyBonus: () => Promise<{ bonus: number; streak: number }>;
  grantFreeCoins: () => Promise<void>;
  recordRound: (input: RoundSettlementInput) => Promise<number>;
  refreshPublicData: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  toast: { message: string; tone: 'purple' | 'blue' | 'gold' | 'rose' } | null;
  showToast: (message: string, tone?: 'purple' | 'blue' | 'gold' | 'rose') => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [account, setAccount] = useState<UserAccountPrivate | null>(null);
  const [serverVerified, setServerVerified] = useState(false);
  const [superAdminSession, setSuperAdminSession] = useState<SuperAdminSession | null>(null);

  const [guestCoins, setGuestCoins] = useState(STARTER_COINS);
  const [guestSound, setGuestSound] = useState(true);
  const [gameConfigs, setGameConfigs] = useState<Record<string, GameConfigDoc>>({});
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');
  const [buyCoinsModalOpen, setBuyCoinsModalOpen] = useState(false);
  const [toast, setToast] = useState<AuthContextValue['toast']>(null);

  const showToast = useCallback(
    (message: string, tone: 'purple' | 'blue' | 'gold' | 'rose' = 'purple') => {
      setToast({ message, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshPublicData = useCallback(async () => {
    try {
      const [cfgs, anns] = await Promise.all([
        fetchGameConfigs().catch(() => ({})),
        fetchActiveAnnouncements().catch(() => []),
      ]);
      setGameConfigs(cfgs);
      setAnnouncements(anns);
    } catch {
      // keep default catalog
    }
  }, []);

  useEffect(() => {
    testConnection().then(() => {
      refreshPublicData();
    });
  }, [refreshPublicData]);

  const syncUserState = useCallback(async (user: User | null, preferredName?: string) => {
    if (!user) {
      setProfile(null);
      setAccount(null);
      setServerVerified(false);
      return;
    }

    // Verify token on our Express server
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (resp.ok) {
        const data = (await resp.json()) as { valid?: boolean };
        setServerVerified(Boolean(data.valid));
      } else {
        setServerVerified(false);
      }
    } catch {
      setServerVerified(false);
    }

    // Verified users get full Firestore profile + wallet persistence
    if (user.emailVerified) {
      try {
        const result = await ensureUserDocuments(user, preferredName);
        setProfile(result.profile);
        setAccount(result.account);
      } catch {
        setProfile(null);
        setAccount(null);
      }
    } else {
      setProfile(null);
      setAccount(null);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await syncUserState(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [syncUserState]);

  const isVerified = Boolean(firebaseUser?.emailVerified);
  const isAdmin = Boolean(
    isVerified && (firebaseUser?.email === ADMIN_EMAIL || account?.role === 'admin')
  );
  const activeCoins = profile ? profile.coins : guestCoins;
  const soundEnabled = profile ? profile.soundEnabled : guestSound;

  const openAuthModal = useCallback((mode: 'signin' | 'signup' = 'signin') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const openBuyCoinsModal = useCallback(() => {
    setBuyCoinsModalOpen(true);
  }, []);

  const closeBuyCoinsModal = useCallback(() => {
    setBuyCoinsModalOpen(false);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const res = await signInWithPopup(auth, googleProvider);
    await syncUserState(res.user);
    setAuthModalOpen(false);
    showToast('Signed in. Your virtual coin wallet is synced.', 'gold');
  }, [showToast, syncUserState]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const res = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncUserState(res.user);
      setAuthModalOpen(false);
      if (!res.user.emailVerified) {
        showToast('Verify your email inbox to enable cloud wallet saving.', 'blue');
      } else {
        showToast('Welcome back to GEN Z GAME.', 'gold');
      }
    },
    [showToast, syncUserState]
  );

  const registerWithEmail = useCallback(
    async (email: string, password: string, username: string) => {
      const res = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(res.user, { displayName: username.trim().slice(0, 32) });
      await sendEmailVerification(res.user).catch(() => {});
      await syncUserState(res.user, username);
      setAuthModalOpen(false);
      showToast('Account created. Check your inbox to verify and unlock cloud saving.', 'blue');
    },
    [showToast, syncUserState]
  );

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    showToast('Verification link sent to your email.', 'blue');
  }, [showToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setAccount(null);
    setServerVerified(false);
    showToast('Signed out. Playing in preview mode.', 'purple');
  }, [showToast]);

  const toggleSound = useCallback(async () => {
    const next = !soundEnabled;
    if (firebaseUser && isVerified && profile) {
      const updated = await updatePlayerPreferences(firebaseUser.uid, profile, {
        soundEnabled: next,
      });
      setProfile(updated);
    } else {
      setGuestSound(next);
    }
  }, [firebaseUser, isVerified, profile, soundEnabled]);

  const updatePreferences = useCallback(
    async (updates: { username?: string; avatarColor?: AvatarColor; soundEnabled?: boolean }) => {
      if (!firebaseUser || !isVerified || !profile) {
        if (updates.soundEnabled !== undefined) setGuestSound(updates.soundEnabled);
        return;
      }
      const updated = await updatePlayerPreferences(firebaseUser.uid, profile, updates);
      setProfile(updated);
      showToast('Profile preferences saved.', 'gold');
    },
    [firebaseUser, isVerified, profile, showToast]
  );

  const claimDailyBonus = useCallback(async () => {
    if (!firebaseUser || !isVerified || !profile) {
      openAuthModal('signin');
      throw new Error('Sign in with a verified account to claim daily virtual coins.');
    }
    const res = await claimDailyCoins(firebaseUser.uid, profile);
    setProfile(res.profile);
    showToast(`Claimed +${res.bonus.toLocaleString()} virtual coins (Day ${res.streak}).`, 'gold');
    return { bonus: res.bonus, streak: res.streak };
  }, [firebaseUser, isVerified, profile, openAuthModal, showToast]);

  const grantFreeCoins = useCallback(async () => {
    if (!firebaseUser || !isVerified || !profile) {
      setGuestCoins((prev) => Math.min(10000000, prev + FREE_COIN_PACKAGE_AMOUNT));
      showToast('Added +100 free virtual coins.', 'gold');
      return;
    }
    const previousProfile = profile;
    const optimisticCoins = Math.min(10000000, profile.coins + FREE_COIN_PACKAGE_AMOUNT);
    setProfile((prev) => (prev ? { ...prev, coins: optimisticCoins } : prev));
    try {
      const updated = await grantFreeVirtualCoins(firebaseUser.uid, previousProfile);
      setProfile(updated);
      showToast('Added +100 free virtual coins.', 'gold');
    } catch (err) {
      setProfile(previousProfile);
      throw err;
    }
  }, [firebaseUser, isVerified, profile, showToast]);

  const loginSuperAdmin = useCallback(
    async (username: string, password: string) => {
      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = (await resp.json()) as {
        valid?: boolean;
        token?: string;
        username?: string;
        easypaisa?: string;
        expiresAt?: number;
        error?: string;
      };
      if (!resp.ok || !data.valid || !data.token) {
        throw new Error(data.error || 'Invalid Super Admin credentials.');
      }
      setSuperAdminSession({
        token: data.token,
        username: data.username || 'Rehan090',
        easypaisa: data.easypaisa || '03444953386',
        expiresAt: data.expiresAt || Date.now() + 3600 * 1000,
      });
      showToast(`Super Admin session verified for ${data.username || 'Rehan090'}.`, 'gold');
    },
    [showToast]
  );

  const bootstrapSuperAdmin = useCallback(
    async (username: string, password: string) => {
      const resp = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = (await resp.json()) as {
        valid?: boolean;
        token?: string;
        username?: string;
        easypaisa?: string;
        expiresAt?: number;
        error?: string;
      };
      if (!resp.ok || !data.valid || !data.token) {
        throw new Error(data.error || 'Could not initialize Super Admin password.');
      }
      setSuperAdminSession({
        token: data.token,
        username: data.username || 'Rehan090',
        easypaisa: data.easypaisa || '03444953386',
        expiresAt: data.expiresAt || Date.now() + 3600 * 1000,
      });
      showToast('Super Admin password initialized and signed in.', 'gold');
    },
    [showToast]
  );

  const logoutSuperAdmin = useCallback(async () => {
    const token = superAdminSession?.token;
    setSuperAdminSession(null);
    if (token) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    showToast('Super Admin session locked.', 'purple');
  }, [superAdminSession, showToast]);

  const recordRound = useCallback(
    async (input: RoundSettlementInput): Promise<number> => {
      const safeCost = Math.max(0, Math.round(input.cost));
      const safeReward = Math.max(0, Math.round(input.reward));
      const net = safeReward - safeCost;

      if (firebaseUser && isVerified && profile) {
        try {
          const updated = await settleGameRound(firebaseUser.uid, profile, input);
          setProfile(updated);
          return updated.coins;
        } catch (err) {
          console.error('Round settlement error:', err);
          // keep UI responsive
          const fallbackCoins = Math.max(0, profile.coins + net);
          const nextXp = profile.xp + (input.outcome === 'win' ? 45 : 15);
          setProfile({
            ...profile,
            coins: fallbackCoins,
            xp: nextXp,
            level: computeLevel(nextXp),
          });
          return fallbackCoins;
        }
      }

      let next = guestCoins;
      setGuestCoins((prev) => {
        next = Math.max(0, prev + net);
        return next;
      });
      return Math.max(0, guestCoins + net);
    },
    [firebaseUser, isVerified, profile, guestCoins]
  );

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return;
    await firebaseUser.reload().catch(() => {});
    await syncUserState(auth.currentUser);
  }, [firebaseUser, syncUserState]);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        authReady,
        isVerified,
        isAdmin,
        serverVerified,
        superAdminSession,
        loginSuperAdmin,
        bootstrapSuperAdmin,
        logoutSuperAdmin,
        profile,
        account,
        guestCoins,
        guestSound,
        activeCoins,
        soundEnabled,
        gameConfigs,
        announcements,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resendVerification,
        logout,
        toggleSound,
        updatePreferences,
        buyCoinsModalOpen,
        openBuyCoinsModal,
        closeBuyCoinsModal,
        claimDailyBonus,
        grantFreeCoins,
        recordRound,
        refreshPublicData,
        refreshProfile,
        toast,
        showToast,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
