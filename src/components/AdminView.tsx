import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  Mail,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  AuthErrorDetails,
  FIREBASE_AUTH_PROVIDERS_URL,
  FIREBASE_AUTH_SETTINGS_URL,
  FIREBASE_AUTH_USERS_URL,
  FIREBASE_PROJECT_ID,
} from '../lib/firebase';
import {
  AccountStatus,
  AdminUserDirectoryItem,
  BLUEPRINT_LIMITS,
  Challenge,
  ConsultationRequest,
  ConsultationStatus,
  GoalTrack,
  SiteSettings,
  SubscriptionRecord,
  SubscriptionRecordStatus,
  SubscriptionStatus,
} from '../types/coach';
import { formatNaira } from './MembershipModal';

interface AdminViewProps {
  isAdmin: boolean;
  isSignedIn: boolean;
  isEmailVerified: boolean;
  currentUserEmail: string | null;
  signingIn: boolean;
  authError: AuthErrorDetails | null;
  onGoogleSignIn: () => Promise<void>;
  onGoogleFallbackSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (displayName: string, email: string, password: string) => Promise<void>;
  onSendPasswordReset: (email: string) => Promise<void>;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<boolean>;
  onClearAuthError: () => void;
  onSignOut: () => Promise<void>;
  siteSettings: SiteSettings;
  adminUsers: AdminUserDirectoryItem[];
  adminSubscriptions: SubscriptionRecord[];
  adminConsultations: ConsultationRequest[];
  adminChallenges: Challenge[];
  onUpdateSiteSettings: (
    patch: Partial<Omit<SiteSettings, 'id' | 'updatedAt'>>
  ) => Promise<void>;
  onActivateUserSubscription: (
    targetUid: string,
    targetDisplayName: string,
    existingSubId?: string,
    durationDays?: number
  ) => Promise<void>;
  onUpdateUserControl: (
    targetUid: string,
    patch: Partial<{
      accountStatus: AccountStatus;
      subscriptionStatus: SubscriptionStatus;
      goalTrack: GoalTrack;
    }>
  ) => Promise<void>;
  onUpdateSubscriptionStatus: (
    subId: string,
    targetUid: string,
    status: SubscriptionRecordStatus
  ) => Promise<void>;
  onUpdateConsultation: (
    consultationId: string,
    status: ConsultationStatus,
    coachNotes: string
  ) => Promise<void>;
  onToggleChallengeActive: (challengeId: string, isActive: boolean) => Promise<void>;
  onDeleteChallenge: (challengeId: string) => Promise<void>;
}

type AdminSection = 'users' | 'subscriptions' | 'consultations' | 'website';

function formatTimestampLabel(ts: unknown): string {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    return (ts as { toDate: () => Date }).toDate().toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return '—';
}

export const AdminView: React.FC<AdminViewProps> = ({
  isAdmin,
  isSignedIn,
  isEmailVerified,
  currentUserEmail,
  signingIn,
  authError,
  onGoogleSignIn,
  onGoogleFallbackSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onSendPasswordReset,
  onResendVerification,
  onRefreshVerification,
  onClearAuthError,
  onSignOut,
  siteSettings,
  adminUsers,
  adminSubscriptions,
  adminConsultations,
  adminChallenges,
  onUpdateSiteSettings,
  onActivateUserSubscription,
  onUpdateUserControl,
  onUpdateSubscriptionStatus,
  onUpdateConsultation,
  onToggleChallengeActive,
  onDeleteChallenge,
}) => {
  const [section, setSection] = useState<AdminSection>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adminEmailInput, setAdminEmailInput] = useState('uzorbenny51@gmail.com');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminAuthMode, setAdminAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [adminResetSent, setAdminResetSent] = useState(false);
  const [checkingVerify, setCheckingVerify] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState('');

  // Website controls form state
  const [heroHeadline, setHeroHeadline] = useState(siteSettings.heroHeadline);
  const [planTitle, setPlanTitle] = useState(siteSettings.planTitle);
  const [monthlyPriceNgn, setMonthlyPriceNgn] = useState(String(siteSettings.monthlyPriceNgn));
  const [announcementText, setAnnouncementText] = useState(siteSettings.announcementText);
  const [showAnnouncement, setShowAnnouncement] = useState(siteSettings.showAnnouncement);
  const [requireSub, setRequireSub] = useState(siteSettings.requireSubscriptionForPremium);
  const [consultationOpen, setConsultationOpen] = useState(siteSettings.consultationBookingOpen);
  const [communityOpen, setCommunityOpen] = useState(siteSettings.communityOpen);
  const [settingsSaved, setSettingsSaved] = useState(false);

  useEffect(() => {
    setHeroHeadline(siteSettings.heroHeadline);
    setPlanTitle(siteSettings.planTitle);
    setMonthlyPriceNgn(String(siteSettings.monthlyPriceNgn));
    setAnnouncementText(siteSettings.announcementText);
    setShowAnnouncement(siteSettings.showAnnouncement);
    setRequireSub(siteSettings.requireSubscriptionForPremium);
    setConsultationOpen(siteSettings.consultationBookingOpen);
    setCommunityOpen(siteSettings.communityOpen);
  }, [siteSettings]);

  // Consultation notes draft map
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return adminUsers;
    return adminUsers.filter(
      (item) =>
        item.profile.displayName.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.profile.goalTrack.toLowerCase().includes(q)
    );
  }, [adminUsers, searchQuery]);

  const activeSubscribersCount = adminUsers.filter(
    (u) => u.profile.subscriptionStatus === 'active'
  ).length;
  const pendingSubsCount = adminSubscriptions.filter((s) => s.status === 'pending').length;
  const newConsultsCount = adminConsultations.filter((c) => c.status === 'new').length;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('site-settings');
    try {
      await onUpdateSiteSettings({
        heroHeadline,
        planTitle,
        monthlyPriceNgn: Number(monthlyPriceNgn) || 20000,
        announcementText,
        showAnnouncement,
        requireSubscriptionForPremium: requireSub,
        consultationBookingOpen: consultationOpen,
        communityOpen,
      });
      setSettingsSaved(true);
      window.setTimeout(() => setSettingsSaved(false), 1800);
    } finally {
      setBusyId(null);
    }
  };

  const handleAdminEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminResetSent(false);
    if (adminAuthMode === 'login') {
      await onEmailSignIn(adminEmailInput, adminPasswordInput);
    } else if (adminAuthMode === 'register') {
      await onEmailSignUp('Coach Wendy Admin', adminEmailInput, adminPasswordInput);
    } else {
      await onSendPasswordReset(adminEmailInput);
      setAdminResetSent(true);
    }
  };

  if (!isAdmin) {
    return (
      <div className="space-y-6 pb-8">
        {/* Admin Portal Header */}
        <div className="cw-navy-panel rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono-num text-[#93C5FD]">
              <Shield className="w-4 h-4" />
              <span>Coach Wendy Admin Portal · Preview &amp; Sign In</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Users, Subscriptions &amp; Website Control Center
            </h1>
            <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">
              Sign in with your verified administrator account (<code className="font-mono text-white">uzorbenny51@gmail.com</code>) to unlock live database controls for registered users, login tracking, ₦20,000/month memberships, consultations, and website settings.
            </p>
          </div>

          <div className="rounded-2xl bg-white/10 border border-white/20 px-4 py-3 text-xs text-[#E2E8F0] shrink-0 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-white">
              <Lock className="w-3.5 h-3.5 text-[#93C5FD]" />
              <span>Role-Protected Workspace</span>
            </div>
            <div className="text-[11px] text-[#CBD5E1]">
              {isSignedIn
                ? `Signed in as ${currentUserEmail || 'client'} (${isEmailVerified ? 'not admin' : 'unverified'})`
                : 'Sign in below to manage live records'}
            </div>
          </div>
        </div>

        {/* Direct Admin Authentication Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 cw-card rounded-3xl p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                Admin Sign-In
              </h2>
              <p className="text-xs text-[#4A5F7D]">
                Authenticate as <strong className="text-[#0B1F3A]">uzorbenny51@gmail.com</strong> using Email &amp; Password or Google.
              </p>
            </div>

            {isSignedIn && !isEmailVerified && (
              <div className="rounded-2xl bg-[#EBF1FA] border border-[#C6D6EE] p-3.5 text-xs text-[#0B1F3A] space-y-2.5">
                <div className="flex items-center gap-2 font-semibold text-[#1D4ED8]">
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>Verify {currentUserEmail} to unlock Admin Portal</span>
                </div>
                <p className="text-[11px] text-[#4A5F7D] leading-relaxed">
                  Click the verification link sent to your inbox, then select <strong>I&apos;ve Verified — Continue</strong>.
                </p>
                {verifyNotice && (
                  <p className="text-[11px] font-medium text-[#1D4ED8] bg-white border border-[#DCE4F2] rounded-lg px-2.5 py-1.5">
                    {verifyNotice}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={checkingVerify}
                    onClick={async () => {
                      setCheckingVerify(true);
                      setVerifyNotice('');
                      try {
                        const verified = await onRefreshVerification();
                        if (!verified) {
                          setVerifyNotice('Not verified yet. Open the verification link in your email inbox first.');
                        }
                      } finally {
                        setCheckingVerify(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#0B1F3A] text-white font-semibold inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingVerify ? 'animate-spin' : ''}`} />
                    I&apos;ve Verified — Continue
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await onResendVerification();
                        setVerifyNotice(`Verification link re-sent to ${currentUserEmail}.`);
                      } catch (err) {
                        setVerifyNotice(err instanceof Error ? err.message : 'Could not resend verification email.');
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#DCE4F2] font-semibold text-[#0B1F3A]"
                  >
                    Resend Email
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 font-semibold text-[#0B1F3A]"
                  >
                    Switch Account
                  </button>
                </div>
              </div>
            )}

            {isSignedIn && isEmailVerified && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-center justify-between gap-3">
                <span>
                  Currently signed in as <strong>{currentUserEmail}</strong> (client account).
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 font-semibold text-[#0B1F3A] shrink-0"
                >
                  Switch Account
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F4F7FC] border border-[#DCE4F2]">
              {(
                [
                  { id: 'login', label: 'Sign In' },
                  { id: 'register', label: 'Create' },
                  { id: 'reset', label: 'Set/Reset' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setAdminAuthMode(tab.id);
                    setAdminResetSent(false);
                    onClearAuthError();
                  }}
                  className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
                    adminAuthMode === tab.id
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {authError && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800 space-y-2.5 leading-relaxed">
                <p className="font-medium">{authError.message}</p>

                {(authError.code === 'auth/invalid-credential' ||
                  authError.code === 'auth/wrong-password' ||
                  authError.code === 'auth/user-not-found') && (
                  <div className="pt-2 border-t border-rose-200/80 text-[#0B1F3A] space-y-2">
                    <p className="text-[11px] text-[#4A5F7D]">
                      If <strong className="text-[#0B1F3A]">{adminEmailInput}</strong> does not have an Email/Password set in Firebase yet (or was only linked via Google Sign-In), create the password login, email yourself a password setup link, or sign in with Google Admin below.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAdminAuthMode('register');
                          setAdminResetSent(false);
                          onClearAuthError();
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0B1F3A] text-white text-[11px] font-semibold"
                      >
                        Switch to Create Login
                      </button>
                      <button
                        type="button"
                        disabled={signingIn || !adminEmailInput.trim()}
                        onClick={async () => {
                          try {
                            await onSendPasswordReset(adminEmailInput);
                            setAdminResetSent(true);
                          } catch {
                            // error displayed via authError
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-rose-300 text-[#0B1F3A] text-[11px] font-semibold"
                      >
                        Email Password Setup Link
                      </button>
                      <a
                        href={FIREBASE_AUTH_USERS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                      >
                        Firebase Auth Users
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                )}

                {authError.code === 'auth/email-already-in-use' && (
                  <div className="pt-2 border-t border-rose-200/80 text-[#0B1F3A] space-y-2">
                    <p className="text-[11px] text-[#4A5F7D]">
                      <strong className="text-[#0B1F3A]">{adminEmailInput}</strong> already exists in Firebase Authentication (often from an earlier Google Sign-In). Send a password setup link to add a password to it, or use <strong>Continue with Google Admin</strong> below.
                    </p>
                    <button
                      type="button"
                      disabled={signingIn || !adminEmailInput.trim()}
                      onClick={async () => {
                        try {
                          await onSendPasswordReset(adminEmailInput);
                          setAdminResetSent(true);
                        } catch {
                          // error displayed via authError
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-rose-300 text-[#0B1F3A] text-[11px] font-semibold"
                    >
                      Email Password Setup Link
                    </button>
                  </div>
                )}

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
                  <div className="pt-2 border-t border-rose-200/80 text-[#0B1F3A] space-y-2">
                    <p className="text-[11px] text-[#4A5F7D]">
                      Add <code className="font-mono text-[#0B1F3A]">{authError.hostname}</code> to Authorized Domains in Firebase Authentication, or try fallback sign-in.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={onGoogleFallbackSignIn}
                        disabled={signingIn}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0B1F3A] text-white text-[11px] font-semibold"
                      >
                        Try Fallback Google Sign-In
                      </button>
                      <a
                        href={FIREBASE_AUTH_SETTINGS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                      >
                        Open Authorized Domains
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            )}

            {adminResetSent && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
                Password setup / reset email sent to <strong>{adminEmailInput}</strong>. Check your inbox (and spam folder) to set your password, then sign in.
              </div>
            )}

            <form onSubmit={handleAdminEmailSubmit} className="space-y-3">
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Admin Email</span>
                <input
                  type="email"
                  required
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm text-[#0B1F3A]"
                />
              </label>

              {adminAuthMode !== 'reset' && (
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-[#4A5F7D]">Password</span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={adminPasswordInput}
                    onChange={(e) => setAdminPasswordInput(e.target.value)}
                    placeholder="Enter password (min 6 chars)"
                    className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm text-[#0B1F3A]"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={signingIn}
                className="w-full min-h-[44px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                {signingIn ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : adminAuthMode === 'login' ? (
                  <>
                    <KeyRound className="w-4 h-4" />
                    Sign In to Admin Portal
                  </>
                ) : adminAuthMode === 'register' ? (
                  <>
                    <KeyRound className="w-4 h-4" />
                    Create Admin Login
                  </>
                ) : (
                  'Send Password Setup Email'
                )}
              </button>
            </form>

            <div className="relative flex items-center">
              <div className="flex-1 border-t border-[#DCE4F2]" />
              <span className="px-3 text-[11px] text-[#4A5F7D]">or</span>
              <div className="flex-1 border-t border-[#DCE4F2]" />
            </div>

            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={signingIn}
              className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-[#93C5FD]" />
              Continue with Google Admin
            </button>
          </div>

          {/* Interactive Portal Preview */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Registered Users', value: 'Live Sync' },
                { label: `${formatNaira(siteSettings.monthlyPriceNgn)}/mo Plans`, value: '1-Click' },
                { label: 'Consultations', value: siteSettings.consultationBookingOpen ? 'Open' : 'Paused' },
                { label: 'Community', value: siteSettings.communityOpen ? 'Open' : 'Paused' },
              ].map((stat) => (
                <div key={stat.label} className="cw-card rounded-2xl p-3.5 space-y-1">
                  <div className="text-[11px] text-[#4A5F7D]">{stat.label}</div>
                  <div className="font-mono-num text-sm font-bold text-[#0B1F3A]">{stat.value}</div>
                </div>
              ))}
            </div>

            <div className="cw-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                  Admin Portal Workspace Preview
                </h3>
                <span className="px-2.5 py-1 rounded-lg bg-[#EBF1FA] text-[#1D4ED8] text-[10px] font-semibold">
                  Read-Only Preview
                </span>
              </div>

              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] overflow-x-auto">
                {(
                  [
                    { id: 'users', label: 'Users & Logins', icon: Users },
                    { id: 'subscriptions', label: 'Subscriptions', icon: CreditCard },
                    { id: 'consultations', label: 'Consultations', icon: CalendarClock },
                    { id: 'website', label: 'Website Controls', icon: Globe },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSection(tab.id)}
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                        section === tab.id
                          ? 'bg-[#0B1F3A] text-white'
                          : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {section === 'users' && (
                <div className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 space-y-2 text-xs text-[#4A5F7D]">
                  <div className="font-semibold text-[#0B1F3A]">
                    Registered Clients &amp; Login Activity Directory
                  </div>
                  <p>
                    Lists every user who registers or signs in via Email/Password or Google—displaying display name, verified email, registration date, last login timestamp, coaching track, and subscription status—with 1-click Activate ₦20,000 Plan, Track Change, and Suspend/Reactivate controls.
                  </p>
                </div>
              )}

              {section === 'subscriptions' && (
                <div className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 space-y-2 text-xs text-[#4A5F7D]">
                  <div className="font-semibold text-[#0B1F3A]">
                    Monthly Subscriptions Queue ({formatNaira(siteSettings.monthlyPriceNgn)}/mo)
                  </div>
                  <p>
                    Review bank transfer or card payment references submitted by clients for the {formatNaira(siteSettings.monthlyPriceNgn)} monthly coaching pass (Consultation, Meal Planning, Daily Workouts, Community &amp; Challenges) and approve, expire, or cancel in one click.
                  </p>
                </div>
              )}

              {section === 'consultations' && (
                <div className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 space-y-2 text-xs text-[#4A5F7D]">
                  <div className="font-semibold text-[#0B1F3A]">
                    1-on-1 Health Consultations Queue
                  </div>
                  <p>
                    Inspect every client consultation intake (preferred date, health track, dietary/injury notes), add Coach Wendy session notes, and update status from New → Scheduled → Completed.
                  </p>
                </div>
              )}

              {section === 'website' && (
                <div className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 space-y-2.5 text-xs text-[#4A5F7D]">
                  <div className="font-semibold text-[#0B1F3A]">
                    Current Live Website Settings (from Firestore)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-xl bg-white border border-[#DCE4F2] p-2.5">
                      <span className="block text-[#4A5F7D]">Monthly Plan Price</span>
                      <strong className="font-mono-num text-[#0B1F3A]">
                        {formatNaira(siteSettings.monthlyPriceNgn)}/month
                      </strong>
                    </div>
                    <div className="rounded-xl bg-white border border-[#DCE4F2] p-2.5">
                      <span className="block text-[#4A5F7D]">Subscription Gate</span>
                      <strong className="text-[#0B1F3A]">
                        {siteSettings.requireSubscriptionForPremium ? 'Enforced' : 'Open Preview'}
                      </strong>
                    </div>
                    <div className="sm:col-span-2 rounded-xl bg-white border border-[#DCE4F2] p-2.5">
                      <span className="block text-[#4A5F7D]">Hero Headline</span>
                      <strong className="text-[#0B1F3A]">{siteSettings.heroHeadline}</strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="cw-navy-panel rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-mono-num text-[#93C5FD]">
            Coach Wendy Admin Portal
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Users, Subscriptions &amp; Site Controls
          </h1>
          <p className="text-xs sm:text-sm text-[#CBD5E1]">
            Monitor registered users and logins, manage ₦20,000/month memberships, review consultations, and control website settings in real time.
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cw-card rounded-2xl p-4 space-y-1">
          <div className="text-xs text-[#4A5F7D]">Registered Users</div>
          <div className="font-mono-num text-2xl font-bold text-[#0B1F3A]">
            {adminUsers.length}
          </div>
        </div>
        <div className="cw-card rounded-2xl p-4 space-y-1">
          <div className="text-xs text-[#4A5F7D]">Active {formatNaira(siteSettings.monthlyPriceNgn)} Plans</div>
          <div className="font-mono-num text-2xl font-bold text-[#1D4ED8]">
            {activeSubscribersCount}
          </div>
        </div>
        <div className="cw-card rounded-2xl p-4 space-y-1">
          <div className="text-xs text-[#4A5F7D]">Pending Payments</div>
          <div className="font-mono-num text-2xl font-bold text-amber-600">
            {pendingSubsCount}
          </div>
        </div>
        <div className="cw-card rounded-2xl p-4 space-y-1">
          <div className="text-xs text-[#4A5F7D]">New Consultations</div>
          <div className="font-mono-num text-2xl font-bold text-[#0B1F3A]">
            {newConsultsCount}
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white border border-[#DCE4F2] overflow-x-auto">
        {(
          [
            { id: 'users', label: `Users & Logins (${adminUsers.length})`, icon: Users },
            { id: 'subscriptions', label: `Subscriptions (${adminSubscriptions.length})`, icon: CreditCard },
            { id: 'consultations', label: `Consultations (${adminConsultations.length})`, icon: CalendarClock },
            { id: 'website', label: 'Website & Challenges', icon: Globe },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`min-h-[42px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                active ? 'bg-[#0B1F3A] text-white' : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Section 1: Registered Users & Login Activity */}
      {section === 'users' && (
        <div className="cw-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-[#0B1F3A]">
              Registered Accounts &amp; Login Activity
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#4A5F7D] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, email, or track..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] text-xs text-[#0B1F3A]"
              />
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <p className="text-sm text-[#4A5F7D] py-6 text-center">
              No matching registered users found yet.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredUsers.map(({ profile: u, email }) => {
                const isBusy = busyId === u.uid;
                const isSuspended = u.accountStatus === 'suspended';
                const isSubActive = u.subscriptionStatus === 'active';
                return (
                  <div
                    key={u.uid}
                    className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-[#0B1F3A]">
                          {u.displayName}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-[#DCE4F2] text-[10px] font-mono-num text-[#4A5F7D]">
                          {u.authProvider === 'password' ? 'Email/Password' : 'Google'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            isSubActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : u.subscriptionStatus === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isSubActive
                            ? `Subscribed · ${formatNaira(u.subscriptionAmountNgn || 20000)}`
                            : u.subscriptionStatus === 'pending'
                            ? 'Pending Sub'
                            : 'Free / Inactive'}
                        </span>
                        {isSuspended && (
                          <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[10px] font-semibold">
                            Suspended
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-[#4A5F7D] truncate">
                        {email || `UID: ${u.uid}`}
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono-num text-[#4A5F7D]">
                        <span>Registered: {formatTimestampLabel(u.createdAt)}</span>
                        <span>Last Login: {formatTimestampLabel(u.lastLoginAt)}</span>
                        {u.subscriptionExpiresAt && (
                          <span>Expires: {u.subscriptionExpiresAt}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label={`Goal track for ${u.displayName}`}
                        value={u.goalTrack}
                        disabled={isBusy}
                        onChange={async (e) => {
                          setBusyId(u.uid);
                          try {
                            await onUpdateUserControl(u.uid, {
                              goalTrack: e.target.value as GoalTrack,
                            });
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="min-h-[38px] rounded-xl bg-white border border-[#DCE4F2] px-2.5 text-xs text-[#0B1F3A]"
                      >
                        <option value="weight-loss">Weight Loss</option>
                        <option value="keep-fit">Keep Fit</option>
                        <option value="healthy-eating">Healthy Eating</option>
                      </select>

                      {isSubActive ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(u.uid);
                            try {
                              await onUpdateUserControl(u.uid, {
                                subscriptionStatus: 'inactive',
                              });
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="min-h-[38px] px-3 rounded-xl bg-white border border-[#DCE4F2] hover:bg-slate-100 text-xs font-semibold text-[#0B1F3A]"
                        >
                          Revoke Plan
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(u.uid);
                            try {
                              await onActivateUserSubscription(u.uid, u.displayName);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="min-h-[38px] px-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Activate {formatNaira(siteSettings.monthlyPriceNgn)}
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(u.uid);
                          try {
                            await onUpdateUserControl(u.uid, {
                              accountStatus: isSuspended ? 'active' : 'suspended',
                            });
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                          isSuspended
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {isSuspended ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            Reactivate
                          </>
                        ) : (
                          <>
                            <Ban className="w-3.5 h-3.5" />
                            Suspend
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Section 2: Monthly Subscriptions */}
      {section === 'subscriptions' && (
        <div className="cw-card rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#0B1F3A]">
            Monthly Subscriptions ({formatNaira(siteSettings.monthlyPriceNgn)}/month)
          </h2>

          {adminSubscriptions.length === 0 ? (
            <p className="text-sm text-[#4A5F7D] py-6 text-center">
              No subscription records submitted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {adminSubscriptions.map((sub) => {
                const isBusy = busyId === sub.id;
                return (
                  <div
                    key={sub.id}
                    className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-[#0B1F3A]">
                          {sub.displayName}
                        </span>
                        <span className="font-mono-num text-xs font-semibold text-[#1D4ED8]">
                          {formatNaira(sub.amountNgn)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${
                            sub.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : sub.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                      <div className="text-xs text-[#4A5F7D]">
                        Method: {sub.paymentMethod} · Ref: <strong>{sub.paymentReference || 'N/A'}</strong>
                      </div>
                      <div className="text-[11px] font-mono-num text-[#4A5F7D]">
                        Period: {sub.periodStartDate} → {sub.periodEndDate}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {sub.status !== 'active' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(sub.id);
                            try {
                              await onActivateUserSubscription(sub.uid, sub.displayName, sub.id);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="min-h-[38px] px-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold"
                        >
                          Approve &amp; Activate
                        </button>
                      )}
                      {sub.status === 'active' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(sub.id);
                            try {
                              await onUpdateSubscriptionStatus(sub.id, sub.uid, 'expired');
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="min-h-[38px] px-3 rounded-xl bg-white border border-[#DCE4F2] text-xs font-semibold text-[#0B1F3A]"
                        >
                          Mark Expired
                        </button>
                      )}
                      {sub.status !== 'cancelled' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(sub.id);
                            try {
                              await onUpdateSubscriptionStatus(sub.id, sub.uid, 'cancelled');
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="min-h-[38px] px-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Section 3: Consultations Queue */}
      {section === 'consultations' && (
        <div className="cw-card rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#0B1F3A]">
            Client Consultation Requests
          </h2>

          {adminConsultations.length === 0 ? (
            <p className="text-sm text-[#4A5F7D] py-6 text-center">
              No consultation requests submitted yet.
            </p>
          ) : (
            <div className="space-y-3">
              {adminConsultations.map((con) => {
                const draftNotes = noteDrafts[con.id] ?? con.coachNotes;
                const isBusy = busyId === con.id;
                return (
                  <div
                    key={con.id}
                    className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-[#0B1F3A]">
                            {con.fullName}
                          </span>
                          <span className="text-xs text-[#4A5F7D]">{con.email}</span>
                          <span className="px-2 py-0.5 rounded-md bg-white border border-[#DCE4F2] text-[10px] font-mono-num">
                            Preferred: {con.preferredDate}
                          </span>
                        </div>
                        <p className="text-xs text-[#4A5F7D] mt-1">
                          Track: <strong>{con.goalTrack}</strong> · {con.notes || 'No extra notes'}
                        </p>
                      </div>

                      <select
                        aria-label={`Consultation status for ${con.fullName}`}
                        value={con.status}
                        disabled={isBusy}
                        onChange={async (e) => {
                          setBusyId(con.id);
                          try {
                            await onUpdateConsultation(
                              con.id,
                              e.target.value as ConsultationStatus,
                              draftNotes
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="min-h-[38px] rounded-xl bg-white border border-[#DCE4F2] px-3 text-xs font-semibold text-[#0B1F3A]"
                      >
                        <option value="new">New</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.CONSULTATION_NOTES_MAX}
                        value={draftNotes}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [con.id]: e.target.value }))
                        }
                        placeholder="Add Coach Wendy session time / feedback note..."
                        className="flex-1 min-h-[40px] rounded-xl bg-white border border-[#DCE4F2] px-3 text-xs text-[#0B1F3A]"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(con.id);
                          try {
                            await onUpdateConsultation(con.id, con.status, draftNotes);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="min-h-[40px] px-4 rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-white text-xs font-semibold"
                      >
                        Save Note
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Section 4: Website & Challenge Controls */}
      {section === 'website' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-7 cw-card rounded-3xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-[#0B1F3A]">
              Live Website Controls
            </h2>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Hero Headline</span>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.HERO_HEADLINE_MAX}
                value={heroHeadline}
                onChange={(e) => setHeroHeadline(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm text-[#0B1F3A]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Membership Plan Title</span>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.PLAN_NAME_MAX}
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm text-[#0B1F3A]"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Monthly Price (₦ NGN)</span>
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  value={monthlyPriceNgn}
                  onChange={(e) => setMonthlyPriceNgn(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Sitewide Announcement Banner</span>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.ANNOUNCEMENT_MAX}
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm text-[#0B1F3A]"
              />
            </label>

            <div className="space-y-2.5 pt-2 border-t border-[#DCE4F2]">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs font-medium text-[#0B1F3A]">
                  Show top announcement bar
                </span>
                <input
                  type="checkbox"
                  checked={showAnnouncement}
                  onChange={(e) => setShowAnnouncement(e.target.checked)}
                  className="w-4 h-4 accent-[#1D4ED8]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs font-medium text-[#0B1F3A]">
                  Require active {formatNaira(Number(monthlyPriceNgn) || 20000)}/mo plan for Meal Plans, Daily Workouts &amp; Challenges
                </span>
                <input
                  type="checkbox"
                  checked={requireSub}
                  onChange={(e) => setRequireSub(e.target.checked)}
                  className="w-4 h-4 accent-[#1D4ED8]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs font-medium text-[#0B1F3A]">
                  Consultation &amp; Health Intake open on Home page
                </span>
                <input
                  type="checkbox"
                  checked={consultationOpen}
                  onChange={(e) => setConsultationOpen(e.target.checked)}
                  className="w-4 h-4 accent-[#1D4ED8]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs font-medium text-[#0B1F3A]">
                  Open Community &amp; Challenges board
                </span>
                <input
                  type="checkbox"
                  checked={communityOpen}
                  onChange={(e) => setCommunityOpen(e.target.checked)}
                  className="w-4 h-4 accent-[#1D4ED8]"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={busyId === 'site-settings'}
              className="w-full min-h-[46px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {settingsSaved ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Website Settings Published
                </>
              ) : (
                'Save & Publish Website Settings'
              )}
            </button>
          </form>

          {/* Community Challenge Controls */}
          <div className="lg:col-span-5 cw-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#1D4ED8]" />
              <h2 className="font-display text-lg font-semibold text-[#0B1F3A]">
                Challenge Moderation
              </h2>
            </div>

            <div className="space-y-3">
              {adminChallenges.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[#0B1F3A]">{c.title}</div>
                      <div className="text-[11px] text-[#4A5F7D]">
                        {c.goalTarget} {c.unit} · {c.durationDays} days ·{' '}
                        <span className={c.isActive ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                          {c.isActive ? 'Active' : 'Paused'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleChallengeActive(c.id, !c.isActive)}
                        title={c.isActive ? 'Pause challenge' : 'Activate challenge'}
                        className="min-h-[34px] px-2.5 rounded-lg bg-white border border-[#DCE4F2] text-xs font-medium text-[#0B1F3A] inline-flex items-center gap-1"
                      >
                        {c.isActive ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                            Pause
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                            Resume
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${c.title}`}
                        onClick={() => onDeleteChallenge(c.id)}
                        className="min-h-[34px] min-w-[34px] rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
