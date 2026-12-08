import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { MUSHROOM_TYPES, pickWeightedMushroomType } from '../data/mushrooms';
import {
  GameMode,
  MushroomDef,
  MushroomEntity,
  MushroomType,
  SlimeStroke,
  TemplateStage,
} from '../types/game';
import { soundEngine } from '../utils/audio';

const MOSS_BG_URL = '/src/assets/images/moss_forest_floor_1796747758136.jpg';

export interface SlugCanvasHandle {
  exportArtworkPng: (filename: string) => void;
  respawnMushrooms: () => void;
}

interface SlugCanvasProps {
  mode: GameMode;
  stage: TemplateStage | null;
  strokes: SlimeStroke[];
  onStrokesChange: React.Dispatch<React.SetStateAction<SlimeStroke[]>>;
  slime: number;
  onSlimeChange: React.Dispatch<React.SetStateAction<number>>;
  activeMushroomType: keyof typeof MUSHROOM_TYPES;
  onEatMushroom: (def: MushroomDef) => void;
  guideOpacity: number;
  isInteractive: boolean;
  onDrawingChange?: (isDrawing: boolean) => void;
}

interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  text?: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface AmbientSpore {
  nx: number;
  ny: number;
  r: number;
  speedX: number;
  speedY: number;
  phase: number;
  color: string;
}

function createAmbientSpores(): AmbientSpore[] {
  const colors = [
    'rgba(167, 243, 208, 0.35)',
    'rgba(253, 224, 71, 0.28)',
    'rgba(192, 132, 252, 0.25)',
  ];
  return Array.from({ length: 18 }, (_, i) => ({
    nx: Math.random(),
    ny: Math.random(),
    r: 1.2 + Math.random() * 2.2,
    speedX: (Math.random() - 0.5) * 0.008,
    speedY: -0.004 - Math.random() * 0.008,
    phase: Math.random() * Math.PI * 2,
    color: colors[i % colors.length],
  }));
}

export const SlugCanvas = forwardRef<SlugCanvasHandle, SlugCanvasProps>(
  function SlugCanvas(
    {
      mode,
      stage,
      strokes,
      onStrokesChange,
      slime,
      onSlimeChange,
      activeMushroomType,
      onEatMushroom,
      guideOpacity,
      isInteractive,
      onDrawingChange,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const bgImageRef = useRef<HTMLImageElement | null>(null);
    const bgLoadedRef = useRef(false);

    // Keep latest props accessible inside requestAnimationFrame without rebinding
    const propsRef = useRef({
      mode,
      stage,
      strokes,
      slime,
      activeMushroomType,
      guideOpacity,
      isInteractive,
    });
    propsRef.current = {
      mode,
      stage,
      strokes,
      slime,
      activeMushroomType,
      guideOpacity,
      isInteractive,
    };

    const callbacksRef = useRef({
      onStrokesChange,
      onSlimeChange,
      onEatMushroom,
      onDrawingChange,
    });
    callbacksRef.current = {
      onStrokesChange,
      onSlimeChange,
      onEatMushroom,
      onDrawingChange,
    };

    // Canvas geometry
    const sizeRef = useRef({ width: 800, height: 600, square: 600 });

    // Slug spine state (screen coordinates)
    const pointerTargetRef = useRef({ x: 400, y: 300, active: false });
    const slugSpineRef = useRef(
      Array.from({ length: 6 }, () => ({ x: 400, y: 300 }))
    );
    const slugAngleRef = useRef(0);
    const slugStretchRef = useRef(1);
    const slugEatUntilRef = useRef(0);
    const emptyNoticeUntilRef = useRef(0);
    const playedEmptySoundRef = useRef(false);

    // Drawing state
    const isDrawingRef = useRef(false);
    const currentStrokeIdRef = useRef<string | null>(null);
    const lastNormPointRef = useRef<{ x: number; y: number } | null>(null);
    const wrongColorNoticeUntilRef = useRef(0);

    // Mushrooms & floating FX
    const mushroomsRef = useRef<MushroomEntity[]>([]);
    const particlesRef = useRef<FloatingParticle[]>([]);
    const ambientSporesRef = useRef<AmbientSpore[]>(createAmbientSpores());
    const lastFrameTimeRef = useRef<number>(performance.now());

    // Coordinate conversion helpers
    const toScreen = useCallback((nx: number, ny: number) => {
      const { width, height, square } = sizeRef.current;
      return {
        x: width / 2 + (nx - 0.5) * square,
        y: height / 2 + (ny - 0.5) * square,
      };
    }, []);

    const toNorm = useCallback((sx: number, sy: number) => {
      const { width, height, square } = sizeRef.current;
      return {
        x: (sx - width / 2) / square + 0.5,
        y: (sy - height / 2) / square + 0.5,
      };
    }, []);

    const spawnSingleMushroom = useCallback(
      (
        existing: MushroomEntity[],
        forcedType?: MushroomType
      ): MushroomEntity => {
        const { width, height } = sizeRef.current;
        const padX = Math.min(90, width * 0.12);
        const padY = Math.min(90, height * 0.14);
        const head = slugSpineRef.current[0];

        let bestNorm = { x: 0.25, y: 0.25 };
        for (let attempt = 0; attempt < 18; attempt++) {
          const sx = padX + Math.random() * Math.max(40, width - padX * 2);
          const sy = padY + Math.random() * Math.max(40, height - padY * 2);
          const norm = toNorm(sx, sy);

          // Avoid spawning right under the slug
          const distSlug = Math.hypot(sx - head.x, sy - head.y);
          if (distSlug < 95) continue;

          // Avoid overlapping existing mushrooms
          const tooClose = existing.some((m) => {
            if (m.eaten) return false;
            const ms = toScreen(m.x, m.y);
            return Math.hypot(ms.x - sx, ms.y - sy) < 82;
          });
          if (tooClose) continue;

          bestNorm = norm;
          break;
        }

        const targetType =
          propsRef.current.mode === 'LEVELS'
            ? propsRef.current.stage?.targetMushroomType ?? null
            : null;

        // Guarantee at least 1 target mushroom is present on the board in LEVELS mode
        const activeList = existing.filter((m) => !m.eaten);
        const hasTargetOnBoard =
          targetType !== null &&
          activeList.some((m) => m.type === targetType);

        const chosenType =
          forcedType ??
          (targetType && !hasTargetOnBoard
            ? targetType
            : pickWeightedMushroomType(targetType));

        return {
          id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          type: chosenType,
          x: bestNorm.x,
          y: bestNorm.y,
          scale: 0.9 + Math.random() * 0.22,
          spawnTime: performance.now(),
          bobPhase: Math.random() * Math.PI * 2,
          eaten: false,
        };
      },
      [toNorm, toScreen]
    );

    const populateMushrooms = useCallback(() => {
      const next: MushroomEntity[] = [];
      const targetType =
        propsRef.current.mode === 'LEVELS'
          ? propsRef.current.stage?.targetMushroomType ?? null
          : null;

      for (let i = 0; i < 6; i++) {
        // Ensure first mushroom matches target and rest are mixed decoys + targets
        const forced = i === 0 && targetType ? targetType : undefined;
        next.push(spawnSingleMushroom(next, forced));
      }
      mushroomsRef.current = next;
    }, [spawnSingleMushroom]);

    useImperativeHandle(
      ref,
      () => ({
        respawnMushrooms: () => {
          populateMushrooms();
        },
        exportArtworkPng: (filename: string) => {
          const { width, height } = sizeRef.current;
          const off = document.createElement('canvas');
          off.width = Math.max(800, Math.round(width));
          off.height = Math.max(600, Math.round(height));
          const octx = off.getContext('2d');
          if (!octx) return;

          // Draw backdrop
          drawBackground(octx, off.width, off.height);

          // Draw strokes cleanly
          const scaleFactor = off.width / width;
          octx.save();
          octx.scale(scaleFactor, scaleFactor);
          drawSlimeStrokes(
            octx,
            propsRef.current.strokes,
            performance.now(),
            toScreen,
            true
          );
          octx.restore();

          const dataUrl = off.toDataURL('image/png');
          const link = document.createElement('a');
          link.download = filename;
          link.href = dataUrl;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        },
      }),
      [populateMushrooms, toScreen]
    );

    // Load generated moss background image
    useEffect(() => {
      const img = new Image();
      img.src = MOSS_BG_URL;
      img.onload = () => {
        bgImageRef.current = img;
        bgLoadedRef.current = true;
      };
      img.onerror = () => {
        bgLoadedRef.current = false;
      };
    }, []);

    // ResizeObserver for crisp DPR rendering
    useEffect(() => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const updateSize = () => {
        const rect = container.getBoundingClientRect();
        const w = Math.max(320, rect.width);
        const h = Math.max(320, rect.height);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;

        const square = Math.min(w, h) * 0.92;
        const prev = sizeRef.current;
        sizeRef.current = { width: w, height: h, square };

        // Center slug initially if not active yet
        if (!pointerTargetRef.current.active) {
          const cx = w / 2;
          const cy = h / 2;
          pointerTargetRef.current.x = cx;
          pointerTargetRef.current.y = cy;
          slugSpineRef.current = Array.from({ length: 6 }, () => ({
            x: cx,
            y: cy,
          }));
        }

        if (mushroomsRef.current.length === 0 || Math.abs(prev.width - w) > 200) {
          populateMushrooms();
        }
      };

      updateSize();
      const observer = new ResizeObserver(updateSize);
      observer.observe(container);
      return () => observer.disconnect();
    }, [populateMushrooms]);

    // Repopulate mushrooms cleanly when stage or mode changes
    useEffect(() => {
      populateMushrooms();
    }, [mode, stage?.id, populateMushrooms]);

    // Draw background helper (shared with export)
    const drawBackground = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number
    ) => {
      if (bgLoadedRef.current && bgImageRef.current) {
        const img = bgImageRef.current;
        const imgRatio = img.width / img.height;
        const canvasRatio = w / h;
        let drawW = w;
        let drawH = h;
        let offsetX = 0;
        let offsetY = 0;

        if (canvasRatio > imgRatio) {
          drawW = w;
          drawH = w / imgRatio;
          offsetY = (h - drawH) / 2;
        } else {
          drawH = h;
          drawW = h * imgRatio;
          offsetX = (w - drawW) / 2;
        }
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

        // Damp dark forest tint + vignette so glowing slime pops
        ctx.fillStyle = 'rgba(7, 17, 11, 0.54)';
        ctx.fillRect(0, 0, w, h);
      } else {
        const grad = ctx.createRadialGradient(
          w / 2,
          h / 2,
          40,
          w / 2,
          h / 2,
          Math.max(w, h) * 0.75
        );
        grad.addColorStop(0, '#13271B');
        grad.addColorStop(1, '#08110B');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Soft edge vignette
      const vig = ctx.createRadialGradient(
        w / 2,
        h / 2,
        Math.min(w, h) * 0.25,
        w / 2,
        h / 2,
        Math.max(w, h) * 0.72
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(4, 9, 6, 0.55)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    };

    const drawSlimeStrokes = (
      ctx: CanvasRenderingContext2D,
      strokeList: SlimeStroke[],
      now: number,
      screenMapper: (nx: number, ny: number) => { x: number; y: number },
      isStaticExport = false
    ) => {
      for (const stroke of strokeList) {
        if (stroke.points.length === 0) continue;
        const pts = stroke.points.map((p) => ({
          ...screenMapper(p.x, p.y),
          sparklePhase: p.sparklePhase,
        }));

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (pts.length === 1) {
          const p = pts[0];
          ctx.fillStyle = stroke.color;
          ctx.shadowColor = stroke.glowColor;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(p.x, p.y, stroke.width * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          continue;
        }

        // Outer luminous aura
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i].x + pts[i + 1].x) / 2;
          const midY = (pts[i].y + pts[i + 1].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);

        ctx.strokeStyle = stroke.glowColor;
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = stroke.width * 1.85;
        ctx.shadowColor = stroke.glowColor;
        ctx.shadowBlur = 16;
        ctx.stroke();

        // Main translucent slime body
        ctx.globalAlpha = 0.84;
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.width;
        ctx.shadowBlur = 10;
        ctx.stroke();

        // Wet specular highlight core
        ctx.beginPath();
        ctx.moveTo(pts[0].x - 1, pts[0].y - 1.5);
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i].x + pts[i + 1].x) / 2 - 1;
          const midY = (pts[i].y + pts[i + 1].y) / 2 - 1.5;
          ctx.quadraticCurveTo(pts[i].x - 1, pts[i].y - 1.5, midX, midY);
        }
        ctx.lineTo(pts[pts.length - 1].x - 1, pts[pts.length - 1].y - 1.5);
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(1.8, stroke.width * 0.26);
        ctx.stroke();

        // Glistening shimmer sparkles along trail
        const stride = 3;
        for (let i = 0; i < pts.length; i += stride) {
          const p = pts[i];
          const twinkle = isStaticExport
            ? 0.65
            : 0.5 + 0.5 * Math.sin(now * 0.005 + p.sparklePhase);
          if (twinkle < 0.55) continue;
          const ox = Math.sin(p.sparklePhase * 3.1) * (stroke.width * 0.35);
          const oy = Math.cos(p.sparklePhase * 2.7) * (stroke.width * 0.35);
          const r = 1.2 + twinkle * 1.6;
          ctx.globalAlpha = (twinkle - 0.35) * 1.1;
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(p.x + ox, p.y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    };

    // Main 60fps animation & render loop
    useEffect(() => {
      let rafId = 0;

      const render = (now: number) => {
        const dt = Math.min(0.05, (now - lastFrameTimeRef.current) / 1000);
        lastFrameTimeRef.current = now;

        const canvas = canvasRef.current;
        if (!canvas) {
          rafId = requestAnimationFrame(render);
          return;
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          rafId = requestAnimationFrame(render);
          return;
        }

        const { width, height } = sizeRef.current;
        const dpr = canvas.width / width;
        ctx.save();
        ctx.scale(dpr, dpr);

        // 1. Background moss & ambient spores
        drawBackground(ctx, width, height);

        for (const sp of ambientSporesRef.current) {
          sp.nx = (sp.nx + sp.speedX * dt + 1) % 1;
          sp.ny = (sp.ny + sp.speedY * dt + 1) % 1;
          const pulse = 0.4 + 0.6 * Math.sin(now * 0.002 + sp.phase);
          ctx.fillStyle = sp.color;
          ctx.globalAlpha = pulse;
          ctx.beginPath();
          ctx.arc(sp.nx * width, sp.ny * height, sp.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // 2. Template outline guide (in LEVELS mode)
        const {
          mode: curMode,
          stage: curStage,
          strokes: curStrokes,
          slime: curSlime,
          activeMushroomType: curMushroomType,
          guideOpacity: curGuideOpacity,
          isInteractive: interactive,
        } = propsRef.current;

        if (curMode === 'LEVELS' && curStage) {
          const targetDef = MUSHROOM_TYPES[curStage.targetMushroomType];
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.setLineDash([8, 10]);
          ctx.lineDashOffset = -(now * 0.012);
          ctx.globalAlpha = curGuideOpacity;
          ctx.strokeStyle = targetDef.trailGlow;
          ctx.lineWidth = 5;
          ctx.shadowColor = targetDef.trailColor;
          ctx.shadowBlur = 12;

          for (const path of curStage.paths) {
            if (path.length < 2) continue;
            ctx.beginPath();
            const first = toScreen(path[0].x, path[0].y);
            ctx.moveTo(first.x, first.y);
            for (let i = 1; i < path.length; i++) {
              const p = toScreen(path[i].x, path[i].y);
              ctx.lineTo(p.x, p.y);
            }
            ctx.stroke();
          }
          ctx.restore();
        }

        // 3. Slime trails
        drawSlimeStrokes(ctx, curStrokes, now, toScreen, false);

        // 4. Update & draw mushrooms
        const head = slugSpineRef.current[0];
        let ateMushroomThisFrame = false;

        for (const m of mushroomsRef.current) {
          if (m.eaten) continue;
          const def = MUSHROOM_TYPES[m.type];
          const pos = toScreen(m.x, m.y);
          const age = (now - m.spawnTime) / 1000;
          const growScale = Math.min(1, age / 0.38);
          const easeGrow = 1 - Math.pow(1 - growScale, 3);
          const bob = Math.sin(now * 0.003 + m.bobPhase) * 2.5;

          // Check slug collision (eating!)
          if (interactive && age > 0.25 && !ateMushroomThisFrame) {
            const dist = Math.hypot(head.x - pos.x, head.y - pos.y);
            if (dist < 32 * m.scale) {
              m.eaten = true;
              m.eatTime = now;
              ateMushroomThisFrame = true;
              slugEatUntilRef.current = now + 380;
              playedEmptySoundRef.current = false;

              const isWrongColor =
                curMode === 'LEVELS' &&
                curStage !== null &&
                def.id !== curStage.targetMushroomType;

              if (isWrongColor && curStage) {
                const reqDef = MUSHROOM_TYPES[curStage.targetMushroomType];
                soundEngine.playWrongMushroom();
                wrongColorNoticeUntilRef.current = now + 2200;
                particlesRef.current.push({
                  x: pos.x,
                  y: pos.y - 16,
                  vx: 0,
                  vy: -34,
                  text: `צבע שגוי! נדרש ${reqDef.colorNameHe}`,
                  color: '#FB923C',
                  size: 14,
                  life: 0,
                  maxLife: 1.25,
                });
              } else {
                soundEngine.playEatMushroom(def.id === 'star_puffball');
                particlesRef.current.push({
                  x: pos.x,
                  y: pos.y - 16,
                  vx: 0,
                  vy: -36,
                  text: `+${def.slimeRestore}% ריר`,
                  color: def.capHighlight,
                  size: 14,
                  life: 0,
                  maxLife: 1.0,
                });
              }

              callbacksRef.current.onEatMushroom(def);

              // Burst particles
              for (let k = 0; k < 10; k++) {
                const a = (k / 10) * Math.PI * 2 + Math.random() * 0.3;
                const spd = 40 + Math.random() * 55;
                particlesRef.current.push({
                  x: pos.x,
                  y: pos.y,
                  vx: Math.cos(a) * spd,
                  vy: Math.sin(a) * spd - 15,
                  color: def.capHighlight,
                  size: 3 + Math.random() * 3,
                  life: 0,
                  maxLife: 0.65,
                });
              }

              // Respawn a replacement mushroom shortly
              setTimeout(() => {
                mushroomsRef.current = mushroomsRef.current.filter(
                  (item) => !item.eaten
                );
                if (mushroomsRef.current.length < 6) {
                  mushroomsRef.current.push(
                    spawnSingleMushroom(mushroomsRef.current)
                  );
                }
              }, 850);
              continue;
            }
          }

          drawMushroom(ctx, def, pos.x, pos.y + bob, m.scale * easeGrow, now, m.bobPhase);
        }

        // 5. Update slug physics toward pointer target
        const target = pointerTargetRef.current;
        const spine = slugSpineRef.current;
        const dx = target.x - spine[0].x;
        const dy = target.y - spine[0].y;
        const distToTarget = Math.hypot(dx, dy);

        const followSpeed = Math.min(1, dt * 18);
        spine[0].x += dx * followSpeed;
        spine[0].y += dy * followSpeed;

        if (distToTarget > 1.2) {
          const targetAngle = Math.atan2(dy, dx);
          let diff = targetAngle - slugAngleRef.current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          slugAngleRef.current += diff * Math.min(1, dt * 14);
        }

        // Stretch subtly when moving fast
        const targetStretch = Math.min(1.25, 1 + distToTarget * 0.004);
        slugStretchRef.current += (targetStretch - slugStretchRef.current) * 0.2;

        const segDist = 7.5;
        for (let i = 1; i < spine.length; i++) {
          const prev = spine[i - 1];
          const cur = spine[i];
          const sdx = prev.x - cur.x;
          const sdy = prev.y - cur.y;
          const sd = Math.hypot(sdx, sdy);
          if (sd > segDist) {
            const ratio = (sd - segDist) / sd;
            cur.x += sdx * ratio * 0.85;
            cur.y += sdy * ratio * 0.85;
          }
        }

        // 6. Emit slime if drawing & slime > 0
        if (interactive && isDrawingRef.current) {
          if (curSlime > 0) {
            const normPt = toNorm(spine[0].x, spine[0].y);
            const lastNorm = lastNormPointRef.current;
            const movedNorm = lastNorm
              ? Math.hypot(normPt.x - lastNorm.x, normPt.y - lastNorm.y)
              : 0.01;

            if (!lastNorm || movedNorm > 0.0045) {
              lastNormPointRef.current = normPt;
              const strokeId = currentStrokeIdRef.current;
              const mDef = MUSHROOM_TYPES[curMushroomType];

              if (
                curMode === 'LEVELS' &&
                curStage &&
                curMushroomType !== curStage.targetMushroomType
              ) {
                wrongColorNoticeUntilRef.current = now + 900;
              }

              callbacksRef.current.onStrokesChange((prev) => {
                const idx = prev.findIndex((s) => s.id === strokeId);
                const newPoint = {
                  x: normPt.x,
                  y: normPt.y,
                  sparklePhase: Math.random() * Math.PI * 2,
                };
                if (idx >= 0) {
                  const updated = [...prev];
                  updated[idx] = {
                    ...updated[idx],
                    points: [...updated[idx].points, newPoint],
                  };
                  return updated;
                }
                return [
                  ...prev,
                  {
                    id: strokeId || `s_${Date.now()}`,
                    mushroomType: curMushroomType,
                    points: [newPoint],
                    color: mDef.trailColor,
                    glowColor: mDef.trailGlow,
                    width: mDef.trailWidth,
                  },
                ];
              });

              // Deplete slime proportionally to distance
              const cost = movedNorm * 58;
              callbacksRef.current.onSlimeChange((prev) => {
                const next = Math.max(0, prev - cost);
                if (next <= 0 && !playedEmptySoundRef.current) {
                  playedEmptySoundRef.current = true;
                  emptyNoticeUntilRef.current = now + 1800;
                  soundEngine.playSlimeEmpty();
                }
                return next;
              });
            }
          } else {
            emptyNoticeUntilRef.current = now + 400;
          }
        }

        // 7. Draw floating particles
        particlesRef.current = particlesRef.current.filter((p) => {
          p.life += dt;
          if (p.life >= p.maxLife) return false;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          const alpha = 1 - p.life / p.maxLife;
          ctx.save();
          ctx.globalAlpha = alpha;
          if (p.text) {
            ctx.font = '700 14px Fredoka, Heebo, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = p.color;
            ctx.shadowColor = 'rgba(0,0,0,0.8)';
            ctx.shadowBlur = 6;
            ctx.fillText(p.text, p.x, p.y);
          } else {
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          return true;
        });

        // 8. Draw the animated slug!
        const activeDef = MUSHROOM_TYPES[curMushroomType];
        const isEating = now < slugEatUntilRef.current;
        const isEmpty = curSlime <= 0.1;
        drawSlug(
          ctx,
          spine,
          slugAngleRef.current,
          slugStretchRef.current,
          activeDef,
          isDrawingRef.current && !isEmpty,
          isEating,
          isEmpty,
          now
        );

        // Empty slime or wrong-color prompt near slug
        const isWrongActiveColor =
          curMode === 'LEVELS' &&
          curStage !== null &&
          curMushroomType !== curStage.targetMushroomType;

        if (now < emptyNoticeUntilRef.current && isEmpty) {
          ctx.save();
          const label = 'נגמר הריר! זחלי אל פטרייה';
          ctx.font = '600 13px Heebo, sans-serif';
          const textW = ctx.measureText(label).width;
          const bx = Math.max(
            textW / 2 + 16,
            Math.min(width - textW / 2 - 16, spine[0].x)
          );
          const by = Math.max(38, spine[0].y - 34);

          ctx.fillStyle = 'rgba(12, 24, 17, 0.92)';
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.65)';
          ctx.lineWidth = 1.2;
          roundRectPath(ctx, bx - textW / 2 - 12, by - 14, textW + 24, 26, 8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#FDBA74';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, bx, by - 1);
          ctx.restore();
        } else if (
          now < wrongColorNoticeUntilRef.current &&
          isWrongActiveColor &&
          curStage
        ) {
          const reqDef = MUSHROOM_TYPES[curStage.targetMushroomType];
          ctx.save();
          const label = `צבע שגוי! אכלו פטריית ${reqDef.colorNameHe}`;
          ctx.font = '600 13px Heebo, sans-serif';
          const textW = ctx.measureText(label).width;
          const bx = Math.max(
            textW / 2 + 16,
            Math.min(width - textW / 2 - 16, spine[0].x)
          );
          const by = Math.max(38, spine[0].y - 34);

          ctx.fillStyle = 'rgba(12, 24, 17, 0.92)';
          ctx.strokeStyle = reqDef.trailColor;
          ctx.lineWidth = 1.3;
          roundRectPath(ctx, bx - textW / 2 - 12, by - 14, textW + 24, 26, 8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = reqDef.trailGlow;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, bx, by - 1);
          ctx.restore();
        }

        ctx.restore();
        rafId = requestAnimationFrame(render);
      };

      rafId = requestAnimationFrame(render);
      return () => cancelAnimationFrame(rafId);
    }, [spawnSingleMushroom, toNorm, toScreen]);

    // Pointer event handlers
    const updatePointerPosition = (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      pointerTargetRef.current = {
        x: clientX - rect.left,
        y: clientY - rect.top,
        active: true,
      };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!propsRef.current.isInteractive) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      updatePointerPosition(e.clientX, e.clientY);

      if (propsRef.current.slime <= 0) {
        emptyNoticeUntilRef.current = performance.now() + 1800;
        soundEngine.playSlimeEmpty();
        return;
      }

      isDrawingRef.current = true;
      callbacksRef.current.onDrawingChange?.(true);
      const strokeId = `stroke_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      currentStrokeIdRef.current = strokeId;

      const head = slugSpineRef.current[0];
      const normPt = toNorm(head.x, head.y);
      lastNormPointRef.current = normPt;
      const mDef = MUSHROOM_TYPES[propsRef.current.activeMushroomType];

      callbacksRef.current.onStrokesChange((prev) => [
        ...prev,
        {
          id: strokeId,
          mushroomType: propsRef.current.activeMushroomType,
          points: [
            {
              x: normPt.x,
              y: normPt.y,
              sparklePhase: Math.random() * Math.PI * 2,
            },
          ],
          color: mDef.trailColor,
          glowColor: mDef.trailGlow,
          width: mDef.trailWidth,
        },
      ]);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      updatePointerPosition(e.clientX, e.clientY);
    };

    const handlePointerUpOrCancel = (
      e: React.PointerEvent<HTMLCanvasElement>
    ) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      isDrawingRef.current = false;
      callbacksRef.current.onDrawingChange?.(false);
      currentStrokeIdRef.current = null;
      lastNormPointRef.current = null;
    };

    return (
      <div
        ref={containerRef}
        className="relative w-full h-full overflow-hidden rounded-2xl border border-emerald-200/10 bg-[#0A130E] shadow-2xl"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          className="block w-full h-full touch-none cursor-none"
        />
      </div>
    );
  }
);

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawMushroom(
  ctx: CanvasRenderingContext2D,
  def: MushroomDef,
  x: number,
  y: number,
  scale: number,
  now: number,
  phase: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ambient glow halo on the moss
  const glow = ctx.createRadialGradient(0, 2, 2, 0, 2, 26);
  glow.addColorStop(0, def.glowColor);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 2, 26, 0, Math.PI * 2);
  ctx.fill();

  // Stem
  ctx.fillStyle = def.stemColor;
  ctx.beginPath();
  ctx.moveTo(-4.5, 2);
  ctx.quadraticCurveTo(-5.5, 13, -3.5, 15);
  ctx.lineTo(3.5, 15);
  ctx.quadraticCurveTo(5.5, 13, 4.5, 2);
  ctx.closePath();
  ctx.fill();

  // Cap tailored by mushroom species
  ctx.shadowColor = def.capHighlight;
  ctx.shadowBlur = 10;

  if (def.id === 'sun_chanterelle') {
    // Trumpet wavy chanterelle cap
    ctx.fillStyle = def.capColor;
    ctx.beginPath();
    ctx.moveTo(-15, -2);
    ctx.quadraticCurveTo(-8, 4, 0, 3);
    ctx.quadraticCurveTo(8, 4, 15, -2);
    ctx.quadraticCurveTo(10, -11, 0, -9);
    ctx.quadraticCurveTo(-10, -11, -15, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = def.capHighlight;
    ctx.beginPath();
    ctx.ellipse(0, -6, 11, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'berry_mycena') {
    // Bell-shaped tall violet cap
    ctx.fillStyle = def.capColor;
    ctx.beginPath();
    ctx.moveTo(-12, 3);
    ctx.quadraticCurveTo(-12, -13, 0, -16);
    ctx.quadraticCurveTo(12, -13, 12, 3);
    ctx.quadraticCurveTo(0, 1, -12, 3);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = def.spotColor;
    ctx.beginPath();
    ctx.arc(-4, -5, 2, 0, Math.PI * 2);
    ctx.arc(4, -7, 1.7, 0, Math.PI * 2);
    ctx.arc(0, -11, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'star_puffball') {
    // Luminous star puffball
    ctx.fillStyle = def.capColor;
    ctx.beginPath();
    ctx.arc(0, -3, 12, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(-3, -6, 2, 0, -3, 12);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.5, def.capHighlight);
    grad.addColorStop(1, def.capColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -3, 12, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting tiny stars
    ctx.shadowBlur = 0;
    for (let i = 0; i < 3; i++) {
      const a = now * 0.0025 + phase + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 16;
      const sy = -3 + Math.sin(a) * 11;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Classic rounded moss dewcap
    ctx.fillStyle = def.capColor;
    ctx.beginPath();
    ctx.arc(0, 2, 13.5, Math.PI, 0, false);
    ctx.quadraticCurveTo(13.5, 5, 0, 4);
    ctx.quadraticCurveTo(-13.5, 5, -13.5, 2);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = def.capHighlight;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.ellipse(-4, -5, 4.5, 2.2, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.9;
    ctx.fillStyle = def.spotColor;
    ctx.beginPath();
    ctx.arc(5, -4, 2.2, 0, Math.PI * 2);
    ctx.arc(-5, -1, 1.7, 0, Math.PI * 2);
    ctx.arc(1, -8, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSlug(
  ctx: CanvasRenderingContext2D,
  spine: { x: number; y: number }[],
  angle: number,
  stretch: number,
  activeDef: MushroomDef,
  isDrawing: boolean,
  isEating: boolean,
  isEmpty: boolean,
  now: number
) {
  ctx.save();

  // Subtle wet glow under the slug
  const head = spine[0];
  const underGlow = ctx.createRadialGradient(head.x, head.y, 3, head.x, head.y, 26);
  underGlow.addColorStop(
    0,
    isEmpty ? 'rgba(251, 146, 60, 0.25)' : activeDef.glowColor
  );
  underGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = underGlow;
  ctx.beginPath();
  ctx.arc(head.x, head.y, 26, 0, Math.PI * 2);
  ctx.fill();

  // Draw segmented slug body from tail (5) to head (0)
  const radii = [10.5, 11.2, 10.2, 8.6, 6.6, 4.4];
  const bodyColor = isEmpty ? '#78716C' : '#A3B18A';
  const rimColor = isEmpty ? '#FDBA74' : activeDef.trailColor;

  // Outer slime sheen rim along segments
  for (let i = spine.length - 1; i >= 0; i--) {
    const p = spine[i];
    const r = radii[i] * (i === 0 && isEating ? 1.16 : 1);
    ctx.fillStyle = rimColor;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main slug body segments
  ctx.globalAlpha = 1;
  for (let i = spine.length - 1; i >= 0; i--) {
    const p = spine[i];
    const wobble = Math.sin(now * 0.008 - i * 0.7) * 0.7;
    const r = radii[i] + wobble * 0.4;
    ctx.fillStyle = i % 2 === 0 ? bodyColor : '#849669';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy back highlight + cute spots
  for (let i = 1; i < spine.length - 1; i++) {
    const p = spine[i];
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.arc(p.x - 1.5, p.y - 2.2, radii[i] * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head details (oriented along slugAngle)
  ctx.translate(head.x, head.y);
  ctx.rotate(angle);
  ctx.scale(stretch, 1 / Math.sqrt(stretch));

  // Head mantle
  ctx.fillStyle = isEmpty ? '#9CA3AF' : '#B5C49B';
  ctx.beginPath();
  ctx.ellipse(2, 0, 11.5, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wet shine on head
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, -3.5, 5, 2.2, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Antennae / eye stalks
  const antWiggle = Math.sin(now * 0.007) * 0.14;
  const drawEyeStalk = (side: -1 | 1) => {
    ctx.save();
    ctx.rotate(side * (0.42 + antWiggle));
    ctx.strokeStyle = '#9BB07C';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(7, side * 3);
    ctx.quadraticCurveTo(13, side * 6, 17, side * 5);
    ctx.stroke();

    // Eye bulb
    ctx.fillStyle = '#ECFDF5';
    ctx.beginPath();
    ctx.arc(17.5, side * 5, 3, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(18.2, side * 5, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Tiny catchlight
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(18.6, side * 4.5, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawEyeStalk(-1);
  drawEyeStalk(1);

  // Mouth / expression
  if (isEating) {
    // Happy chomp!
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(10, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (isDrawing) {
    // Focused cute smile
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(9.5, 0, 2.5, -0.6, 0.6);
    ctx.stroke();
  }

  ctx.restore();
}
