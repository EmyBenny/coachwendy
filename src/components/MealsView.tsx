import React, { useRef, useState } from 'react';
import { Camera, Check, Plus, Utensils, X } from 'lucide-react';
import { MEAL_PLAN_MENU } from '../data/coachingPlans';
import { compressImageToDataUrl } from '../lib/imageCompression';
import { BLUEPRINT_LIMITS, GoalTrack, MealLog, MealPlanItem, MealSlot } from '../types/coach';

interface MealsViewProps {
  isSignedIn: boolean;
  onSignIn: () => void;
  selectedDateId: string;
  dailyCalorieGoal: number;
  todayMeals: MealLog[];
  onLogMeal: (input: {
    dateId: string;
    mealSlot: MealSlot;
    title: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    notes: string;
    photoDataUrl?: string;
  }) => Promise<void>;
  onCheckInMealChallenge: () => Promise<void>;
}

export const MealsView: React.FC<MealsViewProps> = ({
  isSignedIn,
  onSignIn,
  selectedDateId,
  dailyCalorieGoal,
  todayMeals,
  onLogMeal,
  onCheckInMealChallenge,
}) => {
  const [trackFilter, setTrackFilter] = useState<'all' | GoalTrack>('all');
  const [slotFilter, setSlotFilter] = useState<'all' | MealSlot>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loggedId, setLoggedId] = useState<string | null>(null);

  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customSlot, setCustomSlot] = useState<MealSlot>('lunch');
  const [customCalories, setCustomCalories] = useState('420');
  const [customProtein, setCustomProtein] = useState('32');
  const [customCarbs, setCustomCarbs] = useState('38');
  const [customFat, setCustomFat] = useState('12');
  const [customNotes, setCustomNotes] = useState('');
  const [customPhotoUrl, setCustomPhotoUrl] = useState('');
  const [isSavingCustom, setIsSavingCustom] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const totalCalories = todayMeals.reduce((sum, m) => sum + m.calories, 0);
  const totalProtein = todayMeals.reduce((sum, m) => sum + m.proteinG, 0);
  const totalCarbs = todayMeals.reduce((sum, m) => sum + m.carbsG, 0);
  const totalFat = todayMeals.reduce((sum, m) => sum + m.fatG, 0);

  const filteredMenu = MEAL_PLAN_MENU.filter((item) => {
    const matchesTrack = trackFilter === 'all' || item.track === trackFilter;
    const matchesSlot = slotFilter === 'all' || item.slot === slotFilter;
    return matchesTrack && matchesSlot;
  });

  const handleLogPresetMeal = async (meal: MealPlanItem) => {
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    await onLogMeal({
      dateId: selectedDateId,
      mealSlot: meal.slot,
      title: meal.title,
      calories: meal.calories,
      proteinG: meal.proteinG,
      carbsG: meal.carbsG,
      fatG: meal.fatG,
      notes: meal.summary,
    });
    await onCheckInMealChallenge();
    setLoggedId(meal.id);
    window.setTimeout(() => setLoggedId(null), 1800);
  };

  const handleCustomPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(
      file,
      BLUEPRINT_LIMITS.MEAL_PHOTO_MAX_CHARS,
      800
    );
    setCustomPhotoUrl(compressed);
    e.target.value = '';
  };

  const handleSaveCustomMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    if (!customTitle.trim()) return;
    setIsSavingCustom(true);
    try {
      await onLogMeal({
        dateId: selectedDateId,
        mealSlot: customSlot,
        title: customTitle,
        calories: Number(customCalories) || 0,
        proteinG: Number(customProtein) || 0,
        carbsG: Number(customCarbs) || 0,
        fatG: Number(customFat) || 0,
        notes: customNotes,
        photoDataUrl: customPhotoUrl,
      });
      await onCheckInMealChallenge();
      setCustomTitle('');
      setCustomNotes('');
      setCustomPhotoUrl('');
      setShowCustomModal(false);
    } finally {
      setIsSavingCustom(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Macro Summary Header */}
      <section className="cw-navy-panel rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-white">
            Meal Plan Menu
          </h2>
          <p className="text-xs text-[#CBD5E1]">
            Available offline anytime · Tap any meal to log macros to {selectedDateId}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 font-mono-num text-sm">
          <div>
            <span className="text-[#93C5FD] text-xs block">Calories</span>
            <span className="font-semibold text-white">
              {totalCalories} / {dailyCalorieGoal}
            </span>
          </div>
          <div>
            <span className="text-[#93C5FD] text-xs block">Protein</span>
            <span className="font-semibold text-white">{totalProtein}g</span>
          </div>
          <div>
            <span className="text-[#93C5FD] text-xs block">Carbs</span>
            <span className="font-semibold text-white">{totalCarbs}g</span>
          </div>
          <div>
            <span className="text-[#93C5FD] text-xs block">Fat</span>
            <span className="font-semibold text-white">{totalFat}g</span>
          </div>
          <button
            type="button"
            onClick={() => setShowCustomModal(true)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white hover:bg-[#EBF1FA] px-4 py-2 text-xs font-semibold text-[#0B1F3A] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-[#1D4ED8]" />
            Log Custom Meal
          </button>
        </div>
      </section>

      {/* Interactive Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#DCE4F2] overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All Goals' },
              { id: 'weight-loss', label: 'Weight Loss' },
              { id: 'keep-fit', label: 'Keep Fit' },
              { id: 'healthy-eating', label: 'Healthy Eating' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTrackFilter(t.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                trackFilter === t.id
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#DCE4F2] overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All Slots' },
              { id: 'breakfast', label: 'Breakfast' },
              { id: 'lunch', label: 'Lunch' },
              { id: 'dinner', label: 'Dinner' },
              { id: 'snack', label: 'Snacks' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSlotFilter(s.id)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                slotFilter === s.id
                  ? 'bg-[#EBF1FA] text-[#1D4ED8]'
                  : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Menu Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredMenu.map((meal) => {
          const isExpanded = expandedId === meal.id;
          const isJustLogged = loggedId === meal.id;
          return (
            <article
              key={meal.id}
              className="cw-card rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                {meal.imagePath ? (
                  <div className="aspect-[4/3] w-full bg-[#EBF1FA] overflow-hidden">
                    <img
                      src={meal.imagePath}
                      alt={meal.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="h-28 w-full bg-gradient-to-br from-[#0B1F3A] to-[#14325C] px-5 flex items-center justify-between">
                    <span className="text-xs font-medium text-[#93C5FD] capitalize">
                      {meal.slot} · {meal.track.replace('-', ' ')}
                    </span>
                    <Utensils className="w-5 h-5 text-white/40" />
                  </div>
                )}

                <div className="p-5 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#4A5F7D] capitalize">
                      <span>{meal.slot}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{meal.prepMinutes} min prep</span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-[#0B1F3A]">
                      {meal.title}
                    </h3>
                  </div>

                  <p className="text-sm text-[#4A5F7D] leading-relaxed">{meal.summary}</p>

                  <div className="flex items-center gap-2 text-xs font-mono-num text-[#0B1F3A] font-medium">
                    <span>{meal.calories} kcal</span>
                    <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                    <span className="text-[#1D4ED8]">{meal.proteinG}g P</span>
                    <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                    <span>{meal.carbsG}g C</span>
                    <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                    <span>{meal.fatG}g F</span>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-[#DCE4F2] space-y-2.5 text-xs text-[#4A5F7D]">
                      <div>
                        <span className="text-[#0B1F3A] font-semibold block mb-1">
                          Ingredients
                        </span>
                        <ul className="space-y-1">
                          {meal.ingredients.map((ing) => (
                            <li key={ing}>· {ing}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <span className="text-[#1D4ED8] font-semibold block mb-0.5">
                          Coach Wendy Note
                        </span>
                        <p className="leading-relaxed">{meal.coachTip}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="px-5 pb-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : meal.id)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#F4F7FC] hover:bg-[#EBF1FA] border border-[#DCE4F2] text-xs font-semibold text-[#4A5F7D] hover:text-[#0B1F3A] transition-colors"
                >
                  {isExpanded ? 'Hide Recipe' : 'Recipe'}
                </button>
                <button
                  type="button"
                  onClick={() => handleLogPresetMeal(meal)}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  {isJustLogged ? (
                    <>
                      <Check className="w-4 h-4" />
                      Logged
                    </>
                  ) : (
                    'Log to Today'
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Custom Meal Log Sheet */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3A]/45 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSaveCustomMeal}
            className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-[#DCE4F2] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                Log Custom Meal
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                aria-label="Close custom meal dialog"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4A5F7D] hover:text-[#0B1F3A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Meal Name</span>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.MEAL_TITLE_MAX}
                placeholder="e.g., Grilled Sea Bass & Greens"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm text-[#0B1F3A]"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Meal Slot</span>
              <select
                value={customSlot}
                onChange={(e) => setCustomSlot(e.target.value as MealSlot)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm text-[#0B1F3A]"
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snack">Snack</option>
              </select>
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="space-y-1 block">
                <span className="text-xs text-[#4A5F7D]">Calories</span>
                <input
                  type="number"
                  min="0"
                  max="5000"
                  value={customCalories}
                  onChange={(e) => setCustomCalories(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-2.5 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#4A5F7D]">Protein (g)</span>
                <input
                  type="number"
                  min="0"
                  max="400"
                  value={customProtein}
                  onChange={(e) => setCustomProtein(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-2.5 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#4A5F7D]">Carbs (g)</span>
                <input
                  type="number"
                  min="0"
                  max="600"
                  value={customCarbs}
                  onChange={(e) => setCustomCarbs(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-2.5 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>
              <label className="space-y-1 block">
                <span className="text-xs text-[#4A5F7D]">Fat (g)</span>
                <input
                  type="number"
                  min="0"
                  max="300"
                  value={customFat}
                  onChange={(e) => setCustomFat(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-2.5 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>
            </div>

            <div className="space-y-2">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handleCustomPhotoSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="w-full min-h-[44px] rounded-xl border border-[#DCE4F2] bg-[#F4F7FC] hover:bg-[#EBF1FA] flex items-center justify-center gap-2 text-xs font-semibold text-[#0B1F3A]"
              >
                <Camera className="w-4 h-4 text-[#1D4ED8]" />
                {customPhotoUrl ? 'Meal Photo Attached' : 'Attach Meal Photo (Optional)'}
              </button>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Notes</span>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.MEAL_NOTES_MAX}
                placeholder="Portion size or ingredients..."
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm text-[#0B1F3A]"
              />
            </label>

            <button
              type="submit"
              disabled={isSavingCustom}
              className="w-full min-h-[48px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-sm font-semibold text-white transition-colors"
            >
              {isSavingCustom ? 'Saving Meal...' : 'Save to Private Meal Log'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
