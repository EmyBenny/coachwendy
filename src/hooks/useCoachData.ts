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
} from 'firebase/firestore';
import {
  auth,
  buildFirestoreErrorInfo,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { OFFICIAL_CHALLENGES } from '../data/coachingPlans';
import {
  BLUEPRINT_LIMITS,
  Challenge,
  ChallengeCheer,
  ChallengeParticipant,
  DailyLog,
  GoalTrack,
  MealLog,
  MealSlot,
  PhotoAngle,
  ProgressPhoto,
  UserProfile,
} from '../types/coach';

export function getTodayDateId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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
  return Date.now();
}

export function useCoachData(selectedDateId: string) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [dailyLogsByDate, setDailyLogsByDate] = useState<Record<string, DailyLog>>({});
  const [mealLogs, setMealLogs] = useState<MealLog[]>([]);
  const [progressPhotos, setProgressPhotos] = useState<ProgressPhoto[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [activeChallengeId, setActiveChallengeId] = useState<string>(OFFICIAL_CHALLENGES[0].id);
  const [participants, setParticipants] = useState<ChallengeParticipant[]>([]);
  const [cheers, setCheers] = useState<ChallengeCheer[]>([]);
  const [hasPendingSync, setHasPendingSync] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const activeChallengeIdRef = useRef(activeChallengeId);
  activeChallengeIdRef.current = activeChallengeId;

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
        setProfile(null);
        setDailyLogsByDate({});
        setMealLogs([]);
        setProgressPhotos([]);
        setChallenges([]);
        setParticipants([]);
        setCheers([]);
        setHasPendingSync(false);
        setLastSyncedAt(null);
      }
    });
    return () => unsub();
  }, []);

  // Bootstrap user profile & official challenges on sign-in
  useEffect(() => {
    if (!authReady || !user) return;

    const uid = user.uid;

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
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          await setDoc(doc(db, 'users', uid, 'private', 'info'), {
            uid,
            email: (user.email || '').slice(0, 120),
            startingWeightKg: 68.0,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        reportListenerError(err, OperationType.WRITE, `users/${uid}`);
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
    void seedOfficialChallenges();
  }, [authReady, reportListenerError, user]);

  // Real-time listeners for user data and challenges (never torn down on activeChallengeId change)
  useEffect(() => {
    if (!authReady || !user) return;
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

    return () => {
      unsubProfile();
      unsubDaily();
      unsubMeals();
      unsubPhotos();
      unsubChallenges();
    };
  }, [authReady, recordSyncState, reportListenerError, user]);

  // Real-time listeners for active challenge leaderboard & cheers
  useEffect(() => {
    if (!authReady || !user || !activeChallengeId) return;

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
  }, [activeChallengeId, authReady, recordSyncState, reportListenerError, user]);

  const currentDailyLog: DailyLog = user
    ? dailyLogsByDate[selectedDateId] ?? createEmptyDailyLog(user.uid, selectedDateId)
    : createEmptyDailyLog('guest', selectedDateId);

  const saveDailyLog = useCallback(
    async (dateId: string, patch: Partial<Omit<DailyLog, 'uid' | 'dateId' | 'updatedAt'>>) => {
      if (!user) return;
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
    [dailyLogsByDate, user]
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
      if (!user) return;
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
    [profile, user]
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
      if (!user) return;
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
    [user]
  );

  const deleteMealLog = useCallback(
    async (logId: string) => {
      if (!user) return;
      const path = `users/${user.uid}/mealLogs/${logId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'mealLogs', logId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user]
  );

  const addProgressPhoto = useCallback(
    async (input: {
      dateId: string;
      angle: PhotoAngle;
      weightKg: number;
      caption: string;
      imageDataUrl: string;
    }) => {
      if (!user) return;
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
    [user]
  );

  const deleteProgressPhoto = useCallback(
    async (photoId: string) => {
      if (!user) return;
      const path = `users/${user.uid}/progressPhotos/${photoId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'progressPhotos', photoId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user]
  );

  const joinChallenge = useCallback(
    async (challengeId: string) => {
      if (!user) return;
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
    [profile?.displayName, user]
  );

  const checkInChallenge = useCallback(
    async (challengeId: string, progressDelta: number, pointsDelta: number) => {
      if (!user) return;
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
    [joinChallenge, participants, user]
  );

  const cheerParticipant = useCallback(
    async (challengeId: string, targetUid: string) => {
      if (!user || targetUid === user.uid) return;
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
    [user]
  );

  const postCheerMessage = useCallback(
    async (challengeId: string, message: string) => {
      if (!user) return;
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
    [profile?.displayName, user]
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
      if (!user) return;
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
    [user]
  );

  return {
    user,
    authReady,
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
    hasPendingSync,
    lastSyncedAt,
    syncError,
    clearSyncError: () => setSyncError(null),
    saveDailyLog,
    updateProfileSettings,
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
