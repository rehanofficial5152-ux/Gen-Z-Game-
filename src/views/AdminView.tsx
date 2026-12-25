import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Coins,
  History,
  KeyRound,
  LogOut,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GAMES_CATALOG } from '../data/games';
import {
  adminAdjustUserCoins,
  adminApproveCoinRequest,
  adminCreateAnnouncement,
  adminDeleteAnnouncement,
  adminFetchUserTransactions,
  adminRejectCoinRequest,
  adminSaveGameConfig,
  adminSeedGameConfigs,
  adminToggleAnnouncement,
  fetchAdminDashboard,
  fetchAdminStatus,
  formatCoinRsReference,
  SUPER_ADMIN_EASYPAISA,
  SUPER_ADMIN_USERNAME,
} from '../lib/db';
import {
  AdminDashboardStats,
  Announcement,
  CoinRequest,
  CoinTransaction,
  GameConfigDoc,
  GameSession,
  UserProfile,
} from '../types';

interface AdminStatusResponse {
  username: string;
  configured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
  easypaisa: string;
}

const EMPTY_STATS: AdminDashboardStats = {
  totalUsers: 0,
  activeUsers: 0,
  pendingRequests: 0,
  approvedRequests: 0,
  rejectedRequests: 0,
  totalCoinsCredited: 0,
  totalCoinsUsed: 0,
  totalCoinsRemaining: 0,
  totalGameWins: 0,
  totalGameLosses: 0,
  totalGamePushes: 0,
  totalRoundsPlayed: 0,
  coinInflow: 0,
  coinOutflow: 0,
  netCoinFlow: 0,
};

export const AdminView: React.FC = () => {
  const {
    isAdmin,
    superAdminSession,
    loginSuperAdmin,
    bootstrapSuperAdmin,
    logoutSuperAdmin,
    gameConfigs,
    refreshPublicData,
    showToast,
  } = useAuth();

  const [adminStatus, setAdminStatus] = useState<AdminStatusResponse>({
    username: SUPER_ADMIN_USERNAME,
    configured: true,
    source: 'env',
    easypaisa: SUPER_ADMIN_EASYPAISA,
  });
  const [loginUsername, setLoginUsername] = useState(SUPER_ADMIN_USERNAME);
  const [loginPassword, setLoginPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<'overview' | 'requests' | 'players' | 'games' | 'announcements'>('overview');
  const [stats, setStats] = useState<AdminDashboardStats>(EMPTY_STATS);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [requests, setRequests] = useState<CoinRequest[]>([]);
  const [processingReqId, setProcessingReqId] = useState('');
  const [sessions, setSessions] = useState<GameSession[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(false);

  const [adjustTarget, setAdjustTarget] = useState<UserProfile | null>(null);
  const [adjustDelta, setAdjustDelta] = useState(100);
  const [adjustNote, setAdjustNote] = useState('Free virtual coin grant by Super Admin');

  const [historyTarget, setHistoryTarget] = useState<UserProfile | null>(null);
  const [historyRows, setHistoryRows] = useState<CoinTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAccent, setAnnAccent] = useState<'purple' | 'blue' | 'gold'>('purple');

  const loadStatus = useCallback(async () => {
    try {
      const data = await fetchAdminStatus();
      setAdminStatus(data);
      setLoginUsername(data.username || SUPER_ADMIN_USERNAME);
    } catch {
      // keep defaults
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const data = await fetchAdminDashboard();
      setStats(data.stats);
      setUsers(data.users);
      setRequests(data.requests);
      setSessions(data.sessions);
      setAnnouncements(data.announcements);
      await refreshPublicData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Admin dashboard load failed.', 'rose');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, refreshPublicData, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openHistory = async (target: UserProfile) => {
    setHistoryTarget(target);
    setHistoryLoading(true);
    setHistoryRows([]);
    try {
      const rows = await adminFetchUserTransactions(target.uid, 40);
      setHistoryRows(rows);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load transaction history.', 'rose');
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSuperAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!loginPassword) {
      setAuthError('Enter the Super Admin password.');
      return;
    }
    setAuthSubmitting(true);
    try {
      if (adminStatus.source === 'unconfigured') {
        await bootstrapSuperAdmin(loginUsername.trim(), loginPassword);
      } else {
        await loginSuperAdmin(loginUsername.trim(), loginPassword);
      }
      setLoginPassword('');
      await loadStatus();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  if (!isAdmin) {
    const needsSetup = adminStatus.source === 'unconfigured';
    return (
      <div className="max-w-md mx-auto space-y-5">
        <div className="bg-[#110E20] border border-white/[0.1] rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="space-y-1.5 text-center">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-purple-600/20 border border-purple-400/30 flex items-center justify-center text-purple-300">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-white">
              {needsSetup ? 'Initialize Admin Account' : 'Admin Login'}
            </h1>
            <p className="text-xs text-slate-400">
              {needsSetup
                ? 'Set the server-side password once for Rehan090 (scrypt-hashed, never stored in browser code). You can also set SUPER_ADMIN_PASSWORD in Settings → Secrets.'
                : 'Sign in with username and password only. No email required.'}
            </p>
          </div>

          <form onSubmit={handleSuperAdminSubmit} className="space-y-3.5" autoComplete="off">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Admin username</span>
              <input
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                required
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Rehan090"
                className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#0A0815] border border-white/10 focus:border-purple-500 focus:outline-none text-base sm:text-sm text-white touch-manipulation"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">
                {needsSetup ? 'Create server password (8+ chars)' : 'Password'}
              </span>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
                minLength={needsSetup ? 8 : 1}
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Enter admin password"
                className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#0A0815] border border-white/10 focus:border-purple-500 focus:outline-none text-base sm:text-sm text-white touch-manipulation"
              />
            </label>

            {authError && (
              <p
                role="alert"
                className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3.5 py-2.5"
              >
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full min-h-[48px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold transition-colors disabled:opacity-50 touch-manipulation"
            >
              {authSubmitting
                ? 'Verifying...'
                : needsSetup
                ? 'Initialize & Sign In'
                : 'Sign In to Admin Dashboard'}
            </button>
          </form>

          <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-slate-400">
            <span>Admin Contact</span>
            <span className="font-mono text-amber-300">
              {adminStatus.username} · {adminStatus.easypaisa}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const handleApproveRequest = async (req: CoinRequest) => {
    if (processingReqId) return;
    setProcessingReqId(req.requestId);
    try {
      await adminApproveCoinRequest(req.requestId);
      showToast(`Approved +${req.amount} virtual coins for ${req.username}.`, 'gold');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not approve request.', 'rose');
      await loadAll();
    } finally {
      setProcessingReqId('');
    }
  };

  const handleRejectRequest = async (req: CoinRequest) => {
    if (processingReqId) return;
    setProcessingReqId(req.requestId);
    try {
      await adminRejectCoinRequest(req.requestId);
      showToast(`Rejected coin request from ${req.username}.`, 'blue');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not reject request.', 'rose');
      await loadAll();
    } finally {
      setProcessingReqId('');
    }
  };

  const handleAdjustCoins = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget || !adjustDelta) return;
    try {
      const updated = await adminAdjustUserCoins(adjustTarget.uid, adjustDelta, adjustNote);
      showToast(
        `Updated ${adjustTarget.username} (${adjustDelta >= 0 ? '+' : ''}${adjustDelta} virtual coins).`,
        'gold'
      );
      if (historyTarget?.uid === adjustTarget.uid) {
        openHistory(updated);
      }
      setAdjustTarget(null);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Coin adjustment failed.', 'rose');
    }
  };

  const handleSeedConfigs = async () => {
    try {
      await adminSeedGameConfigs();
      showToast('Synced all 12 game configurations.', 'gold');
      await refreshPublicData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to sync configs.', 'rose');
    }
  };

  const handleToggleGame = async (gameId: string, field: 'enabled' | 'featured') => {
    const base = GAMES_CATALOG.find((g) => g.id === gameId);
    if (!base) return;
    const existing = gameConfigs[gameId];
    const next: GameConfigDoc = {
      gameId: base.id,
      title: existing?.title ?? base.title,
      category: existing?.category ?? base.category,
      enabled: field === 'enabled' ? !(existing?.enabled ?? true) : existing?.enabled ?? true,
      featured:
        field === 'featured'
          ? !(existing?.featured ?? Boolean(base.featured))
          : existing?.featured ?? Boolean(base.featured),
      minCost: existing?.minCost ?? base.minCost,
      maxCost: existing?.maxCost ?? base.maxCost,
    };
    try {
      await adminSaveGameConfig(next);
      showToast(`Updated ${base.title}.`, 'blue');
      await refreshPublicData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'rose');
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (annTitle.trim().length < 3 || annBody.trim().length < 5) {
      showToast('Enter a title (3+ chars) and message (5+ chars).', 'rose');
      return;
    }
    try {
      await adminCreateAnnouncement({
        title: annTitle,
        body: annBody,
        accent: annAccent,
        active: true,
      });
      setAnnTitle('');
      setAnnBody('');
      showToast('Published homepage announcement.', 'gold');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not publish announcement.', 'rose');
    }
  };

  const formatDate = (val?: string) => {
    if (!val) return 'Just now';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return 'Recent';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold text-white">Admin Dashboard</h1>
          <p className="text-sm text-slate-400">
            Signed in as <strong className="text-white">{superAdminSession?.username || SUPER_ADMIN_USERNAME}</strong> · 0 starter coins · 100 coins = Rs. 10 (non-redeemable)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadAll}
            disabled={loading}
            className="min-h-[42px] px-4 rounded-xl bg-[#141026] hover:bg-[#1E1838] border border-white/10 text-sm text-slate-200 inline-flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={logoutSuperAdmin}
            className="min-h-[42px] px-4 rounded-xl bg-white/[0.06] hover:bg-rose-500/20 border border-white/10 text-sm text-slate-200 inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Lock
          </button>
        </div>
      </div>

      {/* Contact card */}
      <div className="bg-gradient-to-r from-[#171130] via-[#121024] to-[#1A140B] border border-amber-400/25 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="w-4 h-4 text-amber-300" />
            <span>Super Admin Contact Information</span>
          </div>
          <p className="text-xs text-slate-300">
            Username: <span className="font-mono text-white font-semibold">{SUPER_ADMIN_USERNAME}</span> · Virtual entertainment coins only (no real-money deposits or withdrawals)
          </p>
        </div>
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#0A0815] border border-amber-400/30 shrink-0">
          <Phone className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="leading-tight">
            <div className="text-[11px] text-slate-400">Easypaisa contact</div>
            <div className="font-mono tabular-nums text-sm font-bold text-amber-300">
              {SUPER_ADMIN_EASYPAISA}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['overview', 'requests', 'players', 'games', 'announcements'] as const).map((id) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold capitalize transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
              tab === id
                ? 'bg-purple-600 text-white'
                : 'bg-[#120F22] text-slate-400 hover:text-white border border-white/[0.06]'
            }`}
          >
            {id}
            {id === 'requests' && stats.pendingRequests > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-mono text-[10px] font-bold">
                {stats.pendingRequests}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Users & Requests */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Users className="w-3.5 h-3.5 text-purple-300" />
                <span>Registered users</span>
              </div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white">
                {stats.totalUsers.toLocaleString()}
              </div>
            </div>
            <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Activity className="w-3.5 h-3.5 text-sky-300" />
                <span>Active users</span>
              </div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-sky-300">
                {stats.activeUsers.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500">Last 7 days or played</div>
            </div>
            <div className="bg-[#110E20] border border-amber-400/25 rounded-2xl p-4 sm:p-5 space-y-1">
              <div className="text-xs text-slate-400">Pending requests</div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-amber-300">
                {stats.pendingRequests.toLocaleString()}
              </div>
            </div>
            <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-1">
              <div className="text-xs text-slate-400">Approved / Rejected</div>
              <div className="font-mono tabular-nums text-xl sm:text-2xl font-bold">
                <span className="text-emerald-300">{stats.approvedRequests}</span>
                <span className="text-slate-600 mx-1.5">/</span>
                <span className="text-rose-300">{stats.rejectedRequests}</span>
              </div>
            </div>
          </div>

          {/* Virtual Coin Economy */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-5 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Coins className="w-3.5 h-3.5 text-emerald-300" />
                <span>Total coins credited</span>
              </div>
              <div className="font-mono tabular-nums text-3xl font-bold text-emerald-300">
                {stats.totalCoinsCredited.toLocaleString()}
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                Ref: {formatCoinRsReference(stats.totalCoinsCredited)}
              </div>
            </div>
            <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-5 space-y-1">
              <div className="text-xs text-slate-400">Total coins used</div>
              <div className="font-mono tabular-nums text-3xl font-bold text-purple-300">
                {stats.totalCoinsUsed.toLocaleString()}
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                Across {stats.totalRoundsPlayed.toLocaleString()} rounds
              </div>
            </div>
            <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-5 space-y-1">
              <div className="text-xs text-slate-400">Total coins remaining</div>
              <div className="font-mono tabular-nums text-3xl font-bold text-amber-300">
                {stats.totalCoinsRemaining.toLocaleString()}
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                Ref: {formatCoinRsReference(stats.totalCoinsRemaining)}
              </div>
            </div>
          </div>

          {/* Inflow / Outflow / Net & Game Outcomes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-semibold text-white">Virtual Coin Flow</h2>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-[#0B0917] border border-emerald-500/20 rounded-xl p-3 space-y-1">
                  <div className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    Inflow
                  </div>
                  <div className="font-mono tabular-nums text-lg font-bold text-white">
                    +{stats.coinInflow.toLocaleString()}
                  </div>
                </div>
                <div className="bg-[#0B0917] border border-rose-500/20 rounded-xl p-3 space-y-1">
                  <div className="inline-flex items-center gap-1 text-[11px] text-rose-300">
                    <ArrowDownRight className="w-3.5 h-3.5" />
                    Outflow
                  </div>
                  <div className="font-mono tabular-nums text-lg font-bold text-white">
                    -{stats.coinOutflow.toLocaleString()}
                  </div>
                </div>
                <div className="bg-[#0B0917] border border-sky-500/20 rounded-xl p-3 space-y-1">
                  <div className="text-[11px] text-sky-300">Net flow</div>
                  <div
                    className={`font-mono tabular-nums text-lg font-bold ${
                      stats.netCoinFlow >= 0 ? 'text-amber-300' : 'text-rose-300'
                    }`}
                  >
                    {stats.netCoinFlow >= 0 ? `+${stats.netCoinFlow.toLocaleString()}` : stats.netCoinFlow.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-300" />
                Game Results Summary
              </h2>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-[#0B0917] border border-amber-400/20 rounded-xl p-3 space-y-1">
                  <div className="text-[11px] text-amber-300">Total Wins</div>
                  <div className="font-mono tabular-nums text-xl font-bold text-white">
                    {stats.totalGameWins.toLocaleString()}
                  </div>
                </div>
                <div className="bg-[#0B0917] border border-rose-500/20 rounded-xl p-3 space-y-1">
                  <div className="text-[11px] text-rose-300">Total Losses</div>
                  <div className="font-mono tabular-nums text-xl font-bold text-white">
                    {stats.totalGameLosses.toLocaleString()}
                  </div>
                </div>
                <div className="bg-[#0B0917] border border-white/10 rounded-xl p-3 space-y-1">
                  <div className="text-[11px] text-slate-400">Draws / Push</div>
                  <div className="font-mono tabular-nums text-xl font-bold text-white">
                    {stats.totalGamePushes.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Recent game activity */}
          <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.07] text-sm font-semibold text-white">
              Recent activity across arena
            </div>
            {sessions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">No rounds logged yet.</div>
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {sessions.slice(0, 15).map((s) => (
                  <div
                    key={s.id}
                    className="px-5 py-3 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="min-w-0">
                      <span className="text-white font-medium">
                        {s.username || 'Player'}
                      </span>
                      <span className="text-slate-500 mx-1.5">·</span>
                      <span className="text-purple-200 capitalize">
                        {s.gameId.replace(/-/g, ' ')}
                      </span>
                      <span className="text-slate-400 ml-2 text-xs">{s.summary}</span>
                    </div>
                    <span className="font-mono tabular-nums text-amber-300 shrink-0">
                      {s.reward.toLocaleString()} / {s.cost}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'requests' && (
        <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Coin Authorization Requests</h2>
              <p className="text-xs text-slate-400">
                Approve or reject pending requests once. Every transaction is atomic and cannot be credited twice.
              </p>
            </div>
            <span className="font-mono text-xs text-amber-300 shrink-0">
              {stats.pendingRequests} pending
            </span>
          </div>
          {requests.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No coin authorization requests yet.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {[...requests]
                .sort((a, b) => (a.status === 'pending' ? -1 : b.status === 'pending' ? 1 : 0))
                .map((req) => (
                  <div
                    key={req.requestId}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">{req.username}</span>
                        <span className="font-mono tabular-nums text-amber-300 font-semibold">
                          +{req.amount.toLocaleString()} coins
                        </span>
                        <span className="text-xs font-mono text-slate-500">
                          ({formatCoinRsReference(req.amount)})
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 truncate">{req.note}</div>
                      <div className="text-[11px] text-slate-500">
                        ID: {req.userId} ·{' '}
                        {req.approvalMethod === 'admin_panel'
                          ? 'Admin Panel'
                          : req.approvalMethod === 'password_approval'
                          ? 'Password Approval'
                          : 'Awaiting approval'}{' '}
                        · {formatDate(req.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {req.status === 'pending' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleApproveRequest(req)}
                            disabled={processingReqId === req.requestId}
                            className="min-h-[38px] px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectRequest(req)}
                            disabled={processingReqId === req.requestId}
                            className="min-h-[38px] px-3.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </>
                      ) : (
                        <span
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                            req.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                              : 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                          }`}
                        >
                          {req.status}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {tab === 'players' && (
        <div className="space-y-4">
          {adjustTarget && (
            <form
              onSubmit={handleAdjustCoins}
              className="bg-[#16122A] border border-amber-400/35 rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-white">
                  Adjust virtual coins for {adjustTarget.username} (balance:{' '}
                  <span className="font-mono text-amber-300">
                    {adjustTarget.coins.toLocaleString()}
                  </span>
                  )
                </h2>
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {[100, 250, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAdjustDelta(preset)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-mono font-semibold ${
                      adjustDelta === preset
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.1]'
                    }`}
                  >
                    +{preset}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="number"
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(Number(e.target.value))}
                  placeholder="Amount (+ or -)"
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#0A0815] border border-white/10 font-mono text-sm text-white"
                />
                <input
                  type="text"
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  maxLength={140}
                  placeholder="Reason note"
                  className="sm:col-span-2 min-h-[44px] px-3.5 rounded-xl bg-[#0A0815] border border-white/10 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-semibold inline-flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                Apply Coin Adjustment
              </button>
            </form>
          )}

          <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl overflow-hidden">
            {users.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">No player accounts yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                      <th className="py-3.5 px-4 font-medium">Player</th>
                      <th className="py-3.5 px-4 font-medium text-right">W / L</th>
                      <th className="py-3.5 px-4 font-medium text-right">Coins</th>
                      <th className="py-3.5 px-4 font-medium text-right">Ref.</th>
                      <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {users.map((u) => (
                      <tr key={u.uid}>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-white">{u.username}</div>
                          <div className="text-[11px] font-mono text-slate-500">Lv.{u.level}</div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-300">
                          {u.totalWins} / {u.totalLosses}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-amber-300 font-semibold">
                          {u.coins.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-400">
                          {formatCoinRsReference(u.coins)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => openHistory(u)}
                              className="min-h-[34px] px-3 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <History className="w-3.5 h-3.5" />
                              History
                            </button>
                            <button
                              onClick={() => {
                                setAdjustTarget(u);
                                setAdjustDelta(100);
                              }}
                              className="min-h-[34px] px-3 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 text-purple-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Coins className="w-3.5 h-3.5" />
                              Grant
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {historyTarget && (
            <div className="bg-[#110E20] border border-sky-400/30 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Wallet ledger: {historyTarget.username}
                  </h3>
                  <p className="text-xs text-slate-400 font-mono tabular-nums">
                    Balance: {historyTarget.coins.toLocaleString()} coins ({formatCoinRsReference(historyTarget.coins)} non-redeemable)
                  </p>
                </div>
                <button
                  onClick={() => setHistoryTarget(null)}
                  aria-label="Close wallet ledger"
                  className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {historyLoading ? (
                <div className="p-6 text-center text-xs text-slate-400">Loading ledger...</div>
              ) : historyRows.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No transactions recorded for this player.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.05] max-h-80 overflow-y-auto">
                  {historyRows.map((tx) => (
                    <div
                      key={tx.id}
                      className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="text-white font-medium truncate">{tx.note}</div>
                        <div className="text-slate-400">
                          {tx.type.replace('_', ' ')} · {formatDate(tx.createdAt)}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className={tx.amount >= 0 ? 'text-amber-300 font-semibold' : 'text-slate-400'}>
                          {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                        </div>
                        <div className="text-slate-500">Bal {tx.balanceAfter}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'games' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs text-slate-400">
              Toggle availability or homepage spotlight across all 12 games.
            </p>
            <button
              onClick={handleSeedConfigs}
              className="min-h-[38px] px-3.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 text-xs font-semibold whitespace-nowrap"
            >
              Sync Default 12 Configs
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {GAMES_CATALOG.map((g) => {
              const cfg = gameConfigs[g.id];
              const enabled = cfg ? cfg.enabled : true;
              const featured = cfg ? cfg.featured : Boolean(g.featured);
              return (
                <div
                  key={g.id}
                  className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{g.title}</div>
                    <div className="text-xs text-slate-400 font-mono tabular-nums">
                      {g.category} · Min {cfg?.minCost ?? g.minCost} · Max {cfg?.maxCost ?? g.maxCost}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleToggleGame(g.id, 'featured')}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                        featured
                          ? 'bg-amber-400/20 text-amber-300 border border-amber-400/35'
                          : 'bg-white/[0.05] text-slate-400'
                      }`}
                    >
                      {featured ? 'Featured' : 'Standard'}
                    </button>
                    <button
                      onClick={() => handleToggleGame(g.id, 'enabled')}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                        enabled
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-400/35'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
                      }`}
                    >
                      {enabled ? 'Active' : 'Paused'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateAnnouncement}
            className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-5 space-y-3.5"
          >
            <h2 className="text-sm font-semibold text-white">New homepage announcement</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                maxLength={80}
                placeholder="Headline"
                className="sm:col-span-3 min-h-[42px] px-3.5 rounded-xl bg-[#0A0815] border border-white/10 text-sm text-white"
              />
              <select
                value={annAccent}
                onChange={(e) => setAnnAccent(e.target.value as 'purple' | 'blue' | 'gold')}
                className="min-h-[42px] px-3 rounded-xl bg-[#0A0815] border border-white/10 text-sm text-white"
              >
                <option value="purple">Purple</option>
                <option value="blue">Blue</option>
                <option value="gold">Gold</option>
              </select>
            </div>
            <input
              type="text"
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              maxLength={240}
              placeholder="Short announcement message shown on the homepage..."
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0A0815] border border-white/10 text-sm text-white"
            />
            <button
              type="submit"
              className="min-h-[42px] px-5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Publish
            </button>
          </form>

          <div className="bg-[#110E20] border border-white/[0.08] rounded-2xl overflow-hidden divide-y divide-white/[0.06]">
            {announcements.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">No announcements yet.</div>
            ) : (
              announcements.map((a) => (
                <div
                  key={a.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-white">{a.title}</div>
                    <div className="text-xs text-slate-400">{a.body}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => a.id && adminToggleAnnouncement(a.id, !a.active).then(loadAll)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold ${
                        a.active ? 'bg-sky-500/20 text-sky-300' : 'bg-white/[0.06] text-slate-400'
                      }`}
                    >
                      {a.active ? 'Live' : 'Hidden'}
                    </button>
                    <button
                      onClick={() => a.id && adminDeleteAnnouncement(a.id).then(loadAll)}
                      aria-label="Delete announcement"
                      className="min-h-[34px] min-w-[34px] rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
