import { SavedProgress } from '../types/game';

const STORAGE_KEY = 'moss_slug_trail_progress_v1';

export const DEFAULT_PROGRESS: SavedProgress = {
  totalPoints: 0,
  highestUnlockedIndex: 0,
  stageBestStars: {},
  stageBestPoints: {},
  soundMuted: false,
};

export function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      totalPoints: typeof parsed.totalPoints === 'number' ? parsed.totalPoints : 0,
      highestUnlockedIndex:
        typeof parsed.highestUnlockedIndex === 'number'
          ? parsed.highestUnlockedIndex
          : 0,
      stageBestStars:
        parsed.stageBestStars && typeof parsed.stageBestStars === 'object'
          ? parsed.stageBestStars
          : {},
      stageBestPoints:
        parsed.stageBestPoints && typeof parsed.stageBestPoints === 'object'
          ? parsed.stageBestPoints
          : {},
      soundMuted: Boolean(parsed.soundMuted),
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: SavedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
