import React, { useEffect, useState } from 'react';
import { readStoredSettings } from '../hooks/useAppSettings';

export const OpeningSplash: React.FC = () => {
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (readStoredSettings().reduceMotion) return false;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    if (!visible) return;

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 480);

    const unmountTimer = window.setTimeout(() => {
      setVisible(false);
    }, 740);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(unmountTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-white transition-opacity duration-[260ms] ease-out will-change-[opacity] ${
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center gap-4">
        {/* Monochrome 3-bar emblem matching public/icon.svg using GPU transform + opacity only */}
        <div
          style={{ animation: 'splash-badge-in 240ms cubic-bezier(0.16, 1, 0.3, 1) both' }}
          className="flex h-16 w-16 items-end justify-center gap-[5px] rounded-[14px] bg-[#0A0A0A] px-3.5 pb-[17px] will-change-[transform,opacity]"
        >
          <span
            style={{
              animation: 'splash-bar-in 260ms cubic-bezier(0.16, 1, 0.3, 1) 70ms both',
            }}
            className="h-[30px] w-[6px] origin-bottom rounded-[2px] bg-white will-change-[transform,opacity]"
          />
          <span
            style={{
              animation: 'splash-bar-in 260ms cubic-bezier(0.16, 1, 0.3, 1) 115ms both',
            }}
            className="h-[22px] w-[6px] origin-bottom rounded-[2px] bg-white will-change-[transform,opacity]"
          />
          <span
            style={{
              animation: 'splash-bar-in 260ms cubic-bezier(0.16, 1, 0.3, 1) 160ms both',
            }}
            className="h-[30px] w-[6px] origin-bottom rounded-[2px] bg-white will-change-[transform,opacity]"
          />
        </div>

        <span
          style={{
            animation: 'splash-text-in 240ms cubic-bezier(0.16, 1, 0.3, 1) 180ms both',
          }}
          className="font-display text-[24px] font-bold tracking-tight text-[#0A0A0A] select-none will-change-[transform,opacity]"
        >
          MonoRep
        </span>
      </div>
    </div>
  );
};
