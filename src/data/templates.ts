import { TemplatePoint, TemplateStage } from '../types/game';

function circlePath(cx: number, cy: number, r: number, segments = 40): TemplatePoint[] {
  const pts: TemplatePoint[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push({
      x: cx + Math.cos(a) * r,
      y: cy + Math.sin(a) * r,
    });
  }
  return pts;
}

function sunPaths(): TemplatePoint[][] {
  const paths: TemplatePoint[][] = [circlePath(0.5, 0.5, 0.14, 36)];
  const rays = 8;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    paths.push([
      { x: 0.5 + Math.cos(a) * 0.19, y: 0.5 + Math.sin(a) * 0.19 },
      { x: 0.5 + Math.cos(a) * 0.28, y: 0.5 + Math.sin(a) * 0.28 },
    ]);
  }
  return paths;
}

function crescentMoonPaths(): TemplatePoint[][] {
  const outer: TemplatePoint[] = [];
  const inner: TemplatePoint[] = [];
  // Outer arc from -0.45*PI to 0.45*PI (right/left crescent)
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = -Math.PI * 0.68 + t * Math.PI * 1.36;
    outer.push({
      x: 0.48 + Math.cos(a) * 0.24,
      y: 0.5 + Math.sin(a) * 0.25,
    });
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const a = -Math.PI * 0.55 + t * Math.PI * 1.1;
    inner.push({
      x: 0.59 + Math.cos(a) * 0.19,
      y: 0.5 + Math.sin(a) * 0.22,
    });
  }
  return [[...outer, ...inner, outer[0]]];
}

function heartPaths(): TemplatePoint[][] {
  const pts: TemplatePoint[] = [];
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = -(
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t)
    );
    pts.push({
      x: 0.5 + hx * 0.0155,
      y: 0.48 + hy * 0.0155,
    });
  }
  return [pts];
}

function leafPaths(): TemplatePoint[][] {
  const outline: TemplatePoint[] = [];
  const steps = 28;
  // Right edge from bottom tip (0.5, 0.77) to top tip (0.5, 0.23)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = 0.76 - t * 0.52;
    const bulge = Math.sin(t * Math.PI) * 0.22 * (1 - t * 0.25);
    outline.push({ x: 0.5 + bulge, y });
  }
  // Left edge back down
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = 0.24 + t * 0.52;
    const bulge = Math.sin((1 - t) * Math.PI) * 0.22 * (1 - (1 - t) * 0.25);
    outline.push({ x: 0.5 - bulge, y });
  }
  const stem: TemplatePoint[] = [
    { x: 0.5, y: 0.82 },
    { x: 0.5, y: 0.34 },
  ];
  const vein1: TemplatePoint[] = [
    { x: 0.5, y: 0.60 },
    { x: 0.60, y: 0.51 },
  ];
  const vein2: TemplatePoint[] = [
    { x: 0.5, y: 0.52 },
    { x: 0.40, y: 0.43 },
  ];
  return [outline, stem, vein1, vein2];
}

function starPaths(): TemplatePoint[][] {
  const pts: TemplatePoint[] = [];
  const spikes = 5;
  const outerR = 0.28;
  const innerR = 0.12;
  for (let i = 0; i <= spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI / 2 + (i * Math.PI) / spikes;
    pts.push({
      x: 0.5 + Math.cos(a) * r,
      y: 0.51 + Math.sin(a) * r,
    });
  }
  return [pts];
}

function flowerPaths(): TemplatePoint[][] {
  const center = circlePath(0.5, 0.5, 0.085, 24);
  const petals: TemplatePoint[][] = [];
  const petalCount = 5;
  for (let p = 0; p < petalCount; p++) {
    const baseAngle = -Math.PI / 2 + (p / petalCount) * Math.PI * 2;
    const petal: TemplatePoint[] = [];
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI;
      const spread = 0.52;
      const a = baseAngle + (t - Math.PI / 2) * spread;
      const dist = 0.09 + Math.sin(t) * 0.18;
      petal.push({
        x: 0.5 + Math.cos(a) * dist,
        y: 0.5 + Math.sin(a) * dist,
      });
    }
    petals.push(petal);
  }
  const stem: TemplatePoint[] = [
    { x: 0.5, y: 0.67 },
    { x: 0.5, y: 0.84 },
  ];
  return [center, ...petals, stem];
}

function butterflyPaths(): TemplatePoint[][] {
  // Body
  const body: TemplatePoint[] = [
    { x: 0.5, y: 0.34 },
    { x: 0.5, y: 0.69 },
  ];
  const antLeft: TemplatePoint[] = [
    { x: 0.5, y: 0.34 },
    { x: 0.46, y: 0.27 },
    { x: 0.43, y: 0.25 },
  ];
  const antRight: TemplatePoint[] = [
    { x: 0.5, y: 0.34 },
    { x: 0.54, y: 0.27 },
    { x: 0.57, y: 0.25 },
  ];

  const makeWing = (side: 1 | -1, upper: boolean): TemplatePoint[] => {
    const pts: TemplatePoint[] = [];
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI;
      if (upper) {
        const w = Math.sin(t) * 0.26;
        const y = 0.49 - Math.sin(t * 0.85) * 0.20 - Math.cos(t) * 0.09;
        pts.push({ x: 0.5 + side * w, y });
      } else {
        const w = Math.sin(t) * 0.19;
        const y = 0.53 + Math.sin(t * 0.9) * 0.19 - Math.cos(t) * 0.05;
        pts.push({ x: 0.5 + side * w, y });
      }
    }
    return pts;
  };

  return [
    body,
    antLeft,
    antRight,
    makeWing(-1, true),
    makeWing(1, true),
    makeWing(-1, false),
    makeWing(1, false),
  ];
}

function snailPaths(): TemplatePoint[][] {
  // Spiral shell
  const spiral: TemplatePoint[] = [];
  const turns = 2.25;
  const steps = 54;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * Math.PI * 2 * turns;
    const radius = 0.015 + t * 0.15;
    spiral.push({
      x: 0.47 + Math.cos(angle) * radius,
      y: 0.47 + Math.sin(angle) * radius,
    });
  }
  // Body curve
  const body: TemplatePoint[] = [
    { x: 0.25, y: 0.65 },
    { x: 0.44, y: 0.66 },
    { x: 0.62, y: 0.65 },
    { x: 0.72, y: 0.59 },
    { x: 0.75, y: 0.52 },
  ];
  const ant1: TemplatePoint[] = [
    { x: 0.74, y: 0.52 },
    { x: 0.78, y: 0.44 },
  ];
  const ant2: TemplatePoint[] = [
    { x: 0.72, y: 0.53 },
    { x: 0.72, y: 0.45 },
  ];
  return [spiral, body, ant1, ant2];
}

export const TEMPLATE_STAGES: TemplateStage[] = [
  {
    id: 'sun',
    order: 1,
    nameHe: 'שמש ביער',
    hintHe: 'עקבו אחרי העיגול וקרני השמש הקצרות',
    targetMushroomType: 'sun_chanterelle',
    complexity: 1,
    paths: sunPaths(),
  },
  {
    id: 'moon',
    order: 2,
    nameHe: 'ירח חצי-סהר',
    hintHe: 'קשת חיצונית ופנימית של ירח לילי',
    targetMushroomType: 'star_puffball',
    complexity: 1,
    paths: crescentMoonPaths(),
  },
  {
    id: 'heart',
    order: 3,
    nameHe: 'לב טחב',
    hintHe: 'קו אחד חלק שנסגר ללב שלם',
    targetMushroomType: 'berry_mycena',
    complexity: 2,
    paths: heartPaths(),
  },
  {
    id: 'leaf',
    order: 4,
    nameHe: 'עלה גשם',
    hintHe: 'מסגרת העלה והעורקים שבמרכז',
    targetMushroomType: 'moss_dew',
    complexity: 2,
    paths: leafPaths(),
  },
  {
    id: 'star',
    order: 5,
    nameHe: 'כוכב זוהר',
    hintHe: 'חמש פינות חדות של כוכב',
    targetMushroomType: 'sun_chanterelle',
    complexity: 3,
    paths: starPaths(),
  },
  {
    id: 'flower',
    order: 6,
    nameHe: 'פרח הבר',
    hintHe: 'מרכז עגול, חמישה עלי כותרת וגבעול',
    targetMushroomType: 'berry_mycena',
    complexity: 4,
    paths: flowerPaths(),
  },
  {
    id: 'butterfly',
    order: 7,
    nameHe: 'פרפר היער',
    hintHe: 'גוף מרכזי, מחושים וארבע כנפיים פתוחות',
    targetMushroomType: 'star_puffball',
    complexity: 4,
    paths: butterflyPaths(),
  },
  {
    id: 'snail',
    order: 8,
    nameHe: 'שבלול ספירלה',
    hintHe: 'קונכייה ספירלית, גוף ומחושים',
    targetMushroomType: 'moss_dew',
    complexity: 5,
    paths: snailPaths(),
  },
];
