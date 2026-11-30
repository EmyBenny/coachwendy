import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Dumbbell,
  HeartHandshake,
  ShieldCheck,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import {
  PaymentMethodType,
  SiteSettings,
  SubscriptionRecord,
  UserProfile,
} from '../types/coach';

interface MembershipModalProps {
  isOpen: boolean;
  onClose: () => void;
  isSignedIn: boolean;
  isEmailVerified: boolean;
  siteSettings: SiteSettings;
  profile: UserProfile | null;
  mySubscriptions: SubscriptionRecord[];
  onOpenAuth: () => void;
  onRequestSubscription: (
    paymentMethod: PaymentMethodType,
    paymentReference: string
  ) => Promise<void>;
}

export function formatNaira(amount: number): string {
  return `₦${Number(amount || 20000).toLocaleString('en-NG')}`;
}

export const MembershipModal: React.FC<MembershipModalProps> = ({
  isOpen,
  onClose,
  isSignedIn,
  isEmailVerified,
  siteSettings,
  profile,
  mySubscriptions,
  onOpenAuth,
  onRequestSubscription,
}) => {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('bank-transfer');
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const isActive = profile?.subscriptionStatus === 'active';
  const latestPending = mySubscriptions.find((s) => s.status === 'pending');
  const priceLabel = formatNaira(siteSettings.monthlyPriceNgn || 20000);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isSignedIn || !isEmailVerified) {
      onOpenAuth();
      return;
    }
    if (!paymentReference.trim()) {
      setError('Enter your transfer reference or transaction receipt code.');
      return;
    }
    setSubmitting(true);
    try {
      await onRequestSubscription(paymentMethod, paymentReference.trim());
      setPaymentReference('');
      setSubmittedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit subscription request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3A]/55 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white border border-[#DCE4F2] shadow-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-mono-num font-semibold uppercase tracking-wider text-[#1D4ED8]">
              Monthly All-Access Coaching
            </span>
            <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
              {siteSettings.planTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close membership modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#4A5F7D] hover:text-[#0B1F3A]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="cw-navy-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <div className="font-mono-num text-3xl font-bold text-white">
                {priceLabel}
                <span className="text-sm font-normal text-[#93C5FD]"> / month</span>
              </div>
              <p className="text-xs text-[#CBD5E1] mt-1">
                Complete monthly health coaching membership
              </p>
            </div>
            {isActive && (
              <span className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold">
                Active
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#E2E8F0] pt-2 border-t border-white/15">
            <div className="flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-[#93C5FD] shrink-0" />
              <span>1-on-1 Health Consultation</span>
            </div>
            <div className="flex items-center gap-2">
              <Utensils className="w-4 h-4 text-[#93C5FD] shrink-0" />
              <span>Personalized Meal Planning</span>
            </div>
            <div className="flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-[#93C5FD] shrink-0" />
              <span>Daily Guided Workouts</span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#93C5FD] shrink-0" />
              <span>Open Community &amp; Challenges</span>
            </div>
          </div>
        </div>

        {isActive ? (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-1.5 text-xs text-emerald-900">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Your {priceLabel}/month membership is active
            </div>
            <p className="text-emerald-800">
              {profile?.subscriptionExpiresAt
                ? `Valid through ${profile.subscriptionExpiresAt}. You have full access to consultation, meal plans, daily workouts, and community challenges.`
                : 'You have full access to consultation, meal plans, daily workouts, and community challenges.'}
            </p>
          </div>
        ) : latestPending || submittedNotice ? (
          <div className="rounded-2xl bg-[#EBF1FA] border border-[#C6D6EE] p-4 space-y-2 text-xs text-[#0B1F3A]">
            <div className="flex items-center gap-2 font-semibold text-sm text-[#1D4ED8]">
              <Clock className="w-4 h-4" />
              Subscription Request Submitted ({priceLabel}/mo)
            </div>
            <p className="text-[#4A5F7D] leading-relaxed">
              Coach Wendy is reviewing your payment reference
              {latestPending?.paymentReference ? ` (${latestPending.paymentReference})` : ''}. Once confirmed in the Admin Portal, your All-Access plan activates immediately across all devices.
            </p>
          </div>
        ) : !isSignedIn || !isEmailVerified ? (
          <div className="space-y-3">
            <p className="text-xs text-[#4A5F7D] leading-relaxed">
              Sign in and verify your email first so Coach Wendy can link your {priceLabel}/month subscription directly to your account.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="w-full min-h-[48px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-[#93C5FD]" />
              Sign In or Register to Subscribe
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] p-3.5 text-xs text-[#4A5F7D] space-y-1">
              <div className="font-semibold text-[#0B1F3A]">
                How to activate your {priceLabel} / month plan
              </div>
              <p>
                Choose Bank Transfer or Card Checkout, complete your {priceLabel} monthly payment, and submit your transaction reference below for Coach Wendy to confirm.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('bank-transfer')}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                  paymentMethod === 'bank-transfer'
                    ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                    : 'bg-[#F4F7FC] text-[#0B1F3A] border-[#DCE4F2]'
                }`}
              >
                Bank Transfer
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('card-checkout')}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                  paymentMethod === 'card-checkout'
                    ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                    : 'bg-[#F4F7FC] text-[#0B1F3A] border-[#DCE4F2]'
                }`}
              >
                Card / Online Pay
              </button>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">
                Payment Reference / Receipt Note
              </span>
              <input
                type="text"
                required
                maxLength={120}
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="e.g. GTB-TRF-849201 or Card Ref"
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3.5 text-sm text-[#0B1F3A]"
              />
            </label>

            {error && <p className="text-xs text-rose-600">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <CreditCard className="w-4 h-4" />
              {submitting ? 'Submitting...' : `Submit ${priceLabel}/mo Activation`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
