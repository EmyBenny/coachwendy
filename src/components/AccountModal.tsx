import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  Copy,
  CreditCard,
  ExternalLink,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { COACH_WENDY_PORTRAIT } from '../data/coachingPlans';
import {
  AuthErrorDetails,
  FIREBASE_AUTH_PROVIDERS_URL,
  FIREBASE_AUTH_SETTINGS_URL,
  FIREBASE_PROJECT_ID,
} from '../lib/firebase';
import { BLUEPRINT_LIMITS, GoalTrack, SiteSettings, UserProfile } from '../types/coach';
import { formatNaira } from './MembershipModal';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  isEmailVerified: boolean;
  isAdmin: boolean;
  profile: UserProfile | null;
  siteSettings: SiteSettings;
  signingIn: boolean;
  authError: AuthErrorDetails | null;
  hasPendingSync: boolean;
  lastSyncedAt: string | null;
  onGoogleSignIn: () => Promise<void>;
  onGoogleFallbackSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (displayName: string, email: string, password: string) => Promise<void>;
  onSendPasswordReset: (email: string) => Promise<void>;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<boolean>;
  onOpenMembership: () => void;
  onSignOut: () => Promise<void>;
  onSaveProfile: (patch: {
    displayName: string;
    goalTrack: GoalTrack;
    targetWeightKg: number;
    dailyCalorieGoal: number;
    dailyStepsGoal: number;
    dailyWaterMlGoal: number;
  }) => Promise<void>;
}

type AuthMode = 'login' | 'register' | 'reset';

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  user,
  isEmailVerified,
  isAdmin,
  profile,
  siteSettings,
  signingIn,
  authError,
  hasPendingSync,
  lastSyncedAt,
  onGoogleSignIn,
  onGoogleFallbackSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onSendPasswordReset,
  onResendVerification,
  onRefreshVerification,
  onOpenMembership,
  onSignOut,
  onSaveProfile,
}) => {
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState('');
  const [checkingVerify, setCheckingVerify] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [goalTrack, setGoalTrack] = useState<GoalTrack>('weight-loss');
  const [targetWeight, setTargetWeight] = useState('64');
  const [calorieGoal, setCalorieGoal] = useState('1750');
  const [stepsGoal, setStepsGoal] = useState('10000');
  const [waterGoal, setWaterGoal] = useState('2250');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copiedHost, setCopiedHost] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setGoalTrack(profile.goalTrack);
      setTargetWeight(String(profile.targetWeightKg));
      setCalorieGoal(String(profile.dailyCalorieGoal));
      setStepsGoal(String(profile.dailyStepsGoal));
      setWaterGoal(String(profile.dailyWaterMlGoal));
    } else if (user) {
      setDisplayName(user.displayName || user.email?.split('@')[0] || 'Client');
    }
  }, [profile, user, isOpen]);

  if (!isOpen) return null;

  const handleCopyHostname = async (hostname: string) => {
    try {
      await navigator.clipboard.writeText(hostname);
      setCopiedHost(true);
      window.setTimeout(() => setCopiedHost(false), 1800);
    } catch {
      setCopiedHost(false);
    }
  };

  const handleEmailFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetSent(false);
    if (authMode === 'login') {
      await onEmailSignIn(email, password);
    } else if (authMode === 'register') {
      await onEmailSignUp(fullName, email, password);
    } else {
      await onSendPasswordReset(email);
      setResetSent(true);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({
        displayName,
        goalTrack,
        targetWeightKg: Number(targetWeight) || 64,
        dailyCalorieGoal: Number(calorieGoal) || 1750,
        dailyStepsGoal: Number(stepsGoal) || 10000,
        dailyWaterMlGoal: Number(waterGoal) || 2250,
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3A]/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-[#DCE4F2] shadow-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
            {!user
              ? 'Sign in to Coach Wendy'
              : !isEmailVerified
              ? 'Verify Your Email'
              : 'Client Profile & Membership'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4A5F7D] hover:text-[#0B1F3A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!user ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 flex items-center gap-3.5">
              <img
                src={COACH_WENDY_PORTRAIT}
                alt="Coach Wendy"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#DCE4F2]"
              />
              <div className="text-xs text-[#4A5F7D] leading-relaxed">
                Register or sign in with Email &amp; Password or Google to sync daily progress, meal logs, consultation requests, and community challenges.
              </div>
            </div>

            {/* Email & Password Tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F4F7FC] border border-[#DCE4F2]">
              {(
                [
                  { id: 'login', label: 'Sign In' },
                  { id: 'register', label: 'Register' },
                  { id: 'reset', label: 'Reset' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setAuthMode(tab.id);
                    setResetSent(false);
                  }}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                    authMode === tab.id
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {authError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800 space-y-3 leading-relaxed">
                <p className="font-medium">{authError.message}</p>

                {authError.code === 'auth/operation-not-allowed' && (
                  <div className="pt-2 border-t border-rose-200/80 text-[#0B1F3A] space-y-1.5">
                    <p className="text-[11px] text-[#4A5F7D]">
                      In Firebase Console (<code className="font-mono">{FIREBASE_PROJECT_ID}</code>), open{' '}
                      <span className="font-semibold text-[#0B1F3A]">Authentication → Sign-in method</span> and enable{' '}
                      <span className="font-semibold text-[#0B1F3A]">Email/Password</span>.
                    </p>
                    <a
                      href={FIREBASE_AUTH_PROVIDERS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Open Sign-in Providers
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}

                {authError.code === 'auth/unauthorized-domain' && (
                  <div className="space-y-2.5 pt-2 border-t border-rose-200/80 text-[#0B1F3A]">
                    {authError.hostname && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-rose-200 px-3 py-2">
                        <code className="text-[11px] font-mono truncate text-[#0B1F3A]">
                          {authError.hostname}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopyHostname(authError.hostname)}
                          className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:text-[#0B1F3A]"
                        >
                          {copiedHost ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    <div className="text-[11px] text-[#4A5F7D] space-y-1">
                      <p>
                        Use Email &amp; Password above, try Alternate Google Sign-In, or add this domain under{' '}
                        <span className="font-semibold text-[#0B1F3A]">
                          Authentication → Settings → Authorized domains
                        </span>
                        .
                      </p>
                      <a
                        href={FIREBASE_AUTH_SETTINGS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
                      >
                        Open Firebase Authorized Domains
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <button
                      type="button"
                      onClick={onGoogleFallbackSignIn}
                      disabled={signingIn}
                      className="w-full min-h-[42px] rounded-xl bg-white border border-[#DCE4F2] hover:bg-[#F4F7FC] disabled:opacity-60 text-xs font-semibold text-[#0B1F3A] flex items-center justify-center gap-2 transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
                      Try Alternate Google Sign-In
                    </button>
                  </div>
                )}
              </div>
            )}

            {resetSent && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
                Password reset link sent to <strong>{email}</strong>. Check your inbox.
              </div>
            )}

            <form onSubmit={handleEmailFormSubmit} className="space-y-3">
              {authMode === 'register' && (
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-[#4A5F7D]">Full Name</span>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Adaobi Okafor"
                    className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm text-[#0B1F3A]"
                  />
                </label>
              )}

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Email Address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm text-[#0B1F3A]"
                />
              </label>

              {authMode !== 'reset' && (
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-[#4A5F7D]">Password</span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm text-[#0B1F3A]"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={signingIn}
                className="w-full min-h-[46px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                {signingIn ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : authMode === 'login' ? (
                  <>
                    <KeyRound className="w-4 h-4" />
                    Sign In with Email
                  </>
                ) : authMode === 'register' ? (
                  <>
                    <Mail className="w-4 h-4" />
                    Create Client Account
                  </>
                ) : (
                  'Send Reset Email'
                )}
              </button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-[#DCE4F2]" />
              <span className="px-3 text-[11px] font-medium text-[#4A5F7D]">or</span>
              <div className="flex-1 border-t border-[#DCE4F2]" />
            </div>

            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={signingIn}
              className="w-full min-h-[46px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-[#93C5FD]" />
              Continue with Google
            </button>

            <p className="text-[11px] text-[#4A5F7D] text-center">
              Session persists locally across visits and offline mode.
            </p>
          </div>
        ) : !isEmailVerified ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#EBF1FA] border border-[#C6D6EE] p-4 space-y-2 text-xs text-[#0B1F3A]">
              <div className="flex items-center gap-2 font-semibold text-sm text-[#1D4ED8]">
                <Mail className="w-4 h-4" />
                Check your inbox to verify {user.email}
              </div>
              <p className="text-[#4A5F7D] leading-relaxed">
                We sent a verification link to your email address. Click the link in your email, then click <strong>I&apos;ve Verified — Continue</strong> below to unlock real-time sync.
              </p>
            </div>

            {verifyNotice && (
              <p className="text-xs text-[#1D4ED8] bg-[#F4F7FC] border border-[#DCE4F2] rounded-xl px-3.5 py-2.5">
                {verifyNotice}
              </p>
            )}

            <button
              type="button"
              disabled={checkingVerify}
              onClick={async () => {
                setCheckingVerify(true);
                setVerifyNotice('');
                try {
                  const verified = await onRefreshVerification();
                  if (verified) {
                    onClose();
                  } else {
                    setVerifyNotice('Email is not verified yet. Please click the link sent to your inbox first.');
                  }
                } finally {
                  setCheckingVerify(false);
                }
              }}
              className="w-full min-h-[46px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${checkingVerify ? 'animate-spin' : ''}`} />
              I&apos;ve Verified — Continue
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await onResendVerification();
                    setVerifyNotice(`Verification link re-sent to ${user.email}.`);
                  } catch (err) {
                    setVerifyNotice(err instanceof Error ? err.message : 'Could not resend email.');
                  }
                }}
                className="flex-1 min-h-[42px] rounded-xl border border-[#DCE4F2] bg-[#F4F7FC] hover:bg-[#EBF1FA] text-xs font-semibold text-[#0B1F3A]"
              >
                Resend Email
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onSignOut();
                  onClose();
                }}
                className="min-h-[42px] px-4 rounded-xl border border-[#DCE4F2] bg-white hover:bg-[#F4F7FC] text-xs font-semibold text-[#0B1F3A] inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {/* Live Auth & Sync Summary */}
            <div className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[#0B1F3A] truncate">
                  <UserCheck className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  <span className="truncate">{user.email}</span>
                  {isAdmin && (
                    <span className="px-2 py-0.5 rounded-md bg-[#0B1F3A] text-white text-[10px] font-semibold">
                      Admin
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[#4A5F7D] font-mono-num">
                  <Cloud className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>
                    {hasPendingSync
                      ? 'Syncing changes...'
                      : lastSyncedAt
                      ? `Live synced · ${lastSyncedAt}`
                      : 'Real-time sync active'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onSignOut();
                  onClose();
                }}
                className="min-h-[38px] px-3 rounded-xl border border-[#DCE4F2] bg-white hover:bg-[#EBF1FA] text-xs font-semibold text-[#0B1F3A] inline-flex items-center gap-1.5 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5 text-[#4A5F7D]" />
                Sign Out
              </button>
            </div>

            {/* Monthly Membership Status Card */}
            <div className="rounded-2xl bg-[#0B1F3A] text-white p-4 flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-[11px] font-mono-num text-[#93C5FD]">
                  {formatNaira(siteSettings.monthlyPriceNgn)}/month Membership
                </div>
                <div className="text-sm font-semibold">
                  {profile?.subscriptionStatus === 'active'
                    ? `Active${profile.subscriptionExpiresAt ? ` · Until ${profile.subscriptionExpiresAt}` : ''}`
                    : profile?.subscriptionStatus === 'pending'
                    ? 'Pending Coach Confirmation'
                    : 'Not Subscribed Yet'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMembership();
                }}
                className="min-h-[38px] px-3 rounded-xl bg-[#1D4ED8] hover:bg-[#2563EB] text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0"
              >
                <CreditCard className="w-3.5 h-3.5" />
                {profile?.subscriptionStatus === 'active' ? 'Details' : 'Subscribe'}
              </button>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Display Name (Leaderboard &amp; Profile)</span>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm text-[#0B1F3A]"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Coaching Track</span>
              <select
                value={goalTrack}
                onChange={(e) => setGoalTrack(e.target.value as GoalTrack)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm text-[#0B1F3A]"
              >
                <option value="weight-loss">Weight Loss</option>
                <option value="keep-fit">Keep Fit</option>
                <option value="healthy-eating">Healthy Eating</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Target Weight (kg)</span>
                <input
                  type="number"
                  step="0.1"
                  min="30"
                  max="300"
                  value={targetWeight}
                  onChange={(e) => setTargetWeight(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Calorie Goal</span>
                <input
                  type="number"
                  min="1000"
                  max="6000"
                  value={calorieGoal}
                  onChange={(e) => setCalorieGoal(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Daily Steps Goal</span>
                <input
                  type="number"
                  min="1000"
                  max="50000"
                  value={stepsGoal}
                  onChange={(e) => setStepsGoal(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Water Goal (ml)</span>
                <input
                  type="number"
                  min="500"
                  max="8000"
                  value={waterGoal}
                  onChange={(e) => setWaterGoal(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[48px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {saved ? (
                <>
                  <Check className="w-4 h-4" />
                  Profile Synced
                </>
              ) : saving ? (
                'Syncing...'
              ) : (
                'Save Profile & Goals'
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
