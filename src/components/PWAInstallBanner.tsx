import React, {useState} from 'react';
import {Download, Share, PlusSquare, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({variant = 'compact'}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="rounded-2xl border border-[#E7DCE3] bg-white px-4 py-3.5 text-sm text-[#5E3A50]">
          Poli is installed on your device home screen.
        </div>
      );
    }
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={handleTrigger}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E4D6DF] bg-white px-3 text-xs font-semibold text-[#360725] transition-colors hover:bg-[#FFF1F6] hover:border-[#F2B8CF] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-[#D91B60]" />
          <span>Install app</span>
        </button>
      ) : (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E7DCE3] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF1F6] text-[#D91B60]">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#230418]">Install Poli on your phone</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-[#7A5C6E]">
                Add to your iPhone or Android home screen for one-tap booking and instant QR passes.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleTrigger}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#D91B60] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#BE1452] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>{isInstallable ? 'Install Now' : isIOS ? 'iPhone Steps' : 'How to Install'}</span>
          </button>
        </div>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#230418]/45 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div
            className="animate-sheet-up w-full max-w-md rounded-t-3xl bg-white p-6 pb-8 shadow-2xl sm:rounded-3xl sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#E4D6DF] sm:hidden" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src="/poli-icon.png" alt="Poli icon" className="h-9 w-9 object-contain" />
                <div>
                  <h3 id="install-guide-title" className="font-display text-base font-bold text-[#230418]">
                    Add Poli to Home Screen
                  </h3>
                  <p className="text-xs text-[#7A5C6E]">iPhone (Safari) &amp; Android (Chrome)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#7A5C6E] hover:bg-[#F5EFF3] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-2xl border border-[#ECE2E8] bg-[#FAF8FA] p-4">
                <p className="text-xs font-semibold text-[#360725]">On iPhone / iPad (Safari)</p>
                <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#5E3A50]">
                  <li className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#D91B60]">1.</span>
                    <span>Tap the</span>
                    <Share className="inline h-3.5 w-3.5 text-[#360725]" />
                    <span className="font-semibold text-[#230418]">Share</span>
                    <span>button at the bottom bar.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#D91B60]">2.</span>
                    <span>Scroll and tap</span>
                    <PlusSquare className="inline h-3.5 w-3.5 text-[#360725]" />
                    <span className="font-semibold text-[#230418]">Add to Home Screen</span>
                    <span>.</span>
                  </li>
                </ol>
              </div>

              <div className="rounded-2xl border border-[#ECE2E8] bg-[#FAF8FA] p-4">
                <p className="text-xs font-semibold text-[#360725]">On Android (Chrome)</p>
                <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#5E3A50]">
                  <li className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#D91B60]">1.</span>
                    <span>Tap the browser menu (three dots) in the top right.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#D91B60]">2.</span>
                    <span>
                      Tap <span className="font-semibold text-[#230418]">Install app</span> or{' '}
                      <span className="font-semibold text-[#230418]">Add to Home screen</span>.
                    </span>
                  </li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[46px] w-full rounded-xl bg-[#230418] text-sm font-semibold text-white transition-colors hover:bg-[#3A0C2A] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
