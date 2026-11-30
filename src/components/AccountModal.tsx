import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Check, Cloud, LogOut, RefreshCw, ShieldCheck, UserCheck, X } from 'lucide-react';
import { COACH_WENDY_PORTRAIT } from '../data/coachingPlans';
import { BLUEPRINT_LIMITS, GoalTrack, UserProfile } from '../types/coach';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  profile: UserProfile | null;
  signingIn: boolean;
  authError: string;
  hasPendingSync: boolean;
  lastSyncedAt: string | null;
  onGoogleSignIn: () => Promise<void>;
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

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  user,
  profile,
  signingIn,
  authError,
  hasPendingSync,
  lastSyncedAt,
  onGoogleSignIn,
  onSignOut,
  onSaveProfile,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [goalTrack, setGoalTrack] = useState<GoalTrack>('weight-loss');
  const [targetWeight, setTargetWeight] = useState('64');
  const [calorieGoal, setCalorieGoal] = useState('1750');
  const [stepsGoal, setStepsGoal] = useState('10000');
  const [waterGoal, setWaterGoal] = useState('2250');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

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
            {user ? 'Client Profile & Real-Time Sync' : 'Sign in to Coach Wendy'}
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
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 flex items-center gap-3.5">
              <img
                src={COACH_WENDY_PORTRAIT}
                alt="Coach Wendy"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#DCE4F2]"
              />
              <div className="text-xs text-[#4A5F7D] leading-relaxed">
                Sign in with your Google account to enable live cloud sync across devices, private progress photos, meal logs, and community challenges.
              </div>
            </div>

            {authError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 leading-relaxed">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={signingIn}
              className="w-full min-h-[48px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors"
            >
              {signingIn ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Connecting Google Account...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-[#93C5FD]" />
                  Continue with Google
                </>
              )}
            </button>

            <p className="text-[11px] text-[#4A5F7D] text-center">
              Session persists locally so you remain signed in across visits and offline mode.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {/* Live Auth & Sync Summary */}
            <div className="rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-4 flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[#0B1F3A] truncate">
                  <UserCheck className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  <span className="truncate">{user.email}</span>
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
