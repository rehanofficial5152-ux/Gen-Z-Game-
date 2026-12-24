import React, { useState } from 'react';
import { Lock, Mail, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    authModalMode,
    closeAuthModal,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    openAuthModal,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!authModalOpen) return null;

  const isSignup = authModalMode === 'signup';

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setError(msg.replace('Firebase: ', ''));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || password.length < 6) {
      setError('Enter a valid email and password (minimum 6 characters).');
      return;
    }
    if (isSignup && username.trim().length < 2) {
      setError('Choose a player handle of at least 2 characters.');
      return;
    }
    setLoading(true);
    try {
      if (isSignup) {
        await registerWithEmail(email, password, username);
      } else {
        await signInWithEmail(email, password);
      }
      setEmail('');
      setPassword('');
      setUsername('');
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Authentication failed.';
      if (raw.includes('operation-not-allowed')) {
        setError(
          'Email/Password login is not enabled in the Firebase Console yet. Please use Google Sign-In below or enable Email/Password under Authentication → Sign-in method.'
        );
      } else if (raw.includes('invalid-credential') || raw.includes('wrong-password')) {
        setError('Incorrect email or password.');
      } else if (raw.includes('email-already-in-use')) {
        setError('An account with this email already exists. Try signing in.');
      } else {
        setError(raw.replace('Firebase: ', ''));
      }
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
              {isSignup ? 'Create your player account' : 'Sign in to GEN Z GAME'}
            </h2>
            <p className="text-xs text-slate-400">
              New accounts receive exactly 100 free virtual coins once (100 coins = Rs. 10 reference value, non-redeemable).
            </p>
          </div>
          <button
            onClick={closeAuthModal}
            aria-label="Close sign in dialog"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="w-full min-h-[48px] rounded-xl bg-white text-slate-950 hover:bg-slate-100 font-semibold text-sm flex items-center justify-center gap-3 transition-colors disabled:opacity-60"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          Continue with Google
        </button>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <div className="h-px flex-1 bg-white/10" />
          <span>or use email</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {isSignup && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">Player handle</span>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={32}
                  placeholder="NovaPlayer"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#0A0815] border border-white/10 focus:border-purple-500 focus:outline-none text-sm text-white placeholder:text-slate-600"
                />
              </div>
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Email address</span>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#0A0815] border border-white/10 focus:border-purple-500 focus:outline-none text-sm text-white placeholder:text-slate-600"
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[#0A0815] border border-white/10 focus:border-purple-500 focus:outline-none text-sm text-white placeholder:text-slate-600"
              />
            </div>
          </label>

          {error && (
            <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[46px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm transition-colors disabled:opacity-60"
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
