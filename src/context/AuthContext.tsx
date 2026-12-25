import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ADMIN_TOKEN_KEY,
  bootstrapAdminAccount,
  checkAdminSession,
  computeLevel,
  fetchActiveAnnouncements,
  fetchCurrentPlayer,
  fetchGameConfigs,
  loginAdminAccount,
  loginPlayerAccount,
  logoutAdminAccount,
  logoutPlayerAccount,
  PLAYER_TOKEN_KEY,
  registerPlayerAccount,
  setStoredToken,
  settleGameRound,
  updatePlayerPreferences,
} from '../lib/db';
import {
  Announcement,
  AvatarColor,
  GameConfigDoc,
  RoundSettlementInput,
  UserProfile,
} from '../types';

interface SuperAdminSession {
  username: string;
  easypaisa: string;
  expiresAt: number;
}

interface AuthContextValue {
  authReady: boolean;
  isAdmin: boolean;
  superAdminSession: SuperAdminSession | null;
  loginSuperAdmin: (username: string, password: string) => Promise<void>;
  bootstrapSuperAdmin: (username: string, password: string) => Promise<void>;
  logoutSuperAdmin: () => Promise<void>;
  profile: UserProfile | null;
  guestSound: boolean;
  activeCoins: number;
  soundEnabled: boolean;
  gameConfigs: Record<string, GameConfigDoc>;
  announcements: Announcement[];
  authModalOpen: boolean;
  authModalMode: 'signin' | 'signup';
  openAuthModal: (mode?: 'signin' | 'signup') => void;
  closeAuthModal: () => void;
  signInWithUsername: (username: string, password: string) => Promise<void>;
  registerWithUsername: (username: string, password: string) => Promise<void>;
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
  applyCoinsUpdate: (nextCoins: number) => void;
  applyProfileUpdate: (nextProfile: UserProfile) => void;
  recordRound: (input: RoundSettlementInput) => Promise<number>;
  refreshPublicData: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  toast: { message: string; tone: 'purple' | 'blue' | 'gold' | 'rose' } | null;
  showToast: (message: string, tone?: 'purple' | 'blue' | 'gold' | 'rose') => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [superAdminSession, setSuperAdminSession] = useState<SuperAdminSession | null>(null);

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
    let active = true;
    Promise.all([
      refreshPublicData(),
      fetchCurrentPlayer(),
      checkAdminSession(),
    ])
      .then(([, player, admin]) => {
        if (!active) return;
        if (player) {
          setProfile(player);
        } else {
          setStoredToken(PLAYER_TOKEN_KEY, null);
          setProfile(null);
        }
        if (admin) {
          setSuperAdminSession({
            username: admin.username,
            easypaisa: admin.easypaisa,
            expiresAt: admin.expiresAt,
          });
        } else {
          setStoredToken(ADMIN_TOKEN_KEY, null);
          setSuperAdminSession(null);
        }
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, [refreshPublicData]);

  const isAdmin = Boolean(superAdminSession);
  const activeCoins = profile ? profile.coins : 0;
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

  const signInWithUsername = useCallback(
    async (username: string, password: string) => {
      const res = await loginPlayerAccount(username, password);
      setStoredToken(PLAYER_TOKEN_KEY, res.token);
      setProfile(res.user);
      setAuthModalOpen(false);
      showToast(`Welcome back, ${res.user.username}!`, 'gold');
    },
    [showToast]
  );

  const registerWithUsername = useCallback(
    async (username: string, password: string) => {
      const res = await registerPlayerAccount(username, password);
      setStoredToken(PLAYER_TOKEN_KEY, res.token);
      setProfile(res.user);
      setAuthModalOpen(false);
      showToast(`Account created for ${res.user.username}. Wallet starts at 0 coins.`, 'blue');
    },
    [showToast]
  );

  const logout = useCallback(async () => {
    await logoutPlayerAccount();
    setStoredToken(PLAYER_TOKEN_KEY, null);
    setProfile(null);
    showToast('Signed out.', 'purple');
  }, [showToast]);

  const toggleSound = useCallback(async () => {
    const next = !soundEnabled;
    if (profile) {
      try {
        const updated = await updatePlayerPreferences({ soundEnabled: next });
        setProfile(updated);
      } catch {
        setGuestSound(next);
      }
    } else {
      setGuestSound(next);
    }
  }, [profile, soundEnabled]);

  const updatePreferences = useCallback(
    async (updates: { username?: string; avatarColor?: AvatarColor; soundEnabled?: boolean }) => {
      if (!profile) {
        if (updates.soundEnabled !== undefined) setGuestSound(updates.soundEnabled);
        return;
      }
      const updated = await updatePlayerPreferences(updates);
      setProfile(updated);
      showToast('Profile preferences saved.', 'gold');
    },
    [profile, showToast]
  );

  const applyCoinsUpdate = useCallback((nextCoins: number) => {
    const clamped = Math.max(0, Math.min(10_000_000, Math.round(nextCoins)));
    setProfile((prev) => (prev ? { ...prev, coins: clamped } : prev));
  }, []);

  const applyProfileUpdate = useCallback((nextProfile: UserProfile) => {
    setProfile(nextProfile);
  }, []);

  const loginSuperAdmin = useCallback(
    async (username: string, password: string) => {
      const data = await loginAdminAccount(username, password);
      setStoredToken(ADMIN_TOKEN_KEY, data.token);
      setSuperAdminSession({
        username: data.username,
        easypaisa: data.easypaisa,
        expiresAt: data.expiresAt,
      });
      showToast(`Admin session active for ${data.username}.`, 'gold');
    },
    [showToast]
  );

  const bootstrapSuperAdmin = useCallback(
    async (username: string, password: string) => {
      const data = await bootstrapAdminAccount(username, password);
      setStoredToken(ADMIN_TOKEN_KEY, data.token);
      setSuperAdminSession({
        username: data.username,
        easypaisa: data.easypaisa,
        expiresAt: data.expiresAt,
      });
      showToast(`Admin password initialized for ${data.username}.`, 'gold');
    },
    [showToast]
  );

  const logoutSuperAdmin = useCallback(async () => {
    await logoutAdminAccount();
    setStoredToken(ADMIN_TOKEN_KEY, null);
    setSuperAdminSession(null);
    showToast('Admin session locked.', 'purple');
  }, [showToast]);

  const recordRound = useCallback(
    async (input: RoundSettlementInput): Promise<number> => {
      if (!profile) {
        return 0;
      }
      try {
        const updated = await settleGameRound(input);
        setProfile(updated);
        return updated.coins;
      } catch (err) {
        console.error('Round settlement error:', err);
        const safeCost = Math.max(0, Math.round(input.cost));
        const safeReward = Math.max(0, Math.round(input.reward));
        const fallbackCoins = Math.max(0, profile.coins + (safeReward - safeCost));
        const nextXp = profile.xp + (input.outcome === 'win' ? 45 : 15);
        setProfile({
          ...profile,
          coins: fallbackCoins,
          xp: nextXp,
          level: computeLevel(nextXp),
        });
        return fallbackCoins;
      }
    },
    [profile]
  );

  const refreshProfile = useCallback(async () => {
    const latest = await fetchCurrentPlayer();
    if (latest) {
      setProfile(latest);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        isAdmin,
        superAdminSession,
        loginSuperAdmin,
        bootstrapSuperAdmin,
        logoutSuperAdmin,
        profile,
        guestSound,
        activeCoins,
        soundEnabled,
        gameConfigs,
        announcements,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        signInWithUsername,
        registerWithUsername,
        logout,
        toggleSound,
        updatePreferences,
        buyCoinsModalOpen,
        openBuyCoinsModal,
        closeBuyCoinsModal,
        applyCoinsUpdate,
        applyProfileUpdate,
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
