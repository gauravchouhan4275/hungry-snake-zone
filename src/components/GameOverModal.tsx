import React from 'react';
import { Home, RotateCcw, Tv } from 'lucide-react';
import type { GameOverStats } from '../game/types';

interface GameOverModalProps {
  stats: GameOverStats;
  onRevive: () => void;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  stats,
  onRevive,
  onPlayAgain,
  onMainMenu,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-[radial-gradient(circle_at_center,rgba(14,68,125,0.42)_0%,rgba(5,22,46,0.86)_100%)]">
      <div className="animate-pop-in w-full max-w-[440px] max-h-[94dvh] overflow-y-auto bg-gradient-to-b from-[#134e8c]/95 to-[#082447]/97 border-2 border-[#7acbff]/45 rounded-[28px] p-5 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.72)] backdrop-blur-md text-center">
        <div className="text-4xl sm:text-5xl leading-none" aria-hidden="true">
          💥
        </div>
        <h2 className="arcade-logo text-3xl sm:text-4xl font-black mt-1.5">CRASHED!</h2>
        <p className="text-xs sm:text-sm text-[#a6d4ff] font-bold mt-1">{stats.reason}</p>

        {/* Piggy Bank End-of-Match Bonus Coins Burst */}
        {stats.piggyBankCoins > 0 && (
          <div className="mt-3.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#d9268a]/35 via-[#ff5ca8]/35 to-[#ffae19]/35 border-2 border-[#ff85d0]/80 shadow-[0_6px_22px_rgba(255,92,168,0.4)]">
            <div className="text-xs font-black tracking-wide text-[#ffd1ec] uppercase">
              🐷 Piggy Bank Burst!
            </div>
            <div className="text-lg sm:text-xl font-black text-[#ffe566] font-mono tabular-nums mt-0.5">
              +{stats.piggyBankCoins.toLocaleString()} Bonus Coins Added 🪙
            </div>
          </div>
        )}

        {/* 4-Stat Summary Grid */}
        <div className="grid grid-cols-2 gap-2.5 my-4">
          <div className="bg-[#061d3b]/80 border border-[#7acbff]/30 rounded-2xl p-2.5 sm:p-3">
            <div className="text-[10.5px] font-bold text-[#9cd4ff] uppercase tracking-wider">
              Final Weight
            </div>
            <div className="text-xl sm:text-2xl font-black text-[#38e8ff] font-mono tabular-nums mt-0.5">
              {stats.finalScore.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#061d3b]/80 border border-[#7acbff]/30 rounded-2xl p-2.5 sm:p-3">
            <div className="text-[10.5px] font-bold text-[#9cd4ff] uppercase tracking-wider">
              Best Rank
            </div>
            <div className="text-xl sm:text-2xl font-black text-[#ffd447] font-mono tabular-nums mt-0.5">
              #{stats.bestRank}
            </div>
          </div>
          <div className="bg-[#061d3b]/80 border border-[#7acbff]/30 rounded-2xl p-2.5 sm:p-3">
            <div className="text-[10.5px] font-bold text-[#9cd4ff] uppercase tracking-wider">
              Worms Defeated
            </div>
            <div className="text-xl sm:text-2xl font-black text-[#ff6ec7] font-mono tabular-nums mt-0.5">
              {stats.kills}
            </div>
          </div>
          <div className="bg-[#061d3b]/80 border border-[#7acbff]/30 rounded-2xl p-2.5 sm:p-3">
            <div className="text-[10.5px] font-bold text-[#9cd4ff] uppercase tracking-wider">
              Total Coins
            </div>
            <div className="text-xl sm:text-2xl font-black text-[#ffd447] font-mono tabular-nums mt-0.5">
              +{stats.coinsEarned.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2.5">
          {stats.canRevive && (
            <button
              type="button"
              onClick={onRevive}
              className="btn-cyan-3d w-full py-3 px-4 rounded-2xl text-white font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer transition-transform whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
            >
              <Tv className="w-4 h-4 shrink-0" />
              <span>Watch Ad to Revive (Keep 100% Size!)</span>
            </button>
          )}

          <button
            type="button"
            onClick={onPlayAgain}
            className="btn-play-3d w-full py-3.5 px-6 rounded-2xl text-white font-black text-lg sm:text-xl inline-flex items-center justify-center gap-2 cursor-pointer transition-transform whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
          >
            <RotateCcw className="w-5 h-5 shrink-0" />
            <span>PLAY AGAIN</span>
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="btn-dark-3d w-full py-2.5 px-4 rounded-2xl border border-[#7acbff]/30 text-white font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer transition-transform whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#38e8ff]"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>Main Menu &amp; Skins</span>
          </button>
        </div>
      </div>
    </div>
  );
};
