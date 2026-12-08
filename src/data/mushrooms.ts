import { MushroomDef, MushroomType } from '../types/game';

export const MUSHROOM_TYPES: Record<MushroomType, MushroomDef> = {
  moss_dew: {
    id: 'moss_dew',
    nameHe: 'פטריית טחב',
    colorNameHe: 'ירוק אמרלד',
    effectHe: '+40% ריר · צבע ירוק זוהר',
    capColor: '#16A34A',
    capHighlight: '#4ADE80',
    spotColor: '#DCFCE7',
    stemColor: '#D1FAE5',
    glowColor: 'rgba(74, 222, 128, 0.55)',
    slimeRestore: 40,
    trailColor: '#4ADE80',
    trailGlow: '#86EFAC',
    trailWidth: 10,
    bonusPoints: 15,
    spawnWeight: 32,
  },
  sun_chanterelle: {
    id: 'sun_chanterelle',
    nameHe: 'שנטרל זהובה',
    colorNameHe: 'זהב',
    effectHe: '+55% ריר · צבע זהב חמים',
    capColor: '#D97706',
    capHighlight: '#FACC15',
    spotColor: '#FEF9C3',
    stemColor: '#FDE68A',
    glowColor: 'rgba(250, 204, 21, 0.55)',
    slimeRestore: 55,
    trailColor: '#FACC15',
    trailGlow: '#FEF08A',
    trailWidth: 11,
    bonusPoints: 20,
    spawnWeight: 28,
  },
  berry_mycena: {
    id: 'berry_mycena',
    nameHe: 'פטריית אוכמנייה',
    colorNameHe: 'סגול',
    effectHe: '+45% ריר · צבע סגול רחב',
    capColor: '#9333EA',
    capHighlight: '#C084FC',
    spotColor: '#F3E8FF',
    stemColor: '#E9D5FF',
    glowColor: 'rgba(192, 132, 252, 0.55)',
    slimeRestore: 45,
    trailColor: '#C084FC',
    trailGlow: '#E9D5FF',
    trailWidth: 13,
    bonusPoints: 20,
    spawnWeight: 24,
  },
  star_puffball: {
    id: 'star_puffball',
    nameHe: 'פטריית כוכב',
    colorNameHe: 'תכלת',
    effectHe: '+80% ריר · צבע תכלת זוהר',
    capColor: '#0284C7',
    capHighlight: '#38BDF8',
    spotColor: '#FFFFFF',
    stemColor: '#E0F2FE',
    glowColor: 'rgba(56, 189, 248, 0.65)',
    slimeRestore: 80,
    trailColor: '#38BDF8',
    trailGlow: '#BAE6FD',
    trailWidth: 11,
    bonusPoints: 35,
    spawnWeight: 16,
  },
};

export const MUSHROOM_LIST: MushroomDef[] = Object.values(MUSHROOM_TYPES);

export function pickWeightedMushroomType(
  preferredTarget?: MushroomType | null
): MushroomType {
  // In challenge mode, give ~35% chance to the target mushroom and ~65% to other colors
  if (preferredTarget && Math.random() < 0.35) {
    return preferredTarget;
  }

  const totalWeight = MUSHROOM_LIST.reduce((acc, m) => acc + m.spawnWeight, 0);
  let r = Math.random() * totalWeight;
  for (const m of MUSHROOM_LIST) {
    r -= m.spawnWeight;
    if (r <= 0) {
      return m.id;
    }
  }
  return 'moss_dew';
}
