import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Bluetooth,
  Check,
  Droplets,
  Flame,
  Footprints,
  HeartPulse,
  Moon,
  Scale,
  Upload,
  Watch,
  X,
} from 'lucide-react';
import { COACH_WENDY_PORTRAIT } from '../data/coachingPlans';
import { getLast7Days } from '../hooks/useCoachData';
import {
  connectBleHeartRateMonitor,
  isWebBluetoothSupported,
  parseWearableExportFile,
} from '../lib/wearable';
import { BLUEPRINT_LIMITS, DailyLog, MealLog, UserProfile } from '../types/coach';

interface TodayViewProps {
  isSignedIn: boolean;
  onSignIn: () => void;
  selectedDateId: string;
  onSelectDate: (dateId: string) => void;
  profile: UserProfile | null;
  dailyLog: DailyLog;
  dailyLogsByDate: Record<string, DailyLog>;
  todayMeals: MealLog[];
  onSaveDailyLog: (
    dateId: string,
    patch: Partial<Omit<DailyLog, 'uid' | 'dateId' | 'updatedAt'>>
  ) => Promise<void>;
  onUpdateProfile: (
    patch: Partial<{
      goalTrack: 'weight-loss' | 'keep-fit' | 'healthy-eating';
      targetWeightKg: number;
      dailyCalorieGoal: number;
      dailyStepsGoal: number;
      dailyWaterMlGoal: number;
      wearableDeviceName: string;
      notificationsEnabled: boolean;
      reminderMorningTime: string;
      reminderEveningTime: string;
    }>
  ) => Promise<void>;
  pushPermission: NotificationPermission;
  onRequestPushPermission: () => Promise<NotificationPermission>;
  onTriggerTestNotification: (title: string, body: string) => Promise<void>;
  liveHeartRate: number | null;
  connectedDeviceName: string | null;
  onBleConnected: (deviceName: string, disconnectFn: () => void) => void;
  onBleDisconnected: () => void;
  onLiveHeartRateUpdate: (bpm: number) => void;
}

function CircularRing({
  percent,
  size = 76,
  strokeWidth = 6,
  trackColor = 'rgba(255,255,255,0.16)',
  accentColor = '#60A5FA',
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  accentColor?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0" aria-hidden="true">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={trackColor}
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={accentColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        className="transition-[stroke-dashoffset] duration-300"
      />
    </svg>
  );
}

export const TodayView: React.FC<TodayViewProps> = ({
  isSignedIn,
  onSignIn,
  selectedDateId,
  onSelectDate,
  profile,
  dailyLog,
  dailyLogsByDate,
  todayMeals,
  onSaveDailyLog,
  onUpdateProfile,
  pushPermission,
  onRequestPushPermission,
  onTriggerTestNotification,
  liveHeartRate,
  connectedDeviceName,
  onBleConnected,
  onBleDisconnected,
  onLiveHeartRateUpdate,
}) => {
  const days = getLast7Days();
  const [chartMetric, setChartMetric] = useState<'steps' | 'weightKg' | 'activeMinutes'>('steps');
  const [weightInput, setWeightInput] = useState(String(dailyLog.weightKg));
  const [stepsInput, setStepsInput] = useState(String(dailyLog.steps));
  const [activeMinInput, setActiveMinInput] = useState(String(dailyLog.activeMinutes));
  const [sleepInput, setSleepInput] = useState(String(dailyLog.sleepHours));
  const [noteInput, setNoteInput] = useState(dailyLog.focusNote);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');

  const [showWearableSheet, setShowWearableSheet] = useState(false);
  const [wearableStatus, setWearableStatus] = useState<string>('');
  const [wearableError, setWearableError] = useState<string>('');
  const [showReminderSheet, setShowReminderSheet] = useState(false);
  const [morningTime, setMorningTime] = useState(profile?.reminderMorningTime || '07:30');
  const [eveningTime, setEveningTime] = useState(profile?.reminderEveningTime || '19:30');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bleDisconnectRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setWeightInput(String(dailyLog.weightKg));
    setStepsInput(String(dailyLog.steps));
    setActiveMinInput(String(dailyLog.activeMinutes));
    setSleepInput(String(dailyLog.sleepHours));
    setNoteInput(dailyLog.focusNote);
  }, [dailyLog, selectedDateId]);

  useEffect(() => {
    if (profile) {
      setMorningTime(profile.reminderMorningTime);
      setEveningTime(profile.reminderEveningTime);
    }
  }, [profile]);

  const stepsGoal = profile?.dailyStepsGoal ?? 10000;
  const waterGoal = profile?.dailyWaterMlGoal ?? 2250;
  const calorieGoal = profile?.dailyCalorieGoal ?? 1750;
  const targetWeight = profile?.targetWeightKg ?? 64;

  const caloriesConsumed = todayMeals.reduce((sum, m) => sum + m.calories, 0);
  const proteinConsumed = todayMeals.reduce((sum, m) => sum + m.proteinG, 0);

  const stepsPct = Math.round((dailyLog.steps / stepsGoal) * 100);
  const waterPct = Math.round((dailyLog.waterMl / waterGoal) * 100);

  // Build 7-day SVG trend geometry
  const trendSeries = useMemo(() => {
    const pts = days.map((d) => {
      const log = dailyLogsByDate[d.dateId];
      const val =
        chartMetric === 'steps'
          ? log?.steps ?? 0
          : chartMetric === 'activeMinutes'
          ? log?.activeMinutes ?? 0
          : log?.weightKg ?? dailyLog.weightKg;
      return { ...d, val };
    });
    const vals = pts.map((p) => p.val);
    const min = chartMetric === 'weightKg' ? Math.min(...vals) - 1 : 0;
    const max = Math.max(
      ...vals,
      chartMetric === 'steps' ? stepsGoal : chartMetric === 'activeMinutes' ? 45 : min + 3
    );
    const span = Math.max(1, max - min);
    const w = 520;
    const h = 136;
    const padX = 24;
    const padY = 18;
    const coords = pts.map((p, idx) => {
      const x = padX + (idx / Math.max(1, pts.length - 1)) * (w - padX * 2);
      const y = h - padY - ((p.val - min) / span) * (h - padY * 2);
      return { ...p, x, y };
    });

    const lineD = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${h - padY} L ${coords[0].x.toFixed(1)} ${h - padY} Z`;

    return { coords, lineD, areaD, w, h };
  }, [chartMetric, dailyLog.weightKg, dailyLogsByDate, days, stepsGoal]);

  const handleQuickWater = async (deltaMl: number) => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    const nextWater = Math.max(0, dailyLog.waterMl + deltaMl);
    await onSaveDailyLog(selectedDateId, { waterMl: nextWater });
  };

  const handleSaveCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setSaveState('saving');
    await onSaveDailyLog(selectedDateId, {
      weightKg: Number(weightInput) || dailyLog.weightKg,
      steps: Number(stepsInput) || 0,
      activeMinutes: Number(activeMinInput) || 0,
      sleepHours: Number(sleepInput) || 0,
      focusNote: noteInput.slice(0, BLUEPRINT_LIMITS.FOCUS_NOTE_MAX),
    });
    setSaveState('saved');
    window.setTimeout(() => setSaveState('idle'), 1800);
  };

  const handleBlePair = async () => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setWearableError('');
    setWearableStatus('Scanning for Bluetooth heart rate monitor...');
    try {
      const conn = await connectBleHeartRateMonitor((bpm) => {
        onLiveHeartRateUpdate(bpm);
      });
      bleDisconnectRef.current = conn.disconnect;
      onBleConnected(conn.deviceName, conn.disconnect);
      setWearableStatus(`Connected to ${conn.deviceName}`);
      await onUpdateProfile({ wearableDeviceName: conn.deviceName });
      await onSaveDailyLog(selectedDateId, { wearableSource: `BLE · ${conn.deviceName}` });
    } catch (err) {
      setWearableStatus('');
      setWearableError(
        err instanceof Error ? err.message : 'Unable to connect to Bluetooth wearable.'
      );
    }
  };

  const handleBleDisconnect = () => {
    if (bleDisconnectRef.current) {
      bleDisconnectRef.current();
      bleDisconnectRef.current = null;
    }
    onBleDisconnected();
    setWearableStatus('Bluetooth wearable disconnected.');
  };

  const handleWearableFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    setWearableError('');
    try {
      const text = await file.text();
      const parsed = parseWearableExportFile(file.name, text);
      await onSaveDailyLog(selectedDateId, {
        ...(parsed.steps !== undefined ? { steps: parsed.steps } : {}),
        ...(parsed.activeMinutes !== undefined ? { activeMinutes: parsed.activeMinutes } : {}),
        ...(parsed.caloriesBurned !== undefined ? { caloriesBurned: parsed.caloriesBurned } : {}),
        ...(parsed.sleepHours !== undefined ? { sleepHours: parsed.sleepHours } : {}),
        ...(parsed.avgHeartRate !== undefined ? { avgHeartRate: parsed.avgHeartRate } : {}),
        ...(parsed.weightKg !== undefined ? { weightKg: parsed.weightKg } : {}),
        wearableSource: parsed.wearableSource,
      });
      setWearableStatus(`Synced metrics from ${file.name}`);
      await onTriggerTestNotification(
        'Wearable Synced · Coach Wendy',
        `Imported activity metrics from ${file.name}.`
      );
    } catch (err) {
      setWearableError(
        err instanceof Error ? err.message : 'Could not parse wearable export file.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveReminders = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    const perm = pushPermission === 'granted' ? 'granted' : await onRequestPushPermission();
    await onUpdateProfile({
      notificationsEnabled: true,
      reminderMorningTime: morningTime,
      reminderEveningTime: eveningTime,
    });
    if (perm !== 'granted') {
      await onTriggerTestNotification(
        'In-App Reminders Scheduled',
        `Morning ${morningTime} & Evening ${eveningTime} reminders active inside Coach Wendy.`
      );
    }
    setShowReminderSheet(false);
  };

  return (
    <div className="space-y-6">
      {!isSignedIn && (
        <section className="cw-card rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={COACH_WENDY_PORTRAIT}
              alt="Coach Wendy"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-2xl object-cover shrink-0 border border-[#DCE4F2]"
            />
            <div className="space-y-0.5">
              <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
                Sign in to sync your daily tracker
              </h2>
              <p className="text-xs text-[#4A5F7D]">
                Save weight trends, meal macros, wearable telemetry, and private check-ins across devices.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            Sign in with Google
          </button>
        </section>
      )}

      {/* Horizontal 7-Day Date Scroller */}
      <section aria-label="Select date" className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
        {days.map((d) => {
          const active = d.dateId === selectedDateId;
          return (
            <button
              key={d.dateId}
              type="button"
              onClick={() => onSelectDate(d.dateId)}
              className={`min-h-[54px] flex-1 min-w-[46px] rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors border ${
                active
                  ? 'bg-[#0B1F3A] border-[#0B1F3A] text-white shadow-sm'
                  : 'bg-white border-[#DCE4F2] text-[#4A5F7D] hover:bg-[#EBF1FA] hover:text-[#0B1F3A]'
              }`}
            >
              <span className="text-[11px] font-medium">{d.dayShort}</span>
              <span className="font-mono-num text-sm font-semibold">{d.dayNum}</span>
            </button>
          );
        })}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Signature Navy Hero Metric Rings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="cw-navy-panel rounded-2xl p-5 flex items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 text-xs text-[#93C5FD]">
                  <Footprints className="w-4 h-4" />
                  <span>Daily Steps</span>
                </div>
                <div className="font-mono-num text-2xl font-bold text-white">
                  {dailyLog.steps.toLocaleString()}
                </div>
                <p className="text-xs text-[#CBD5E1] font-mono-num">
                  Goal {stepsGoal.toLocaleString()} · {stepsPct}%
                </p>
              </div>
              <CircularRing percent={stepsPct} accentColor="#60A5FA" />
            </div>

            <div className="cw-card rounded-2xl p-5 flex items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 text-xs text-[#0284C7] font-medium">
                  <Droplets className="w-4 h-4" />
                  <span>Hydration</span>
                </div>
                <div className="font-mono-num text-2xl font-bold text-[#0B1F3A]">
                  {dailyLog.waterMl} ml
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleQuickWater(250)}
                    className="min-h-[36px] px-3 rounded-lg bg-[#EBF1FA] hover:bg-[#DCE7F7] text-xs font-semibold text-[#0B1F3A] transition-colors whitespace-nowrap"
                  >
                    +250 ml
                  </button>
                  <span className="text-xs text-[#4A5F7D] font-mono-num">
                    {waterPct}%
                  </span>
                </div>
              </div>
              <CircularRing
                percent={waterPct}
                trackColor="#EBF1FA"
                accentColor="#0284C7"
              />
            </div>
          </div>

          {/* 4-Column Quiet Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="cw-card rounded-2xl p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-[#4A5F7D]">
                <Scale className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Weight</span>
              </div>
              <div className="font-mono-num text-lg font-bold text-[#0B1F3A]">
                {dailyLog.weightKg.toFixed(1)} kg
              </div>
              <div className="text-xs text-[#4A5F7D] font-mono-num">
                Target {targetWeight.toFixed(1)} kg
              </div>
            </div>

            <div className="cw-card rounded-2xl p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-[#4A5F7D]">
                <Flame className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Intake</span>
              </div>
              <div className="font-mono-num text-lg font-bold text-[#0B1F3A]">
                {caloriesConsumed} kcal
              </div>
              <div className="text-xs text-[#4A5F7D] font-mono-num">
                {proteinConsumed}g P · /{calorieGoal}
              </div>
            </div>

            <div className="cw-card rounded-2xl p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-[#4A5F7D]">
                <Activity className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Active</span>
              </div>
              <div className="font-mono-num text-lg font-bold text-[#0B1F3A]">
                {dailyLog.activeMinutes} min
              </div>
              <div className="text-xs text-[#4A5F7D] font-mono-num">
                {dailyLog.caloriesBurned} kcal burned
              </div>
            </div>

            <div className="cw-card rounded-2xl p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-[#4A5F7D]">
                <HeartPulse className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Heart / Sleep</span>
              </div>
              <div className="font-mono-num text-lg font-bold text-[#0B1F3A]">
                {liveHeartRate ?? (dailyLog.avgHeartRate || '—')} bpm
              </div>
              <div className="text-xs text-[#4A5F7D] font-mono-num flex items-center gap-1">
                <Moon className="w-3 h-3" />
                {dailyLog.sleepHours}h sleep
              </div>
            </div>
          </div>

          {/* 7-Day Telemetry Trend SVG Chart */}
          <div className="cw-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#0B1F3A]">
                  7-Day Trend Overview
                </h3>
                <p className="text-xs text-[#4A5F7D]">
                  Tap any day above to inspect or update historical progress
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] w-fit">
                {(
                  [
                    { id: 'steps', label: 'Steps' },
                    { id: 'weightKg', label: 'Weight' },
                    { id: 'activeMinutes', label: 'Active Min' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setChartMetric(m.id)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      chartMetric === m.id
                        ? 'bg-[#0B1F3A] text-white'
                        : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${trendSeries.w} ${trendSeries.h}`}
                className="w-full h-36"
                role="img"
                aria-label="7-day progress trend chart"
              >
                <defs>
                  <linearGradient id="cwAreaGrad" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.01" />
                  </linearGradient>
                </defs>
                <path d={trendSeries.areaD} fill="url(#cwAreaGrad)" />
                <path
                  d={trendSeries.lineD}
                  fill="none"
                  stroke="#0B1F3A"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {trendSeries.coords.map((pt) => {
                  const isSel = pt.dateId === selectedDateId;
                  return (
                    <g key={pt.dateId}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSel ? 5 : 3.5}
                        fill={isSel ? '#1D4ED8' : '#FFFFFF'}
                        stroke="#0B1F3A"
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x}
                        y={trendSeries.h - 3}
                        textAnchor="middle"
                        className="fill-[#4A5F7D] text-[10px] font-medium"
                      >
                        {pt.dayShort} {pt.dayNum}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Wearable Sync & Push Notification Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setShowWearableSheet(true)}
              className="cw-card min-h-[58px] rounded-2xl hover:bg-[#F8FAFE] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#EBF1FA] flex items-center justify-center shrink-0">
                  <Watch className="w-5 h-5 text-[#1D4ED8]" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#0B1F3A] truncate">
                    Wearable Sync
                  </div>
                  <div className="text-xs text-[#4A5F7D] truncate">
                    {connectedDeviceName
                      ? `Live BLE · ${connectedDeviceName}`
                      : dailyLog.wearableSource || 'Connect BLE or import CSV/JSON'}
                  </div>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#1D4ED8] shrink-0">Configure</span>
            </button>

            <button
              type="button"
              onClick={() => setShowReminderSheet(true)}
              className="cw-card min-h-[58px] rounded-2xl hover:bg-[#F8FAFE] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#EBF1FA] flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5 text-[#1D4ED8]" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#0B1F3A] truncate">
                    Daily Push Reminders
                  </div>
                  <div className="text-xs text-[#4A5F7D] truncate font-mono-num">
                    {profile?.notificationsEnabled
                      ? `${profile.reminderMorningTime} · ${profile.reminderEveningTime}`
                      : 'Set morning & evening alerts'}
                  </div>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#1D4ED8] shrink-0">Schedule</span>
            </button>
          </div>
        </div>

        {/* Right Column: Daily Progress Check-In Form */}
        <form
          onSubmit={handleSaveCheckIn}
          className="lg:col-span-5 cw-card rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0B1F3A]">
                Daily Progress Check-In
              </h2>
              <p className="text-xs text-[#4A5F7D] font-mono-num">{selectedDateId}</p>
            </div>
            {profile?.goalTrack && (
              <span className="text-xs font-medium text-[#1D4ED8] capitalize">
                {profile.goalTrack.replace('-', ' ')}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Weight (kg)</span>
              <input
                type="number"
                step="0.1"
                min="30"
                max="300"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A] focus:outline-none focus:border-[#1D4ED8]"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Steps</span>
              <input
                type="number"
                min="0"
                max="100000"
                value={stepsInput}
                onChange={(e) => setStepsInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A] focus:outline-none focus:border-[#1D4ED8]"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Active Minutes</span>
              <input
                type="number"
                min="0"
                max="1440"
                value={activeMinInput}
                onChange={(e) => setActiveMinInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A] focus:outline-none focus:border-[#1D4ED8]"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Sleep (hours)</span>
              <input
                type="number"
                step="0.5"
                min="0"
                max="24"
                value={sleepInput}
                onChange={(e) => setSleepInput(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A] focus:outline-none focus:border-[#1D4ED8]"
              />
            </label>
          </div>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-[#4A5F7D]">Daily Focus &amp; Energy Note</span>
            <textarea
              rows={3}
              maxLength={BLUEPRINT_LIMITS.FOCUS_NOTE_MAX}
              placeholder="How did your training, hunger, and energy feel today?"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="w-full rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] p-3 text-sm text-[#0B1F3A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8]"
            />
          </label>

          <button
            type="submit"
            disabled={saveState === 'saving'}
            className="w-full min-h-[48px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            {saveState === 'saved' ? (
              <>
                <Check className="w-4 h-4" />
                Check-In Saved
              </>
            ) : saveState === 'saving' ? (
              'Saving...'
            ) : (
              'Save Daily Check-In'
            )}
          </button>
        </form>
      </div>

      {/* Wearable Sync Sheet */}
      {showWearableSheet && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3A]/45 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-[#DCE4F2] shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                Wearable Device Sync
              </h3>
              <button
                type="button"
                onClick={() => setShowWearableSheet(false)}
                aria-label="Close wearable sync"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4A5F7D] hover:text-[#0B1F3A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Bluetooth className="w-5 h-5 text-[#1D4ED8]" />
                    <span className="text-sm font-semibold text-[#0B1F3A]">
                      Live Bluetooth Heart Rate
                    </span>
                  </div>
                  {liveHeartRate && (
                    <span className="font-mono-num text-sm font-bold text-[#1D4ED8]">
                      {liveHeartRate} bpm
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#4A5F7D]">
                  Pair any Bluetooth Low Energy (BLE) chest strap or watch supporting the standard Heart Rate profile (`0x180D`).
                </p>
                {connectedDeviceName ? (
                  <button
                    type="button"
                    onClick={handleBleDisconnect}
                    className="w-full min-h-[44px] rounded-xl border border-[#C6D6EE] bg-white text-xs font-semibold text-[#0B1F3A] hover:bg-[#EBF1FA]"
                  >
                    Disconnect {connectedDeviceName}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleBlePair}
                    disabled={!isWebBluetoothSupported()}
                    className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] disabled:opacity-50 text-white text-xs font-semibold transition-colors"
                  >
                    {isWebBluetoothSupported()
                      ? 'Pair Bluetooth Wearable'
                      : 'Web Bluetooth Unavailable Here'}
                  </button>
                )}
              </div>

              <div className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 space-y-3">
                <div className="flex items-center gap-2.5">
                  <Upload className="w-5 h-5 text-[#1D4ED8]" />
                  <span className="text-sm font-semibold text-[#0B1F3A]">
                    Import Health Export (CSV / JSON)
                  </span>
                </div>
                <p className="text-xs text-[#4A5F7D]">
                  Import exported daily summaries from Apple Health, Fitbit, Garmin, or Google Fit to sync steps, calories, sleep, and heart rate.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={handleWearableFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[44px] rounded-xl border border-[#C6D6EE] bg-white hover:bg-[#EBF1FA] text-xs font-semibold text-[#0B1F3A] transition-colors"
                >
                  Choose Wearable Export File
                </button>
              </div>
            </div>

            {wearableStatus && (
              <p className="text-xs font-medium text-[#1D4ED8]">{wearableStatus}</p>
            )}
            {wearableError && (
              <p className="text-xs font-medium text-rose-600">{wearableError}</p>
            )}
          </div>
        </div>
      )}

      {/* Push Notification & Reminder Schedule Sheet */}
      {showReminderSheet && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3A]/45 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSaveReminders}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-[#DCE4F2] shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                Push Reminders &amp; Goal Updates
              </h3>
              <button
                type="button"
                onClick={() => setShowReminderSheet(false)}
                aria-label="Close reminder schedule"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4A5F7D] hover:text-[#0B1F3A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-[#4A5F7D]">
              Browser notification status:{' '}
              <span className="text-[#0B1F3A] font-semibold capitalize">{pushPermission}</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Morning Check-In</span>
                <input
                  type="time"
                  value={morningTime}
                  onChange={(e) => setMorningTime(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Evening Goal Update</span>
                <input
                  type="time"
                  value={eveningTime}
                  onChange={(e) => setEveningTime(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onTriggerTestNotification(
                    'Coach Wendy Reminder',
                    'Time for 250 ml water and your midday lean protein check-in.'
                  )
                }
                className="flex-1 min-h-[44px] rounded-xl bg-[#EBF1FA] hover:bg-[#DCE7F7] text-xs font-semibold text-[#0B1F3A] transition-colors"
              >
                Send Test Alert
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-xs font-semibold text-white transition-colors"
              >
                Enable &amp; Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
