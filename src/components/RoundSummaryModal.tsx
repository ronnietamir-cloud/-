import {
  ArrowLeft,
  Download,
  LayoutGrid,
  Paintbrush,
  RotateCcw,
  Star,
} from 'lucide-react';
import { motion } from 'motion/react';
import { MUSHROOM_TYPES } from '../data/mushrooms';
import { EvaluationResult, TemplateStage } from '../types/game';

interface RoundSummaryModalProps {
  stage: TemplateStage;
  result: EvaluationResult;
  hasNextStage: boolean;
  onNextStage: () => void;
  onKeepDrawing: () => void;
  onRetry: () => void;
  onDownloadPng: () => void;
  onBackToMenu: () => void;
}

export function RoundSummaryModal({
  stage,
  result,
  hasNextStage,
  onNextStage,
  onKeepDrawing,
  onRetry,
  onDownloadPng,
  onBackToMenu,
}: RoundSummaryModalProps) {
  const reqDef = MUSHROOM_TYPES[stage.targetMushroomType];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md rounded-2xl border border-emerald-200/15 bg-[#101F16] p-7 shadow-2xl space-y-6"
      >
        <div className="text-center space-y-2">
          <p className="text-xs text-emerald-300/80">
            שלב {stage.order} · {stage.nameHe} · צבע{' '}
            <span style={{ color: reqDef.trailColor }}>
              {reqDef.colorNameHe}
            </span>
          </p>
          <h2
            id="summary-title"
            className="font-display text-2xl font-bold text-white"
          >
            {result.passed ? 'הציור הושלם בהצלחה!' : 'כמעט שם!'}
          </h2>
          <p className="text-sm text-emerald-100/80 leading-relaxed">
            {result.feedbackHe}
          </p>
        </div>

        {/* 1-5 Star Reveal */}
        <div className="flex items-center justify-center gap-2 py-1">
          {[1, 2, 3, 4, 5].map((s) => {
            const earned = s <= result.stars;
            return (
              <motion.div
                key={s}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{
                  delay: s * 0.08,
                  duration: 0.24,
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                <Star
                  className={`w-10 h-10 ${
                    earned
                      ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                      : 'text-emerald-200/15'
                  }`}
                />
              </motion.div>
            );
          })}
        </div>

        {/* Metrics & Points Breakdown */}
        <div className="rounded-xl border border-emerald-200/10 bg-[#0A150E] p-4 space-y-2.5 text-sm">
          <div className="flex items-center justify-between text-emerald-100/80">
            <span>השלמת הציור במלואו (יעד 100%)</span>
            <span
              className={`font-mono-num font-bold ${
                result.isFullyCovered ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {result.coveragePercent}%
            </span>
          </div>
          <div className="flex items-center justify-between text-emerald-100/80">
            <span>רמת דיוק בצבע ובקו (יעד 70%+)</span>
            <span
              className={`font-mono-num font-bold ${
                result.precisionPercent >= 70
                  ? 'text-emerald-300'
                  : 'text-orange-300'
              }`}
            >
              {result.precisionPercent}%
            </span>
          </div>
          <div className="border-t border-emerald-200/10 pt-2.5 flex items-center justify-between text-emerald-100/80">
            <span>ניקוד כוכבים ({result.stars}/5)</span>
            <span className="font-mono-num text-amber-300">
              +{result.basePoints}
            </span>
          </div>
          <div className="flex items-center justify-between text-emerald-100/80">
            <span>בונוס אכילת פטריות</span>
            <span className="font-mono-num text-emerald-300">
              +{result.mushroomBonus}
            </span>
          </div>
          <div className="border-t border-emerald-200/10 pt-2.5 flex items-center justify-between font-display font-bold text-base text-white">
            <span>סה״כ נקודות בסיבוב</span>
            <span className="font-mono-num text-emerald-300 text-lg">
              {result.totalRoundPoints.toLocaleString('he-IL')}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5">
          {result.passed && hasNextStage && (
            <button
              type="button"
              onClick={onNextStage}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#05120A] font-display font-bold text-base transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <span>לשלב הבא</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}

          {result.stars < 5 && (
            <button
              type="button"
              onClick={onKeepDrawing}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-emerald-300/25 bg-[#152D1F] hover:bg-[#1C3A28] text-emerald-100 font-medium text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <Paintbrush className="w-4 h-4 text-emerald-300" />
              <span>
                {result.passed
                  ? 'המשך לצייר כדי להגיע ל-5 כוכבים'
                  : 'המשך לצייר מאותה נקודה'}
              </span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-200/15 bg-[#15281D] hover:bg-[#1B3325] text-emerald-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <RotateCcw className="w-4 h-4" />
              <span>התחל מחדש</span>
            </button>

            <button
              type="button"
              onClick={onDownloadPng}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-200/15 bg-[#15281D] hover:bg-[#1B3325] text-emerald-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <Download className="w-4 h-4" />
              <span>הורד כתמונה</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onBackToMenu}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-emerald-200/75 hover:text-white hover:bg-white/5 text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            <LayoutGrid className="w-4 h-4" />
            <span>חזרה לרשימת השלבים</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
