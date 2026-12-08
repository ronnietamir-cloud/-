export type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';

export type GameMode = 'LEVELS' | 'FREE_DRAW';

export type MushroomType =
  | 'moss_dew'
  | 'sun_chanterelle'
  | 'berry_mycena'
  | 'star_puffball';

export interface MushroomDef {
  id: MushroomType;
  nameHe: string;
  colorNameHe: string;
  effectHe: string;
  capColor: string;
  capHighlight: string;
  spotColor: string;
  stemColor: string;
  glowColor: string;
  slimeRestore: number;
  trailColor: string;
  trailGlow: string;
  trailWidth: number;
  bonusPoints: number;
  spawnWeight: number;
}

export interface MushroomEntity {
  id: string;
  type: MushroomType;
  /** Normalized square-centered coordinates (center 0.5, 0.5) */
  x: number;
  y: number;
  scale: number;
  spawnTime: number;
  bobPhase: number;
  eaten: boolean;
  eatTime?: number;
}

export interface SlimePoint {
  x: number;
  y: number;
  sparklePhase: number;
}

export interface SlimeStroke {
  id: string;
  mushroomType: MushroomType;
  points: SlimePoint[];
  color: string;
  glowColor: string;
  width: number;
}

export interface TemplatePoint {
  x: number;
  y: number;
}

export interface TemplateStage {
  id: string;
  order: number;
  nameHe: string;
  hintHe: string;
  targetMushroomType: MushroomType;
  /** Complexity indicator (1..5) */
  complexity: number;
  paths: TemplatePoint[][];
}

export interface EvaluationResult {
  stars: number;
  coveragePercent: number;
  precisionPercent: number;
  isFullyCovered: boolean;
  wrongColorStrokes: number;
  basePoints: number;
  mushroomBonus: number;
  totalRoundPoints: number;
  passed: boolean;
  feedbackHe: string;
}

export interface SavedProgress {
  totalPoints: number;
  highestUnlockedIndex: number;
  stageBestStars: Record<string, number>;
  stageBestPoints: Record<string, number>;
  soundMuted: boolean;
}
