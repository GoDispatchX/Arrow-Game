import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowRight,
  Award,
  Heart,
  Lightbulb,
  RotateCcw,
  Sparkles,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { auth } from './lib/firebase';
import {
  buildLocalLeaderboardRows,
  clampNickname,
  detectAuthProvider,
  loadLocalProgress,
  saveLocalProgress,
  type LocalLevelRecord,
  type PlayerProgressState,
} from './lib/gameRepository';
import {
  TIER_CONFIG,
  buildOccupiedCellMap,
  findBestHintArrow,
  findBlockingArrow,
  formatTierBadge,
  generateLevel,
  getAscensionRank,
  getTierForLevel,
  toRomanNumeral,
  type ArrowTile,
  type GeneratedLevel,
} from './engine/levelGenerator';
import { soundFx } from './engine/soundFx';
import { ShapeArrowBoard } from './components/ShapeArrowBoard';
import { LevelBrowser } from './components/LevelBrowser';
import { LeaderboardPanel } from './components/LeaderboardPanel';
import { AuthModal } from './components/AuthModal';
import { MonetizationPanel } from './components/MonetizationPanel';
import { AdPreviewModal, type ActiveAdRequest } from './components/AdPreviewModal';
import { AdBannerSlot } from './components/AdBannerSlot';
import { AndroidSourceExplorer } from './components/AndroidSourceExplorer';

type NavTab = 'play' | 'levels' | 'leaderboard' | 'monetization' | 'android';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('play');

  const [progress, setProgress] = useState<PlayerProgressState>(() => {
    const initial = loadLocalProgress();
    soundFx.setMuted(initial.soundMuted);
    return initial;
  });
  const [currentLevelNum, setCurrentLevelNum] = useState<number>(() =>
    Math.max(1, loadLocalProgress().highestLevel)
  );
  const [previewAllUnlocked, setPreviewAllUnlocked] = useState(false);

  const level: GeneratedLevel = useMemo(() => generateLevel(currentLevelNum), [currentLevelNum]);
  const [remainingArrows, setRemainingArrows] = useState<ArrowTile[]>(() => level.arrows);
  const [slidingOutIds, setSlidingOutIds] = useState<Set<string>>(() => new Set());
  const [bumpedArrowId, setBumpedArrowId] = useState<string | null>(null);
  const [blockerArrowId, setBlockerArrowId] = useState<string | null>(null);
  const [hintedArrowId, setHintedArrowId] = useState<string | null>(null);
  const [totalTaps, setTotalTaps] = useState(0);
  const [wrongTaps, setWrongTaps] = useState(0);
  const [comboCount, setComboCount] = useState(0);
  const [clearSummary, setClearSummary] = useState<{
    flawless: boolean;
    earnedPoints: number;
    nextLevel: number;
    accuracyPct: number;
  } | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeAd, setActiveAd] = useState<ActiveAdRequest | null>(null);

  const timersRef = useRef<number[]>([]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    const id = window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3400);
    timersRef.current.push(id);
  }, []);

  const resetBoardForLevel = useCallback((lvl: GeneratedLevel) => {
    setRemainingArrows(lvl.arrows);
    setSlidingOutIds(new Set());
    setBumpedArrowId(null);
    setBlockerArrowId(null);
    setHintedArrowId(null);
    setTotalTaps(0);
    setWrongTaps(0);
    setComboCount(0);
    setClearSummary(null);
  }, []);

  useEffect(() => {
    resetBoardForLevel(level);
  }, [level, resetBoardForLevel]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setProgress((prev) => {
        if (!fbUser || fbUser.isAnonymous) {
          if (prev.authProvider === 'local') return prev;
          const reverted: PlayerProgressState = {
            ...prev,
            userId: 'local-device',
            authProvider: 'local',
            email: undefined,
          };
          saveLocalProgress(reverted);
          return reverted;
        }

        const provider = detectAuthProvider(fbUser);
        const nextNickname =
          fbUser.displayName && fbUser.displayName.trim().length >= 2 && prev.userId === 'local-device'
            ? clampNickname(fbUser.displayName)
            : prev.nickname;
        const updated: PlayerProgressState = {
          ...prev,
          userId: fbUser.uid,
          nickname: nextNickname,
          authProvider: provider,
          email: fbUser.email || undefined,
        };
        saveLocalProgress(updated);
        return updated;
      });
    });

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unsub();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const leaderboardRows = useMemo(() => buildLocalLeaderboardRows(progress), [progress]);

  const handleSelectLevel = useCallback((num: number) => {
    setCurrentLevelNum(num);
    setActiveTab('play');
  }, []);

  const finalizeLevelClear = useCallback(
    (finalTaps: number, finalWrong: number) => {
      const flawless = finalWrong === 0;
      const accuracyPct =
        finalTaps === 0 ? 100 : Math.round(((finalTaps - finalWrong) / finalTaps) * 100);
      const bonus = flawless ? Math.round(level.baseScore * 0.5) : 0;
      const earnedPoints = level.baseScore + bonus;
      const jump = flawless ? 2 : 1;
      const nextLevel = Math.min(5000, level.levelNumber + jump);

      soundFx.playVictory(flawless);

      setClearSummary({
        flawless,
        earnedPoints,
        nextLevel,
        accuracyPct,
      });

      const record: LocalLevelRecord = {
        levelNumber: level.levelNumber,
        tier: level.tier,
        flawless,
        bestAccuracy: accuracyPct,
        bestMoves: Math.max(1, finalTaps),
        updatedAtMs: Date.now(),
      };

      setProgress((prev) => {
        const existingRec = prev.levelRecords[level.levelNumber];
        const mergedRecord: LocalLevelRecord = existingRec
          ? {
              ...record,
              flawless: existingRec.flawless || record.flawless,
              bestAccuracy: Math.max(existingRec.bestAccuracy, record.bestAccuracy),
              bestMoves: Math.min(existingRec.bestMoves, record.bestMoves),
            }
          : record;

        const nextHighest = Math.max(prev.highestLevel, nextLevel);
        const nextCounter = prev.interstitialCounter + 1;

        const updated: PlayerProgressState = {
          ...prev,
          highestLevel: nextHighest,
          unlockedTier: getTierForLevel(nextHighest),
          totalScore: prev.totalScore + earnedPoints,
          weeklyScore: prev.weeklyScore + earnedPoints,
          flawlessCount: prev.flawlessCount + (flawless && !existingRec?.flawless ? 1 : 0),
          totalMoves: prev.totalMoves + finalTaps,
          correctMoves: prev.correctMoves + (finalTaps - finalWrong),
          ascensionRank: getAscensionRank(nextHighest),
          interstitialCounter: nextCounter,
          levelRecords: {
            ...prev.levelRecords,
            [level.levelNumber]: mergedRecord,
          },
        };
        saveLocalProgress(updated);
        return updated;
      });
    },
    [level]
  );

  const handleTapArrow = useCallback(
    (arrow: ArrowTile) => {
      if (clearSummary || slidingOutIds.has(arrow.id) || wrongTaps >= 3) return;

      const occupied = buildOccupiedCellMap(remainingArrows);
      const blocker = findBlockingArrow(arrow, occupied, level.shape.cols, level.shape.rows);

      if (!blocker) {
        const nextTaps = totalTaps + 1;
        const nextCombo = comboCount + 1;
        setTotalTaps(nextTaps);
        setComboCount(nextCombo);
        setHintedArrowId((curr) => (curr === arrow.id ? null : curr));
        setSlidingOutIds((prev) => {
          const next = new Set(prev);
          next.add(arrow.id);
          return next;
        });
        soundFx.playSlideSuccess(nextCombo);

        const tid = window.setTimeout(() => {
          setRemainingArrows((prev) => {
            const nextRem = prev.filter((item) => item.id !== arrow.id);
            if (nextRem.length === 0) {
              finalizeLevelClear(nextTaps, wrongTaps);
            }
            return nextRem;
          });
        }, 250);
        timersRef.current.push(tid);
      } else {
        setTotalTaps((t) => t + 1);
        setWrongTaps((w) => Math.min(3, w + 1));
        setComboCount(0);
        setBumpedArrowId(arrow.id);
        setBlockerArrowId(blocker.id);
        soundFx.playBlockedBump();

        const tid = window.setTimeout(() => {
          setBumpedArrowId(null);
          setBlockerArrowId(null);
        }, 270);
        timersRef.current.push(tid);
      }
    },
    [
      clearSummary,
      slidingOutIds,
      remainingArrows,
      level.shape,
      totalTaps,
      comboCount,
      wrongTaps,
      finalizeLevelClear,
    ]
  );

  const handleUseHint = () => {
    if (clearSummary || remainingArrows.length === 0) return;
    if (progress.hintCredits <= 0) {
      if (!isOnline) {
        showToast('Offline mode: AdMob rewarded video unavailable right now.');
        return;
      }
      setActiveAd({
        kind: 'rewarded',
        title: 'Out of Hint Credits',
        rewardLabel: 'Watch a short rewarded ad hook to earn +3 Hint Credits.',
        onComplete: () => {
          setProgress((prev) => {
            const updated = { ...prev, hintCredits: prev.hintCredits + 3 };
            saveLocalProgress(updated);
            return updated;
          });
          showToast('+3 Hint Credits earned.');
        },
        onUnavailable: () => showToast('Ad failed to load. Gameplay continues normally.'),
      });
      return;
    }

    const hintArrow = findBestHintArrow(remainingArrows, level.shape.cols, level.shape.rows);
    if (!hintArrow) return;
    setHintedArrowId(hintArrow.id);
    setProgress((prev) => {
      const updated = { ...prev, hintCredits: Math.max(0, prev.hintCredits - 1) };
      saveLocalProgress(updated);
      return updated;
    });
  };

  const handleAccuracyRevive = () => {
    if (!isOnline) {
      showToast('Offline mode: Rewarded ad unavailable. You can keep playing or restart.');
      return;
    }
    setActiveAd({
      kind: 'rewarded',
      title: 'Accuracy Revive',
      rewardLabel:
        'Reset blocked taps on this board to 0 and restore 100% Flawless eligibility.',
      onComplete: () => {
        setWrongTaps(0);
        setTotalTaps((t) => Math.max(0, t - wrongTaps));
        showToast('Hearts and 100% accuracy restored.');
      },
      onUnavailable: () => showToast('Ad failed to load. Continue playing normally.'),
    });
  };

  const handleHeartRevive = () => {
    if (!isOnline) {
      showToast('Offline mode: Rewarded ad unavailable. Restarting board keeps progress safe.');
      return;
    }
    setActiveAd({
      kind: 'rewarded',
      title: 'Out of Hearts — Revive',
      rewardLabel: 'Watch a short rewarded ad hook to restore +1 Heart and continue solving.',
      onComplete: () => {
        setWrongTaps(2);
        showToast('+1 Heart restored. Continue your flow.');
      },
      onUnavailable: () => showToast('Ad failed to load. Tap Restart Level to continue.'),
    });
  };

  const handleAdvanceAfterClear = () => {
    if (!clearSummary) return;
    const nextNum = clearSummary.nextLevel;
    const shouldShowInterstitial =
      isOnline &&
      !progress.adFree &&
      progress.interstitialCounter > 0 &&
      progress.interstitialCounter % 5 === 0;

    if (shouldShowInterstitial) {
      setActiveAd({
        kind: 'interstitial',
        title: 'Stage Set Complete',
        rewardLabel:
          'AdMob interstitial hook triggered between every 5 cleared levels (skipped when Ad-Free or offline).',
        onComplete: () => setCurrentLevelNum(nextNum),
      });
    } else {
      setCurrentLevelNum(nextNum);
    }
  };

  const handleToggleMute = () => {
    setProgress((prev) => {
      const nextMuted = !prev.soundMuted;
      soundFx.setMuted(nextMuted);
      const updated = { ...prev, soundMuted: nextMuted };
      saveLocalProgress(updated);
      return updated;
    });
  };

  const liveAccuracyPct =
    totalTaps === 0 ? 100 : Math.round(((totalTaps - wrongTaps) / totalTaps) * 100);
  const lifetimeAccuracyPct =
    progress.totalMoves === 0
      ? 100
      : Math.round((progress.correctMoves / progress.totalMoves) * 1000) / 10;

  const sortedGlobal = useMemo(
    () => [...leaderboardRows].sort((a, b) => b.score - a.score),
    [leaderboardRows]
  );
  const myGlobalIdx = sortedGlobal.findIndex((r) => r.userId === progress.userId);
  const nextRival = myGlobalIdx > 0 ? sortedGlobal[myGlobalIdx - 1] : null;

  const currentTierBadge = formatTierBadge(level.levelNumber);
  const progressTierLabel =
    progress.ascensionRank > 0
      ? `Ascension ${toRomanNumeral(progress.ascensionRank)}`
      : TIER_CONFIG[progress.unlockedTier].label;

  const livesRemaining = Math.max(0, 3 - wrongTaps);
  const outOfHearts = livesRemaining === 0 && !clearSummary;

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF] text-[#1E2438]">
      {/* Pure White Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('play')}
            className="font-display text-2xl font-semibold tracking-tight text-[#1E2438] whitespace-nowrap shrink-0 cursor-pointer"
          >
            VeloDrift
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#565D72]">
            {(
              [
                ['play', 'Play'],
                ['levels', 'Levels'],
                ['leaderboard', 'Ranks'],
                ['monetization', 'Store'],
                ['android', 'Android Code'],
              ] as Array<[NavTab, string]>
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 ${
                  activeTab === tabId
                    ? 'text-[#1E2438] border-[#1E2438] font-semibold'
                    : 'border-transparent hover:text-[#1E2438]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-[#1E2438] hover:opacity-90 text-[#FFFFFF] text-xs font-semibold transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user && !user.isAnonymous ? progress.nickname : `${progress.nickname} · Sign In`}
            </button>
          </div>
        </div>

        {/* Mobile Secondary Navigation */}
        <div className="md:hidden flex items-center justify-around border-t border-[#E5E7EB] px-2 py-1.5 bg-[#FFFFFF]">
          {(
            [
              ['play', 'Play'],
              ['levels', 'Levels'],
              ['leaderboard', 'Ranks'],
              ['monetization', 'Store'],
              ['android', 'Kotlin'],
            ] as Array<[NavTab, string]>
          ).map(([tabId, label]) => (
            <button
              key={tabId}
              type="button"
              onClick={() => setActiveTab(tabId)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                activeTab === tabId
                  ? 'bg-[#1E2438] text-[#FFFFFF]'
                  : 'text-[#565D72]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-9 bg-[#FFFFFF]">
        {toastMessage && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-[#1E2438] text-[#FFFFFF] text-sm font-medium flex items-center justify-between">
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-xs opacity-75 hover:opacity-100 ml-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'play' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Pure White (#FFFFFF) Open Puzzle Canvas */}
            <section className="lg:col-span-7 xl:col-span-8 flex flex-col space-y-5 bg-[#FFFFFF]">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
                <div>
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1E2438]">
                      Level {level.levelNumber}
                    </h1>
                    <span className="text-xs sm:text-sm font-medium text-[#565D72]">
                      {currentTierBadge}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#565D72] mt-0.5">
                    <span>Arrow Flow Puzzle</span>
                    <span aria-hidden="true">·</span>
                    <span>{level.shape.label}</span>
                    {level.isBossStage && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#2B7A78] font-medium">
                          Milestone Stage
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={progress.soundMuted ? 'Unmute sound effects' : 'Mute sound effects'}
                    className="min-w-[44px] min-h-[44px] rounded-full bg-[#FFFFFF] border border-[#E5E7EB] flex items-center justify-center text-[#565D72] hover:text-[#1E2438] cursor-pointer transition-colors"
                  >
                    {progress.soundMuted ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Compact Sub-HUD: Arrow Counter — 3 Hearts — Accuracy */}
              <div className="flex items-center justify-between px-1">
                <div className="text-sm font-mono font-semibold tabular-nums text-[#1E2438]">
                  {remainingArrows.length}{' '}
                  <span className="font-sans font-normal text-xs text-[#565D72]">arrows</span>
                </div>

                <div
                  className="flex items-center gap-2"
                  aria-label={`${livesRemaining} of 3 hearts remaining`}
                >
                  {[0, 1, 2].map((idx) => {
                    const active = idx < livesRemaining;
                    return (
                      <Heart
                        key={idx}
                        className={`w-5 h-5 transition-all duration-200 ${
                          active
                            ? 'fill-[#D1665A] text-[#D1665A]'
                            : 'fill-transparent text-[#D1D5DB]'
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="text-sm font-mono font-semibold tabular-nums text-[#1E2438]">
                  {liveAccuracyPct}%{' '}
                  <span className="font-sans font-normal text-xs text-[#565D72]">acc</span>
                </div>
              </div>

              {!clearSummary ? (
                <div className="relative bg-[#FFFFFF]">
                  <ShapeArrowBoard
                    level={level}
                    remainingArrows={remainingArrows}
                    slidingOutIds={slidingOutIds}
                    bumpedArrowId={bumpedArrowId}
                    blockerArrowId={blockerArrowId}
                    hintedArrowId={hintedArrowId}
                    disabled={outOfHearts}
                    onTapArrow={handleTapArrow}
                  />

                  {outOfHearts && (
                    <div className="absolute inset-0 flex items-center justify-center p-4 bg-[#FFFFFF]/90 backdrop-blur-xs rounded-2xl">
                      <div className="w-full max-w-sm bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 text-center space-y-4 shadow-sm">
                        <div className="font-display text-2xl font-semibold text-[#1E2438]">
                          Out of Hearts
                        </div>
                        <p className="text-xs text-[#565D72] leading-relaxed">
                          Three blocked taps paused this run. Restore a heart via rewarded ad or restart cleanly.
                        </p>
                        <div className="flex flex-col gap-2.5 pt-1">
                          {isOnline && (
                            <button
                              type="button"
                              onClick={handleHeartRevive}
                              className="w-full py-2.5 px-4 rounded-xl bg-[#1E2438] text-[#FFFFFF] text-xs font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap"
                            >
                              Revive +1 Heart (Ad)
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => resetBoardForLevel(level)}
                            className="w-full py-2.5 px-4 rounded-xl border border-[#E5E7EB] text-xs font-semibold text-[#1E2438] hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
                          >
                            Restart Level
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-12 px-4 sm:px-8 text-center space-y-6 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB]">
                  <div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center bg-[#2B7A78]/10 text-[#2B7A78]">
                    {clearSummary.flawless ? (
                      <Sparkles className="w-7 h-7" />
                    ) : (
                      <Award className="w-7 h-7" />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="font-display text-3xl font-semibold text-[#1E2438]">
                      {clearSummary.flawless
                        ? 'Flawless 100% Flow'
                        : `Level ${level.levelNumber} Complete`}
                    </h2>
                    <p className="text-sm text-[#565D72] max-w-md mx-auto">
                      {clearSummary.flawless
                        ? 'Zero wrong taps earned a Flawless badge, +50% bonus points, and Fast-Track +2 advancement.'
                        : `Cleared at ${clearSummary.accuracyPct}% accuracy. Clear with zero blocked taps to unlock Fast-Track +2.`}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-4 max-w-md mx-auto pt-4 border-t border-[#E5E7EB]">
                    <div>
                      <div className="text-xs text-[#565D72]">Points</div>
                      <div className="text-lg font-mono font-bold tabular-nums text-[#1E2438]">
                        +{clearSummary.earnedPoints}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#565D72]">Accuracy</div>
                      <div className="text-lg font-mono font-bold tabular-nums text-[#1E2438]">
                        {clearSummary.accuracyPct}%
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#565D72]">Next Stage</div>
                      <div className="text-lg font-mono font-bold tabular-nums text-[#1E2438]">
                        Lv {clearSummary.nextLevel}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => resetBoardForLevel(level)}
                      className="w-full sm:w-auto px-5 py-3 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] text-sm font-semibold text-[#1E2438] hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
                    >
                      Replay Level
                    </button>
                    <button
                      type="button"
                      onClick={handleAdvanceAfterClear}
                      className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#1E2438] hover:opacity-90 text-[#FFFFFF] text-sm font-semibold transition-opacity cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      Continue to Level {clearSummary.nextLevel}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Clean Circular Floating Action Buttons */}
              {!clearSummary && (
                <div className="flex items-center justify-center gap-7 pt-2">
                  <button
                    type="button"
                    onClick={handleUseHint}
                    aria-label={
                      progress.hintCredits > 0
                        ? `Use Hint (${progress.hintCredits} remaining)`
                        : 'Watch Ad for Hint Credits'
                    }
                    className="group flex flex-col items-center gap-1.5 cursor-pointer"
                  >
                    <span className="relative w-14 h-14 rounded-full bg-[#FFFFFF] border border-[#E5E7EB] shadow-sm flex items-center justify-center group-hover:scale-105 group-active:scale-95 transition-transform duration-150">
                      <Lightbulb className="w-5 h-5 text-[#B8860B]" />
                      <span
                        className={`absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none tabular-nums ${
                          progress.hintCredits <= 0
                            ? 'bg-[#4F46E5] text-[#FFFFFF]'
                            : 'bg-[#1E2438] text-[#FFFFFF] font-mono'
                        }`}
                      >
                        {progress.hintCredits <= 0 ? 'Ad' : progress.hintCredits}
                      </span>
                    </span>
                    <span className="text-xs font-medium text-[#565D72]">
                      Hint
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => resetBoardForLevel(level)}
                    aria-label="Restart current level"
                    className="group flex flex-col items-center gap-1.5 cursor-pointer"
                  >
                    <span className="w-14 h-14 rounded-full bg-[#FFFFFF] border border-[#E5E7EB] shadow-sm flex items-center justify-center text-[#1E2438] group-hover:scale-105 group-active:scale-95 transition-transform duration-150">
                      <RotateCcw className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-medium text-[#565D72]">
                      Restart
                    </span>
                  </button>

                  {wrongTaps > 0 && wrongTaps < 3 && (
                    <button
                      type="button"
                      onClick={handleAccuracyRevive}
                      aria-label="Restore 100% accuracy and hearts via rewarded ad"
                      className="group flex flex-col items-center gap-1.5 cursor-pointer"
                    >
                      <span className="relative w-14 h-14 rounded-full bg-[#FFFFFF] border border-[#E5E7EB] shadow-sm flex items-center justify-center group-hover:scale-105 group-active:scale-95 transition-transform duration-150">
                        <Sparkles className="w-5 h-5 text-[#2B7A78]" />
                        <span className="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none bg-[#4F46E5] text-[#FFFFFF]">
                          Ad
                        </span>
                      </span>
                      <span className="text-xs font-medium text-[#565D72]">
                        100% Fix
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Google AdMob Banner Slot (hidden when Ad-Free or offline) */}
              <AdBannerSlot adFree={progress.adFree} isOnline={isOnline} />
            </section>

            {/* Right Companion Column */}
            <aside className="lg:col-span-5 xl:col-span-4 space-y-6">
              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-[#565D72]">Traveler</div>
                    <div className="font-display text-2xl font-semibold text-[#1E2438]">
                      {progress.nickname}
                    </div>
                  </div>
                  <span className="text-xs text-[#565D72]">
                    {isOnline ? 'Local Saved' : 'Offline Ready'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#E5E7EB]">
                  <div>
                    <div className="text-xs text-[#565D72]">Total Score</div>
                    <div className="text-2xl font-mono font-bold tabular-nums text-[#1E2438]">
                      {progress.totalScore.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#565D72]">Highest Level</div>
                    <div className="text-2xl font-mono font-bold tabular-nums text-[#1E2438]">
                      {progress.highestLevel}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#565D72]">Flawless Clears</div>
                    <div className="text-xl font-mono font-bold tabular-nums text-[#1E2438]">
                      {progress.flawlessCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#565D72]">
                      Lifetime Accuracy
                    </div>
                    <div className="text-xl font-mono font-bold tabular-nums text-[#1E2438]">
                      {lifetimeAccuracyPct}%
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E5E7EB] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1E2438]">
                      Tier: {progressTierLabel}
                    </span>
                    <span className="font-mono tabular-nums text-[#565D72]">
                      {progress.highestLevel <= 1000
                        ? `${progress.highestLevel} / 1,000`
                        : `Ascension ${toRomanNumeral(progress.ascensionRank)}`}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#F3F4F6] overflow-hidden">
                    <div
                      className="h-full bg-[#1E2438] transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.round((progress.highestLevel / 1000) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#565D72]">
                    <span>Easy</span>
                    <span>Hard</span>
                    <span>Master Class</span>
                    <span>Ascension I+</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#1E2438]">
                    <TrendingUp className="w-4 h-4 text-[#2B7A78]" />
                    <span>Next Rival</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('leaderboard')}
                    className="text-xs font-semibold text-[#1E2438] underline-offset-4 hover:underline cursor-pointer"
                  >
                    Ranks
                  </button>
                </div>

                {nextRival ? (
                  <div>
                    <div className="font-display text-xl font-semibold text-[#1E2438]">
                      {nextRival.nickname}
                    </div>
                    <p className="text-xs text-[#565D72] mt-0.5 font-mono tabular-nums">
                      {(nextRival.score - progress.totalScore + 1).toLocaleString()} pts ahead · Lv{' '}
                      {nextRival.highestLevel}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[#565D72]">
                    {myGlobalIdx === 0 && sortedGlobal.length > 0
                      ? 'You currently lead the local milestone rankings.'
                      : 'Complete stages to climb the local milestone rankings.'}
                  </p>
                )}
              </div>

              <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 space-y-3">
                <div className="text-xs font-semibold text-[#1E2438]">
                  Tier Preview Jumps
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { lvl: 1, label: 'Lv 1 · Easy' },
                    { lvl: 251, label: 'Lv 251 · Hard' },
                    { lvl: 601, label: 'Lv 601 · Master' },
                    { lvl: 1001, label: 'Lv 1001 · Ascension I' },
                  ].map((item) => (
                    <button
                      key={item.lvl}
                      type="button"
                      onClick={() => {
                        if (item.lvl > progress.highestLevel && !previewAllUnlocked) {
                          setPreviewAllUnlocked(true);
                        }
                        handleSelectLevel(item.lvl);
                      }}
                      className={`px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors cursor-pointer ${
                        currentLevelNum === item.lvl
                          ? 'border-[#1E2438] bg-[#1E2438] text-[#FFFFFF] font-semibold'
                          : 'border-[#E5E7EB] bg-[#FFFFFF] text-[#565D72] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        )}

        {activeTab === 'levels' && (
          <LevelBrowser
            highestLevel={progress.highestLevel}
            currentLevel={currentLevelNum}
            levelRecords={progress.levelRecords}
            previewAllUnlocked={previewAllUnlocked}
            onTogglePreviewAll={setPreviewAllUnlocked}
            onSelectLevel={handleSelectLevel}
          />
        )}

        {activeTab === 'leaderboard' && (
          <LeaderboardPanel
            rows={leaderboardRows}
            progress={progress}
            onRefresh={() => showToast('Local rankings refreshed.')}
          />
        )}

        {activeTab === 'monetization' && (
          <MonetizationPanel
            progress={progress}
            isOnline={isOnline}
            onTriggerRewardHints={() => {
              if (!isOnline) {
                showToast('Offline mode: AdMob rewarded video unavailable right now.');
                return;
              }
              setActiveAd({
                kind: 'rewarded',
                title: 'Rewarded Hint Bundle',
                rewardLabel: 'Complete this AdMob rewarded video hook to receive +3 Hint Credits.',
                onComplete: () => {
                  setProgress((prev) => {
                    const updated = { ...prev, hintCredits: prev.hintCredits + 3 };
                    saveLocalProgress(updated);
                    return updated;
                  });
                  showToast('+3 Hint Credits added.');
                },
                onUnavailable: () => showToast('Ad failed to load. Try again when online.'),
              });
            }}
            onTriggerInterstitialPreview={() =>
              setActiveAd({
                kind: 'interstitial',
                title: 'Interstitial Break Preview',
                rewardLabel:
                  'Shown automatically every 5 cleared levels when Ad-Free is disabled and online.',
                onComplete: () => showToast('Interstitial hook completed.'),
              })
            }
            onToggleAdFree={() => {
              setProgress((prev) => {
                const nextAdFree = !prev.adFree;
                const updated = {
                  ...prev,
                  adFree: nextAdFree,
                  hintCredits: nextAdFree ? prev.hintCredits + 25 : prev.hintCredits,
                };
                saveLocalProgress(updated);
                showToast(
                  nextAdFree ? 'Ad-Free unlocked (+25 Hints).' : 'Switched back to free tier.'
                );
                return updated;
              });
            }}
            onGrantBonusPack={() => {
              setProgress((prev) => {
                const updated = { ...prev, hintCredits: prev.hintCredits + 10 };
                saveLocalProgress(updated);
                showToast('+10 Hint Credits added.');
                return updated;
              });
            }}
          />
        )}

        {activeTab === 'android' && <AndroidSourceExplorer />}
      </main>

      <AuthModal
        open={authModalOpen}
        user={user}
        progress={progress}
        onClose={() => setAuthModalOpen(false)}
        onNicknameChange={(nickname) => {
          setProgress((prev) => {
            const updated = { ...prev, nickname };
            saveLocalProgress(updated);
            return updated;
          });
          showToast(`Nickname updated to ${nickname}.`);
        }}
        onAuthComplete={(note) => {
          if (note) showToast(note);
        }}
      />

      <AdPreviewModal
        request={activeAd}
        isOnline={isOnline}
        onDismiss={() => setActiveAd(null)}
      />
    </div>
  );
}
