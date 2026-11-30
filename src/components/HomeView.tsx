import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Dumbbell,
  HeartHandshake,
  HeartPulse,
  Lock,
  ShieldCheck,
  Users,
  Utensils,
  Watch,
} from 'lucide-react';
import {
  COACH_WENDY_PORTRAIT,
  TRAINING_STUDIO_BANNER,
} from '../data/coachingPlans';
import {
  AppTab,
  ConsultationRequest,
  GoalTrack,
  PlansSubTab,
  SiteSettings,
  UserProfile,
} from '../types/coach';
import { formatNaira } from './MembershipModal';

interface HomeViewProps {
  isSignedIn: boolean;
  isEmailVerified: boolean;
  siteSettings: SiteSettings;
  profile: UserProfile | null;
  myConsultations: ConsultationRequest[];
  onSignIn: () => void;
  onOpenMembership: () => void;
  onNavigate: (tab: AppTab, subTab?: PlansSubTab) => void;
  onSelectTrackPreset: (track: GoalTrack) => Promise<void>;
  onSubmitConsultation: (input: {
    fullName: string;
    email: string;
    goalTrack: GoalTrack;
    preferredDate: string;
    notes: string;
  }) => Promise<void>;
}

const TRACK_DETAILS: Record<
  GoalTrack,
  {
    title: string;
    subtitle: string;
    calories: string;
    protein: string;
    steps: string;
    hydration: string;
    clinicalFocus: string;
    weeklyRoutine: string[];
  }
> = {
  'weight-loss': {
    title: 'Metabolic Weight Loss',
    subtitle: 'Steady caloric deficit paired with high-protein satiety and low-impact fat burn.',
    calories: '1,650 – 1,800 kcal',
    protein: '120 – 135 g/day',
    steps: '10,000 steps/day',
    hydration: '2,250 ml/day',
    clinicalFocus: 'Preserves lean muscle mass while lowering visceral fat and fasting glucose spikes.',
    weeklyRoutine: [
      '3x 20-min Metabolic Weight Loss Circuits',
      'Daily 10k brisk walking target synced via wearable',
      '30g protein breakfast anchor + fiber-rich dinners',
    ],
  },
  'keep-fit': {
    title: 'Keep Fit & Functional Strength',
    subtitle: 'Lean muscle tone, posture alignment, and sustainable cardiovascular endurance.',
    calories: '1,950 – 2,150 kcal',
    protein: '130 – 150 g/day',
    steps: '8,500 steps/day',
    hydration: '2,500 ml/day',
    clinicalFocus: 'Supports bone mineral density, thoracic posture, and resting heart rate efficiency.',
    weeklyRoutine: [
      '3x 25-min Keep Fit Strength & Posture sessions',
      '2x active mobility or zone-2 cardio days',
      'Balanced complex carbs timed around workouts',
    ],
  },
  'healthy-eating': {
    title: 'Preventive Health & Clean Eating',
    subtitle: 'Anti-inflammatory whole foods, gut diversity, sleep recovery, and stress regulation.',
    calories: '1,850 – 2,000 kcal',
    protein: '105 – 125 g/day',
    steps: '8,000 steps/day',
    hydration: '2,500 ml/day',
    clinicalFocus: 'Optimizes digestive comfort, daytime cognitive energy, and restorative deep sleep.',
    weeklyRoutine: [
      'Wendy’s 3-Part Navy Plate Method at every meal',
      '15-min evening mobility & diaphragmatic breathing',
      'Consistent hydration & 7.5h+ sleep tracking',
    ],
  },
};

export const HomeView: React.FC<HomeViewProps> = ({
  isSignedIn,
  isEmailVerified,
  siteSettings,
  profile,
  myConsultations,
  onSignIn,
  onOpenMembership,
  onNavigate,
  onSelectTrackPreset,
  onSubmitConsultation,
}) => {
  const [selectedTrack, setSelectedTrack] = useState<GoalTrack>('weight-loss');
  const [trackApplied, setTrackApplied] = useState(false);

  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadGoal, setLeadGoal] = useState<GoalTrack>('weight-loss');
  const [preferredDate, setPreferredDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [leadNotes, setLeadNotes] = useState('');
  const [leadError, setLeadError] = useState('');
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadSubmitted, setLeadSubmitted] = useState(false);

  const activeTrack = TRACK_DETAILS[selectedTrack];
  const monthlyPrice = formatNaira(siteSettings.monthlyPriceNgn || 20000);
  const isMemberActive = profile?.subscriptionStatus === 'active';
  const isMemberPending = profile?.subscriptionStatus === 'pending';

  const handleApplyTrack = async () => {
    if (!isSignedIn || !isEmailVerified) {
      onSignIn();
      return;
    }
    await onSelectTrackPreset(selectedTrack);
    setTrackApplied(true);
    window.setTimeout(() => setTrackApplied(false), 2000);
  };

  const handleConsultationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeadError('');
    if (!isSignedIn || !isEmailVerified) {
      onSignIn();
      return;
    }
    if (!leadName.trim()) {
      setLeadError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadEmail.trim())) {
      setLeadError('Please enter a valid email address.');
      return;
    }
    setLeadSubmitting(true);
    try {
      await onSubmitConsultation({
        fullName: leadName.trim(),
        email: leadEmail.trim(),
        goalTrack: leadGoal,
        preferredDate,
        notes: leadNotes.trim(),
      });
      setLeadSubmitted(true);
      setLeadNotes('');
    } catch (err) {
      setLeadError(err instanceof Error ? err.message : 'Unable to save consultation request.');
    } finally {
      setLeadSubmitting(false);
    }
  };

  return (
    <div className="space-y-12 pb-6">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 cw-card rounded-3xl p-6 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#1D4ED8]">
              <span>Coach Wendy Studio</span>
              <span aria-hidden="true" className="text-[#94A3B8]">·</span>
              <span className="text-[#4A5F7D]">Preventive Health &amp; Body Composition</span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#0B1F3A] leading-[1.1] text-balance">
              {siteSettings.heroHeadline}
            </h1>

            <p className="text-base sm:text-lg text-[#4A5F7D] leading-relaxed max-w-2xl">
              Coach Wendy brings personalized meal menus, guided strength and fat-loss training, wearable telemetry, and private check-in tracking together in one calm, offline-ready studio.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('today')}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              Open Daily Tracker
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenMembership}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <CreditCard className="w-4 h-4" />
              {isMemberActive
                ? 'Active Member'
                : isMemberPending
                ? 'Membership Pending'
                : `Join All-Access · ${monthlyPrice}/mo`}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('plans', 'meals')}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-[#EBF1FA] hover:bg-[#DCE7F7] text-[#0B1F3A] text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Explore Meal Menu
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-3xl overflow-hidden bg-[#0B1F3A] min-h-[340px] lg:min-h-full border border-[#DCE4F2]">
          <img
            src={COACH_WENDY_PORTRAIT}
            alt="Coach Wendy in her training studio"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/90 via-[#0B1F3A]/20 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 space-y-1">
            <div className="font-display text-lg font-semibold text-white">
              Wendy Bennett, CHC
            </div>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Metabolic Conditioning, Weight Management &amp; Preventive Nutrition Specialist
            </p>
          </div>
        </div>
      </section>

      {/* Monthly Subscription Plan Highlight (₦20,000 / month) */}
      <section className="cw-navy-panel rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="text-xs font-mono-num text-[#93C5FD]">
            {siteSettings.planTitle}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            One monthly subscription of {monthlyPrice} covers your entire coaching plan.
          </h2>
          <p className="text-sm text-[#CBD5E1] leading-relaxed max-w-2xl">
            Every active subscriber receives full access to 1-on-1 health consultation, tailored meal planning, daily guided workouts, and open participation in community accountability challenges.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {[
              { icon: HeartHandshake, title: 'Personal Consultation', desc: '1-on-1 health intake & coach review' },
              { icon: Utensils, title: 'Meal Planning Menu', desc: 'Daily fat-loss & clean-eating macros' },
              { icon: Dumbbell, title: 'Daily Workouts', desc: 'Guided routines & timer tracker' },
              { icon: Users, title: 'Community & Challenges', desc: 'Open access to streaks & leaderboard' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-white/8 border border-white/15 p-3.5 flex items-start gap-3"
                >
                  <Icon className="w-5 h-5 text-[#93C5FD] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-white">{item.title}</div>
                    <div className="text-[11px] text-[#CBD5E1]">{item.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white/10 border border-white/20 p-6 space-y-4">
          <div className="space-y-1">
            <span className="text-xs text-[#93C5FD] font-medium">Monthly Membership</span>
            <div className="font-mono-num text-4xl font-bold text-white">
              {monthlyPrice}
              <span className="text-sm font-normal text-[#CBD5E1]"> / month</span>
            </div>
          </div>

          <ul className="space-y-2 text-xs text-[#E2E8F0]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#93C5FD] shrink-0" />
              Consultation + weekly check-in feedback
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#93C5FD] shrink-0" />
              Offline meal menus &amp; daily workout studio
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#93C5FD] shrink-0" />
              Open Community &amp; Challenge leaderboard
            </li>
          </ul>

          <button
            type="button"
            onClick={onOpenMembership}
            className="w-full min-h-[48px] rounded-xl bg-white hover:bg-[#EBF1FA] text-[#0B1F3A] text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <CreditCard className="w-4 h-4 text-[#1D4ED8]" />
            {isMemberActive
              ? 'Manage Active Plan'
              : isMemberPending
              ? 'Activation Pending Review'
              : `Subscribe Monthly — ${monthlyPrice}`}
          </button>
        </div>
      </section>

      {/* 4-Column Quantitative Proof Strip */}
      <section aria-label="Coaching metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            value: '0.5–0.8 kg',
            label: 'Weekly target fat loss without metabolic crash',
          },
          {
            value: '100% Offline',
            label: 'Cached meal menus, recipes & workout timers',
          },
          {
            value: 'BLE + Export',
            label: 'Heart rate streaming & Apple/Fitbit/Garmin import',
          },
          {
            value: 'Owner-Only',
            label: 'Private photo vault & isolated client records',
          },
        ].map((metric) => (
          <div key={metric.value} className="cw-card rounded-2xl p-5 space-y-1.5">
            <div className="font-mono-num text-xl sm:text-2xl font-bold text-[#0B1F3A]">
              {metric.value}
            </div>
            <p className="text-xs text-[#4A5F7D] leading-relaxed">{metric.label}</p>
          </div>
        ))}
      </section>

      {/* Asymmetric Bento Capabilities & Healthcare Architecture */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
              Whole-person coaching &amp; preventive care
            </h2>
            <p className="text-sm text-[#4A5F7D]">
              Designed around measurable clinical habits rather than short-term guesswork.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Card 01: Navy Focal Panel */}
          <div className="lg:col-span-2 cw-navy-panel rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="text-xs font-mono-num text-[#93C5FD]">
                01. Preventive Healthcare &amp; Metabolic Rhythm
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-white">
                Cardiovascular, sleep, hydration, and glycemic balance tracked together.
              </h3>
              <p className="text-sm text-[#CBD5E1] leading-relaxed max-w-2xl">
                Weight loss and long-term vitality depend on more than calories. Coach Wendy monitors daily steps, resting and training heart rate, hydration volume, and sleep duration alongside protein-anchored meals so clients protect lean muscle, energy, and joint longevity.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/15">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#93C5FD]">
                  <HeartPulse className="w-4 h-4" />
                  <span>Cardio Telemetry</span>
                </div>
                <p className="text-xs text-[#CBD5E1]">Live BLE heart-rate &amp; recovery zones</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#93C5FD]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Joint-Safe Form</span>
                </div>
                <p className="text-xs text-[#CBD5E1]">Low-impact metabolic strength progressions</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#93C5FD]">
                  <Bell className="w-4 h-4" />
                  <span>Smart Nudges</span>
                </div>
                <p className="text-xs text-[#CBD5E1]">Scheduled morning &amp; evening push alerts</p>
              </div>
            </div>
          </div>

          {/* Card 02: Meal Plan Menu */}
          <div className="cw-card rounded-3xl overflow-hidden flex flex-col justify-between">
            <div className="aspect-[4/3] w-full bg-[#EBF1FA] overflow-hidden">
              <img
                src="/src/assets/images/meal_salmon_quinoa_1796037133902.jpg"
                alt="Seared wild salmon and quinoa meal"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="text-xs font-mono-num text-[#1D4ED8]">
                  02. Nutrition &amp; Meal Menu
                </div>
                <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                  Protein-first whole food menus
                </h3>
                <p className="text-sm text-[#4A5F7D] leading-relaxed">
                  Breakfasts, lunches, dinners, and smart snacks with exact macros and one-tap daily logging.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('plans', 'meals')}
                className="min-h-[44px] w-full rounded-xl bg-[#EBF1FA] hover:bg-[#DCE7F7] text-[#0B1F3A] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Utensils className="w-4 h-4 text-[#1D4ED8]" />
                View Meal Menu
              </button>
            </div>
          </div>

          {/* Card 03: Studio Training */}
          <div className="cw-card rounded-3xl overflow-hidden flex flex-col justify-between">
            <div className="aspect-[16/10] w-full bg-[#EBF1FA] overflow-hidden">
              <img
                src={TRAINING_STUDIO_BANNER}
                alt="Guided strength training studio"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="text-xs font-mono-num text-[#1D4ED8]">
                  03. Guided Training
                </div>
                <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                  Timed fat-burn &amp; posture workouts
                </h3>
                <p className="text-sm text-[#4A5F7D] leading-relaxed">
                  Built-in interval timers with form cues and automatic calorie &amp; active-minute sync.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('plans', 'train')}
                className="min-h-[44px] w-full rounded-xl bg-[#EBF1FA] hover:bg-[#DCE7F7] text-[#0B1F3A] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Dumbbell className="w-4 h-4 text-[#1D4ED8]" />
                Open Training Studio
              </button>
            </div>
          </div>

          {/* Card 04: Vault, Wearables & Community */}
          <div className="lg:col-span-2 cw-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-2">
              <div className="text-xs font-mono-num text-[#1D4ED8]">
                04. Connected Ecosystem &amp; Accountability
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#0B1F3A]">
                Private check-in vault, wearable sync, and friendly community challenges.
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => onNavigate('today')}
                className="text-left rounded-2xl bg-[#F4F7FC] hover:bg-[#EBF1FA] border border-[#DCE4F2] p-4 space-y-2 transition-colors"
              >
                <Watch className="w-5 h-5 text-[#1D4ED8]" />
                <div className="text-sm font-semibold text-[#0B1F3A]">Wearable Sync</div>
                <p className="text-xs text-[#4A5F7D]">
                  Connect Bluetooth heart rate monitors or import Apple Health, Fitbit &amp; Garmin exports.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('vault')}
                className="text-left rounded-2xl bg-[#F4F7FC] hover:bg-[#EBF1FA] border border-[#DCE4F2] p-4 space-y-2 transition-colors"
              >
                <Lock className="w-5 h-5 text-[#1D4ED8]" />
                <div className="text-sm font-semibold text-[#0B1F3A]">Private Photo Vault</div>
                <p className="text-xs text-[#4A5F7D]">
                  Compare front, side, and back progress photos privately with owner-only rules.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('community')}
                className="text-left rounded-2xl bg-[#F4F7FC] hover:bg-[#EBF1FA] border border-[#DCE4F2] p-4 space-y-2 transition-colors"
              >
                <Users className="w-5 h-5 text-[#1D4ED8]" />
                <div className="text-sm font-semibold text-[#0B1F3A]">Challenge Board</div>
                <p className="text-xs text-[#4A5F7D]">
                  Join 7-to-21 day streaks, track rankings, and send cheers to fellow participants.
                </p>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Coaching Track Explorer */}
      <section className="cw-card rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F3A]">
              Choose your coaching protocol
            </h2>
            <p className="text-sm text-[#4A5F7D]">
              Preview daily healthcare and nutrition targets before applying them to your profile.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] overflow-x-auto">
            {(
              [
                { id: 'weight-loss', label: 'Weight Loss' },
                { id: 'keep-fit', label: 'Keep Fit' },
                { id: 'healthy-eating', label: 'Preventive Health' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTrack(t.id)}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedTrack === t.id
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-2 border-t border-[#DCE4F2]">
          <div className="lg:col-span-7 space-y-4">
            <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
              {activeTrack.title}
            </h3>
            <p className="text-sm text-[#4A5F7D] leading-relaxed">{activeTrack.subtitle}</p>
            <p className="text-xs text-[#1D4ED8] font-medium leading-relaxed">
              Clinical Focus: {activeTrack.clinicalFocus}
            </p>

            <ul className="space-y-2 text-sm text-[#0B1F3A]">
              {activeTrack.weeklyRoutine.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Activity className="w-4 h-4 text-[#1D4ED8] mt-0.5 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-[#F4F7FC] border border-[#DCE4F2] p-5 space-y-4">
            <div className="grid grid-cols-2 gap-3 font-mono-num">
              <div>
                <span className="text-[11px] text-[#4A5F7D] block">Daily Intake</span>
                <span className="text-sm font-semibold text-[#0B1F3A]">{activeTrack.calories}</span>
              </div>
              <div>
                <span className="text-[11px] text-[#4A5F7D] block">Protein Target</span>
                <span className="text-sm font-semibold text-[#1D4ED8]">{activeTrack.protein}</span>
              </div>
              <div>
                <span className="text-[11px] text-[#4A5F7D] block">Movement</span>
                <span className="text-sm font-semibold text-[#0B1F3A]">{activeTrack.steps}</span>
              </div>
              <div>
                <span className="text-[11px] text-[#4A5F7D] block">Hydration</span>
                <span className="text-sm font-semibold text-[#0B1F3A]">{activeTrack.hydration}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleApplyTrack}
              className="w-full min-h-[44px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {trackApplied ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Applied to Your Profile
                </>
              ) : isSignedIn && isEmailVerified ? (
                'Apply Protocol to My Tracker'
              ) : (
                'Sign In to Apply Protocol'
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Consultation / Health Intake Request */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-3">
          <h2 className="font-display text-2xl font-bold text-[#0B1F3A] tracking-tight">
            Book a 1-on-1 personal consultation
          </h2>
          <p className="text-sm text-[#4A5F7D] leading-relaxed">
            Included in your {monthlyPrice}/month Coach Wendy subscription. Share your primary health objective, preferred consultation date, and dietary notes for Wendy to review in real time.
          </p>

          {myConsultations.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="text-xs font-semibold text-[#0B1F3A]">Your Consultation Status</div>
              {myConsultations.slice(0, 2).map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-white border border-[#DCE4F2] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[#0B1F3A] font-semibold">
                      <CalendarClock className="w-3.5 h-3.5 inline mr-1 text-[#1D4ED8]" />
                      {c.preferredDate}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#EBF1FA] text-[#1D4ED8] font-semibold uppercase text-[10px]">
                      {c.status}
                    </span>
                  </div>
                  {c.coachNotes && (
                    <p className="text-[#4A5F7D]">Coach Wendy: {c.coachNotes}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 cw-card rounded-3xl p-6 sm:p-8">
          {!siteSettings.consultationBookingOpen ? (
            <div className="py-6 text-sm text-[#4A5F7D]">
              New consultation slots are temporarily paused by Coach Wendy. Check back soon or open your Daily Tracker.
            </div>
          ) : leadSubmitted ? (
            <div className="space-y-3 py-4">
              <div className="flex items-center gap-2 text-[#1D4ED8] font-semibold text-base">
                <CheckCircle2 className="w-5 h-5" />
                <span>Consultation request saved</span>
              </div>
              <p className="text-sm text-[#4A5F7D] leading-relaxed">
                Thank you, {leadName}. Coach Wendy can now see your {leadGoal.replace('-', ' ')} consultation request for {preferredDate} in her studio portal.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLeadSubmitted(false);
                  onNavigate('today');
                }}
                className="min-h-[44px] px-5 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold"
              >
                Go to Daily Tracker
              </button>
            </div>
          ) : (
            <form onSubmit={handleConsultationSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-[#4A5F7D]">Full Name</span>
                  <input
                    type="text"
                    required
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="Jordan Taylor"
                    className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm text-[#0B1F3A] focus:outline-none focus:border-[#1D4ED8]"
                  />
                </label>
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-[#4A5F7D]">Email Address</span>
                  <input
                    type="email"
                    required
                    value={leadEmail}
                    onChange={(e) => setLeadEmail(e.target.value)}
                    placeholder="jordan@example.com"
                    className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm text-[#0B1F3A] focus:outline-none focus:border-[#1D4ED8]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-[#4A5F7D]">Primary Focus</span>
                  <select
                    value={leadGoal}
                    onChange={(e) => setLeadGoal(e.target.value as GoalTrack)}
                    className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm text-[#0B1F3A]"
                  >
                    <option value="weight-loss">Sustainable Weight Loss</option>
                    <option value="keep-fit">Keep Fit &amp; Functional Strength</option>
                    <option value="healthy-eating">Preventive Health &amp; Clean Eating</option>
                  </select>
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-medium text-[#4A5F7D]">Preferred Date</span>
                  <input
                    type="date"
                    required
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm font-mono-num text-[#0B1F3A]"
                  />
                </label>
              </div>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Health Notes or Questions</span>
                <textarea
                  rows={2}
                  value={leadNotes}
                  onChange={(e) => setLeadNotes(e.target.value)}
                  placeholder="Any dietary preferences, wearable device, or schedule notes..."
                  className="w-full rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] p-3.5 text-sm text-[#0B1F3A] focus:outline-none focus:border-[#1D4ED8]"
                />
              </label>

              {leadError && <p className="text-xs text-rose-600">{leadError}</p>}

              <button
                type="submit"
                disabled={leadSubmitting}
                className="min-h-[48px] px-6 rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                {!isSignedIn || !isEmailVerified
                  ? 'Sign In to Book Consultation'
                  : leadSubmitting
                  ? 'Saving Request...'
                  : 'Submit Consultation Request'}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="pt-8 border-t border-[#DCE4F2] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#4A5F7D]">
        <div className="space-y-1">
          <span className="font-display font-semibold text-[#0B1F3A]">Coach Wendy</span>
          <p>
            Preventive nutrition &amp; fitness coaching. Coaching guidance complements routine medical care.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => onNavigate('today')} className="hover:text-[#0B1F3A]">
            Tracker
          </button>
          <button type="button" onClick={() => onNavigate('plans', 'meals')} className="hover:text-[#0B1F3A]">
            Meal Menu
          </button>
          <button type="button" onClick={() => onNavigate('plans', 'train')} className="hover:text-[#0B1F3A]">
            Training
          </button>
          <button type="button" onClick={() => onNavigate('vault')} className="hover:text-[#0B1F3A]">
            Vault
          </button>
          <button type="button" onClick={() => onNavigate('community')} className="hover:text-[#0B1F3A]">
            Community
          </button>
        </div>
      </footer>
    </div>
  );
};
