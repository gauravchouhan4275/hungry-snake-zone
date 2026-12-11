import React, { useState } from 'react';
import { Tv, X } from 'lucide-react';
import { ACCESSORIES, SKINS, hasActiveSkinTrial } from '../game/config';
import type { AccessoryId, SaveData } from '../game/types';

interface WardrobeModalProps {
  save: SaveData;
  onClose: () => void;
  onSelectSkin: (skinId: string, price: number) => void;
  onSelectAcc: (accId: AccessoryId, price: number) => void;
  onWatchAdUnlock: () => void;
}

export const WardrobeModal: React.FC<WardrobeModalProps> = ({
  save,
  onClose,
  onSelectSkin,
  onSelectAcc,
  onWatchAdUnlock,
}) => {
  const [tab, setTab] = useState<'skins' | 'accs'>('skins');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[radial-gradient(circle_at_center,rgba(12,16,44,0.45)_0%,rgba(7,9,26,0.84)_100%)]">
      <div className="w-full max-w-[520px] max-h-[92vh] flex flex-col bg-gradient-to-b from-[#1c224e]/95 to-[#0f122e]/97 border-2 border-[#87a0ff]/35 rounded-[28px] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.75)] backdrop-blur-md">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0a0c20]/75 border border-[#ffd447]/50 text-[#ffd447] font-black text-sm font-mono tabular-nums">
            <span aria-hidden="true">🪙</span>
            <span>{save.coins.toLocaleString()}</span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-black tracking-wide text-white">
            🎨 WARDROBE
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Wardrobe"
            className="btn-dark-3d w-11 h-11 rounded-xl border border-[#8296ff]/25 flex items-center justify-center text-white cursor-pointer transition-transform focus-visible:outline-2 focus-visible:outline-[#38e8ff]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Tabs */}
        <div className="flex gap-2 p-1.5 rounded-2xl bg-[#090c20]/70 mb-3">
          <button
            type="button"
            onClick={() => setTab('skins')}
            className={`flex-1 py-2.5 px-3 rounded-xl font-extrabold text-sm cursor-pointer transition-all whitespace-nowrap ${
              tab === 'skins'
                ? 'bg-gradient-to-b from-[#4b68ff] to-[#2f43c9] text-white shadow-md'
                : 'text-[#a6b2e8] hover:text-white'
            }`}
          >
            Skins ({SKINS.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('accs')}
            className={`flex-1 py-2.5 px-3 rounded-xl font-extrabold text-sm cursor-pointer transition-all whitespace-nowrap ${
              tab === 'accs'
                ? 'bg-gradient-to-b from-[#4b68ff] to-[#2f43c9] text-white shadow-md'
                : 'text-[#a6b2e8] hover:text-white'
            }`}
          >
            Accessories ({ACCESSORIES.length})
          </button>
        </div>

        {/* Item Grid */}
        <div className="grid grid-cols-3 gap-2.5 overflow-y-auto pr-1 py-1 max-h-[46vh]">
          {tab === 'skins'
            ? SKINS.map((sk) => {
                const owned = save.unlockedSkins.includes(sk.id);
                const isTrial = !owned && hasActiveSkinTrial(save, sk.id);
                const equipped = save.skin === sk.id;
                const canAfford = save.coins >= sk.price;
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => onSelectSkin(sk.id, sk.price)}
                    className={`rounded-2xl p-2.5 flex flex-col items-center gap-1.5 border-2 cursor-pointer transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[#38e8ff] ${
                      equipped
                        ? 'border-[#2fe066] bg-[#194130]/50 shadow-[0_0_16px_rgba(47,224,102,0.28)]'
                        : isTrial
                          ? 'border-[#c084fc]/70 bg-[#2a124a]/60'
                          : 'border-[#8296ff]/25 bg-[#0e122e]/90 hover:border-[#8296ff]/55'
                    }`}
                  >
                    <div
                      className="w-12 h-12 rounded-full border-2 border-white/35 shadow-[inset_0_3px_6px_rgba(255,255,255,0.35),0_4px_10px_rgba(0,0,0,0.45)]"
                      style={{ background: sk.preview }}
                    />
                    <span className="text-[11px] sm:text-xs font-extrabold text-white leading-tight text-center">
                      {sk.name}
                    </span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full whitespace-nowrap font-mono tabular-nums ${
                        equipped
                          ? 'bg-[#2fe066] text-[#052e12]'
                          : isTrial
                            ? 'bg-[#c084fc]/25 text-[#e9d5ff] border border-[#c084fc]/55'
                            : owned
                              ? 'bg-white/15 text-white'
                              : canAfford
                                ? 'bg-[#ffd447]/20 text-[#ffd447] border border-[#ffd447]/45'
                                : 'bg-white/5 text-[#a6b2e8] border border-white/15'
                      }`}
                    >
                      {equipped
                        ? isTrial
                          ? 'TRIAL ON'
                          : 'EQUIPPED'
                        : isTrial
                          ? '24H TRIAL'
                          : owned
                            ? 'EQUIP'
                            : `🪙 ${sk.price}`}
                    </span>
                  </button>
                );
              })
            : ACCESSORIES.map((ac) => {
                const owned = save.unlockedAccs.includes(ac.id);
                const equipped = save.acc === ac.id;
                const canAfford = save.coins >= ac.price;
                return (
                  <button
                    key={ac.id}
                    type="button"
                    onClick={() => onSelectAcc(ac.id, ac.price)}
                    className={`rounded-2xl p-2.5 flex flex-col items-center gap-1.5 border-2 cursor-pointer transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[#38e8ff] ${
                      equipped
                        ? 'border-[#2fe066] bg-[#194130]/50 shadow-[0_0_16px_rgba(47,224,102,0.28)]'
                        : 'border-[#8296ff]/25 bg-[#0e122e]/90 hover:border-[#8296ff]/55'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-full border-2 border-white/30 bg-[#28346e]/80 flex items-center justify-center text-2xl shadow-md">
                      {ac.icon}
                    </div>
                    <span className="text-[11px] sm:text-xs font-extrabold text-white leading-tight text-center">
                      {ac.name}
                    </span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full whitespace-nowrap font-mono tabular-nums ${
                        equipped
                          ? 'bg-[#2fe066] text-[#052e12]'
                          : owned
                            ? 'bg-white/15 text-white'
                            : canAfford
                              ? 'bg-[#ffd447]/20 text-[#ffd447] border border-[#ffd447]/45'
                              : 'bg-white/5 text-[#a6b2e8] border border-white/15'
                      }`}
                    >
                      {equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `🪙 ${ac.price}`}
                    </span>
                  </button>
                );
              })}
        </div>

        {/* Rewarded Ad Unlock CTA */}
        <button
          type="button"
          onClick={onWatchAdUnlock}
          className="btn-gold-3d mt-4 w-full py-3 px-4 rounded-2xl text-[#2b1500] font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-transform whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
        >
          <Tv className="w-4 h-4 shrink-0" />
          <span>Watch Ad to Unlock Random Item / +200 🪙</span>
        </button>
      </div>
    </div>
  );
};
