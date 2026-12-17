import React, { useEffect, useRef, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import type { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  pwaInstall: ReturnType<typeof usePWAInstall>;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  pwaInstall,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = pwaInstall;
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!showIOSGuide) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowIOSGuide(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          compact
            ? 'inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 text-[13px] font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-100 whitespace-nowrap shrink-0'
            : 'flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-[14px] font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-100 whitespace-nowrap'
        }
      >
        <Download className="h-4 w-4 shrink-0" strokeWidth={2} />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 text-[13px] font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-100 whitespace-nowrap shrink-0'
              : 'flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-[14px] font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-100 whitespace-nowrap'
          }
        >
          <Share className="h-4 w-4 shrink-0" strokeWidth={2} />
          <span>Install App</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div className="w-full max-w-sm rounded-t-2xl border border-neutral-200 bg-white p-6 sm:rounded-2xl">
              <div className="flex items-start justify-between gap-4">
                <h3 id="ios-install-title" className="font-display text-[18px] font-semibold text-[#0A0A0A]">
                  Install on iPhone or iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close instructions"
                  className="flex min-h-[44px] min-w-[44px] -mr-2 -mt-2 items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-[14px] font-normal text-neutral-700">
                <li>1. Tap the Share button in Safari&apos;s toolbar.</li>
                <li>2. Scroll down and select Add to Home Screen.</li>
                <li>3. Tap Add to launch MonoRep offline anytime.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 min-h-[44px] w-full rounded-lg bg-[#0A0A0A] px-4 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-neutral-800"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
