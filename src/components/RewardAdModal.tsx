import React, { useEffect, useState } from 'react';

interface RewardAdModalProps {
  description: string;
  durationMs?: number;
  onComplete: () => void;
}

export const RewardAdModal: React.FC<RewardAdModalProps> = ({
  description,
  durationMs = 2200,
  onComplete,
}) => {
  const [progress, setProgress] = useState(0);
  const [remainingSec, setRemainingSec] = useState((durationMs / 1000).toFixed(1));

  useEffect(() => {
    const start = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(pct);
      setRemainingSec(Math.max(0, (durationMs - elapsed) / 1000).toFixed(1));

      if (elapsed < durationMs) {
        rafId = requestAnimationFrame(step);
      } else {
        onComplete();
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [durationMs, onComplete]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#07091a]/85 backdrop-blur-sm">
      <div className="animate-pop-in w-full max-w-[340px] bg-gradient-to-b from-[#1c224e]/95 to-[#0f122e]/97 border-2 border-[#87a0ff]/35 rounded-[28px] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.75)] text-center">
        <div className="text-5xl leading-none" aria-hidden="true">
          🎬
        </div>
        <h3 className="font-display text-xl font-black text-white mt-3">Sponsored Reward</h3>
        <p className="text-xs sm:text-sm text-[#a6b2e8] font-semibold mt-1">{description}</p>

        <div className="w-full h-3 bg-white/10 rounded-full overflow-hidden mt-5 mb-2">
          <div
            className="h-full bg-gradient-to-r from-[#38e8ff] to-[#2fe066] transition-[width] duration-75 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="text-xs font-extrabold text-[#ffd447] font-mono tabular-nums">
          {remainingSec}s remaining
        </div>
      </div>
    </div>
  );
};
