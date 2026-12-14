import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  authenticateWithEmailPassword,
  signInWithGoogleAuth,
  signOutAccount,
  type PlayerProgressState,
} from '../lib/gameRepository';

interface AuthModalProps {
  open: boolean;
  user: User | null;
  progress: PlayerProgressState;
  onClose: () => void;
  onNicknameChange: (nickname: string) => void;
  onAuthComplete: (note?: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  user,
  progress,
  onClose,
  onNicknameChange,
  onAuthComplete,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [nicknameDraft, setNicknameDraft] = useState(progress.nickname);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setNicknameDraft(progress.nickname);
  }, [progress.nickname]);

  if (!open) return null;

  const isSignedIn = Boolean(user && !user.isAnonymous);

  const handleGoogle = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await signInWithGoogleAuth();
      onAuthComplete(res.note || 'Signed in with Google.');
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      setErrorMsg('Enter a valid email and a password with at least 6 characters.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await authenticateWithEmailPassword(
        email.trim(),
        password,
        mode,
        nicknameDraft
      );
      onAuthComplete(
        res.note ||
          (mode === 'signup'
            ? 'Account created and linked to your local progress.'
            : 'Signed in successfully.')
      );
      onClose();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
        setErrorMsg(
          'Email/Password sign-in is not enabled yet in Firebase Console -> Authentication -> Sign-in method.'
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNickname = (e: React.FormEvent) => {
    e.preventDefault();
    if (nicknameDraft.trim().length < 2) return;
    onNicknameChange(nicknameDraft.trim().slice(0, 32));
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1E2438]/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl max-w-md w-full p-6 space-y-5 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1E2438]">
              {isSignedIn ? 'VeloDrift Player Account' : 'Player Profile & Sign-In'}
            </h2>
            <p className="text-sm text-[#565D72] mt-1">
              {isSignedIn
                ? `Signed in as ${user?.email || progress.nickname}. Game progress stays saved locally on this device.`
                : 'Your levels, settings, and progress are saved locally on this device. Sign in optionally with Google or Email & Password.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#565D72] hover:bg-[#F3F4F6] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSaveNickname} className="flex items-center gap-2">
          <input
            type="text"
            value={nicknameDraft}
            onChange={(e) => setNicknameDraft(e.target.value)}
            maxLength={32}
            aria-label="Player nickname"
            className="flex-1 px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E2438] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#1E2438]"
          />
          <button
            type="submit"
            className="px-3.5 py-2 text-xs font-semibold border border-[#E5E7EB] rounded-lg text-[#1E2438] hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
          >
            Update Name
          </button>
        </form>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        {!isSignedIn ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="w-full py-2.5 px-4 rounded-xl border border-[#D1D5DB] bg-[#FFFFFF] hover:bg-[#F8FAFC] text-sm font-semibold text-[#1E2438] transition-colors cursor-pointer flex items-center justify-center gap-2.5"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.09.73-2.49 1.16-4.23 1.16-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.03 21.14 7.21 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5 13.99c-.25-.73-.39-1.51-.39-2.32s.14-1.59.39-2.32V6.21H1.01C.37 7.49 0 8.95 0 10.5s.37 3.01 1.01 4.29l3.99-3.12z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.03 2.86 1.01 7.01l3.99 3.12c.98-2.96 3.74-5.38 7-5.38z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="flex items-center gap-3 text-xs text-[#6B7280]">
              <div className="h-px bg-[#E5E7EB] flex-1" />
              <span>or with email &amp; password</span>
              <div className="h-px bg-[#E5E7EB] flex-1" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#565D72] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="player@example.com"
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E2438] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#1E2438]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#565D72] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full px-3 py-2 text-sm bg-[#FFFFFF] text-[#1E2438] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#1E2438]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1E2438] hover:opacity-90 text-[#FFFFFF] text-sm font-semibold transition-opacity cursor-pointer disabled:opacity-50"
              >
                {busy
                  ? 'Working...'
                  : mode === 'signup'
                  ? 'Create Account'
                  : 'Sign In with Email'}
              </button>
              <button
                type="button"
                onClick={() => setMode((m) => (m === 'signup' ? 'signin' : 'signup'))}
                className="w-full text-xs font-medium text-[#565D72] hover:text-[#1E2438] py-1 cursor-pointer"
              >
                {mode === 'signup'
                  ? 'Already have an account? Sign In'
                  : 'Need a new account? Create Account'}
              </button>
            </form>
          </>
        ) : (
          <div className="space-y-3 pt-2 border-t border-[#E5E7EB]">
            <div className="text-xs text-[#565D72] flex justify-between">
              <span>Auth Provider</span>
              <span className="font-semibold capitalize text-[#1E2438]">
                {progress.authProvider === 'password' ? 'Email & Password' : progress.authProvider}
              </span>
            </div>
            <button
              type="button"
              onClick={async () => {
                await signOutAccount();
                onAuthComplete('Signed out. Playing locally on this device.');
                onClose();
              }}
              className="w-full py-2.5 px-4 rounded-xl border border-[#E5E7EB] text-sm font-semibold text-[#1E2438] hover:bg-[#F8FAFC] cursor-pointer"
            >
              Sign Out (Keep Local Progress)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
