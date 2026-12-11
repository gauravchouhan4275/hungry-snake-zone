import React from 'react';
import {
  Flame,
  Home,
  Magnet,
  Maximize2,
  Minimize2,
  ScanSearch,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { POWERUP_REFILL_COST } from '../game/config';
import type { DockPowerUpId, HudSnapshot, KillStreakPopup } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  isFullscreen: boolean;
  canFullscreen: boolean;
  banner: string | null;
  piggyBannerVisible: boolean;
  killStreak: KillStreakPopup | null;
  boostActive: boolean;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onExitToMenu: () => void;
  onUsePowerUp: (type: DockPowerUpId) => void;
  onBoostStart: () => void;
  onBoostEnd: () => void;
}

const STREAK_STYLES: Record<
  KillStreakPopup['theme'],
  { gradient: string; glow: string; border: string }
> = {
  double: {
    gradient: 'from-[#62f2ff] via-[#38e8ff] to-[#3b82f6]',
    glow: 'drop-shadow-[0_0_22px_rgba(56,232,255,0.9)]',
    border: 'border-[#38e8ff]/70 bg-[#071a30]/85',
  },
  triple: {
    gradient: 'from-[#ffe566] via-[#ff7ae6] to-[#c026d3]',
    glow: 'drop-shadow-[0_0_24px_rgba(255,79,163,0.92)]',
    border: 'border-[#ff6ec7]/70 bg-[#260926]/85',
  },
  mega: {
    gradient: 'from-[#fff59d] via-[#ff9d1c] to-[#ff2e4c]',
    glow: 'drop-shadow-[0_0_26px_rgba(255,95,45,0.95)]',
    border: 'border-[#ff9d1c]/80 bg-[#2b0d08]/88',
  },
  unstoppable: {
    gradient: 'from-[#62f2ff] via-[#ffe566] to-[#ff4fa3]',
    glow: 'drop-shadow-[0_0_28px_rgba(255,212,71,0.95)]',
    border: 'border-[#ffd447]/85 bg-[#1b0b2e]/90',
  },
  king: {
    gradient: 'from-[#fff7b2] via-[#ffd447] to-[#f59e0b]',
    glow: 'drop-shadow-[0_0_28px_rgba(255,212,71,0.95)]',
    border: 'border-[#ffd447]/90 bg-[#261904]/88',
  },
};

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  muted,
  isFullscreen,
  canFullscreen,
  banner,
  piggyBannerVisible,
  killStreak,
  boostActive,
  minimapRef,
  onToggleMute,
  onToggleFullscreen,
  onExitToMenu,
  onUsePowerUp,
  onBoostStart,
  onBoostEnd,
}) => {
  const streakStyle = killStreak ? STREAK_STYLES[killStreak.theme] : null;
  const mission = hud.mission;
  const missionPct = Math.min(
    100,
    Math.max(2, (mission.current / Math.max(1, mission.target)) * 100)
  );
  const timerRatio = Math.max(0, Math.min(1, mission.timeLeft / Math.max(1, mission.totalTime)));
  const ringRadius = 15;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - timerRatio);

  const dockItems: Array<{
    id: DockPowerUpId;
    label: string;
    count: number;
    activeSec: number;
    bg: string;
    ring: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'magnet',
      label: 'Magnet',
      count: hud.powerups.magnet,
      activeSec: hud.dockTimers.magnet,
      bg: 'bg-[radial-gradient(circle_at_32%_28%,#f0abfc_0%,#a855f7_56%,#6b21a8_100%)] shadow-[0_6px_18px_rgba(168,85,247,0.55),inset_0_3px_4px_rgba(255,255,255,0.65)]',
      ring: 'ring-[#f0abfc]',
      icon: (
        <Magnet className="w-6 h-6 sm:w-7 sm:h-7 text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)]" />
      ),
    },
    {
      id: 'speed',
      label: 'Speed Boost',
      count: hud.powerups.speed,
      activeSec: hud.dockTimers.speed,
      bg: 'bg-[radial-gradient(circle_at_32%_28%,#fff08a_0%,#ff9800_56%,#c2410c_100%)] shadow-[0_6px_18px_rgba(255,152,0,0.58),inset_0_3px_4px_rgba(255,255,255,0.7)]',
      ring: 'ring-[#ffe566]',
      icon: (
        <Flame className="w-6 h-6 sm:w-7 sm:h-7 text-white fill-white/90 drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)]" />
      ),
    },
    {
      id: 'zoom',
      label: 'Zoom Out',
      count: hud.powerups.zoom,
      activeSec: hud.dockTimers.zoom,
      bg: 'bg-[radial-gradient(circle_at_32%_28%,#a5f3fc_0%,#0ea5e9_56%,#0369a1_100%)] shadow-[0_6px_18px_rgba(14,165,233,0.58),inset_0_3px_4px_rgba(255,255,255,0.65)]',
      ring: 'ring-[#7dd3fc]',
      icon: (
        <ScanSearch className="w-6 h-6 sm:w-7 sm:h-7 text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)]" />
      ),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-10 pointer-events-none"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
      }}
    >
      <div className="relative w-full h-full">
        {/* TOP-LEFT: Compact & Sleek 132-Player Leaderboard (max-w 155px, positioned lower at top 44px left 8px) */}
        <div className="absolute top-[44px] left-[8px] flex flex-col gap-1 w-[155px] max-w-[155px]">
          <div className="bg-[#061d3b]/80 backdrop-blur-md border border-[#60b8ff]/35 rounded-xl p-1.5 shadow-lg">
            <div className="text-[8.5px] font-black tracking-tight text-[#ffe566] px-0.5 mb-0.5 whitespace-nowrap truncate">
              Top players (in the arena: {hud.aliveCount})
            </div>

            <div className="flex flex-col gap-[1px]">
              {hud.leaderboard.map((row) => (
                <div
                  key={`${row.rank}-${row.name}`}
                  className={`flex items-center justify-between gap-1 text-[10px] font-bold px-1 py-[1px] rounded leading-[1.15] ${
                    row.isPlayer
                      ? 'bg-gradient-to-r from-[#2fe066]/45 to-[#38e8ff]/30 text-white border border-[#2fe066]/70'
                      : row.rank === 1
                        ? 'bg-[#ffd447]/20 text-[#ffe566]'
                        : 'text-[#e3f1ff]'
                  }`}
                >
                  <span className="truncate flex-1 min-w-0">
                    {row.rank === 1 ? '👑 ' : `${row.rank}. `}
                    {row.name}
                  </span>
                  <span className="shrink-0 font-mono tabular-nums text-[9px] text-white/95">
                    {row.score.toLocaleString()}
                  </span>
                </div>
              ))}

              {/* Highlighted Live Player Row pinned at bottom whenever outside Top 9 */}
              {hud.playerExtraRow && (
                <div className="mt-0.5 pt-0.5 border-t border-white/15">
                  <div className="flex items-center justify-between gap-1 text-[10px] font-black px-1 py-[1.5px] rounded bg-gradient-to-r from-[#2fe066]/45 to-[#38e8ff]/30 text-white border border-[#2fe066]/75 leading-[1.15]">
                    <span className="truncate flex-1 min-w-0">
                      #{hud.playerExtraRow.rank}. {hud.playerExtraRow.name}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-[9px] text-[#a6ffbf]">
                      {hud.playerExtraRow.score.toLocaleString()}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Compact Kills, Piggy Bank Stash & Active Buff Badges */}
          <div className="flex flex-wrap items-center gap-1">
            {hud.piggyBankCoins > 0 && (
              <div className="animate-pop-in flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#380b2a]/88 border border-[#ff7ac6]/70 text-[9.5px] font-black text-[#ffd447] shadow-md whitespace-nowrap font-mono tabular-nums">
                <span aria-hidden="true">🐷</span>
                <span>+{hud.piggyBankCoins.toLocaleString()}🪙</span>
              </div>
            )}
            {hud.kills > 0 && (
              <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#061c38]/85 border border-[#60b8ff]/30 text-[9.5px] font-extrabold text-[#ff7ac6] shadow-md whitespace-nowrap font-mono tabular-nums">
                <span aria-hidden="true">💀</span>
                <span>{hud.kills}</span>
              </div>
            )}
            {hud.buffs.map((buff) => (
              <div
                key={buff.id}
                className="animate-pop-in flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#061c38]/90 border text-[9.5px] font-extrabold shadow-md whitespace-nowrap font-mono tabular-nums"
                style={{ borderColor: buff.color, color: buff.color }}
              >
                <span aria-hidden="true">{buff.icon}</span>
                <span>
                  {buff.label} {buff.seconds}s
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* TOP-CENTER: Clean Mission Bar at top: 8px (Treasure Chest + Weight Goal + Circular Timer) */}
        <div className="absolute top-[8px] left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1 rounded-xl sm:rounded-2xl bg-[#061d3b]/84 backdrop-blur-md border border-[#6ec2ff]/45 shadow-[0_6px_20px_rgba(4,20,45,0.48)] w-[198px] sm:w-[258px] md:w-[290px]">
          <div className="relative shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-b from-[#2066b0]/65 to-[#0b315e]/85 border border-[#ffd447]/50 flex items-center justify-center shadow-[inset_0_1px_2px_rgba(255,255,255,0.3)]">
            <svg
              viewBox="0 0 44 44"
              className="w-5 h-5 sm:w-6 sm:h-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="hudChestWood" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#d97a29" />
                  <stop offset="100%" stopColor="#7a3408" />
                </linearGradient>
                <linearGradient id="hudChestGold" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fff5a8" />
                  <stop offset="55%" stopColor="#ffd43b" />
                  <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
              </defs>
              <rect
                x="6"
                y="12"
                width="32"
                height="24"
                rx="5"
                fill="url(#hudChestWood)"
                stroke="#4a1c02"
                strokeWidth="2"
              />
              <rect x="11" y="12" width="4.5" height="24" fill="url(#hudChestGold)" />
              <rect x="28.5" y="12" width="4.5" height="24" fill="url(#hudChestGold)" />
              <rect x="6" y="20.5" width="32" height="4" fill="url(#hudChestGold)" />
              <rect
                x="18"
                y="18.5"
                width="8"
                height="9"
                rx="2.5"
                fill="url(#hudChestGold)"
                stroke="#5c2800"
                strokeWidth="1.5"
              />
              <circle cx="22" cy="23" r="1.6" fill="#4a1c02" />
            </svg>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] sm:text-[11px] font-extrabold text-white truncate leading-tight">
                {mission.title}
              </span>
              <span className="hidden md:inline text-[9.5px] font-black text-[#ffd447] font-mono tabular-nums whitespace-nowrap">
                +{mission.rewardCoins}🪙
              </span>
            </div>
            <div className="mt-0.5 relative h-2.5 sm:h-3 w-full rounded-full bg-[#04142b]/85 border border-[#5bb5ff]/35 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2fe066] via-[#a3ff47] to-[#ffd447] transition-[width] duration-200"
                style={{ width: `${missionPct}%` }}
              />
              <div className="absolute inset-0 flex items-center justify-center text-[8px] sm:text-[8.5px] font-black text-white font-mono tabular-nums drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]">
                {mission.current.toLocaleString()} / {mission.target.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="relative shrink-0 w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center">
            <svg viewBox="0 0 38 38" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="19"
                cy="19"
                r={ringRadius}
                fill="rgba(4, 20, 43, 0.72)"
                stroke="rgba(120, 195, 255, 0.25)"
                strokeWidth="3.2"
              />
              <circle
                cx="19"
                cy="19"
                r={ringRadius}
                fill="none"
                stroke={mission.timeLeft <= 30 ? '#ff5959' : '#ffd447'}
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <span className="absolute text-[8px] sm:text-[9px] font-black text-white font-mono tabular-nums">
              {formatTimer(mission.timeLeft)}
            </span>
          </div>
        </div>

        {/* TOP-RIGHT: Mute/Fullscreen/Home neatly aligned left of Coin Counter + Translucent Square Radar Mini-Map */}
        <div className="absolute top-[8px] right-[8px] flex flex-col items-end gap-1.5">
          {/* Quick Utility Icons neatly aligned to the left of the Golden Coins Pill */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            <div className="flex items-center gap-1 pointer-events-auto">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
                title={muted ? 'Unmute Sound' : 'Mute Sound'}
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#061d3b]/84 border border-[#60b8ff]/35 flex items-center justify-center text-white cursor-pointer hover:bg-[#0e3668] transition-colors focus-visible:outline-2 focus-visible:outline-[#38e8ff]"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5 text-[#9cd4ff]" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
              {canFullscreen && (
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#061d3b]/84 border border-[#60b8ff]/35 flex items-center justify-center text-white cursor-pointer hover:bg-[#0e3668] transition-colors focus-visible:outline-2 focus-visible:outline-[#38e8ff]"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-3.5 h-3.5" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onExitToMenu}
                aria-label="Exit to Menu"
                title="Exit to Menu"
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#061d3b]/84 border border-[#60b8ff]/35 flex items-center justify-center text-white cursor-pointer hover:bg-[#0e3668] transition-colors focus-visible:outline-2 focus-visible:outline-[#38e8ff]"
              >
                <Home className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Golden Coins Pill Counter right above Square Radar */}
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full bg-[#061d3b]/86 backdrop-blur-md border border-[#ffd447]/65 text-[#ffd447] font-black text-[11px] sm:text-xs shadow-[0_4px_14px_rgba(4,20,45,0.5)] font-mono tabular-nums whitespace-nowrap">
              <span aria-hidden="true">🪙</span>
              <span>{hud.coins.toLocaleString()}</span>
            </div>
          </div>

          {/* Translucent Dark-Blue Square Radar Mini-Map */}
          <div className="w-[82px] h-[82px] sm:w-[104px] sm:h-[104px] rounded-xl bg-[#041630]/82 border-2 border-[#6ec2ff]/45 shadow-[0_8px_24px_rgba(3,18,40,0.6),inset_0_0_16px_rgba(70,170,255,0.22)] overflow-hidden backdrop-blur-sm">
            <canvas ref={minimapRef} width={128} height={128} className="w-full h-full block" />
          </div>
        </div>

        {/* Event Banner (Treasure Chest / Frenzy / Mission Complete) */}
        <div
          className={`absolute top-[52px] sm:top-[58px] left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-to-r from-[#ffb414]/95 to-[#ff5f2d]/95 border-2 border-white/75 text-white font-black text-[11px] sm:text-xs tracking-wide shadow-[0_8px_24px_rgba(255,130,20,0.55)] whitespace-nowrap transition-all duration-200 ${
            banner ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
          }`}
        >
          {banner || ''}
        </div>

        {/* Epic Neon Kill Streak & Arena King Pop-Up Banner */}
        {killStreak && streakStyle && (
          <div
            key={killStreak.id}
            className={`animate-streak-burst absolute top-[84px] sm:top-[96px] left-1/2 px-5 py-1.5 rounded-2xl border-2 backdrop-blur-md text-center shadow-2xl ${streakStyle.border}`}
          >
            <div
              className={`font-display text-xl sm:text-3xl font-black tracking-wide bg-gradient-to-b ${streakStyle.gradient} bg-clip-text text-transparent whitespace-nowrap ${streakStyle.glow}`}
            >
              {killStreak.title}
            </div>
            <div className="text-[10px] sm:text-xs font-extrabold tracking-[0.2em] text-white/90 uppercase mt-0.5 whitespace-nowrap">
              {killStreak.subtitle}
            </div>
          </div>
        )}

        {/* BOTTOM-CENTER: Piggy Bank Activated Pop-up Banner + 3 Glossy Power-Up Dock Buttons */}
        <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
          {/* Sleek Piggy Bank Activated Banner directly above Bottom Power-Up Dock (3s) */}
          <div
            className={`px-4 py-1.5 rounded-full bg-gradient-to-r from-[#d9268a]/95 via-[#ff5ca8]/95 to-[#ffae19]/95 border-2 border-[#fff2a8]/90 text-white font-black text-xs sm:text-sm tracking-wide shadow-[0_8px_26px_rgba(255,92,168,0.65)] whitespace-nowrap transition-all duration-200 ${
              piggyBannerVisible
                ? 'opacity-100 translate-y-0 scale-100'
                : 'opacity-0 translate-y-3 scale-95 pointer-events-none'
            }`}
          >
            🐷 Piggy Bank activated
          </div>

          {/* 3 Glossy Circular Quick-Use Power-Up Buttons */}
          <div className="pointer-events-auto flex items-center gap-3 sm:gap-4 px-3.5 py-2 rounded-full bg-[#061d3b]/76 backdrop-blur-md border border-[#6ec2ff]/40 shadow-[0_10px_28px_rgba(4,20,45,0.55)]">
            {dockItems.map((item) => {
              const isActive = item.activeSec > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Activate ${item.label}`}
                  title={
                    item.count > 0
                      ? `${item.label} (${item.count} left)`
                      : `Buy & Activate ${item.label} (${POWERUP_REFILL_COST} Coins)`
                  }
                  onTouchStart={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onUsePowerUp(item.id);
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onUsePowerUp(item.id);
                  }}
                  className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 border-white/75 flex items-center justify-center cursor-pointer transition-transform active:scale-90 focus-visible:outline-2 focus-visible:outline-white ${item.bg} ${
                    isActive ? `ring-4 ${item.ring} scale-105` : ''
                  }`}
                >
                  {item.icon}

                  {isActive && (
                    <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-[#061d3b] border border-white/60 text-[10px] font-black text-[#ffe566] font-mono tabular-nums shadow">
                      {item.activeSec}s
                    </span>
                  )}

                  <span
                    className={`absolute -top-1.5 -right-1.5 min-w-[22px] h-[22px] px-1 rounded-full border-2 border-white flex items-center justify-center text-[10px] font-black font-mono tabular-nums shadow-md ${
                      item.count > 0
                        ? 'bg-gradient-to-b from-[#38ff7a] to-[#12a83c] text-[#052910]'
                        : 'bg-gradient-to-b from-[#ffe566] to-[#e08600] text-[#331800]'
                    }`}
                  >
                    {item.count > 0 ? item.count : `${POWERUP_REFILL_COST}🪙`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* BOTTOM-RIGHT: Tactile Speed Boost Button */}
        <button
          type="button"
          aria-label="Speed Boost"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onBoostStart();
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onBoostEnd();
          }}
          onTouchCancel={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onBoostEnd();
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            onBoostStart();
          }}
          onMouseUp={(e) => {
            e.stopPropagation();
            onBoostEnd();
          }}
          onMouseLeave={() => {
            if (boostActive) onBoostEnd();
          }}
          className={`pointer-events-auto absolute right-3 bottom-3 sm:right-4 sm:bottom-4 w-[86px] h-[86px] sm:w-[100px] sm:h-[100px] rounded-full border-[3.5px] border-white/70 flex flex-col items-center justify-center cursor-pointer transition-transform duration-100 focus-visible:outline-2 focus-visible:outline-white ${
            boostActive ? 'boost-orb boost-orb-active ring-4 ring-[#ffe66b]/60' : 'boost-orb'
          }`}
        >
          <Zap className="w-9 h-9 sm:w-10 sm:h-10 fill-white text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]" />
          <span className="text-[10px] sm:text-[11px] font-black tracking-widest text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
            BOOST
          </span>
        </button>
      </div>
    </div>
  );
};
