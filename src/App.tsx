import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  LayoutGrid,
  RefreshCw,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RoundSummaryModal } from './components/RoundSummaryModal';
import { SlugCanvas, SlugCanvasHandle } from './components/SlugCanvas';
import { TitleMenu } from './components/TitleMenu';
import { MUSHROOM_TYPES } from './data/mushrooms';
import { TEMPLATE_STAGES } from './data/templates';
import {
  EvaluationResult,
  GameMode,
  GameState,
  MushroomDef,
  MushroomType,
  SavedProgress,
  SlimeStroke,
} from './types/game';
import { soundEngine } from './utils/audio';
import { computeLiveProgress, evaluateDrawing } from './utils/scoring';
import { loadProgress, saveProgress } from './utils/storage';

export default function App() {
  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('LEVELS');
  const [stageIndex, setStageIndex] = useState<number>(0);

  const [strokes, setStrokes] = useState<SlimeStroke[]>([]);
  const [slime, setSlime] = useState<number>(100);
  const [activeMushroomType, setActiveMushroomType] =
    useState<MushroomType>('moss_dew');
  const [mushroomBonus, setMushroomBonus] = useState<number>(0);
  const [mushroomsEatenCount, setMushroomsEatenCount] = useState<number>(0);
  const [guideOpacity, setGuideOpacity] = useState<number>(0.42);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [isPointerDrawing, setIsPointerDrawing] = useState<boolean>(false);

  const canvasHandleRef = useRef<SlugCanvasHandle | null>(null);
  const autoCompletedStageRef = useRef<boolean>(false);
  const roundPointsAwardedRef = useRef<number>(0);

  // Sync audio mute state
  useEffect(() => {
    soundEngine.setMuted(progress.soundMuted);
    saveProgress(progress);
  }, [progress]);

  const currentStage = useMemo(
    () =>
      mode === 'LEVELS'
        ? TEMPLATE_STAGES[stageIndex] ?? TEMPLATE_STAGES[0]
        : null,
    [mode, stageIndex]
  );

  const liveProgress = useMemo(() => {
    if (mode !== 'LEVELS' || !currentStage || strokes.length === 0) {
      return {
        coveragePercent: 0,
        precisionPercent: 0,
        isFullyCovered: false,
        isReadyToPass: false,
      };
    }
    return computeLiveProgress(currentStage, strokes);
  }, [mode, currentStage, strokes]);

  const activeMushroomDef = MUSHROOM_TYPES[activeMushroomType];
  const requiredMushroomDef = currentStage
    ? MUSHROOM_TYPES[currentStage.targetMushroomType]
    : null;
  const isWrongActiveColor =
    mode === 'LEVELS' &&
    currentStage !== null &&
    activeMushroomType !== currentStage.targetMushroomType;

  const resetBoardForRound = useCallback((initialMushroom: MushroomType) => {
    setStrokes([]);
    setSlime(100);
    setActiveMushroomType(initialMushroom);
    setMushroomBonus(0);
    setMushroomsEatenCount(0);
    setEvaluation(null);
    autoCompletedStageRef.current = false;
    roundPointsAwardedRef.current = 0;
  }, []);

  const handleSelectStage = (idx: number) => {
    soundEngine.playClick();
    const targetStage = TEMPLATE_STAGES[idx] ?? TEMPLATE_STAGES[0];
    setMode('LEVELS');
    setStageIndex(idx);
    resetBoardForRound(targetStage.targetMushroomType);
    setGameState('PLAYING');
  };

  const handleStartFreeDraw = () => {
    soundEngine.playClick();
    setMode('FREE_DRAW');
    resetBoardForRound('moss_dew');
    setGameState('PLAYING');
  };

  const handleEatMushroom = useCallback(
    (def: MushroomDef) => {
      setSlime((prev) => Math.min(100, prev + def.slimeRestore));
      setActiveMushroomType(def.id);
      if (
        mode === 'FREE_DRAW' ||
        !currentStage ||
        def.id === currentStage.targetMushroomType
      ) {
        setMushroomBonus((prev) => prev + def.bonusPoints);
      }
      setMushroomsEatenCount((prev) => prev + 1);
    },
    [mode, currentStage]
  );

  const handleUndo = () => {
    if (strokes.length === 0) return;
    soundEngine.playClick();
    setStrokes((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    soundEngine.playClick();
    setStrokes([]);
    autoCompletedStageRef.current = false;
  };

  const handleCycleGuideOpacity = () => {
    soundEngine.playClick();
    setGuideOpacity((prev) => {
      if (prev > 0.55) return 0.2;
      if (prev > 0.3) return 0.65;
      return 0.42;
    });
  };

  const handleDownloadPng = () => {
    soundEngine.playClick();
    const label =
      mode === 'LEVELS' && currentStage ? currentStage.id : 'free-forest-art';
    canvasHandleRef.current?.exportArtworkPng(`slime-slug-${label}.png`);
  };

  const commitEvaluation = useCallback(() => {
    if (mode !== 'LEVELS' || !currentStage) return;
    const res = evaluateDrawing(currentStage, strokes, mushroomBonus);
    setEvaluation(res);
    setGameState('ROUND_SUMMARY');

    if (res.stars > 0) {
      soundEngine.playStarReveal(res.stars);
    } else {
      soundEngine.playSlimeEmpty();
    }

    if (res.passed) {
      const deltaPoints = Math.max(
        0,
        res.totalRoundPoints - roundPointsAwardedRef.current
      );
      roundPointsAwardedRef.current = Math.max(
        roundPointsAwardedRef.current,
        res.totalRoundPoints
      );

      setProgress((prev) => {
        const prevBestStars = prev.stageBestStars[currentStage.id] ?? 0;
        const prevBestPts = prev.stageBestPoints[currentStage.id] ?? 0;
        const nextUnlocked = Math.max(
          prev.highestUnlockedIndex,
          Math.min(TEMPLATE_STAGES.length - 1, stageIndex + 1)
        );
        return {
          ...prev,
          totalPoints: prev.totalPoints + deltaPoints,
          highestUnlockedIndex: nextUnlocked,
          stageBestStars: {
            ...prev.stageBestStars,
            [currentStage.id]: Math.max(prevBestStars, res.stars),
          },
          stageBestPoints: {
            ...prev.stageBestPoints,
            [currentStage.id]: Math.max(prevBestPts, res.totalRoundPoints),
          },
        };
      });
    }
  }, [mode, currentStage, strokes, mushroomBonus, stageIndex]);

  // Trigger stage completion only after the user finishes their stroke and the drawing is 100% complete at >= 70% accuracy
  useEffect(() => {
    if (
      gameState === 'PLAYING' &&
      mode === 'LEVELS' &&
      currentStage &&
      !autoCompletedStageRef.current &&
      !isPointerDrawing &&
      liveProgress.isReadyToPass
    ) {
      const timer = setTimeout(() => {
        autoCompletedStageRef.current = true;
        commitEvaluation();
      }, 420);
      return () => clearTimeout(timer);
    }
  }, [
    gameState,
    mode,
    currentStage,
    isPointerDrawing,
    liveProgress.isReadyToPass,
    commitEvaluation,
  ]);

  const handleNextStage = () => {
    const nextIdx = Math.min(TEMPLATE_STAGES.length - 1, stageIndex + 1);
    handleSelectStage(nextIdx);
  };

  const handleKeepDrawing = () => {
    soundEngine.playClick();
    setEvaluation(null);
    setGameState('PLAYING');
  };

  const handleRetryStage = () => {
    soundEngine.playClick();
    const initialMushroom = currentStage
      ? currentStage.targetMushroomType
      : 'moss_dew';
    resetBoardForRound(initialMushroom);
    canvasHandleRef.current?.respawnMushrooms();
    setGameState('PLAYING');
  };

  const handleBackToMenu = () => {
    soundEngine.playClick();
    setEvaluation(null);
    setGameState('TITLE_MENU');
  };

  const handleToggleMute = () => {
    setProgress((prev) => ({
      ...prev,
      soundMuted: !prev.soundMuted,
    }));
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <TitleMenu
        progress={progress}
        onSelectStage={handleSelectStage}
        onStartFreeDraw={handleStartFreeDraw}
        onToggleMute={handleToggleMute}
      />
    );
  }

  const roundedSlime = Math.round(slime);
  const slimeStatusText =
    roundedSlime <= 0
      ? 'ריק · זחלי לפטרייה'
      : roundedSlime < 25
      ? 'נמוך'
      : 'מלא';

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#09120D] text-[#ECFDF5] flex flex-col">
      {/* Compact Game HUD */}
      <header className="shrink-0 border-b border-emerald-200/10 bg-[#0E1C14] px-4 py-2.5">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4">
          {/* Zone 1: Navigation, Stage Info & 70% Target Progress */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleBackToMenu}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200/15 bg-[#15281D] hover:bg-[#1C3526] text-xs font-medium text-emerald-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <LayoutGrid className="w-4 h-4 text-emerald-300" />
              <span>שלבים</span>
            </button>

            <div className="flex items-center gap-2.5 text-sm truncate">
              <span className="font-display font-bold text-white whitespace-nowrap">
                {mode === 'LEVELS' && currentStage
                  ? `שלב ${currentStage.order}: ${currentStage.nameHe}`
                  : 'ציור חופשי ביער'}
              </span>

              {mode === 'LEVELS' && requiredMushroomDef && (
                <>
                  <span aria-hidden="true" className="text-emerald-200/25">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: requiredMushroomDef.trailColor,
                        boxShadow: `0 0 8px ${requiredMushroomDef.trailColor}`,
                      }}
                    />
                    <span className="text-emerald-100/80">
                      נדרש:{' '}
                      <strong style={{ color: requiredMushroomDef.trailColor }}>
                        {requiredMushroomDef.colorNameHe}
                      </strong>
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-emerald-200/25">
                    ·
                  </span>
                  <span className="text-xs font-mono-num whitespace-nowrap">
                    השלמה:{' '}
                    <strong
                      className={
                        liveProgress.isFullyCovered
                          ? 'text-emerald-300'
                          : 'text-white'
                      }
                    >
                      {liveProgress.coveragePercent}%
                    </strong>
                  </span>
                  <span aria-hidden="true" className="text-emerald-200/25">
                    ·
                  </span>
                  <span className="text-xs font-mono-num whitespace-nowrap">
                    דיוק:{' '}
                    <strong
                      className={
                        liveProgress.precisionPercent >= 70
                          ? 'text-emerald-300'
                          : 'text-orange-300'
                      }
                    >
                      {liveProgress.precisionPercent}%
                    </strong>
                    <span className="text-emerald-200/55"> / 70%+</span>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Zone 2: Slime Meter & Color Warning */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 min-w-[210px] sm:min-w-[260px]">
              <div className="flex flex-col flex-1 gap-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="text-emerald-100/85 font-medium inline-flex items-center gap-1.5">
                    <span>מד ריר</span>
                    {isWrongActiveColor && (
                      <span className="inline-flex items-center gap-1 text-orange-300 font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>צבע שגוי</span>
                      </span>
                    )}
                  </span>
                  <span
                    className={`font-mono-num font-semibold ${
                      roundedSlime <= 0
                        ? 'text-orange-300'
                        : roundedSlime < 25
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    {roundedSlime}% · {slimeStatusText}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#07100A] border border-emerald-200/15 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-150"
                    style={{
                      width: `${Math.max(0, Math.min(100, slime))}%`,
                      backgroundColor:
                        roundedSlime <= 15
                          ? '#FB923C'
                          : activeMushroomDef.trailColor,
                      boxShadow: `0 0 10px ${activeMushroomDef.glowColor}`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-2 text-xs text-emerald-100/80 border-r border-emerald-200/10 pr-4 whitespace-nowrap shrink-0">
              <span>נקודות:</span>
              <strong className="font-mono-num text-amber-300 text-sm">
                {progress.totalPoints.toLocaleString('he-IL')}
              </strong>
            </div>
          </div>

          {/* Zone 3: Drawing Controls & Submit */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={strokes.length === 0}
              title="בטל קו אחרון"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200/15 bg-[#15281D] hover:bg-[#1C3526] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-emerald-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Undo2 className="w-4 h-4" />
              <span className="hidden sm:inline">בטל</span>
            </button>

            <button
              type="button"
              onClick={handleClear}
              disabled={strokes.length === 0}
              title="נקה לוח"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200/15 bg-[#15281D] hover:bg-[#1C3526] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium text-emerald-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline">נקה</span>
            </button>

            {mode === 'LEVELS' && (
              <button
                type="button"
                onClick={handleCycleGuideOpacity}
                title="בהירות קו מסגרת"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200/15 bg-[#15281D] hover:bg-[#1C3526] text-xs font-medium text-emerald-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <Eye className="w-4 h-4 text-emerald-300" />
                <span className="hidden lg:inline">בהירות קו</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                canvasHandleRef.current?.respawnMushrooms();
              }}
              title="פזר פטריות חדשות"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200/15 bg-[#15281D] hover:bg-[#1C3526] text-xs font-medium text-emerald-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <RefreshCw className="w-4 h-4 text-amber-300" />
              <span className="hidden xl:inline">פטריות חדשות</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              title="הורד ציור כתמונה"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200/15 bg-[#15281D] hover:bg-[#1C3526] text-xs font-medium text-emerald-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Download className="w-4 h-4" />
              <span className="hidden lg:inline">הורד</span>
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={progress.soundMuted ? 'הפעל צלילים' : 'השתק צלילים'}
              className="inline-flex items-center justify-center p-2 rounded-lg border border-emerald-200/15 bg-[#15281D] hover:bg-[#1C3526] text-emerald-100 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              {progress.soundMuted ? (
                <VolumeX className="w-4 h-4 text-emerald-200/60" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-300" />
              )}
            </button>

            {mode === 'LEVELS' && (
              <button
                type="button"
                onClick={commitEvaluation}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#05120A] font-display font-bold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>סיימתי ציור</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Mossy Canvas Arena */}
      <main className="flex-1 min-h-0 p-3 sm:p-4 max-w-[1440px] w-full mx-auto flex flex-col gap-2">
        <div className="flex-1 min-h-0">
          <SlugCanvas
            ref={canvasHandleRef}
            mode={mode}
            stage={currentStage}
            strokes={strokes}
            onStrokesChange={setStrokes}
            slime={slime}
            onSlimeChange={setSlime}
            activeMushroomType={activeMushroomType}
            onEatMushroom={handleEatMushroom}
            guideOpacity={guideOpacity}
            isInteractive={gameState === 'PLAYING'}
            onDrawingChange={setIsPointerDrawing}
          />
        </div>

        {/* Quiet 1-line Helper Footer */}
        <footer className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-2 py-1 text-xs text-emerald-100/70">
          <div className="flex items-center gap-2">
            <span>
              {isWrongActiveColor && requiredMushroomDef
                ? `זהירות! הצבע בחשופית הוא ${activeMushroomDef.colorNameHe} — זחלו אל ${requiredMushroomDef.nameHe} (${requiredMushroomDef.colorNameHe}) כדי להמשיך`
                : 'לחצו וגררו לציור · שחררו כדי לזחול לפטרייה המתאימה'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span>
              שובל פעיל:{' '}
              <strong style={{ color: activeMushroomDef.trailColor }}>
                {activeMushroomDef.nameHe} ({activeMushroomDef.colorNameHe})
              </strong>
            </span>
            <span aria-hidden="true" className="text-emerald-200/25">
              ·
            </span>
            <span className="font-mono-num">
              פטריות שנאכלו: {mushroomsEatenCount}
            </span>
          </div>
        </footer>
      </main>

      {/* Round Summary Modal */}
      {gameState === 'ROUND_SUMMARY' && currentStage && evaluation && (
        <RoundSummaryModal
          stage={currentStage}
          result={evaluation}
          hasNextStage={stageIndex < TEMPLATE_STAGES.length - 1}
          onNextStage={handleNextStage}
          onKeepDrawing={handleKeepDrawing}
          onRetry={handleRetryStage}
          onDownloadPng={handleDownloadPng}
          onBackToMenu={handleBackToMenu}
        />
      )}
    </div>
  );
}
