import { useCallback, useEffect, useRef, useState } from 'react';
import { DailyGiftModal, type DailyPrizeResult } from './components/DailyGiftModal';
import { GameOverModal } from './components/GameOverModal';
import { HudOverlay } from './components/HudOverlay';
import { MenuModal } from './components/MenuModal';
import { RewardAdModal } from './components/RewardAdModal';
import { SplashScreen } from './components/SplashScreen';
import { WardrobeModal } from './components/WardrobeModal';
import {
  ARENA_MISSIONS,
  SKINS,
  TOTAL_ARENA_PLAYERS,
  getLocalDateKey,
  isSkinUsable,
  loadSaveData,
  persistSaveData,
} from './game/config';
import { WormsArenaEngine } from './game/engine';
import { isMobileLikeDevice, lockPortraitOrientation } from './game/orientation';
import type {
  AccessoryId,
  DockPowerUpId,
  GameOverStats,
  HudSnapshot,
  KillStreakPopup,
  SaveData,
} from './game/types';

type ScreenMode = 'menu' | 'wardrobe' | 'daily' | 'playing' | 'gameover';

interface ActiveAd {
  description: string;
  onReward: () => void;
}

const INITIAL_HUD: HudSnapshot = {
  score: 320,
  rank: TOTAL_ARENA_PLAYERS,
  coins: 0,
  piggyBankCoins: 0,
  kills: 0,
  aliveCount: TOTAL_ARENA_PLAYERS,
  leaderboard: [],
  playerExtraRow: null,
  buffs: [],
  mission: {
    tier: ARENA_MISSIONS[0].tier,
    title: ARENA_MISSIONS[0].title,
    current: 320,
    target: ARENA_MISSIONS[0].target,
    timeLeft: ARENA_MISSIONS[0].duration,
    totalTime: ARENA_MISSIONS[0].duration,
    rewardCoins: ARENA_MISSIONS[0].rewardCoins,
  },
  powerups: { magnet: 3, speed: 3, zoom: 3 },
  dockTimers: { magnet: 0, speed: 0, zoom: 0 },
};

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [playerName, setPlayerName] = useState<string>(() => loadSaveData().name);
  const [screen, setScreen] = useState<ScreenMode>('menu');
  const [hud, setHud] = useState<HudSnapshot>(() => {
    const initial = loadSaveData();
    return {
      ...INITIAL_HUD,
      coins: initial.coins,
      powerups: initial.powerups,
    };
  });
  const [banner, setBanner] = useState<string | null>(null);
  const [piggyBannerVisible, setPiggyBannerVisible] = useState(false);
  const [killStreak, setKillStreak] = useState<KillStreakPopup | null>(null);
  const [boostActive, setBoostActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [gameOverStats, setGameOverStats] = useState<GameOverStats | null>(null);
  const [activeAd, setActiveAd] = useState<ActiveAd | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WormsArenaEngine | null>(null);
  const saveRef = useRef<SaveData>(save);
  const bannerTimerRef = useRef<number | null>(null);
  const piggyTimerRef = useRef<number | null>(null);
  const streakTimerRef = useRef<number | null>(null);

  const canFullscreen =
    typeof document !== 'undefined' &&
    Boolean(document.documentElement?.requestFullscreen);

  useEffect(() => {
    saveRef.current = save;
    persistSaveData(save);
    engineRef.current?.setMuted(save.muted);
  }, [save]);

  useEffect(() => {
    // Request vertical portrait orientation lock on launch & whenever fullscreen activates
    void lockPortraitOrientation(false);

    const onFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (fs) {
        void lockPortraitOrientation(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const showBanner = useCallback((msg: string) => {
    setBanner(msg);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setBanner(null);
      bannerTimerRef.current = null;
    }, 3600);
  }, []);

  const showPiggyBanner = useCallback(() => {
    setPiggyBannerVisible(true);
    if (piggyTimerRef.current !== null) {
      window.clearTimeout(piggyTimerRef.current);
    }
    piggyTimerRef.current = window.setTimeout(() => {
      setPiggyBannerVisible(false);
      piggyTimerRef.current = null;
    }, 3000);
  }, []);

  const showKillStreak = useCallback((popup: KillStreakPopup) => {
    setKillStreak(popup);
    if (streakTimerRef.current !== null) {
      window.clearTimeout(streakTimerRef.current);
    }
    streakTimerRef.current = window.setTimeout(() => {
      setKillStreak(null);
      streakTimerRef.current = null;
    }, 2450);
  }, []);

  // Initialize 60 FPS Canvas Game Engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new WormsArenaEngine(canvas, {
      getSave: () => saveRef.current,
      onSaveChange: (updater) => {
        setSave((prev) => {
          const next = updater(prev);
          saveRef.current = next;
          return next;
        });
      },
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onBanner: showBanner,
      onPiggyBankActivated: showPiggyBanner,
      onKillStreak: showKillStreak,
      onGameOver: (stats) => {
        setKillStreak(null);
        setPiggyBannerVisible(false);
        setGameOverStats(stats);
        setScreen('gameover');
      },
      onBoostStateChange: (active) => {
        setBoostActive(active);
      },
    });

    engineRef.current = engine;
    if (previewRef.current) engine.setPreviewCanvas(previewRef.current);
    if (minimapRef.current) engine.setMinimapCanvas(minimapRef.current);

    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      if (piggyTimerRef.current !== null) {
        window.clearTimeout(piggyTimerRef.current);
      }
      if (streakTimerRef.current !== null) {
        window.clearTimeout(streakTimerRef.current);
      }
      engine.destroy();
      engineRef.current = null;
    };
  }, [showBanner, showKillStreak, showPiggyBanner]);

  // Keep auxiliary canvases (minimap / menu worm preview) bound when screens toggle
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setPreviewCanvas(screen === 'menu' ? previewRef.current : null);
    engine.setMinimapCanvas(screen === 'playing' ? minimapRef.current : null);
  }, [screen]);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.audio.unlock();
    setSave((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    engineRef.current?.audio.unlock();
    if (!document.fullscreenElement) {
      void lockPortraitOrientation(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handlePlay = useCallback(() => {
    // Automatically request vertical portrait orientation lock (and fullscreen on mobile) when starting a match
    void lockPortraitOrientation(isMobileLikeDevice());

    const cleanName = playerName.trim() || 'PlayerOne';
    setPlayerName(cleanName);
    setSave((prev) => {
      const next = { ...prev, name: cleanName };
      saveRef.current = next;
      return next;
    });
    setGameOverStats(null);
    setBanner(null);
    setPiggyBannerVisible(false);
    setKillStreak(null);
    setScreen('playing');
    engineRef.current?.startGame();
  }, [playerName]);

  const handleExitToMenu = useCallback(() => {
    setBanner(null);
    setPiggyBannerVisible(false);
    setKillStreak(null);
    setGameOverStats(null);
    setScreen('menu');
    engineRef.current?.returnToMenu();
  }, []);

  const handleSelectSkin = useCallback((skinId: string, price: number) => {
    const engine = engineRef.current;
    engine?.audio.unlock();

    const current = saveRef.current;
    if (isSkinUsable(current, skinId)) {
      setSave((prev) => ({ ...prev, skin: skinId }));
      engine?.audio.playEat(true);
    } else if (current.coins >= price) {
      setSave((prev) => ({
        ...prev,
        coins: prev.coins - price,
        unlockedSkins: [...prev.unlockedSkins, skinId],
        skin: skinId,
      }));
      engine?.audio.playPowerup();
    } else {
      engine?.audio.playCrash();
    }
  }, []);

  const handleSelectAcc = useCallback((accId: AccessoryId, price: number) => {
    const engine = engineRef.current;
    engine?.audio.unlock();

    const current = saveRef.current;
    const owned = current.unlockedAccs.includes(accId);
    if (owned) {
      setSave((prev) => ({ ...prev, acc: accId }));
      engine?.audio.playEat(true);
    } else if (current.coins >= price) {
      setSave((prev) => ({
        ...prev,
        coins: prev.coins - price,
        unlockedAccs: [...prev.unlockedAccs, accId],
        acc: accId,
      }));
      engine?.audio.playPowerup();
    } else {
      engine?.audio.playCrash();
    }
  }, []);

  const handleClaimDailyReward = useCallback((result: DailyPrizeResult) => {
    const today = getLocalDateKey();
    const engine = engineRef.current;
    engine?.audio.playStreakFanfare(true);

    setSave((prev) => ({
      ...prev,
      coins: prev.coins + result.coins,
      lastDailyGiftDate: today,
      lastDailyGiftReward: result.label,
      trialSkinId: result.trialSkinId ?? prev.trialSkinId,
      trialSkinDate: result.trialSkinId ? today : prev.trialSkinDate,
      skin: result.trialSkinId ?? prev.skin,
    }));
  }, []);

  const handleFreeCoins = useCallback(() => {
    engineRef.current?.audio.unlock();
    setActiveAd({
      description: 'Claiming +150 Bonus Coins!',
      onReward: () => {
        setSave((prev) => ({ ...prev, coins: prev.coins + 150 }));
        engineRef.current?.audio.playCoin();
      },
    });
  }, []);

  const handleAdUnlock = useCallback(() => {
    engineRef.current?.audio.unlock();
    setActiveAd({
      description: 'Unlocking Mystery Skin / Coins!',
      onReward: () => {
        setSave((prev) => {
          const locked = SKINS.filter((s) => !prev.unlockedSkins.includes(s.id));
          if (locked.length > 0) {
            const pick = locked[Math.floor(Math.random() * locked.length)];
            return {
              ...prev,
              unlockedSkins: [...prev.unlockedSkins, pick.id],
              skin: pick.id,
            };
          }
          return { ...prev, coins: prev.coins + 200 };
        });
        engineRef.current?.audio.playPowerup();
      },
    });
  }, []);

  const handleRevive = useCallback(() => {
    engineRef.current?.audio.unlock();
    setActiveAd({
      description: 'Reviving with 100% Size + Shield!',
      onReward: () => {
        setGameOverStats(null);
        setKillStreak(null);
        setScreen('playing');
        engineRef.current?.revivePlayer();
      },
    });
  }, []);

  const activeAdRef = useRef<ActiveAd | null>(null);
  activeAdRef.current = activeAd;

  const handleAdComplete = useCallback(() => {
    const current = activeAdRef.current;
    activeAdRef.current = null;
    setActiveAd(null);
    if (current) {
      current.onReward();
    }
  }, []);

  const handleUsePowerUp = useCallback((type: DockPowerUpId) => {
    engineRef.current?.activateDockPowerUp(type);
  }, []);

  return (
    <main className="fixed inset-0 w-screen h-dvh overflow-hidden overscroll-none bg-[#0b3159]">
      {/* Full-Viewport 60 FPS Royal Blue Arena Canvas */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 z-1 block w-full h-full touch-none"
      />

      {/* In-Game HUD */}
      {screen === 'playing' && (
        <HudOverlay
          hud={hud}
          muted={save.muted}
          isFullscreen={isFullscreen}
          canFullscreen={canFullscreen}
          banner={banner}
          piggyBannerVisible={piggyBannerVisible}
          killStreak={killStreak}
          boostActive={boostActive}
          minimapRef={minimapRef}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onExitToMenu={handleExitToMenu}
          onUsePowerUp={handleUsePowerUp}
          onBoostStart={() => engineRef.current?.setBoostPressed(true)}
          onBoostEnd={() => engineRef.current?.setBoostPressed(false)}
        />
      )}

      {/* Main Menu */}
      {screen === 'menu' && (
        <MenuModal
          save={save}
          playerName={playerName}
          previewRef={previewRef}
          onNameChange={setPlayerName}
          onPlay={handlePlay}
          onOpenWardrobe={() => {
            engineRef.current?.audio.unlock();
            setScreen('wardrobe');
          }}
          onOpenDailyGift={() => {
            engineRef.current?.audio.unlock();
            setScreen('daily');
          }}
          onFreeCoins={handleFreeCoins}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Daily Gift Spin Wheel */}
      {screen === 'daily' && (
        <DailyGiftModal
          save={save}
          onClose={() => setScreen('menu')}
          onWheelTick={() => engineRef.current?.audio.playWheelTick()}
          onClaimReward={handleClaimDailyReward}
        />
      )}

      {/* Wardrobe / Shop */}
      {screen === 'wardrobe' && (
        <WardrobeModal
          save={save}
          onClose={() => setScreen('menu')}
          onSelectSkin={handleSelectSkin}
          onSelectAcc={handleSelectAcc}
          onWatchAdUnlock={handleAdUnlock}
        />
      )}

      {/* Game Over */}
      {screen === 'gameover' && gameOverStats && (
        <GameOverModal
          stats={gameOverStats}
          onRevive={handleRevive}
          onPlayAgain={handlePlay}
          onMainMenu={handleExitToMenu}
        />
      )}

      {/* Simulated Rewarded Ad Overlay */}
      {activeAd && (
        <RewardAdModal
          description={activeAd.description}
          onComplete={handleAdComplete}
        />
      )}

      {/* Branded Studio Splash Screen (2.5 Seconds on Launch) */}
      {showSplash && (
        <SplashScreen durationMs={2500} onComplete={() => setShowSplash(false)} />
      )}
    </main>
  );
}
