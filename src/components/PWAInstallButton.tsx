import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWA';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-[#EBF1FA] hover:bg-[#DCE7F7] border border-[#C6D6EE] px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4 text-[#1D4ED8]" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-[#EBF1FA] hover:bg-[#DCE7F7] border border-[#C6D6EE] px-3 py-2 text-xs font-semibold text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 text-[#1D4ED8]" />
          Install
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1F3A]/45 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white border border-[#DCE4F2] shadow-2xl p-6 space-y-4">
              <div className="w-10 h-1 bg-[#DCE4F2] rounded-full mx-auto sm:hidden" />
              <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                Install Coach Wendy
              </h3>
              <p className="text-sm text-[#4A5F7D] leading-relaxed">
                1. Tap the <strong className="text-[#0B1F3A]">Share</strong> button in your Safari toolbar.
                <br />
                2. Scroll down and select{' '}
                <strong className="text-[#0B1F3A]">Add to Home Screen</strong> for offline access to your plans.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] hover:bg-[#14325C] text-sm font-medium text-white transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
