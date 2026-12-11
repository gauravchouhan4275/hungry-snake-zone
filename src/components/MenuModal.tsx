import React from 'react';
import { Coins, Gift, Palette, Play, Volume2, VolumeX } from 'lucide-react';
import { getAcc, getLocalDateKey, getSkin, hasActiveSkinTrial } from '../game/config';
import type { SaveData } from '../game/types';

interface MenuModalProps {
  save: SaveData;
  playerName: string;
  previewRef: React.RefObject<HTMLCanvasElement | null>;
  onNameChange: (name: string) => void;
  onPlay: () => void;
  onOpenWardrobe: () => void;
  onOpenDailyGift: () => void;
  onFreeCoins: () => void;
  onToggleMute: () => void;
}

export const MenuModal: React.FC<MenuModalProps> = ({
  save,
  playerName,
  previewRef,
  onNameChange,
  onPlay,
  onOpenWardrobe,
  onOpenDailyGift,
  onFreeCoins,
  onToggleMute,
}) => {
  const skin = getSkin(save.skin);
  const acc = getAcc(save.acc);
  const isTrialEquipped =
    !save.unlockedSkins.includes(skin.id) && hasActiveSkinTrial(save, skin.id);
  const dailyReady = save.lastDailyGiftDate !== getLocalDateKey();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onPlay();
  };

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center p-3 sm:p-5 bg-[radial-gradient(circle_at_center,rgba(14,68,125,0.28)_0%,rgba(6,28,56,0.72)_100%)]"
      style={{
        paddingLeft: 'max(14px, env(safe-area-inset-left))',
        paddingRight: 'max(14px, env(safe-area-inset-right))',
      }}
    >
      {/* Wide Horizontal Landscape-First Flagship Arcade Card */}
      <div className="w-full max-w-[740px] max-h-[94dvh] overflow-y-auto bg-gradient-to-b from-[#134e8c]/92 to-[#092952]/95 border-2 border-[#7acbff]/45 rounded-[28px] p-4 sm:p-6 shadow-[0_24px_60px_rgba(3,18,40,0.68),inset_0_2px_3px_rgba(255,255,255,0.22)] backdrop-blur-md text-center">
        {/* Top Row: Coins, Studio Label & Sound Toggle */}
        <div className="flex items-center justify-between mb-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#061c38]/80 border border-[#ffd447]/60 text-[#ffd447] font-black text-sm shadow-inner font-mono tabular-nums">
            <span aria-hidden="true">🪙</span>
            <span>{save.coins.toLocaleString()}</span>
          </div>

          <span className="hidden sm:inline text-[11px] font-black tracking-[0.26em] text-[#ffd447] uppercase">
            GAURAV STUDIOS
          </span>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={save.muted ? 'Unmute Sound' : 'Mute Sound'}
            title={save.muted ? 'Unmute Sound' : 'Mute Sound'}
            className="btn-dark-3d w-10 h-10 sm:w-11 sm:h-11 rounded-xl border border-[#7acbff]/35 flex items-center justify-center text-white cursor-pointer transition-transform focus-visible:outline-2 focus-visible:outline-[#38e8ff]"
          >
            {save.muted ? (
              <VolumeX className="w-5 h-5 text-[#9cd4ff]" />
            ) : (
              <Volume2 className="w-5 h-5" />
            )}
          </button>
        </div>

        {/* Strict Landscape 2-Column Arcade Split */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 items-center">
          {/* Left Column: Title, Live Animated Worm Preview & Stats */}
          <div>
            <h1 className="arcade-logo text-3xl sm:text-[38px] font-black leading-none tracking-tight">
              HUNGRY SNAKE ZONE
            </h1>
            <p className="text-[11px] sm:text-xs font-extrabold tracking-[0.22em] text-[#7ae8ff] uppercase mt-1.5 mb-3">
              Royal Arena 3D Battle
            </p>

            {/* Live Animated Worm Preview */}
            <div className="bg-[#061d3b]/70 border border-[#7acbff]/30 rounded-2xl p-2.5 mb-3 flex items-center justify-between gap-2.5">
              <canvas
                ref={previewRef}
                width={300}
                height={124}
                className="w-[144px] sm:w-[154px] h-[60px] sm:h-[64px] rounded-xl bg-[radial-gradient(circle,rgba(32,115,204,0.55),rgba(7,31,64,0.9))] shrink-0"
              />
              <div className="text-right flex-1 min-w-0 pr-1">
                <div className="text-[10px] sm:text-[11px] font-bold text-[#9cd4ff]">Equipped</div>
                <div className="text-xs sm:text-sm font-black text-white truncate">
                  {skin.name}
                  {isTrialEquipped ? ' (Trial)' : ''}
                </div>
                <div className="text-[11px] sm:text-xs font-bold text-[#7ae8ff] truncate">
                  {acc.id === 'none' ? 'No Accessory' : `${acc.icon} ${acc.name}`}
                </div>
              </div>
            </div>

            {/* Lifetime Stats */}
            <div className="pt-2 border-t border-white/15 flex items-center justify-around text-xs text-[#b5dcff] font-semibold">
              <span>
                Best Weight:{' '}
                <strong className="text-white font-mono tabular-nums">
                  {save.bestScore.toLocaleString()}
                </strong>
              </span>
              <span className="text-white/25" aria-hidden="true">
                ·
              </span>
              <span>
                Defeats:{' '}
                <strong className="text-white font-mono tabular-nums">
                  {save.totalKills.toLocaleString()}
                </strong>
              </span>
            </div>
          </div>

          {/* Right Column: Name Input, Play CTA & Secondary Buttons */}
          <div>
            <form onSubmit={handleSubmit} className="space-y-2.5 sm:space-y-3">
              <input
                type="text"
                maxLength={14}
                value={playerName}
                onChange={(e) => onNameChange(e.target.value)}
                placeholder="Enter your snake name..."
                aria-label="Snake Name"
                className="w-full px-4 py-2.5 sm:py-3 rounded-2xl border-2 border-[#7acbff]/40 bg-[#061d3b]/85 text-white text-sm sm:text-base font-bold text-center outline-none transition-colors focus:border-[#ffd447]"
              />

              <button
                type="submit"
                className="btn-play-3d w-full py-3 sm:py-3.5 px-8 rounded-3xl text-white font-black text-xl sm:text-2xl tracking-wide inline-flex items-center justify-center gap-2.5 cursor-pointer transition-transform whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
              >
                <Play className="w-6 h-6 fill-white" />
                <span>PLAY NOW</span>
              </button>
            </form>

            {/* Secondary Actions: Wardrobe, Daily Gift & Bonus Coins */}
            <div className="grid grid-cols-2 gap-2.5 mt-2.5 sm:mt-3">
              <button
                type="button"
                onClick={onOpenWardrobe}
                className="btn-purple-3d py-2.5 px-3 sm:px-4 rounded-2xl text-white font-extrabold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
              >
                <Palette className="w-4 h-4 shrink-0" />
                <span>Wardrobe</span>
              </button>
              <button
                type="button"
                onClick={onOpenDailyGift}
                className={`py-2.5 px-3 sm:px-4 rounded-2xl font-extrabold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white ${
                  dailyReady
                    ? 'btn-gold-3d text-[#2b1500] ring-2 ring-[#fff1a8]/70'
                    : 'btn-dark-3d border border-[#ffd447]/40 text-[#ffd447]'
                }`}
              >
                <Gift className="w-4 h-4 shrink-0" />
                <span>{dailyReady ? 'Daily Gift' : 'Daily Gift ✓'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onFreeCoins}
              className="btn-cyan-3d mt-2.5 w-full py-2 sm:py-2.5 px-4 rounded-2xl text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-transform whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
            >
              <Coins className="w-4 h-4 shrink-0" />
              <span>Watch Ad for +150 Bonus Coins</span>
            </button>
          </div>
        </div>

        <p className="mt-3 text-[11px] text-[#9cd4ff] font-medium">
          Steer with touch joystick, mouse, or WASD · Use bottom-center Power-Ups &amp; hold BOOST to rocket dash
        </p>
      </div>
    </div>
  );
};
