import React, { useRef, useState } from 'react';
import { Camera, Lock, Trash2, Upload, X } from 'lucide-react';
import { compressImageToDataUrl } from '../lib/imageCompression';
import {
  BLUEPRINT_LIMITS,
  MealLog,
  PhotoAngle,
  ProgressPhoto,
} from '../types/coach';

interface VaultViewProps {
  isSignedIn: boolean;
  onSignIn: () => void;
  selectedDateId: string;
  currentWeightKg: number;
  progressPhotos: ProgressPhoto[];
  mealLogs: MealLog[];
  onAddProgressPhoto: (input: {
    dateId: string;
    angle: PhotoAngle;
    weightKg: number;
    caption: string;
    imageDataUrl: string;
  }) => Promise<void>;
  onDeleteProgressPhoto: (photoId: string) => Promise<void>;
  onDeleteMealLog: (logId: string) => Promise<void>;
}

export const VaultView: React.FC<VaultViewProps> = ({
  isSignedIn,
  onSignIn,
  selectedDateId,
  currentWeightKg,
  progressPhotos,
  mealLogs,
  onAddProgressPhoto,
  onDeleteProgressPhoto,
  onDeleteMealLog,
}) => {
  const [subTab, setSubTab] = useState<'photos' | 'meals'>('photos');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [angle, setAngle] = useState<PhotoAngle>('front');
  const [weightKg, setWeightKg] = useState(String(currentWeightKg));
  const [caption, setCaption] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const [compareLeftId, setCompareLeftId] = useState<string>('');
  const [compareRightId, setCompareRightId] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const compressed = await compressImageToDataUrl(
        file,
        BLUEPRINT_LIMITS.PROGRESS_PHOTO_MAX_CHARS - 10000,
        900
      );
      setPreviewDataUrl(compressed);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to process selected photo.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    if (!previewDataUrl) {
      setUploadError('Select a progress photo first.');
      return;
    }
    setUploading(true);
    try {
      await onAddProgressPhoto({
        dateId: selectedDateId,
        angle,
        weightKg: Number(weightKg) || currentWeightKg,
        caption,
        imageDataUrl: previewDataUrl,
      });
      setPreviewDataUrl('');
      setCaption('');
      setShowUploadModal(false);
    } finally {
      setUploading(false);
    }
  };

  const leftPhoto =
    progressPhotos.find((p) => p.id === compareLeftId) ||
    progressPhotos[progressPhotos.length - 1];
  const rightPhoto =
    progressPhotos.find((p) => p.id === compareRightId) || progressPhotos[0];

  if (!isSignedIn) {
    return (
      <section className="cw-card rounded-3xl p-8 text-center space-y-4 max-w-lg mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#EBF1FA] mx-auto flex items-center justify-center">
          <Lock className="w-5 h-5 text-[#1D4ED8]" />
        </div>
        <h2 className="font-display text-lg font-semibold text-[#0B1F3A]">
          Private Progress &amp; Meal Vault
        </h2>
        <p className="text-sm text-[#4A5F7D] leading-relaxed">
          Progress photos and personal meal logs are isolated under owner-only security rules. Sign in with Google to access your encrypted vault.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-white text-sm font-semibold transition-colors"
        >
          Sign in with Google
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="cw-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#1D4ED8]" />
            <h2 className="font-display text-lg font-semibold text-[#0B1F3A]">
              Private Vault
            </h2>
          </div>
          <p className="text-xs text-[#4A5F7D]">
            Only visible to your signed-in account · Automatically compressed for offline-ready sync
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F4F7FC] border border-[#DCE4F2]">
            <button
              type="button"
              onClick={() => setSubTab('photos')}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                subTab === 'photos'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
              }`}
            >
              Photos ({progressPhotos.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('meals')}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                subTab === 'meals'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-[#4A5F7D] hover:text-[#0B1F3A]'
              }`}
            >
              Meal Logs ({mealLogs.length})
            </button>
          </div>

          {subTab === 'photos' && (
            <button
              type="button"
              onClick={() => {
                setWeightKg(String(currentWeightKg));
                setShowUploadModal(true);
              }}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              Add Photo
            </button>
          )}
        </div>
      </section>

      {subTab === 'photos' ? (
        progressPhotos.length === 0 ? (
          <div className="cw-card rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm text-[#4A5F7D]">
              No progress check-in photos saved yet. Upload a front, side, or back check-in photo to track visual transformation alongside your weight.
            </p>
            <button
              type="button"
              onClick={() => setShowUploadModal(true)}
              className="min-h-[44px] px-5 rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-white text-xs font-semibold transition-colors"
            >
              Upload First Progress Photo
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {progressPhotos.length >= 2 && leftPhoto && rightPhoto && (
              <section className="cw-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-[#0B1F3A]">
                    Side-by-Side Comparison
                  </h3>
                  <span className="font-mono-num text-xs font-semibold text-[#1D4ED8]">
                    Net change: {(rightPhoto.weightKg - leftPhoto.weightKg) >= 0 ? '+' : ''}
                    {(rightPhoto.weightKg - leftPhoto.weightKg).toFixed(1)} kg
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {[
                    {
                      label: 'Earlier',
                      photo: leftPhoto,
                      selected: leftPhoto.id,
                      onSelect: setCompareLeftId,
                    },
                    {
                      label: 'Latest',
                      photo: rightPhoto,
                      selected: rightPhoto.id,
                      onSelect: setCompareRightId,
                    },
                  ].map((slot) => (
                    <div key={slot.label} className="space-y-2">
                      <select
                        value={slot.selected}
                        onChange={(e) => slot.onSelect(e.target.value)}
                        aria-label={`${slot.label} comparison photo`}
                        className="w-full min-h-[40px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-2.5 text-xs text-[#0B1F3A]"
                      >
                        {progressPhotos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.dateId} · {p.angle} ({p.weightKg.toFixed(1)} kg)
                          </option>
                        ))}
                      </select>
                      <div className="aspect-[3/4] rounded-xl overflow-hidden bg-[#F4F7FC] border border-[#DCE4F2]">
                        <img
                          src={slot.photo.imageDataUrl}
                          alt={`${slot.photo.dateId} ${slot.photo.angle} progress`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="text-xs font-mono-num text-[#4A5F7D]">
                        {slot.photo.dateId} · {slot.photo.weightKg.toFixed(1)} kg
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {progressPhotos.map((photo) => (
                <article
                  key={photo.id}
                  className="cw-card rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div className="aspect-[3/4] bg-[#F4F7FC] overflow-hidden">
                    <img
                      src={photo.imageDataUrl}
                      alt={`${photo.angle} progress on ${photo.dateId}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono-num text-[#0B1F3A] font-semibold">
                      <span>{photo.dateId}</span>
                      <span className="text-[#1D4ED8]">{photo.weightKg.toFixed(1)} kg</span>
                    </div>
                    <div className="text-xs text-[#4A5F7D] capitalize">
                      {photo.angle} view{photo.caption ? ` · ${photo.caption}` : ''}
                    </div>
                    {confirmDeleteId === photo.id ? (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteProgressPhoto(photo.id);
                            setConfirmDeleteId(null);
                          }}
                          className="flex-1 min-h-[36px] rounded-lg bg-rose-600 text-white text-xs font-semibold"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="flex-1 min-h-[36px] rounded-lg bg-[#EBF1FA] text-[#0B1F3A] text-xs font-medium"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(photo.id)}
                        className="w-full min-h-[36px] rounded-lg border border-[#DCE4F2] hover:bg-[#F4F7FC] text-xs text-[#4A5F7D] hover:text-[#0B1F3A] flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )
      ) : mealLogs.length === 0 ? (
        <div className="cw-card rounded-2xl p-8 text-center">
          <p className="text-sm text-[#4A5F7D]">
            No meal logs recorded yet. Log dishes from the Plans menu to build your nutrition history.
          </p>
        </div>
      ) : (
        <div className="cw-card rounded-2xl divide-y divide-[#DCE4F2]">
          {mealLogs.map((log) => (
            <div
              key={log.id}
              className="p-4 sm:p-5 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                {log.photoDataUrl && (
                  <img
                    src={log.photoDataUrl}
                    alt={log.title}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#DCE4F2]"
                  />
                )}
                <div className="min-w-0 space-y-1">
                  <div className="text-xs text-[#4A5F7D] font-mono-num capitalize">
                    {log.dateId} · {log.mealSlot}
                  </div>
                  <div className="text-sm font-semibold text-[#0B1F3A] truncate">
                    {log.title}
                  </div>
                  <div className="text-xs font-mono-num text-[#1D4ED8] font-medium">
                    {log.calories} kcal · {log.proteinG}g P · {log.carbsG}g C · {log.fatG}g F
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteMealLog(log.id)}
                aria-label={`Delete ${log.title}`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4A5F7D] hover:text-rose-600 hover:bg-[#F4F7FC] transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Upload Progress Photo Sheet */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3A]/45 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSavePhoto}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-[#DCE4F2] shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                Store Private Progress Photo
              </h3>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                aria-label="Close progress photo modal"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4A5F7D] hover:text-[#0B1F3A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {previewDataUrl ? (
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#F4F7FC] border border-[#DCE4F2]">
                <img
                  src={previewDataUrl}
                  alt="Progress preview"
                  className="w-full h-full object-contain"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute bottom-3 right-3 min-h-[36px] px-3 rounded-lg bg-white/95 text-xs font-semibold text-[#0B1F3A] border border-[#DCE4F2]"
                >
                  Replace
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full h-36 rounded-2xl border border-dashed border-[#C6D6EE] bg-[#F4F7FC] hover:bg-[#EBF1FA] flex flex-col items-center justify-center gap-2 text-xs text-[#4A5F7D] transition-colors"
              >
                <Upload className="w-5 h-5 text-[#1D4ED8]" />
                <span>Choose Photo from Camera Roll</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Pose Angle</span>
                <select
                  value={angle}
                  onChange={(e) => setAngle(e.target.value as PhotoAngle)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm text-[#0B1F3A]"
                >
                  <option value="front">Front</option>
                  <option value="side">Side</option>
                  <option value="back">Back</option>
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs font-medium text-[#4A5F7D]">Weight (kg)</span>
                <input
                  type="number"
                  step="0.1"
                  min="30"
                  max="300"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm font-mono-num text-[#0B1F3A]"
                />
              </label>
            </div>

            <label className="space-y-1.5 block">
              <span className="text-xs font-medium text-[#4A5F7D]">Milestone Caption</span>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.PROGRESS_CAPTION_MAX}
                placeholder="Week 4 morning check-in..."
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F4F7FC] border border-[#DCE4F2] px-3 text-sm text-[#0B1F3A]"
              />
            </label>

            {uploadError && <p className="text-xs text-rose-600">{uploadError}</p>}

            <button
              type="submit"
              disabled={uploading}
              className="w-full min-h-[48px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] disabled:opacity-60 text-sm font-semibold text-white transition-colors"
            >
              {uploading ? 'Encrypting & Saving...' : 'Save to Private Vault'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
