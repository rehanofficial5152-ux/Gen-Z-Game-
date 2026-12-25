import React, { useState } from 'react';
import { Lock, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    authModalMode,
    closeAuthModal,
    signInWithUsername,
    registerWithUsername,
    openAuthModal,
  } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!authModalOpen) return null;

  const isSignup = authModalMode === 'signup';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = username.trim();
    if (trimmed.length < 3 || trimmed.length > 32) {
      setError('Username must be between 3 and 32 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      if (isSignup) {
        await registerWithUsername(trimmed, password);
      } else {
        await signInWithUsername(trimmed, password);
      }
      setUsername('');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={closeAuthModal}
    >
      <div
        className="w-full sm:max-w-md bg-[#110E20] border border-white/10 rounded-t-3xl sm:rounded-2xl p-6 sm:p-7 space-y-5 animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-white">
              {isSignup ? 'Create player account' : 'Player Sign In'}
            </h2>
            <p className="text-xs text-slate-400">
              Username and password only. New accounts start with 0 virtual coins (100 coins = Rs. 10 ref., non-redeemable).
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close sign in dialog"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5" autoComplete="off">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Username</span>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                minLength={3}
                maxLength={32}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Choose a unique username"
                className="w-full min-h-[48px] pl-10 pr-3.5 rounded-xl bg-[#0A0815] border border-white/10 focus:border-purple-500 focus:outline-none text-base sm:text-sm text-white placeholder:text-slate-600 touch-manipulation"
              />
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Password</span>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                maxLength={128}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full min-h-[48px] pl-10 pr-3.5 rounded-xl bg-[#0A0815] border border-white/10 focus:border-purple-500 focus:outline-none text-base sm:text-sm text-white placeholder:text-slate-600 touch-manipulation"
              />
            </div>
          </label>

          {error && (
            <p
              role="alert"
              className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3.5 py-2.5"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm transition-colors disabled:opacity-60 touch-manipulation"
          >
            {loading ? 'Please wait...' : isSignup ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div className="text-center text-xs text-slate-400">
          {isSignup ? 'Already have an account? ' : 'New to GEN Z GAME? '}
          <button
            type="button"
            onClick={() => {
              setError('');
              openAuthModal(isSignup ? 'signin' : 'signup');
            }}
            className="text-sky-400 hover:text-sky-300 font-medium"
          >
            {isSignup ? 'Sign in' : 'Register'}
          </button>
        </div>
      </div>
    </div>
  );
};
