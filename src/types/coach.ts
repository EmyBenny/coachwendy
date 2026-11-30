export type GoalTrack = 'weight-loss' | 'keep-fit' | 'healthy-eating';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type PhotoAngle = 'front' | 'side' | 'back';
export type AppTab = 'home' | 'today' | 'plans' | 'vault' | 'community';
export type PlansSubTab = 'meals' | 'train';

export const BLUEPRINT_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  DATE_REGEX: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  TIME_REGEX: /^[0-2][0-9]:[0-5][0-9]$/,
  DISPLAY_NAME_MAX: 60,
  WEARABLE_NAME_MAX: 80,
  FOCUS_NOTE_MAX: 500,
  MEAL_TITLE_MAX: 100,
  MEAL_NOTES_MAX: 300,
  MEAL_PHOTO_MAX_CHARS: 350000,
  PROGRESS_CAPTION_MAX: 240,
  PROGRESS_PHOTO_MAX_CHARS: 400000,
  CHALLENGE_TITLE_MAX: 100,
  CHALLENGE_DESC_MAX: 400,
  CHEER_MSG_MAX: 240,
} as const;

export interface UserProfile {
  uid: string;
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  startingWeightKg: number;
  updatedAt?: unknown;
}

export interface DailyLog {
  uid: string;
  dateId: string;
  weightKg: number;
  steps: number;
  activeMinutes: number;
  caloriesBurned: number;
  waterMl: number;
  sleepHours: number;
  avgHeartRate: number;
  wearableSource: string;
  completedWorkouts: string[];
  focusNote: string;
  updatedAt?: unknown;
}

export interface MealLog {
  id: string;
  uid: string;
  dateId: string;
  mealSlot: MealSlot;
  title: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  notes: string;
  photoDataUrl: string;
  createdAt?: unknown;
}

export interface ProgressPhoto {
  id: string;
  uid: string;
  dateId: string;
  angle: PhotoAngle;
  weightKg: number;
  caption: string;
  imageDataUrl: string;
  createdAt?: unknown;
}

export interface Challenge {
  id: string;
  title: string;
  description: string;
  category: GoalTrack;
  goalTarget: number;
  unit: string;
  durationDays: number;
  isActive: boolean;
  createdByUid: string;
  createdAt?: unknown;
}

export interface ChallengeParticipant {
  uid: string;
  challengeId: string;
  displayName: string;
  points: number;
  streakDays: number;
  progressValue: number;
  cheersReceived: number;
  lastCheckInDate: string;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface ChallengeCheer {
  id: string;
  uid: string;
  challengeId: string;
  authorName: string;
  message: string;
  createdAt?: unknown;
}

export interface MealPlanItem {
  id: string;
  title: string;
  slot: MealSlot;
  track: GoalTrack;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  prepMinutes: number;
  imagePath?: string;
  summary: string;
  ingredients: string[];
  coachTip: string;
}

export interface WorkoutExercise {
  name: string;
  durationSeconds: number;
  restSeconds: number;
  cue: string;
}

export interface TrainingSession {
  id: string;
  title: string;
  track: GoalTrack;
  durationMinutes: number;
  estimatedKcal: number;
  level: 'Beginner' | 'Intermediate' | 'All Levels';
  focus: string;
  imagePath?: string;
  exercises: WorkoutExercise[];
  coachingNotes: string;
}

export interface NutritionLesson {
  id: string;
  title: string;
  readMinutes: number;
  keyTakeaway: string;
  steps: string[];
}

export interface InAppNotification {
  id: string;
  title: string;
  body: string;
  timestamp: string;
}
