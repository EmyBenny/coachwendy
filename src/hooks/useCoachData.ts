import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  auth,
  buildFirestoreErrorInfo,
  db,
  handleFirestoreError,
  OperationType,
  refreshCurrentUser,
} from '../lib/firebase';
import { OFFICIAL_CHALLENGES } from '../data/coachingPlans';
import {
  AccountStatus,
  AdminUserDirectoryItem,
  AuthProviderType,
  BLUEPRINT_LIMITS,
  Challenge,
  ChallengeCheer,
  ChallengeParticipant,
  ConsultationRequest,
  ConsultationStatus,
  DailyLog,
  GoalTrack,
  MealLog,
  MealSlot,
  PaymentMethodType,
  PhotoAngle,
  ProgressPhoto,
  SiteSettings,
  SubscriptionRecord,
  SubscriptionRecordStatus,
  SubscriptionStatus,
  UserPrivateInfo,
  UserProfile,
} from '../types/coach';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'config',
  monthlyPriceNgn: 20000,
  planTitle: 'Coach Wendy All-Access Monthly',
  heroHeadline: 'Clinical clarity for weight loss, strength, and everyday health.',
  announcementText:
    'Monthly All-Access Plan (₦20,000/mo) covers 1-on-1 Consultation, Meal Planning, Daily Workouts & Open Community Challenges.',
  showAnnouncement: true,
  consultationBookingOpen: true,
  communityOpen: true,
  requireSubscriptionForPremium: false,
};

export function getTodayDateId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysDateId(baseDateId: string, days: number): string {
  const [y, m, d] = baseDateId.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getLast7Days(): { dateId: string; dayShort: string; dayNum: string }[] {
  const days: { dateId: string; dayShort: string; dayNum: string }[] = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date();
    dt.setDate(dt.getDate() - i);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    days.push({
      dateId: `${y}-${m}-${d}`,
      dayShort: dt.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 1),
      dayNum: String(dt.getDate()),
    });
  }
  return days;
}

export function createEmptyDailyLog(uid: string, dateId: string): DailyLog {
  return {
    uid,
    dateId,
    weightKg: 68.0,
    steps: 0,
    activeMinutes: 0,
    caloriesBurned: 0,
    waterMl: 0,
    sleepHours: 7.5,
    avgHeartRate: 0,
    wearableSource: 'Manual',
    completedWorkouts: [],
    focusNote: '',
  };
}

function getTimestampMillis(ts: unknown): number {
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function detectAuthProvider(user: User): AuthProviderType {
  const usesPassword = user.providerData?.some((p) => p.providerId === 'password');
  const usesGoogle = user.providerData?.some((p) => p.providerId === 'google.com');
  if (usesGoogle) return 'google';
  if (usesPassword) return 'password';
  return 'google';
}

export function useCoachData(selectedDateId: string) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [dailyLogsByDate, setDailyLogsByDate] = useState<Record<string, DailyLog>>({});
  const [mealLogs, setMealLogs] = useState<MealLog[]>([]);
  const [progressPhotos, setProgressPhotos] = useState<ProgressPhoto[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [activeChallengeId, setActiveChallengeId] = useState<string>(OFFICIAL_CHALLENGES[0].id);
  const [participants, setParticipants] = useState<ChallengeParticipant[]>([]);
  const [cheers, setCheers] = useState<ChallengeCheer[]>([]);
  const [mySubscriptions, setMySubscriptions] = useState<SubscriptionRecord[]>([]);
  const [myConsultations, setMyConsultations] = useState<ConsultationRequest[]>([]);

  // Admin Portal state
  const [adminUsers, setAdminUsers] = useState<AdminUserDirectoryItem[]>([]);
  const [adminSubscriptions, setAdminSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [adminConsultations, setAdminConsultations] = useState<ConsultationRequest[]>([]);
  const [adminChallenges, setAdminChallenges] = useState<Challenge[]>([]);

  const [hasPendingSync, setHasPendingSync] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const activeChallengeIdRef = useRef(activeChallengeId);
  activeChallengeIdRef.current = activeChallengeId;
  const recordedLoginSessionRef = useRef<string | null>(null);

  const isEmailVerified = Boolean(user?.emailVerified);
  const isAdmin = Boolean(
    user &&
      isEmailVerified &&
      (user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL || hasAdminDoc)
  );

  const recordSyncState = useCallback((pendingWrites: boolean) => {
    setHasPendingSync(pendingWrites);
    if (!pendingWrites) {
      setLastSyncedAt(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
    }
  }, []);

  const reportListenerError = useCallback(
    (err: unknown, op: OperationType, path: string) => {
      const info = buildFirestoreErrorInfo(err, op, path);
      console.error('Firestore Realtime Listener Error:', JSON.stringify(info));
      setSyncError(info.error);
    },
    []
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      setSyncError(null);
      if (!currentUser) {
        recordedLoginSessionRef.current = null;
        setHasAdminDoc(false);
        setProfile(null);
        setDailyLogsByDate({});
        setMealLogs([]);
        setProgressPhotos([]);
        setChallenges([]);
        setParticipants([]);
        setCheers([]);
        setMySubscriptions([]);
        setMyConsultations([]);
        setAdminUsers([]);
        setAdminSubscriptions([]);
        setAdminConsultations([]);
        setAdminChallenges([]);
        setHasPendingSync(false);
        setLastSyncedAt(null);
      }
    });
    return () => unsub();
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    const refreshed = await refreshCurrentUser();
    if (refreshed) {
      // Clone-free state refresh so React re-evaluates emailVerified immediately
      setUser(auth.currentUser ? ({ ...auth.currentUser } as User) : null);
      if (auth.currentUser) {
        setUser(auth.currentUser);
      }
    }
    return Boolean(auth.currentUser?.emailVerified);
  }, []);

  // Public site settings listener (available to visitors & signed-in clients)
  useEffect(() => {
    const unsubSettings = onSnapshot(
      doc(db, 'siteSettings', 'config'),
      (snap) => {
        if (snap.exists()) {
          setSiteSettings({
            ...DEFAULT_SITE_SETTINGS,
            ...(snap.data() as Partial<SiteSettings>),
          });
        } else {
          setSiteSettings(DEFAULT_SITE_SETTINGS);
        }
      },
      (err) => {
        console.warn('Site settings listener notice:', err.message);
      }
    );
    return () => unsubSettings();
  }, []);

  // Check /admins/{uid} marker when verified
  useEffect(() => {
    if (!authReady || !user || !isEmailVerified) {
      setHasAdminDoc(false);
      return;
    }
    let active = true;
    getDoc(doc(db, 'admins', user.uid))
      .then((snap) => {
        if (active) setHasAdminDoc(snap.exists());
      })
      .catch(() => {
        if (active) setHasAdminDoc(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, isEmailVerified, user]);

  // Bootstrap user profile, lastLoginAt tracking, siteSettings seed (if admin), and official challenges
  useEffect(() => {
    if (!authReady || !user || !isEmailVerified) return;

    const uid = user.uid;
    const provider = detectAuthProvider(user);

    const ensureUserDocs = async () => {
      const userRef = doc(db, 'users', uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const safeName =
            (user.displayName || user.email?.split('@')[0] || 'Wendy Client')
              .trim()
              .slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Wendy Client';
          await setDoc(userRef, {
            uid,
            displayName: safeName,
            goalTrack: 'weight-loss',
            targetWeightKg: 64.0,
            dailyCalorieGoal: 1750,
            dailyStepsGoal: 10000,
            dailyWaterMlGoal: 2250,
            wearableDeviceName: '',
            notificationsEnabled: false,
            reminderMorningTime: '07:30',
            reminderEveningTime: '19:30',
            subscriptionPlan: 'free',
            subscriptionStatus: 'inactive',
            subscriptionAmountNgn: 20000,
            subscriptionExpiresAt: '',
            accountStatus: 'active',
            authProvider: provider,
            lastLoginAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          await setDoc(doc(db, 'users', uid, 'private', 'info'), {
            uid,
            email: (user.email || '').slice(0, 120),
            startingWeightKg: 68.0,
            updatedAt: serverTimestamp(),
          });
          recordedLoginSessionRef.current = uid;
        } else {
          const data = snap.data() as Partial<UserProfile>;
          if (!('subscriptionPlan' in data)) {
            // One-time safe migration for pre-existing user records
            await updateDoc(userRef, {
              subscriptionPlan: 'free',
              subscriptionStatus: 'inactive',
              subscriptionAmountNgn: 20000,
              subscriptionExpiresAt: '',
              accountStatus: 'active',
              authProvider: provider,
              lastLoginAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            recordedLoginSessionRef.current = uid;
          } else if (recordedLoginSessionRef.current !== uid) {
            await updateDoc(userRef, {
              authProvider: provider,
              lastLoginAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            recordedLoginSessionRef.current = uid;
          }

          // Ensure private email doc exists & matches latest verified email
          const privRef = doc(db, 'users', uid, 'private', 'info');
          const privSnap = await getDoc(privRef);
          if (!privSnap.exists()) {
            await setDoc(privRef, {
              uid,
              email: (user.email || '').slice(0, 120),
              startingWeightKg: 68.0,
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (err) {
        reportListenerError(err, OperationType.WRITE, `users/${uid}`);
      }
    };

    const seedAdminConfig = async () => {
      if (user.email?.toLowerCase() !== ADMIN_BOOTSTRAP_EMAIL) return;
      try {
        const cfgRef = doc(db, 'siteSettings', 'config');
        const cfgSnap = await getDoc(cfgRef);
        if (!cfgSnap.exists()) {
          await setDoc(cfgRef, {
            ...DEFAULT_SITE_SETTINGS,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        reportListenerError(err, OperationType.WRITE, 'siteSettings/config');
      }
    };

    const seedOfficialChallenges = async () => {
      for (const tpl of OFFICIAL_CHALLENGES) {
        const cRef = doc(db, 'challenges', tpl.id);
        try {
          const snap = await getDoc(cRef);
          if (!snap.exists()) {
            await setDoc(cRef, {
              id: tpl.id,
              title: tpl.title.slice(0, BLUEPRINT_LIMITS.CHALLENGE_TITLE_MAX),
              description: tpl.description.slice(0, BLUEPRINT_LIMITS.CHALLENGE_DESC_MAX),
              category: tpl.category,
              goalTarget: tpl.goalTarget,
              unit: tpl.unit,
              durationDays: tpl.durationDays,
              isActive: true,
              createdByUid: uid,
              createdAt: serverTimestamp(),
            });
          }
        } catch (err) {
          reportListenerError(err, OperationType.CREATE, `challenges/${tpl.id}`);
        }
      }
    };

    void ensureUserDocs();
    void seedAdminConfig();
    void seedOfficialChallenges();
  }, [authReady, isEmailVerified, reportListenerError, user]);

  // Real-time listeners for user data and challenges (verified users only)
  useEffect(() => {
    if (!authReady || !user || !isEmailVerified) return;
    const uid = user.uid;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      { includeMetadataChanges: true },
      (snap) => {
        recordSyncState(snap.metadata.hasPendingWrites);
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (err) => reportListenerError(err, OperationType.GET, `users/${uid}`)
    );

    const dailyQuery = query(
      collection(db, 'users', uid, 'dailyLogs'),
      where('uid', '==', uid)
    );
    const unsubDaily = onSnapshot(
      dailyQuery,
      { includeMetadataChanges: true },
      (snap) => {
        recordSyncState(snap.metadata.hasPendingWrites);
        const map: Record<string, DailyLog> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as DailyLog;
          map[data.dateId] = data;
        });
        setDailyLogsByDate(map);
      },
      (err) => reportListenerError(err, OperationType.LIST, `users/${uid}/dailyLogs`)
    );

    const mealQuery = query(
      collection(db, 'users', uid, 'mealLogs'),
      where('uid', '==', uid)
    );
    const unsubMeals = onSnapshot(
      mealQuery,
      { includeMetadataChanges: true },
      (snap) => {
        recordSyncState(snap.metadata.hasPendingWrites);
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MealLog, 'id'>),
        }));
        rows.sort((a, b) => {
          if (b.dateId !== a.dateId) return b.dateId > a.dateId ? 1 : -1;
          return getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
        });
        setMealLogs(rows);
      },
      (err) => reportListenerError(err, OperationType.LIST, `users/${uid}/mealLogs`)
    );

    const photoQuery = query(
      collection(db, 'users', uid, 'progressPhotos'),
      where('uid', '==', uid)
    );
    const unsubPhotos = onSnapshot(
      photoQuery,
      { includeMetadataChanges: true },
      (snap) => {
        recordSyncState(snap.metadata.hasPendingWrites);
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ProgressPhoto, 'id'>),
        }));
        rows.sort((a, b) => {
          if (b.dateId !== a.dateId) return b.dateId > a.dateId ? 1 : -1;
          return getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
        });
        setProgressPhotos(rows);
      },
      (err) => reportListenerError(err, OperationType.LIST, `users/${uid}/progressPhotos`)
    );

    const challengeQuery = query(
      collection(db, 'challenges'),
      where('isActive', '==', true)
    );
    const unsubChallenges = onSnapshot(
      challengeQuery,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as Challenge);
        setChallenges(rows);
        if (rows.length > 0 && !rows.some((c) => c.id === activeChallengeIdRef.current)) {
          setActiveChallengeId(rows[0].id);
        }
      },
      (err) => reportListenerError(err, OperationType.LIST, 'challenges')
    );

    const mySubQuery = query(collection(db, 'subscriptions'), where('uid', '==', uid));
    const unsubMySubs = onSnapshot(
      mySubQuery,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as SubscriptionRecord);
        rows.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setMySubscriptions(rows);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'subscriptions')
    );

    const myConsultQuery = query(collection(db, 'consultations'), where('uid', '==', uid));
    const unsubMyConsults = onSnapshot(
      myConsultQuery,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as ConsultationRequest);
        rows.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setMyConsultations(rows);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'consultations')
    );

    return () => {
      unsubProfile();
      unsubDaily();
      unsubMeals();
      unsubPhotos();
      unsubChallenges();
      unsubMySubs();
      unsubMyConsults();
    };
  }, [authReady, isEmailVerified, recordSyncState, reportListenerError, user]);

  // Admin-only real-time listeners (all registered users + emails, all subscriptions, consultations, challenges)
  useEffect(() => {
    if (!authReady || !user || !isAdmin) return;

    const unsubAllUsers = onSnapshot(
      collection(db, 'users'),
      async (snap) => {
        const profiles = snap.docs.map((d) => d.data() as UserProfile);
        profiles.sort((a, b) => getTimestampMillis(b.lastLoginAt) - getTimestampMillis(a.lastLoginAt));

        const items = await Promise.all(
          profiles.map(async (p) => {
            try {
              const privSnap = await getDoc(doc(db, 'users', p.uid, 'private', 'info'));
              if (privSnap.exists()) {
                const priv = privSnap.data() as UserPrivateInfo;
                return {
                  profile: p,
                  email: priv.email || '',
                  startingWeightKg: priv.startingWeightKg,
                };
              }
            } catch {
              // Ignore single private doc read errors
            }
            return { profile: p, email: '' };
          })
        );
        setAdminUsers(items);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'users')
    );

    const unsubAllSubs = onSnapshot(
      collection(db, 'subscriptions'),
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as SubscriptionRecord);
        rows.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setAdminSubscriptions(rows);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'subscriptions')
    );

    const unsubAllConsults = onSnapshot(
      collection(db, 'consultations'),
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as ConsultationRequest);
        rows.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setAdminConsultations(rows);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'consultations')
    );

    const unsubAllChallenges = onSnapshot(
      collection(db, 'challenges'),
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as Challenge);
        rows.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setAdminChallenges(rows);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'challenges')
    );

    return () => {
      unsubAllUsers();
      unsubAllSubs();
      unsubAllConsults();
      unsubAllChallenges();
    };
  }, [authReady, isAdmin, reportListenerError, user]);

  // Real-time listeners for active challenge leaderboard & cheers
  useEffect(() => {
    if (!authReady || !user || !isEmailVerified || !activeChallengeId) return;

    const pQuery = query(
      collection(db, 'challenges', activeChallengeId, 'participants'),
      where('challengeId', '==', activeChallengeId)
    );
    const unsubParticipants = onSnapshot(
      pQuery,
      { includeMetadataChanges: true },
      (snap) => {
        recordSyncState(snap.metadata.hasPendingWrites);
        const rows = snap.docs.map((d) => d.data() as ChallengeParticipant);
        rows.sort((a, b) => {
          if (b.points !== a.points) return b.points - a.points;
          return b.streakDays - a.streakDays;
        });
        setParticipants(rows);
      },
      (err) =>
        reportListenerError(
          err,
          OperationType.LIST,
          `challenges/${activeChallengeId}/participants`
        )
    );

    const cQuery = query(
      collection(db, 'challenges', activeChallengeId, 'cheers'),
      where('challengeId', '==', activeChallengeId)
    );
    const unsubCheers = onSnapshot(
      cQuery,
      { includeMetadataChanges: true },
      (snap) => {
        recordSyncState(snap.metadata.hasPendingWrites);
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChallengeCheer, 'id'>),
        }));
        rows.sort((a, b) => getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt));
        setCheers(rows.slice(0, 30));
      },
      (err) =>
        reportListenerError(
          err,
          OperationType.LIST,
          `challenges/${activeChallengeId}/cheers`
        )
    );

    return () => {
      unsubParticipants();
      unsubCheers();
    };
  }, [activeChallengeId, authReady, isEmailVerified, recordSyncState, reportListenerError, user]);

  const currentDailyLog: DailyLog = user
    ? dailyLogsByDate[selectedDateId] ?? createEmptyDailyLog(user.uid, selectedDateId)
    : createEmptyDailyLog('guest', selectedDateId);

  const hasActiveMembership = Boolean(
    isAdmin ||
      (profile?.subscriptionStatus === 'active' &&
        (!profile.subscriptionExpiresAt || profile.subscriptionExpiresAt >= getTodayDateId()))
  );

  const saveDailyLog = useCallback(
    async (dateId: string, patch: Partial<Omit<DailyLog, 'uid' | 'dateId' | 'updatedAt'>>) => {
      if (!user || !isEmailVerified) return;
      const uid = user.uid;
      const existing = dailyLogsByDate[dateId];
      const base = existing ?? createEmptyDailyLog(uid, dateId);

      const payload = {
        uid,
        dateId,
        weightKg: Math.min(300, Math.max(30, Number(patch.weightKg ?? base.weightKg))),
        steps: Math.min(100000, Math.max(0, Math.round(Number(patch.steps ?? base.steps)))),
        activeMinutes: Math.min(1440, Math.max(0, Math.round(Number(patch.activeMinutes ?? base.activeMinutes)))),
        caloriesBurned: Math.min(10000, Math.max(0, Math.round(Number(patch.caloriesBurned ?? base.caloriesBurned)))),
        waterMl: Math.min(15000, Math.max(0, Math.round(Number(patch.waterMl ?? base.waterMl)))),
        sleepHours: Math.min(24, Math.max(0, Number(patch.sleepHours ?? base.sleepHours))),
        avgHeartRate: Math.min(240, Math.max(0, Math.round(Number(patch.avgHeartRate ?? base.avgHeartRate)))),
        wearableSource: String(patch.wearableSource ?? base.wearableSource).slice(0, 60),
        completedWorkouts: (patch.completedWorkouts ?? base.completedWorkouts)
          .slice(0, 10)
          .map((w) => String(w).slice(0, 100)),
        focusNote: String(patch.focusNote ?? base.focusNote).slice(0, BLUEPRINT_LIMITS.FOCUS_NOTE_MAX),
        updatedAt: serverTimestamp(),
      };

      const path = `users/${uid}/dailyLogs/${dateId}`;
      try {
        if (existing) {
          const { uid: _u, dateId: _d, ...updatable } = payload;
          await updateDoc(doc(db, 'users', uid, 'dailyLogs', dateId), updatable);
        } else {
          await setDoc(doc(db, 'users', uid, 'dailyLogs', dateId), payload);
        }
      } catch (err) {
        handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [dailyLogsByDate, isEmailVerified, user]
  );

  const updateProfileSettings = useCallback(
    async (
      patch: Partial<{
        displayName: string;
        goalTrack: GoalTrack;
        targetWeightKg: number;
        dailyCalorieGoal: number;
        dailyStepsGoal: number;
        dailyWaterMlGoal: number;
        wearableDeviceName: string;
        notificationsEnabled: boolean;
        reminderMorningTime: string;
        reminderEveningTime: string;
      }>
    ) => {
      if (!user || !isEmailVerified) return;
      const uid = user.uid;
      const userRef = doc(db, 'users', uid);

      if (!profile) {
        const safeName =
          (patch.displayName || user.displayName || user.email?.split('@')[0] || 'Wendy Client')
            .trim()
            .slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Wendy Client';
        try {
          await setDoc(userRef, {
            uid,
            displayName: safeName,
            goalTrack: patch.goalTrack ?? 'weight-loss',
            targetWeightKg: patch.targetWeightKg ?? 64.0,
            dailyCalorieGoal: patch.dailyCalorieGoal ?? 1750,
            dailyStepsGoal: patch.dailyStepsGoal ?? 10000,
            dailyWaterMlGoal: patch.dailyWaterMlGoal ?? 2250,
            wearableDeviceName: patch.wearableDeviceName ?? '',
            notificationsEnabled: patch.notificationsEnabled ?? false,
            reminderMorningTime: patch.reminderMorningTime ?? '07:30',
            reminderEveningTime: patch.reminderEveningTime ?? '19:30',
            subscriptionPlan: 'free',
            subscriptionStatus: 'inactive',
            subscriptionAmountNgn: 20000,
            subscriptionExpiresAt: '',
            accountStatus: 'active',
            authProvider: detectAuthProvider(user),
            lastLoginAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
        }
        return;
      }

      const safePatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (patch.displayName !== undefined) {
        safePatch.displayName =
          patch.displayName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
          profile.displayName;
      }
      if (patch.goalTrack !== undefined) safePatch.goalTrack = patch.goalTrack;
      if (patch.targetWeightKg !== undefined) {
        safePatch.targetWeightKg = Math.min(300, Math.max(30, Number(patch.targetWeightKg)));
      }
      if (patch.dailyCalorieGoal !== undefined) {
        safePatch.dailyCalorieGoal = Math.min(6000, Math.max(1000, Math.round(patch.dailyCalorieGoal)));
      }
      if (patch.dailyStepsGoal !== undefined) {
        safePatch.dailyStepsGoal = Math.min(50000, Math.max(1000, Math.round(patch.dailyStepsGoal)));
      }
      if (patch.dailyWaterMlGoal !== undefined) {
        safePatch.dailyWaterMlGoal = Math.min(8000, Math.max(500, Math.round(patch.dailyWaterMlGoal)));
      }
      if (patch.wearableDeviceName !== undefined) {
        safePatch.wearableDeviceName = patch.wearableDeviceName.slice(0, BLUEPRINT_LIMITS.WEARABLE_NAME_MAX);
      }
      if (patch.notificationsEnabled !== undefined) {
        safePatch.notificationsEnabled = Boolean(patch.notificationsEnabled);
      }
      if (patch.reminderMorningTime !== undefined && BLUEPRINT_LIMITS.TIME_REGEX.test(patch.reminderMorningTime)) {
        safePatch.reminderMorningTime = patch.reminderMorningTime;
      }
      if (patch.reminderEveningTime !== undefined && BLUEPRINT_LIMITS.TIME_REGEX.test(patch.reminderEveningTime)) {
        safePatch.reminderEveningTime = patch.reminderEveningTime;
      }

      try {
        await updateDoc(userRef, safePatch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [isEmailVerified, profile, user]
  );

  const requestMonthlySubscription = useCallback(
    async (paymentMethod: PaymentMethodType, paymentReference: string) => {
      if (!user || !isEmailVerified) return;
      const uid = user.uid;
      const id = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const today = getTodayDateId();
      const endDate = addDaysDateId(today, 30);
      const displayName =
        (profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Wendy Client')
          .trim()
          .slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Wendy Client';

      const payload: SubscriptionRecord = {
        id,
        uid,
        displayName,
        planName: siteSettings.planTitle.slice(0, BLUEPRINT_LIMITS.PLAN_NAME_MAX),
        amountNgn: siteSettings.monthlyPriceNgn || 20000,
        paymentMethod,
        paymentReference: paymentReference.trim().slice(0, BLUEPRINT_LIMITS.PAYMENT_REF_MAX),
        status: 'pending',
        periodStartDate: today,
        periodEndDate: endDate,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'subscriptions', id), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `subscriptions/${id}`);
      }
    },
    [isEmailVerified, profile?.displayName, siteSettings.monthlyPriceNgn, siteSettings.planTitle, user]
  );

  const submitConsultationRequest = useCallback(
    async (input: {
      fullName: string;
      email: string;
      goalTrack: GoalTrack;
      preferredDate: string;
      notes: string;
    }) => {
      if (!user || !isEmailVerified) return;
      const uid = user.uid;
      const id = `con-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const safeDate = BLUEPRINT_LIMITS.DATE_REGEX.test(input.preferredDate)
        ? input.preferredDate
        : getTodayDateId();

      const payload: ConsultationRequest = {
        id,
        uid,
        fullName: input.fullName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Client',
        email: (input.email.trim() || user.email || 'client@coachwendy.app').slice(0, 120),
        goalTrack: input.goalTrack,
        preferredDate: safeDate,
        notes: input.notes.trim().slice(0, BLUEPRINT_LIMITS.CONSULTATION_NOTES_MAX),
        status: 'new',
        coachNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'consultations', id), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `consultations/${id}`);
      }
    },
    [isEmailVerified, user]
  );

  // Admin Portal operations
  const adminUpdateSiteSettings = useCallback(
    async (patch: Partial<Omit<SiteSettings, 'id' | 'updatedAt'>>) => {
      if (!isAdmin) return;
      const next: SiteSettings = {
        ...siteSettings,
        ...patch,
        id: 'config',
        monthlyPriceNgn: Math.min(1000000, Math.max(0, Math.round(Number(patch.monthlyPriceNgn ?? siteSettings.monthlyPriceNgn)))),
        planTitle: String(patch.planTitle ?? siteSettings.planTitle)
          .trim()
          .slice(0, BLUEPRINT_LIMITS.PLAN_NAME_MAX) || DEFAULT_SITE_SETTINGS.planTitle,
        heroHeadline: String(patch.heroHeadline ?? siteSettings.heroHeadline)
          .trim()
          .slice(0, BLUEPRINT_LIMITS.HERO_HEADLINE_MAX) || DEFAULT_SITE_SETTINGS.heroHeadline,
        announcementText: String(patch.announcementText ?? siteSettings.announcementText)
          .trim()
          .slice(0, BLUEPRINT_LIMITS.ANNOUNCEMENT_MAX),
      };
      try {
        await setDoc(doc(db, 'siteSettings', 'config'), {
          ...next,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'siteSettings/config');
      }
    },
    [isAdmin, siteSettings]
  );

  const adminActivateUserSubscription = useCallback(
    async (
      targetUid: string,
      targetDisplayName: string,
      existingSubId?: string,
      durationDays = 30
    ) => {
      if (!isAdmin) return;
      const today = getTodayDateId();
      const expiresAt = addDaysDateId(today, durationDays);
      const batch = writeBatch(db);

      batch.update(doc(db, 'users', targetUid), {
        subscriptionPlan: 'monthly-20000',
        subscriptionStatus: 'active',
        subscriptionAmountNgn: siteSettings.monthlyPriceNgn || 20000,
        subscriptionExpiresAt: expiresAt,
        updatedAt: serverTimestamp(),
      });

      if (existingSubId) {
        batch.update(doc(db, 'subscriptions', existingSubId), {
          status: 'active',
          periodStartDate: today,
          periodEndDate: expiresAt,
          updatedAt: serverTimestamp(),
        });
      } else {
        const subId = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        batch.set(doc(db, 'subscriptions', subId), {
          id: subId,
          uid: targetUid,
          displayName: targetDisplayName.slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Client',
          planName: siteSettings.planTitle.slice(0, BLUEPRINT_LIMITS.PLAN_NAME_MAX),
          amountNgn: siteSettings.monthlyPriceNgn || 20000,
          paymentMethod: 'coach-grant',
          paymentReference: 'Admin Activated',
          status: 'active',
          periodStartDate: today,
          periodEndDate: expiresAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${targetUid}`);
      }
    },
    [isAdmin, siteSettings.monthlyPriceNgn, siteSettings.planTitle]
  );

  const adminUpdateUserControl = useCallback(
    async (
      targetUid: string,
      patch: Partial<{
        accountStatus: AccountStatus;
        subscriptionStatus: SubscriptionStatus;
        goalTrack: GoalTrack;
        dailyCalorieGoal: number;
        dailyStepsGoal: number;
      }>
    ) => {
      if (!isAdmin) return;
      const updatePayload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (patch.accountStatus !== undefined) updatePayload.accountStatus = patch.accountStatus;
      if (patch.subscriptionStatus !== undefined) {
        updatePayload.subscriptionStatus = patch.subscriptionStatus;
        if (patch.subscriptionStatus === 'inactive' || patch.subscriptionStatus === 'expired') {
          updatePayload.subscriptionPlan = 'free';
        }
      }
      if (patch.goalTrack !== undefined) updatePayload.goalTrack = patch.goalTrack;
      if (patch.dailyCalorieGoal !== undefined) {
        updatePayload.dailyCalorieGoal = Math.min(6000, Math.max(1000, Math.round(patch.dailyCalorieGoal)));
      }
      if (patch.dailyStepsGoal !== undefined) {
        updatePayload.dailyStepsGoal = Math.min(50000, Math.max(1000, Math.round(patch.dailyStepsGoal)));
      }

      try {
        await updateDoc(doc(db, 'users', targetUid), updatePayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
      }
    },
    [isAdmin]
  );

  const adminUpdateSubscriptionStatus = useCallback(
    async (subId: string, targetUid: string, status: SubscriptionRecordStatus) => {
      if (!isAdmin) return;
      const today = getTodayDateId();
      const expiresAt = addDaysDateId(today, 30);
      const batch = writeBatch(db);

      const subPatch: Record<string, unknown> = {
        status,
        updatedAt: serverTimestamp(),
      };
      if (status === 'active') {
        subPatch.periodStartDate = today;
        subPatch.periodEndDate = expiresAt;
      }
      batch.update(doc(db, 'subscriptions', subId), subPatch);

      const userStatus: SubscriptionStatus =
        status === 'active'
          ? 'active'
          : status === 'pending'
          ? 'pending'
          : status === 'expired'
          ? 'expired'
          : 'inactive';

      batch.update(doc(db, 'users', targetUid), {
        subscriptionPlan: status === 'active' ? 'monthly-20000' : 'free',
        subscriptionStatus: userStatus,
        ...(status === 'active' ? { subscriptionExpiresAt: expiresAt } : { subscriptionExpiresAt: '' }),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${subId}`);
      }
    },
    [isAdmin]
  );

  const adminUpdateConsultation = useCallback(
    async (consultationId: string, status: ConsultationStatus, coachNotes: string) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'consultations', consultationId), {
          status,
          coachNotes: coachNotes.trim().slice(0, BLUEPRINT_LIMITS.CONSULTATION_NOTES_MAX),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `consultations/${consultationId}`);
      }
    },
    [isAdmin]
  );

  const adminToggleChallengeActive = useCallback(
    async (challengeId: string, isActive: boolean) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'challenges', challengeId), { isActive });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `challenges/${challengeId}`);
      }
    },
    [isAdmin]
  );

  const adminDeleteChallenge = useCallback(
    async (challengeId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'challenges', challengeId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `challenges/${challengeId}`);
      }
    },
    [isAdmin]
  );

  const addMealLog = useCallback(
    async (input: {
      dateId: string;
      mealSlot: MealSlot;
      title: string;
      calories: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
      notes: string;
      photoDataUrl?: string;
    }) => {
      if (!user || !isEmailVerified) return;
      const uid = user.uid;
      const path = `users/${uid}/mealLogs`;
      try {
        await addDoc(collection(db, 'users', uid, 'mealLogs'), {
          uid,
          dateId: input.dateId,
          mealSlot: input.mealSlot,
          title: input.title.trim().slice(0, BLUEPRINT_LIMITS.MEAL_TITLE_MAX) || 'Logged Meal',
          calories: Math.min(5000, Math.max(0, Math.round(input.calories))),
          proteinG: Math.min(400, Math.max(0, Math.round(input.proteinG))),
          carbsG: Math.min(600, Math.max(0, Math.round(input.carbsG))),
          fatG: Math.min(300, Math.max(0, Math.round(input.fatG))),
          notes: input.notes.trim().slice(0, BLUEPRINT_LIMITS.MEAL_NOTES_MAX),
          photoDataUrl: (input.photoDataUrl || '').slice(0, BLUEPRINT_LIMITS.MEAL_PHOTO_MAX_CHARS),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [isEmailVerified, user]
  );

  const deleteMealLog = useCallback(
    async (logId: string) => {
      if (!user || !isEmailVerified) return;
      const path = `users/${user.uid}/mealLogs/${logId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'mealLogs', logId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [isEmailVerified, user]
  );

  const addProgressPhoto = useCallback(
    async (input: {
      dateId: string;
      angle: PhotoAngle;
      weightKg: number;
      caption: string;
      imageDataUrl: string;
    }) => {
      if (!user || !isEmailVerified) return;
      const uid = user.uid;
      const path = `users/${uid}/progressPhotos`;
      try {
        await addDoc(collection(db, 'users', uid, 'progressPhotos'), {
          uid,
          dateId: input.dateId,
          angle: input.angle,
          weightKg: Math.min(300, Math.max(30, Number(input.weightKg))),
          caption: input.caption.trim().slice(0, BLUEPRINT_LIMITS.PROGRESS_CAPTION_MAX),
          imageDataUrl: input.imageDataUrl.slice(0, BLUEPRINT_LIMITS.PROGRESS_PHOTO_MAX_CHARS),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [isEmailVerified, user]
  );

  const deleteProgressPhoto = useCallback(
    async (photoId: string) => {
      if (!user || !isEmailVerified) return;
      const path = `users/${user.uid}/progressPhotos/${photoId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'progressPhotos', photoId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [isEmailVerified, user]
  );

  const joinChallenge = useCallback(
    async (challengeId: string) => {
      if (!user || !isEmailVerified) return;
      const uid = user.uid;
      const path = `challenges/${challengeId}/participants/${uid}`;
      const displayName = (profile?.displayName || user.displayName || 'Client')
        .trim()
        .slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
      try {
        await setDoc(doc(db, 'challenges', challengeId, 'participants', uid), {
          uid,
          challengeId,
          displayName,
          points: 25,
          streakDays: 1,
          progressValue: 1,
          cheersReceived: 0,
          lastCheckInDate: getTodayDateId(),
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [isEmailVerified, profile?.displayName, user]
  );

  const checkInChallenge = useCallback(
    async (challengeId: string, progressDelta: number, pointsDelta: number) => {
      if (!user || !isEmailVerified) return;
      const uid = user.uid;
      const existing = participants.find((p) => p.uid === uid && p.challengeId === challengeId);
      if (!existing) {
        await joinChallenge(challengeId);
        return;
      }
      const today = getTodayDateId();
      const newStreak =
        existing.lastCheckInDate === today ? existing.streakDays : existing.streakDays + 1;
      const path = `challenges/${challengeId}/participants/${uid}`;
      try {
        await updateDoc(doc(db, 'challenges', challengeId, 'participants', uid), {
          points: Math.min(1000000, existing.points + pointsDelta),
          streakDays: Math.min(3650, newStreak),
          progressValue: Math.min(1000000, existing.progressValue + progressDelta),
          lastCheckInDate: today,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [isEmailVerified, joinChallenge, participants, user]
  );

  const cheerParticipant = useCallback(
    async (challengeId: string, targetUid: string) => {
      if (!user || !isEmailVerified || targetUid === user.uid) return;
      const path = `challenges/${challengeId}/participants/${targetUid}`;
      try {
        await updateDoc(doc(db, 'challenges', challengeId, 'participants', targetUid), {
          cheersReceived: increment(1),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [isEmailVerified, user]
  );

  const postCheerMessage = useCallback(
    async (challengeId: string, message: string) => {
      if (!user || !isEmailVerified) return;
      const trimmed = message.trim().slice(0, BLUEPRINT_LIMITS.CHEER_MSG_MAX);
      if (!trimmed) return;
      const authorName = (profile?.displayName || user.displayName || 'Client')
        .trim()
        .slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
      const path = `challenges/${challengeId}/cheers`;
      try {
        await addDoc(collection(db, 'challenges', challengeId, 'cheers'), {
          uid: user.uid,
          challengeId,
          authorName,
          message: trimmed,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [isEmailVerified, profile?.displayName, user]
  );

  const createCustomChallenge = useCallback(
    async (input: {
      title: string;
      description: string;
      category: GoalTrack;
      goalTarget: number;
      unit: string;
      durationDays: number;
    }) => {
      if (!user || !isEmailVerified) return;
      const id = `cw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const path = `challenges/${id}`;
      try {
        await setDoc(doc(db, 'challenges', id), {
          id,
          title: input.title.trim().slice(0, BLUEPRINT_LIMITS.CHALLENGE_TITLE_MAX) || 'Community Goal',
          description:
            input.description.trim().slice(0, BLUEPRINT_LIMITS.CHALLENGE_DESC_MAX) ||
            'Daily accountability goal.',
          category: input.category,
          goalTarget: Math.min(1000000, Math.max(1, Math.round(input.goalTarget))),
          unit: input.unit.trim().slice(0, 30) || 'days',
          durationDays: Math.min(365, Math.max(1, Math.round(input.durationDays))),
          isActive: true,
          createdByUid: user.uid,
          createdAt: serverTimestamp(),
        });
        setActiveChallengeId(id);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [isEmailVerified, user]
  );

  return {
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
    clearSyncError: () => setSyncError(null),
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
  };
}
