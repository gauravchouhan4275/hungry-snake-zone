import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Gift, Sparkles, X } from 'lucide-react';
import { SKINS, getLocalDateKey } from '../game/config';
import type { SaveData } from '../game/types';

export interface DailyPrizeResult {
  label: string;
  coins: number;
  trialSkinId: string | null;
  trialSkinName: string | null;
}

interface WheelWedge {
  id: string;
  shortLabel: string;
  subLabel: string;
  color: string;
  accent: string;
  type: 'coins' | 'trial';
  coins: number;
}

const WEDGES: WheelWedge[] = [
  { id: 'c100', shortLabel: '+100', subLabel: 'COINS', color: '#2563eb', accent: '#60a5fa', type: 'coins', coins: 100 },
  { id: 'trial', shortLabel: 'SKIN', subLabel: '24H TRIAL', color: '#9333ea', accent: '#d8b4fe', type: 'trial', coins: 0 },
  { id: 'c250', shortLabel: '+250', subLabel: 'COINS', color: '#059669', accent: '#6ee7b7', type: 'coins', coins: 250 },
  { id: 'c175', shortLabel: '+175', subLabel: 'COINS', color: '#0891b2', accent: '#67e8f9', type: 'coins', coins: 175 },
  { id: 'c400', shortLabel: '+400', subLabel: 'COINS', color: '#db2777', accent: '#f9a8d4', type: 'coins', coins: 400 },
  { id: 'jackpot', shortLabel: '+500', subLabel: 'JACKPOT', color: '#d97706', accent: '#fde047', type: 'coins', coins: 500 },
];

interface DailyGiftModalProps {
  save: SaveData;
  onClose: () => void;
  onWheelTick: () => void;
  onClaimReward: (result: DailyPrizeResult) => void;
}

function getCountdownToMidnight(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const s = String(diffSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export const DailyGiftModal: React.FC<DailyGiftModalProps> = ({
  save,
  onClose,
  onWheelTick,
  onClaimReward,
}) => {
  const today = getLocalDateKey();
  const alreadyClaimed = save.lastDailyGiftDate === today;

  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [wonPrize, setWonPrize] = useState<DailyPrizeResult | null>(null);
  const [countdown, setCountdown] = useState<string>(() => getCountdownToMidnight());
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (!alreadyClaimed && !wonPrize) return;
    const id = window.setInterval(() => setCountdown(getCountdownToMidnight()), 1000);
    return () => window.clearInterval(id);
  }, [alreadyClaimed, wonPrize]);

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const wedgePaths = useMemo(() => {
    const cx = 130;
    const cy = 130;
    const r = 120;
    const slice = (Math.PI * 2) / WEDGES.length;

    return WEDGES.map((w, idx) => {
      const start = idx * slice - Math.PI / 2;
      const end = start + slice;
      const x1 = cx + r * Math.cos(start);
      const y1 = cy + r * Math.sin(start);
      const x2 = cx + r * Math.cos(end);
      const y2 = cy + r * Math.sin(end);
      const mid = start + slice / 2;
      const tx = cx + r * 0.63 * Math.cos(mid);
      const ty = cy + r * 0.63 * Math.sin(mid);
      const deg = (mid * 180) / Math.PI + 90;

      return {
        wedge: w,
        d: `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`,
        tx,
        ty,
        deg,
      };
    });
  }, []);

  const handleSpin = () => {
    if (spinning || alreadyClaimed || wonPrize) return;
    setSpinning(true);

    // Weighted pick (slight extra chance for Skin Trial if player still has locked skins!)
    const lockedSkins = SKINS.filter((s) => !save.unlockedSkins.includes(s.id));
    const weights = [20, lockedSkins.length > 0 ? 28 : 10, 20, 18, 10, 8];
    const totalW = weights.reduce((a, b) => a + b, 0);
    let roll = Math.random() * totalW;
    let targetIndex = 0;
    for (let i = 0; i < weights.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        targetIndex = i;
        break;
      }
    }

    const sliceDeg = 360 / WEDGES.length;
    // Align target wedge center directly under the top pointer (0 deg)
    const wedgeCenterDeg = targetIndex * sliceDeg + sliceDeg / 2;
    const jitter = (Math.random() - 0.5) * (sliceDeg * 0.45);
    const totalSpins = 5 * 360;
    const finalAngle = totalSpins + (360 - wedgeCenterDeg) + jitter;

    const startTime = performance.now();
    const duration = 3400;
    let lastTickStep = -1;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out settling cleanly onto the prize
      const eased = 1 - Math.pow(1 - t, 3);
      const currentDeg = finalAngle * eased;
      setRotation(currentDeg);

      const tickStep = Math.floor(currentDeg / sliceDeg);
      if (tickStep !== lastTickStep) {
        lastTickStep = tickStep;
        onWheelTick();
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        setSpinning(false);
        const picked = WEDGES[targetIndex];
        let result: DailyPrizeResult;

        if (picked.type === 'trial' && lockedSkins.length > 0) {
          const trialSkin = lockedSkins[Math.floor(Math.random() * lockedSkins.length)];
          result = {
            label: `${trialSkin.name} (24h Skin Trial!)`,
            coins: 0,
            trialSkinId: trialSkin.id,
            trialSkinName: trialSkin.name,
          };
        } else {
          const coinsAwarded = picked.type === 'trial' ? 300 : picked.coins;
          result = {
            label: `+${coinsAwarded} Free Coins!`,
            coins: coinsAwarded,
            trialSkinId: null,
            trialSkinName: null,
          };
        }

        setWonPrize(result);
        onClaimReward(result);
      }
    };

    rafRef.current = requestAnimationFrame(animate);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[radial-gradient(circle_at_center,rgba(12,16,44,0.5)_0%,rgba(7,9,26,0.88)_100%)]">
      <div className="animate-pop-in w-full max-w-[410px] max-h-[94dvh] overflow-y-auto bg-gradient-to-b from-[#1c224e]/96 to-[#0f122e]/98 border-2 border-[#ffd447]/45 rounded-[28px] p-5 shadow-[0_24px_64px_rgba(0,0,0,0.78)] backdrop-blur-md text-center">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="inline-flex items-center gap-1.5 text-[#ffd447] font-black text-sm">
            <Gift className="w-5 h-5" />
            <span>DAILY SPIN</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={spinning}
            aria-label="Close Daily Gift"
            className="btn-dark-3d w-10 h-10 rounded-xl border border-[#8296ff]/25 flex items-center justify-center text-white cursor-pointer disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#38e8ff]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h2 className="arcade-logo text-3xl font-black leading-none">FREE GIFT WHEEL</h2>
        <p className="text-xs text-[#a6b2e8] font-bold mt-1.5 mb-4">
          Spin once every day for free coins or a 24h premium skin trial
        </p>

        {/* Prize Wheel */}
        <div className="relative mx-auto w-[252px] h-[252px] flex items-center justify-center my-2">
          {/* Top Pointer Arrow */}
          <div
            aria-hidden="true"
            className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[22px] border-t-[#ffd447] drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
          />

          {/* Outer Golden Rim */}
          <div className="w-[244px] h-[244px] rounded-full p-1.5 bg-gradient-to-b from-[#fff1a8] via-[#f5a623] to-[#945200] shadow-[0_12px_36px_rgba(245,166,35,0.38)]">
            <svg
              viewBox="0 0 260 260"
              className="w-full h-full rounded-full overflow-hidden"
              style={{
                transform: `rotate(${rotation}deg)`,
                willChange: 'transform',
              }}
            >
              {wedgePaths.map(({ wedge, d, tx, ty, deg }) => (
                <g key={wedge.id}>
                  <path d={d} fill={wedge.color} stroke="#0f122e" strokeWidth="2.5" />
                  <g transform={`translate(${tx}, ${ty}) rotate(${deg})`}>
                    <text
                      x="0"
                      y="-4"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="16"
                      fontWeight="900"
                      fontFamily="Outfit, sans-serif"
                    >
                      {wedge.shortLabel}
                    </text>
                    <text
                      x="0"
                      y="11"
                      textAnchor="middle"
                      fill={wedge.accent}
                      fontSize="9.5"
                      fontWeight="800"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {wedge.subLabel}
                    </text>
                  </g>
                </g>
              ))}
              {/* Center Golden Hub */}
              <circle cx="130" cy="130" r="24" fill="#101330" stroke="#ffd447" strokeWidth="4" />
              <text
                x="130"
                y="136"
                textAnchor="middle"
                fontSize="18"
              >
                🎁
              </text>
            </svg>
          </div>
        </div>

        {/* Result Banner or Spin Button */}
        {wonPrize ? (
          <div className="animate-pop-in mt-4 space-y-3">
            <div className="rounded-2xl bg-[#194130]/60 border border-[#2fe066]/60 p-3.5">
              <div className="text-[11px] font-black tracking-wider text-[#56ff83] uppercase">
                Reward Unlocked
              </div>
              <div className="text-lg font-black text-white mt-0.5">{wonPrize.label}</div>
              {wonPrize.trialSkinId && (
                <div className="text-xs font-semibold text-[#a6b2e8] mt-1">
                  Equipped automatically for your next match!
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn-play-3d w-full py-3.5 px-6 rounded-2xl text-white font-black text-lg cursor-pointer transition-transform whitespace-nowrap"
            >
              AWESOME!
            </button>
          </div>
        ) : alreadyClaimed ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl bg-[#0a0d24]/80 border border-[#829bff]/25 p-3.5">
              <div className="text-xs font-bold text-[#a6b2e8]">Today&apos;s Gift Claimed</div>
              <div className="text-sm font-black text-[#ffd447] mt-0.5">
                {save.lastDailyGiftReward || 'Daily Reward Claimed'}
              </div>
              <div className="text-xs font-bold text-[#38e8ff] mt-2 font-mono tabular-nums">
                Next free spin in {countdown}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn-dark-3d w-full py-3 px-4 rounded-2xl border border-[#8296ff]/25 text-white font-extrabold text-sm cursor-pointer"
            >
              Back to Menu
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={spinning}
            onClick={handleSpin}
            className="btn-gold-3d mt-4 w-full py-4 px-6 rounded-2xl text-[#2b1500] font-black text-lg inline-flex items-center justify-center gap-2 cursor-pointer transition-transform disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
          >
            <Sparkles className="w-5 h-5 shrink-0" />
            <span>{spinning ? 'SPINNING...' : 'SPIN & CLAIM FREE GIFT'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
