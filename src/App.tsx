import React, { useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  Bell,
  Camera,
  Cloud,
  CreditCard,
  Dumbbell,
  Home,
  Lock,
  Mail,
  RefreshCw,
  Shield,
  User as UserIcon,
  Users,
  Utensils,
  WifiOff,
  X,
} from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { AdminView } from './components/AdminView';
import { CommunityView } from './components/CommunityView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { MealsView } from './components/MealsView';
import { formatNaira, MembershipModal } from './components/MembershipModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TodayView } from './components/TodayView';
import { TrainView } from './components/TrainView';
import { VaultView } from './components/VaultView';
import { getTodayDateId, useCoachData } from './hooks/useCoachData';
import { useOnlineStatus, usePushNotifications } from './hooks/usePWA';
import {
  AuthErrorDetails,
  getAuthErrorDetails,
  resendVerificationEmail,
  sendResetPassword,
  signInWithEmail,
  signInWithGoogle,
  signInWithGoogleIdentityFallback,
  signOutUser,
  signUpWithEmail,
} from './lib/firebase';
import { AppTab, GoalTrack, PlansSubTab, TrainingSession } from './types/coach';

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'today', label: 'Today', icon: Activity },
  { id: 'plans', label: 'Plans', icon: Utensils },
  { id: 'vault', label: 'Vault', icon: Camera },
  { id: 'community', label: 'Community', icon: Users },
  { id: 'admin', label: 'Admin', icon: Shield },
];

const MOBILE_BOTTOM_TABS = NAV_ITEMS.filter((item) => item.id !== 'admin');

function getInitialTabFromUrl(): AppTab {
  if (typeof window === 'undefined') return 'home';
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const hash = window.location.hash.replace(/^#/, '').toLowerCase();
  const candidate = (hash || path.replace(/^\//, '')) as AppTab;
  if (['home', 'today', 'plans', 'vault', 'community', 'admin'].includes(candidate)) {
    return candidate;
  }
  return 'home';
}

function CoachWendyShell() {
  const [activeTab, setActiveTab] = useState<AppTab>(() => getInitialTabFromUrl());
  const [plansSubTab, setPlansSubTab] = useState<PlansSubTab>('meals');
  const [selectedDateId, setSelectedDateId] = useState<string>(() => getTodayDateId());
  const [liveHeartRate, setLiveHeartRate] = useState<number | null>(null);
  const [connectedDeviceName, setConnectedDeviceName] = useState<string | null>(null);

  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showMembershipModal, setShowMembershipModal] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorDetails | null>(null);

  const isOnline = useOnlineStatus();

  const {
    user,
    authReady,
    isEmailVerified,
    isAdmin,
    hasActiveMembership,
    siteSettings,
    profile,
    dailyLogsByDate,
    currentDailyLog,
    mealLogs,
    progressPhotos,
    challenges,
    activeChallengeId,
    setActiveChallengeId,
    participants,
    cheers,
    mySubscriptions,
    myConsultations,
    adminUsers,
    adminSubscriptions,
    adminConsultations,
    adminChallenges,
    hasPendingSync,
    lastSyncedAt,
    syncError,
    clearSyncError,
    refreshVerificationStatus,
    saveDailyLog,
    updateProfileSettings,
    requestMonthlySubscription,
    submitConsultationRequest,
    adminUpdateSiteSettings,
    adminActivateUserSubscription,
    adminUpdateUserControl,
    adminUpdateSubscriptionStatus,
    adminUpdateConsultation,
    adminToggleChallengeActive,
    adminDeleteChallenge,
    addMealLog,
    deleteMealLog,
    addProgressPhoto,
    deleteProgressPhoto,
    joinChallenge,
    checkInChallenge,
    cheerParticipant,
    postCheerMessage,
    createCustomChallenge,
  } = useCoachData(selectedDateId);

  const {
    permission: pushPermission,
    inAppAlerts,
    pushAlert,
    dismissAlert,
    requestPushPermission,
  } = usePushNotifications(
    Boolean(profile?.notificationsEnabled),
    profile?.reminderMorningTime || '07:30',
    profile?.reminderEveningTime || '19:30'
  );

  React.useEffect(() => {
    const syncFromHash = () => {
      setActiveTab(getInitialTabFromUrl());
    };
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, []);

  const todayMeals = useMemo(
    () => mealLogs.filter((m) => m.dateId === selectedDateId),
    [mealLogs, selectedDateId]
  );

  const openSignInPrompt = () => {
    setAuthError(null);
    setShowAccountModal(true);
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
      setShowAccountModal(false);
    } catch (err) {
      setAuthError(getAuthErrorDetails(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleFallbackSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithGoogleIdentityFallback();
      setShowAccountModal(false);
    } catch (err) {
      setAuthError(getAuthErrorDetails(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const cred = await signInWithEmail(email, password);
      if (cred.user.emailVerified) {
        setShowAccountModal(false);
      }
    } catch (err) {
      setAuthError(getAuthErrorDetails(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignUp = async (displayName: string, email: string, password: string) => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signUpWithEmail(displayName, email, password);
      // Keep modal open so user sees verification email instructions
    } catch (err) {
      setAuthError(getAuthErrorDetails(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSendPasswordReset = async (email: string) => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await sendResetPassword(email);
    } catch (err) {
      setAuthError(getAuthErrorDetails(err));
      throw err;
    } finally {
      setSigningIn(false);
    }
  };

  const handleNavigate = (tab: AppTab, subTab?: PlansSubTab) => {
    setActiveTab(tab);
    if (subTab) {
      setPlansSubTab(subTab);
    }
    if (typeof window !== 'undefined') {
      const nextHash = `#${tab}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTrackPreset = async (track: GoalTrack) => {
    const presetMap = {
      'weight-loss': { dailyCalorieGoal: 1700, dailyStepsGoal: 10000, dailyWaterMlGoal: 2250 },
      'keep-fit': { dailyCalorieGoal: 2050, dailyStepsGoal: 8500, dailyWaterMlGoal: 2500 },
      'healthy-eating': { dailyCalorieGoal: 1900, dailyStepsGoal: 8000, dailyWaterMlGoal: 2500 },
    };
    await updateProfileSettings({
      goalTrack: track,
      ...presetMap[track],
    });
  };

  const handleCompleteWorkout = async (session: TrainingSession) => {
    const nextWorkouts = Array.from(
      new Set([...currentDailyLog.completedWorkouts, session.title])
    ).slice(0, 10);

    await saveDailyLog(selectedDateId, {
      activeMinutes: currentDailyLog.activeMinutes + session.durationMinutes,
      caloriesBurned: currentDailyLog.caloriesBurned + session.estimatedKcal,
      ...(liveHeartRate ? { avgHeartRate: liveHeartRate } : {}),
      completedWorkouts: nextWorkouts,
    });

    if (user && isEmailVerified && participants.some((p) => p.uid === user.uid)) {
      await checkInChallenge('wendy-21-core', session.durationMinutes, 20);
    }

    await pushAlert(
      'Workout Logged · Coach Wendy',
      `${session.title} added (+${session.durationMinutes} min, ${session.estimatedKcal} kcal).`
    );
  };

  const handleCheckInMealChallenge = async () => {
    if (user && isEmailVerified && participants.some((p) => p.uid === user.uid)) {
      await checkInChallenge('wendy-lean-meals', 1, 10);
    }
  };

  const isSuspended = Boolean(user && !isAdmin && profile?.accountStatus === 'suspended');
  const isPremiumGated = Boolean(
    siteSettings.requireSubscriptionForPremium && !hasActiveMembership
  );

  const renderSubscriptionGate = (featureName: string) => (
    <div className="cw-card rounded-3xl p-8 text-center max-w-xl mx-auto space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-[#EBF1FA] text-[#1D4ED8] flex items-center justify-center mx-auto">
        <Lock className="w-6 h-6" />
      </div>
      <div className="space-y-1.5">
        <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
          {featureName} requires an active {formatNaira(siteSettings.monthlyPriceNgn)}/mo plan
        </h2>
        <p className="text-sm text-[#4A5F7D]">
          Your {formatNaira(siteSettings.monthlyPriceNgn)} monthly subscription covers 1-on-1 consultation, meal planning, daily workouts, and open community challenges.
        </p>
      </div>
      <button
        type="button"
        onClick={() => setShowMembershipModal(true)}
        className="min-h-[48px] px-6 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
      >
        <CreditCard className="w-4 h-4" />
        Subscribe — {formatNaira(siteSettings.monthlyPriceNgn)} / month
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7FC] text-[#0B1F3A] flex flex-col">
      {/* Sitewide Admin Announcement Bar */}
      {siteSettings.showAnnouncement && siteSettings.announcementText && (
        <div className="bg-[#0B1F3A] text-white px-4 py-2 text-center text-xs font-medium">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span>{siteSettings.announcementText}</span>
            {!hasActiveMembership && (
              <button
                type="button"
                onClick={() => setShowMembershipModal(true)}
                className="underline font-semibold text-[#93C5FD] hover:text-white"
              >
                Subscribe {formatNaira(siteSettings.monthlyPriceNgn)}/mo
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top Bar Contract: 3 zones (Wordmark — Nav Links — Primary Action) */}
      <header className="sticky top-0 z-30 h-12 sm:h-16 bg-white/90 backdrop-blur-md border-b border-[#DCE4F2]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleNavigate('home');
            }}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0"
          >
            Coach Wendy
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4A5F7D]"
          >
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === item.id
                    ? 'text-[#0B1F3A] font-semibold border-[#1D4ED8]'
                    : 'border-transparent hover:text-[#0B1F3A]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className={`md:hidden min-h-[38px] inline-flex items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'admin'
                  ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                  : 'bg-[#F4F7FC] text-[#0B1F3A] border-[#DCE4F2]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Admin</span>
            </button>
            <PWAInstallButton />
            {!authReady ? (
              <div className="min-h-[38px] px-3 inline-flex items-center gap-1.5 text-xs text-[#4A5F7D]">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Loading</span>
              </div>
            ) : user ? (
              <button
                type="button"
                onClick={() => setShowAccountModal(true)}
                className="min-h-[38px] sm:min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[#DCE4F2] bg-[#F4F7FC] hover:bg-[#EBF1FA] px-3 text-xs font-semibold text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
              >
                {!isEmailVerified ? (
                  <Mail className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                ) : hasPendingSync ? (
                  <RefreshCw className="w-3.5 h-3.5 text-[#1D4ED8] animate-spin shrink-0" />
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                )}
                <span className="max-w-[100px] truncate">
                  {!isEmailVerified
                    ? 'Verify Email'
                    : profile?.displayName || user.displayName || 'Profile'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openSignInPrompt}
                className="min-h-[38px] sm:min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] px-4 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <UserIcon className="w-3.5 h-3.5" />
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-12 space-y-5">
        {!isOnline && (
          <div className="rounded-xl bg-[#EBF1FA] border border-[#C6D6EE] px-4 py-2.5 flex items-center gap-2.5 text-xs font-medium text-[#0B1F3A]">
            <WifiOff className="w-4 h-4 text-[#1D4ED8] shrink-0" />
            <span>
              Offline Mode · Meal plans, training guides, and cached progress remain available and will sync automatically when reconnected.
            </span>
          </div>
        )}

        {user && !isEmailVerified && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
            <span>
              Please verify <strong>{user.email}</strong> via the link sent to your inbox to activate cloud sync and membership access.
            </span>
            <button
              type="button"
              onClick={() => setShowAccountModal(true)}
              className="px-3 py-1.5 rounded-lg bg-[#0B1F3A] text-white font-semibold"
            >
              Complete Verification
            </button>
          </div>
        )}

        {syncError && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex items-center justify-between gap-3">
            <span>Real-time sync notice: {syncError}</span>
            <button type="button" onClick={clearSyncError} aria-label="Dismiss sync notice">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {inAppAlerts.length > 0 && (
          <div className="space-y-2">
            {inAppAlerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-xl bg-[#0B1F3A] text-white px-4 py-3 flex items-start justify-between gap-3 shadow-md"
              >
                <div className="flex items-start gap-2.5">
                  <Bell className="w-4 h-4 text-[#93C5FD] mt-0.5 shrink-0" />
                  <div className="text-xs space-y-0.5">
                    <div className="font-semibold">
                      {alert.title} · <span className="font-mono-num text-[#93C5FD]">{alert.timestamp}</span>
                    </div>
                    <p className="text-[#CBD5E1]">{alert.body}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismissAlert(alert.id)}
                  aria-label="Dismiss notification"
                  className="text-[#CBD5E1] hover:text-white p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {isSuspended ? (
          <div className="cw-card rounded-3xl p-8 text-center max-w-lg mx-auto space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <Ban className="w-6 h-6" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#0B1F3A]">
              Account Access Paused
            </h1>
            <p className="text-sm text-[#4A5F7D]">
              Your coaching account has been temporarily paused by the Coach Wendy administrator. Please contact Coach Wendy support to reactivate access.
            </p>
            <button
              type="button"
              onClick={() => signOutUser()}
              className="min-h-[44px] px-5 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold"
            >
              Sign Out
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'home' && (
              <HomeView
                isSignedIn={Boolean(user)}
                isEmailVerified={isEmailVerified}
                siteSettings={siteSettings}
                profile={profile}
                myConsultations={myConsultations}
                onSignIn={openSignInPrompt}
                onOpenMembership={() => setShowMembershipModal(true)}
                onNavigate={handleNavigate}
                onSelectTrackPreset={handleSelectTrackPreset}
                onSubmitConsultation={submitConsultationRequest}
              />
            )}

            {activeTab === 'today' && (
              <TodayView
                isSignedIn={Boolean(user && isEmailVerified)}
                onSignIn={openSignInPrompt}
                selectedDateId={selectedDateId}
                onSelectDate={setSelectedDateId}
                profile={profile}
                dailyLog={currentDailyLog}
                dailyLogsByDate={dailyLogsByDate}
                todayMeals={todayMeals}
                onSaveDailyLog={saveDailyLog}
                onUpdateProfile={updateProfileSettings}
                pushPermission={pushPermission}
                onRequestPushPermission={requestPushPermission}
                onTriggerTestNotification={pushAlert}
                liveHeartRate={liveHeartRate}
                connectedDeviceName={connectedDeviceName}
                onBleConnected={(name) => setConnectedDeviceName(name)}
                onBleDisconnected={() => {
                  setConnectedDeviceName(null);
                  setLiveHeartRate(null);
                }}
                onLiveHeartRateUpdate={(bpm) => setLiveHeartRate(bpm)}
              />
            )}

            {activeTab === 'plans' &&
              (isPremiumGated ? (
                renderSubscriptionGate('Meal Planning & Daily Workouts')
              ) : (
                <div className="space-y-6">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#DCE4F2] w-fit">
                    <button
                      type="button"
                      onClick={() => setPlansSubTab('meals')}
                      className={`min-h-[42px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                        plansSubTab === 'meals'
                          ? 'bg-[#0B1F3A] text-white'
                          : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
                      }`}
                    >
                      <Utensils className="w-4 h-4" />
                      Meal Plan Menu
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlansSubTab('train')}
                      className={`min-h-[42px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                        plansSubTab === 'train'
                          ? 'bg-[#0B1F3A] text-white'
                          : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
                      }`}
                    >
                      <Dumbbell className="w-4 h-4" />
                      Training &amp; Health Coaching
                    </button>
                  </div>

                  {plansSubTab === 'meals' ? (
                    <MealsView
                      isSignedIn={Boolean(user && isEmailVerified)}
                      onSignIn={openSignInPrompt}
                      selectedDateId={selectedDateId}
                      dailyCalorieGoal={profile?.dailyCalorieGoal ?? 1750}
                      todayMeals={todayMeals}
                      onLogMeal={addMealLog}
                      onCheckInMealChallenge={handleCheckInMealChallenge}
                    />
                  ) : (
                    <TrainView
                      isSignedIn={Boolean(user && isEmailVerified)}
                      onSignIn={openSignInPrompt}
                      selectedDateId={selectedDateId}
                      dailyLog={currentDailyLog}
                      liveHeartRate={liveHeartRate}
                      onCompleteWorkout={handleCompleteWorkout}
                    />
                  )}
                </div>
              ))}

            {activeTab === 'vault' && (
              <VaultView
                isSignedIn={Boolean(user && isEmailVerified)}
                onSignIn={openSignInPrompt}
                selectedDateId={selectedDateId}
                currentWeightKg={currentDailyLog.weightKg}
                progressPhotos={progressPhotos}
                mealLogs={mealLogs}
                onAddProgressPhoto={addProgressPhoto}
                onDeleteProgressPhoto={deleteProgressPhoto}
                onDeleteMealLog={deleteMealLog}
              />
            )}

            {activeTab === 'community' &&
              (!siteSettings.communityOpen && !isAdmin ? (
                <div className="cw-card rounded-3xl p-8 text-center max-w-lg mx-auto space-y-2">
                  <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
                    Community Challenge Board Paused
                  </h2>
                  <p className="text-sm text-[#4A5F7D]">
                    Coach Wendy is updating the next challenge cycle. Check back shortly.
                  </p>
                </div>
              ) : isPremiumGated ? (
                renderSubscriptionGate('Community & Challenge Board')
              ) : (
                <CommunityView
                  isSignedIn={Boolean(user && isEmailVerified)}
                  currentUid={user?.uid ?? null}
                  onSignIn={openSignInPrompt}
                  challenges={challenges}
                  activeChallengeId={activeChallengeId}
                  onSelectChallenge={setActiveChallengeId}
                  participants={participants}
                  cheers={cheers}
                  onJoinChallenge={joinChallenge}
                  onCheckInChallenge={checkInChallenge}
                  onCheerParticipant={cheerParticipant}
                  onPostCheer={postCheerMessage}
                  onCreateChallenge={createCustomChallenge}
                />
              ))}

            {activeTab === 'admin' && (
              <AdminView
                isAdmin={isAdmin}
                isSignedIn={Boolean(user)}
                isEmailVerified={isEmailVerified}
                currentUserEmail={user?.email ?? null}
                signingIn={signingIn}
                authError={authError}
                onGoogleSignIn={handleGoogleSignIn}
                onGoogleFallbackSignIn={handleGoogleFallbackSignIn}
                onEmailSignIn={handleEmailSignIn}
                onEmailSignUp={handleEmailSignUp}
                onSendPasswordReset={handleSendPasswordReset}
                onResendVerification={resendVerificationEmail}
                onRefreshVerification={refreshVerificationStatus}
                onClearAuthError={() => setAuthError(null)}
                onSignOut={async () => {
                  await signOutUser();
                }}
                siteSettings={siteSettings}
                adminUsers={adminUsers}
                adminSubscriptions={adminSubscriptions}
                adminConsultations={adminConsultations}
                adminChallenges={adminChallenges}
                onUpdateSiteSettings={adminUpdateSiteSettings}
                onActivateUserSubscription={adminActivateUserSubscription}
                onUpdateUserControl={adminUpdateUserControl}
                onUpdateSubscriptionStatus={adminUpdateSubscriptionStatus}
                onUpdateConsultation={adminUpdateConsultation}
                onToggleChallengeActive={adminToggleChallengeActive}
                onDeleteChallenge={adminDeleteChallenge}
              />
            )}
          </>
        )}
      </main>

      {/* Account Sign-In, Email Registration & Profile Modal */}
      <AccountModal
        isOpen={showAccountModal}
        onClose={() => setShowAccountModal(false)}
        user={user}
        isEmailVerified={isEmailVerified}
        isAdmin={isAdmin}
        profile={profile}
        siteSettings={siteSettings}
        signingIn={signingIn}
        authError={authError}
        hasPendingSync={hasPendingSync}
        lastSyncedAt={lastSyncedAt}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleFallbackSignIn={handleGoogleFallbackSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onSendPasswordReset={handleSendPasswordReset}
        onResendVerification={resendVerificationEmail}
        onRefreshVerification={refreshVerificationStatus}
        onOpenMembership={() => setShowMembershipModal(true)}
        onSignOut={async () => {
          await signOutUser();
        }}
        onSaveProfile={updateProfileSettings}
      />

      {/* Monthly Subscription (₦20,000/mo) Modal */}
      <MembershipModal
        isOpen={showMembershipModal}
        onClose={() => setShowMembershipModal(false)}
        isSignedIn={Boolean(user)}
        isEmailVerified={isEmailVerified}
        siteSettings={siteSettings}
        profile={profile}
        mySubscriptions={mySubscriptions}
        onOpenAuth={openSignInPrompt}
        onRequestSubscription={requestMonthlySubscription}
      />

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (60px height) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DCE4F2] pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px]">
          {MOBILE_BOTTOM_TABS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#1D4ED8]' : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CoachWendyShell />
    </ErrorBoundary>
  );
}
