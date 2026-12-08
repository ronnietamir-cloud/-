import { Lock, Palette, Play, Star, Volume2, VolumeX } from 'lucide-react';
import { MUSHROOM_LIST, MUSHROOM_TYPES } from '../data/mushrooms';
import { TEMPLATE_STAGES } from '../data/templates';
import { SavedProgress } from '../types/game';
import { TemplatePreviewSvg } from './TemplatePreviewSvg';

interface TitleMenuProps {
  progress: SavedProgress;
  onSelectStage: (index: number) => void;
  onStartFreeDraw: () => void;
  onToggleMute: () => void;
}

export function TitleMenu({
  progress,
  onSelectStage,
  onStartFreeDraw,
  onToggleMute,
}: TitleMenuProps) {
  const totalStarsEarned = Object.values(progress.stageBestStars).reduce(
    (sum, s) => sum + s,
    0
  );
  const maxPossibleStars = TEMPLATE_STAGES.length * 5;
  const nextStageIdx = Math.min(
    progress.highestUnlockedIndex,
    TEMPLATE_STAGES.length - 1
  );

  return (
    <div className="min-h-screen bg-[#09120D] text-[#ECFDF5] flex flex-col">
      {/* Compact Header */}
      <header className="border-b border-emerald-200/10 bg-[#0D1A12]/90 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <div className="font-display text-2xl font-bold tracking-tight text-emerald-300 whitespace-nowrap shrink-0">
            מסלול הריר
          </div>

          <div className="flex items-center gap-6 text-sm text-emerald-100/80 whitespace-nowrap shrink-0">
            <span>
              כוכבים:{' '}
              <strong className="font-mono-num text-amber-300">
                {totalStarsEarned}/{maxPossibleStars}
              </strong>
            </span>
            <span aria-hidden="true" className="text-emerald-200/25">
              ·
            </span>
            <span>
              נקודות:{' '}
              <strong className="font-mono-num text-emerald-300">
                {progress.totalPoints.toLocaleString('he-IL')}
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={progress.soundMuted ? 'הפעל צלילים' : 'השתק צלילים'}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-emerald-200/15 bg-[#13251A] hover:bg-[#193022] text-sm text-emerald-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {progress.soundMuted ? (
              <VolumeX className="w-4 h-4 text-emerald-300/70" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-300" />
            )}
            <span>{progress.soundMuted ? 'מושתק' : 'צלילים פעילים'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 flex flex-col gap-10">
        {/* Hero Intro & Primary Actions */}
        <section className="rounded-2xl border border-emerald-200/10 bg-gradient-to-bl from-[#13261B] via-[#0F1E15] to-[#0B150F] p-8 md:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs font-medium text-emerald-300/80">
              משחק ציור אורגני · יער טחב מנצנץ
            </p>
            <h1 className="font-display text-3xl md:text-5xl font-bold text-white leading-tight text-balance">
              ציירו עם החשופית, אכלו פטריות והשלימו מסגרות זוהרות
            </h1>
            <p className="text-base text-emerald-100/80 leading-relaxed max-w-xl">
              הסמן שלכם הוא חשופית חיה שמשאירה שובל ריר מנצנץ. בזמן הציור מד
              הריר מתרוקן — זחלו אל פטריות ביער כדי למלא ריר ולהמשיך לצייר,
              והקפידו לבחור בפטרייה בצבע של השלב!
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onSelectStage(nextStageIdx)}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#05120A] font-display font-bold text-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>
                התחל שלב {TEMPLATE_STAGES[nextStageIdx].order}:{' '}
                {TEMPLATE_STAGES[nextStageIdx].nameHe}
              </span>
            </button>

            <button
              type="button"
              onClick={onStartFreeDraw}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl border border-emerald-200/20 bg-[#15281D] hover:bg-[#1C3526] text-emerald-100 font-medium text-base transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <Palette className="w-5 h-5 text-amber-300" />
              <span>ציור חופשי ביער</span>
            </button>
          </div>
        </section>

        {/* Mushroom Field Guide */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-emerald-50">
              פטריות היער וצבעי הריר
            </h2>
            <span className="text-xs text-emerald-200/60">
              אכילת פטרייה ממלאת ריר ומשנה את הצבע לצבעה של הפטרייה
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {MUSHROOM_LIST.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-emerald-200/10 bg-[#101F16] p-4 flex items-center gap-4"
              >
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'rgba(10, 20, 14, 0.75)',
                    boxShadow: `0 0 18px ${m.glowColor}`,
                  }}
                >
                  <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
                    <rect
                      x="15"
                      y="18"
                      width="6"
                      height="11"
                      rx="2"
                      fill={m.stemColor}
                    />
                    <path
                      d="M6 19 C6 9, 30 9, 30 19 Z"
                      fill={m.capColor}
                    />
                    <circle cx="13" cy="14" r="2" fill={m.spotColor} />
                    <circle cx="21" cy="13" r="1.6" fill={m.spotColor} />
                  </svg>
                </div>

                <div className="min-w-0">
                  <div className="font-display font-semibold text-sm text-white truncate">
                    {m.nameHe}
                  </div>
                  <div className="text-xs text-emerald-100/70 mt-0.5">
                    צבע {m.colorNameHe} · ממלא את מד הריר
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Stages Selection Grid */}
        <section className="space-y-4 pb-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-emerald-50">
              שלבי ציור מסגרת (1–5 כוכבים)
            </h2>
            <span className="text-xs text-emerald-200/60">
              השלימו את הצורה בצבע הנדרש · יותר כוכבים מעניקים יותר נקודות
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TEMPLATE_STAGES.map((stage, index) => {
              const unlocked = index <= progress.highestUnlockedIndex;
              const bestStars = progress.stageBestStars[stage.id] ?? 0;
              const bestPts = progress.stageBestPoints[stage.id] ?? 0;
              const reqMushroom = MUSHROOM_TYPES[stage.targetMushroomType];

              return (
                <button
                  key={stage.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectStage(index)}
                  className={`text-right rounded-xl border p-5 flex flex-col gap-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                    unlocked
                      ? 'border-emerald-200/15 bg-[#122319] hover:bg-[#172D20] hover:border-emerald-300/35 cursor-pointer'
                      : 'border-emerald-200/5 bg-[#0C1710] opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs text-emerald-200/65 font-mono-num">
                      שלב {stage.order} · רמה {stage.complexity}/5
                    </span>
                    {!unlocked && (
                      <Lock className="w-4 h-4 text-emerald-200/40" />
                    )}
                  </div>

                  <div className="flex items-center justify-center py-2">
                    <div className="w-24 h-24 rounded-xl bg-[#0A140E] border border-emerald-200/10 flex items-center justify-center">
                      <TemplatePreviewSvg
                        paths={stage.paths}
                        className="w-20 h-20"
                        strokeColor={
                          unlocked ? reqMushroom.trailColor : '#334155'
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-2 w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-semibold text-base text-white">
                        {stage.nameHe}
                      </span>
                      <span
                        className="text-xs font-medium"
                        style={{ color: reqMushroom.trailColor }}
                      >
                        {reqMushroom.colorNameHe}
                      </span>
                    </div>

                    <div className="flex items-center justify-between w-full pt-1 border-t border-emerald-200/10">
                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`${bestStars} מתוך 5 כוכבים`}
                      >
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-4 h-4 ${
                              s <= bestStars
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-emerald-200/20'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs font-mono-num text-emerald-200/75">
                        {bestPts > 0 ? `${bestPts} נק׳` : 'טרם שוחק'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
