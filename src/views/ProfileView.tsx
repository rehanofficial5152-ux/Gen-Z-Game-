import React, { useEffect, useState } from 'react';
import { LogOut, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AVATAR_GRADIENTS } from '../data/games';
import { AvatarColor, NavView } from '../types';

interface ProfileViewProps {
  onNavigate: (view: NavView) => void;
}

const COLORS: AvatarColor[] = ['purple', 'blue', 'gold', 'violet', 'cyan'];

export const ProfileView: React.FC<ProfileViewProps> = ({ onNavigate }) => {
  const {
    profile,
    isAdmin,
    soundEnabled,
    openAuthModal,
    logout,
    toggleSound,
    updatePreferences,
    showToast,
  } = useAuth();

  const [username, setUsername] = useState(profile?.username || '');
  const [avatarColor, setAvatarColor] = useState<AvatarColor>(profile?.avatarColor || 'purple');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username);
      setAvatarColor(profile.avatarColor);
    }
  }, [profile]);

  if (!profile) {
    return (
      <div className="max-w-lg mx-auto bg-[#110E20] border border-white/[0.08] rounded-2xl p-6 sm:p-8 text-center space-y-5">
        <h1 className="font-display text-2xl font-bold text-white">Player Account</h1>
        <p className="text-sm text-slate-400">
          Create an account or sign in with your unique username and password. No email address required.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            onClick={() => openAuthModal('signin')}
            className="min-h-[46px] px-6 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold"
          >
            Sign In
          </button>
          <button
            onClick={() => openAuthModal('signup')}
            className="min-h-[46px] px-6 rounded-xl bg-[#19142E] hover:bg-[#231D3E] border border-white/10 text-slate-200 text-sm font-medium"
          >
            Register
          </button>
        </div>
        <div className="pt-3 border-t border-white/[0.06]">
          <button
            onClick={() => onNavigate('admin')}
            className="text-xs text-amber-300 hover:text-amber-200 font-medium inline-flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Admin Login
          </button>
        </div>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePreferences({
        username: username.trim() || profile.username,
        avatarColor,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save preferences.', 'rose');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-white">Account Settings</h1>
        <p className="text-sm text-slate-400">
          Username: <strong className="text-white">{profile.username}</strong> · Secure session active
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-[#110E20] border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center gap-4">
          <div
            className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${AVATAR_GRADIENTS[avatarColor]} flex items-center justify-center font-display text-2xl font-bold text-white shrink-0`}
          >
            {(username || profile.username).slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div className="text-base font-semibold text-white">{profile.username}</div>
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              Lv.{profile.level} · {profile.xp.toLocaleString()} XP · {profile.totalWins} wins · {profile.totalLosses} losses
            </div>
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-300">Username</span>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            minLength={3}
            maxLength={32}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0A0815] border border-white/10 focus:border-purple-500 focus:outline-none text-base sm:text-sm text-white"
          />
        </label>

        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-300 block">Avatar accent</span>
          <div className="flex items-center gap-3">
            {COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setAvatarColor(color)}
                aria-label={`Select ${color} avatar theme`}
                className={`w-10 h-10 rounded-xl bg-gradient-to-br ${AVATAR_GRADIENTS[color]} transition-transform ${
                  avatarColor === color
                    ? 'ring-2 ring-white scale-105'
                    : 'opacity-70 hover:opacity-100'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="pt-2 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
          <button
            type="button"
            onClick={toggleSound}
            className="min-h-[44px] px-4 rounded-xl bg-[#19142E] hover:bg-[#231D3E] border border-white/10 text-slate-200 text-sm inline-flex items-center gap-2"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-sky-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            Sound {soundEnabled ? 'On' : 'Off'}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap gap-3">
        {isAdmin && (
          <button
            onClick={() => onNavigate('admin')}
            className="min-h-[44px] px-5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-200 text-sm font-semibold inline-flex items-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            Open Admin Dashboard
          </button>
        )}
        <button
          onClick={logout}
          className="min-h-[44px] px-5 rounded-xl bg-white/[0.05] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-slate-200 hover:text-rose-200 text-sm font-medium inline-flex items-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
};
