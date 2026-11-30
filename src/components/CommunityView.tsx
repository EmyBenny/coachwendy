import React, { useState } from 'react';
import { Award, Flame, HandMetal, Plus, Send, Users, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  Challenge,
  ChallengeCheer,
  ChallengeParticipant,
  GoalTrack,
} from '../types/coach';

interface CommunityViewProps {
  isSignedIn: boolean;
  currentUid: string | null;
  onSignIn: () => void;
  challenges: Challenge[];
  activeChallengeId: string;
  onSelectChallenge: (id: string) => void;
  participants: ChallengeParticipant[];
  cheers: ChallengeCheer[];
  onJoinChallenge: (challengeId: string) => Promise<void>;
  onCheckInChallenge: (
    challengeId: string,
    progressDelta: number,
    pointsDelta: number
  ) => Promise<void>;
  onCheerParticipant: (challengeId: string, targetUid: string) => Promise<void>;
  onPostCheer: (challengeId: string, message: string) => Promise<void>;
  onCreateChallenge: (input: {
    title: string;
    description: string;
    category: GoalTrack;
    goalTarget: number;
    unit: string;
    durationDays: number;
  }) => Promise<void>;
}

export const CommunityView: React.FC<CommunityViewProps> = ({
  isSignedIn,
  currentUid,
  onSignIn,
  challenges,
  activeChallengeId,
  onSelectChallenge,
  participants,
  cheers,
  onJoinChallenge,
  onCheckInChallenge,
  onCheerParticipant,
  onPostCheer,
  onCreateChallenge,
}) => {
  const [cheerInput, setCheerInput] = useState('');
  const [postingCheer, setPostingCheer] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState<GoalTrack>('keep-fit');
  const [newTarget, setNewTarget] = useState('14');
  const [newUnit, setNewUnit] = useState('days');
  const [newDuration, setNewDuration] = useState('14');

  const activeChallenge =
    challenges.find((c) => c.id === activeChallengeId) || challenges[0] || null;

  const isJoined = Boolean(
    currentUid && participants.some((p) => p.uid === currentUid)
  );

  const handleSendCheer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChallenge || !cheerInput.trim()) return;
    setPostingCheer(true);
    try {
      await onPostCheer(activeChallenge.id, cheerInput);
      setCheerInput('');
    } finally {
      setPostingCheer(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await onCreateChallenge({
      title: newTitle,
      description: newDesc,
      category: newCategory,
      goalTarget: Number(newTarget) || 14,
      unit: newUnit,
      durationDays: Number(newDuration) || 14,
    });
    setNewTitle('');
    setNewDesc('');
    setShowCreateModal(false);
  };

  if (!isSignedIn) {
    return (
      <section className="cw-card rounded-3xl p-8 text-center space-y-4 max-w-lg mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#EBF1FA] mx-auto flex items-center justify-center">
          <Users className="w-5 h-5 text-[#1D4ED8]" />
        </div>
        <h2 className="font-display text-lg font-semibold text-[#0B1F3A]">
          Coach Wendy Community Challenge Board
        </h2>
        <p className="text-sm text-[#4A5F7D] leading-relaxed">
          Sign in with Google to join active 7-day, 14-day, and 21-day accountability challenges, track your streak on the leaderboard, and cheer on fellow clients.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-white text-sm font-semibold transition-colors"
        >
          Sign in to Join Challenges
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Challenge Selector Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {challenges.map((ch) => {
            const active = ch.id === activeChallenge?.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onSelectChallenge(ch.id)}
                className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-[#0B1F3A] border-[#0B1F3A] text-white'
                    : 'bg-white border-[#DCE4F2] text-[#4A5F7D] hover:text-[#0B1F3A]'
                }`}
              >
                {ch.title}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#C6D6EE] bg-[#EBF1FA] hover:bg-[#DCE7F7] px-4 text-xs font-semibold text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 text-[#1D4ED8]" />
          New Challenge
        </button>
      </div>

      {activeChallenge && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-6">
            <section className="cw-navy-panel rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="text-xs text-[#93C5FD] capitalize font-mono-num">
                    {activeChallenge.category.replace('-', ' ')} · {activeChallenge.durationDays} days · Target {activeChallenge.goalTarget} {activeChallenge.unit}
                  </div>
                  <h2 className="font-display text-xl font-bold text-white">
                    {activeChallenge.title}
                  </h2>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    {activeChallenge.description}
                  </p>
                </div>

                {isJoined ? (
                  <button
                    type="button"
                    onClick={() => onCheckInChallenge(activeChallenge.id, 1, 15)}
                    className="min-h-[44px] px-5 rounded-xl bg-white hover:bg-[#EBF1FA] text-[#0B1F3A] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    Log Check-In (+15 pts)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onJoinChallenge(activeChallenge.id)}
                    className="min-h-[44px] px-5 rounded-xl bg-white hover:bg-[#EBF1FA] text-[#0B1F3A] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    Join Challenge
                  </button>
                )}
              </div>
            </section>

            {/* Leaderboard */}
            <section className="cw-card rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#DCE4F2] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#1D4ED8]" />
                  <h3 className="font-display text-base font-semibold text-[#0B1F3A]">
                    Accountability Leaderboard
                  </h3>
                </div>
                <span className="text-xs text-[#4A5F7D] font-mono-num">
                  {participants.length} active
                </span>
              </div>

              {participants.length === 0 ? (
                <div className="p-6 text-sm text-[#4A5F7D]">
                  Be the first client to join this challenge and set the pace.
                </div>
              ) : (
                <div className="divide-y divide-[#DCE4F2]">
                  {participants.map((member, index) => {
                    const isMe = member.uid === currentUid;
                    return (
                      <div
                        key={member.uid}
                        className="px-5 py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span className="font-mono-num text-sm font-bold text-[#1D4ED8] w-6 shrink-0">
                            #{index + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#0B1F3A] truncate">
                              {member.displayName} {isMe ? '(You)' : ''}
                            </div>
                            <div className="text-xs text-[#4A5F7D] font-mono-num flex items-center gap-2">
                              <span className="inline-flex items-center gap-1">
                                <Flame className="w-3 h-3 text-[#1D4ED8]" />
                                {member.streakDays}d streak
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {member.progressValue} / {activeChallenge.goalTarget} {activeChallenge.unit}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono-num text-sm font-bold text-[#0B1F3A]">
                            {member.points} pts
                          </span>
                          {!isMe && (
                            <button
                              type="button"
                              onClick={() =>
                                onCheerParticipant(activeChallenge.id, member.uid)
                              }
                              title="Send High-Five"
                              className="min-h-[38px] px-2.5 rounded-lg border border-[#DCE4F2] bg-[#F4F7FC] hover:bg-[#EBF1FA] text-xs font-mono-num font-semibold text-[#1D4ED8] flex items-center gap-1 transition-colors"
                            >
                              <HandMetal className="w-3.5 h-3.5" />
                              {member.cheersReceived}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Team Motivation Feed */}
          <section className="lg:col-span-5 cw-card rounded-2xl p-5 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#0B1F3A]">
              Team Motivation Feed
            </h3>

            <form onSubmit={handleSendCheer} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.CHEER_MSG_MAX}
                placeholder="Share a win or cheer on the group..."
                value={cheerInput}
                onChange={(e) => setCheerInput(e.target.value)}
                className="flex-1 min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm text-[#0B1F3A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8]"
              />
              <button
                type="submit"
                disabled={postingCheer || !cheerInput.trim()}
                aria-label="Post encouragement"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] disabled:opacity-50 text-white flex items-center justify-center transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>

            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {cheers.length === 0 ? (
                <p className="text-xs text-[#4A5F7D]">
                  No check-in notes yet. Drop the first note to motivate the team.
                </p>
              ) : (
                cheers.map((post) => (
                  <div
                    key={post.id}
                    className="rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] p-3.5 space-y-1"
                  >
                    <div className="text-xs font-semibold text-[#1D4ED8]">
                      {post.authorName}
                    </div>
                    <p className="text-sm text-[#0B1F3A] leading-relaxed">
                      {post.message}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* Create Challenge Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3A]/45 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-[#DCE4F2] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                Launch Community Challenge
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close new challenge dialog"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4A5F7D] hover:text-[#0B1F3A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Challenge Title</span>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.CHALLENGE_TITLE_MAX}
                placeholder="e.g., 10-Day Morning Walk Club"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm text-[#0B1F3A]"
              />
            </label>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Goal Description</span>
              <textarea
                rows={2}
                required
                maxLength={BLUEPRINT_LIMITS.CHALLENGE_DESC_MAX}
                placeholder="Walk 30 minutes before breakfast and check in daily."
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="w-full rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] p-3 text-sm text-[#0B1F3A]"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Category</span>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as GoalTrack)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm text-[#0B1F3A]"
                >
                  <option value="weight-loss">Weight Loss</option>
                  <option value="keep-fit">Keep Fit</option>
                  <option value="healthy-eating">Healthy Eating</option>
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Duration (days)</span>
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={newDuration}
                  onChange={(e) => setNewDuration(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Goal Target</span>
                <input
                  type="number"
                  min="1"
                  max="100000"
                  value={newTarget}
                  onChange={(e) => setNewTarget(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Unit</span>
                <input
                  type="text"
                  maxLength={30}
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm text-[#0B1F3A]"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-sm font-semibold text-white transition-colors"
            >
              Publish Challenge
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
