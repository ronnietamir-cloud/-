import {
  EvaluationResult,
  SlimeStroke,
  TemplatePoint,
  TemplateStage,
} from '../types/game';

const FULL_COVERAGE_RAW = 0.98;

/** Sample points evenly along a polyline */
export function samplePolyline(
  pts: TemplatePoint[],
  stepDist = 0.016
): TemplatePoint[] {
  if (pts.length === 0) return [];
  if (pts.length === 1) return [pts[0]];
  const sampled: TemplatePoint[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-6) continue;
    const steps = Math.max(1, Math.ceil(dist / stepDist));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      sampled.push({
        x: prev.x + dx * t,
        y: prev.y + dy * t,
      });
    }
  }
  return sampled;
}

export function getTemplateCheckpoints(stage: TemplateStage): TemplatePoint[] {
  const all: TemplatePoint[] = [];
  for (const path of stage.paths) {
    all.push(...samplePolyline(path, 0.018));
  }
  return all;
}

export function getSamplePointsByColor(
  stage: TemplateStage,
  strokes: SlimeStroke[]
): {
  matchingPts: TemplatePoint[];
  allPts: TemplatePoint[];
  wrongColorStrokes: number;
} {
  const matchingPts: TemplatePoint[] = [];
  const allPts: TemplatePoint[] = [];
  let wrongColorStrokes = 0;

  for (const stroke of strokes) {
    const sampled = samplePolyline(stroke.points, 0.012);
    allPts.push(...sampled);
    if (stroke.mushroomType === stage.targetMushroomType) {
      matchingPts.push(...sampled);
    } else if (stroke.points.length > 0) {
      wrongColorStrokes++;
    }
  }

  return { matchingPts, allPts, wrongColorStrokes };
}

function computeMetrics(stage: TemplateStage, strokes: SlimeStroke[]) {
  const checkpoints = getTemplateCheckpoints(stage);
  const { matchingPts, allPts, wrongColorStrokes } = getSamplePointsByColor(
    stage,
    strokes
  );

  if (checkpoints.length === 0 || allPts.length === 0) {
    return {
      coveragePercent: 0,
      precisionPercent: 0,
      isFullyCovered: false,
      wrongColorStrokes,
    };
  }

  // Coverage requires tracing the entire outline in the required color
  const coverageTolSq = 0.038 * 0.038;
  let coveredCount = 0;
  for (const cp of checkpoints) {
    for (let j = 0; j < matchingPts.length; j++) {
      const dx = cp.x - matchingPts[j].x;
      const dy = cp.y - matchingPts[j].y;
      if (dx * dx + dy * dy <= coverageTolSq) {
        coveredCount++;
        break;
      }
    }
  }

  // Precision measures accuracy along the outline AND staying in the required color
  const precisionTolSq = 0.068 * 0.068;
  let validOnTrackCount = 0;
  for (const up of matchingPts) {
    for (let i = 0; i < checkpoints.length; i++) {
      const dx = up.x - checkpoints[i].x;
      const dy = up.y - checkpoints[i].y;
      if (dx * dx + dy * dy <= precisionTolSq) {
        validOnTrackCount++;
        break;
      }
    }
  }

  const rawCoverage = coveredCount / checkpoints.length;
  const coveragePercent = Math.min(
    100,
    Math.round((rawCoverage / FULL_COVERAGE_RAW) * 100)
  );
  const precisionPercent = Math.round((validOnTrackCount / allPts.length) * 100);
  const isFullyCovered = coveragePercent >= 100;

  return {
    coveragePercent,
    precisionPercent,
    isFullyCovered,
    wrongColorStrokes,
  };
}

/**
 * Live progress estimate for HUD display & automatic pass trigger:
 * Must complete the full drawing (100% coverage) with >= 70% accuracy.
 */
export function computeLiveProgress(
  stage: TemplateStage,
  strokes: SlimeStroke[]
): {
  coveragePercent: number;
  precisionPercent: number;
  isFullyCovered: boolean;
  isReadyToPass: boolean;
} {
  const { coveragePercent, precisionPercent, isFullyCovered } = computeMetrics(
    stage,
    strokes
  );
  return {
    coveragePercent,
    precisionPercent,
    isFullyCovered,
    isReadyToPass: isFullyCovered && precisionPercent >= 70,
  };
}

const STAR_BASE_POINTS: Record<number, number> = {
  0: 0,
  1: 150,
  2: 300,
  3: 500,
  4: 800,
  5: 1200,
};

export function evaluateDrawing(
  stage: TemplateStage,
  strokes: SlimeStroke[],
  mushroomBonus: number
): EvaluationResult {
  const {
    coveragePercent,
    precisionPercent,
    isFullyCovered,
    wrongColorStrokes,
  } = computeMetrics(stage, strokes);

  const passed = isFullyCovered && precisionPercent >= 70;
  let stars = 0;

  if (passed) {
    if (precisionPercent >= 94) {
      stars = 5;
    } else if (precisionPercent >= 88) {
      stars = 4;
    } else if (precisionPercent >= 82) {
      stars = 3;
    } else if (precisionPercent >= 76) {
      stars = 2;
    } else {
      stars = 1;
    }
  }

  const basePoints = STAR_BASE_POINTS[stars] ?? 0;
  const earnedMushroomBonus = passed ? mushroomBonus : 0;
  const totalRoundPoints = basePoints + earnedMushroomBonus;

  let feedbackHe = '';
  if (stars === 5) {
    feedbackHe = 'מושלם! הציור הושלם במלואו ברמת דיוק של 5 כוכבים!';
  } else if (stars === 4) {
    feedbackHe = 'עבודה נהדרת! ציור שלם בדיוק מרשים של 4 כוכבים.';
  } else if (stars === 3) {
    feedbackHe = 'כל הכבוד! השלמתם את הציור ועברתם עם 3 כוכבים.';
  } else if (stars === 2) {
    feedbackHe = 'נחמד מאוד! השלמתם את הציור מעל 70% דיוק וקיבלתם 2 כוכבים.';
  } else if (stars === 1) {
    feedbackHe = 'הציור הושלם ברמת דיוק של 70%+! דייקו יותר בקו כדי להרוויח עוד כוכבים.';
  } else if (isFullyCovered && precisionPercent < 70) {
    feedbackHe =
      wrongColorStrokes > 0
        ? `השלמתם את המסגרת, אך הדיוק הוא ${precisionPercent}% (נדרש 70% בצבע הנדרש). בטלו קווים שגויים או נסו שוב.`
        : `השלמתם את המסגרת, אך רמת הדיוק היא ${precisionPercent}% — נדרש לפחות 70% דיוק כדי לעבור.`;
  } else {
    feedbackHe = `הושלמו ${coveragePercent}% מהציור — יש להשלים את הציור במלואו (100%) עם לפחות 70% דיוק.`;
  }

  return {
    stars,
    coveragePercent,
    precisionPercent,
    isFullyCovered,
    wrongColorStrokes,
    basePoints,
    mushroomBonus: earnedMushroomBonus,
    totalRoundPoints,
    passed,
    feedbackHe,
  };
}
