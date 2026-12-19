import React, { useEffect, useRef } from 'react';

interface WaterStreak {
  z: number;       // normalized depth [0..1] from horizon to foreground
  lane: number;    // normalized lateral position [-0.88..0.88]
  speed: number;   // base speed multiplier
  len: number;     // length factor
  kind: 'foam' | 'highlight' | 'eddy';
  phase: number;
}

interface FoamBubble {
  z: number;
  lane: number;
  speed: number;
  size: number;
  alpha: number;
  wobble: number;
}

const W = 1200;
const H = 490;
const Y_TOP = 256;
const Y_BOTTOM = 492;

// Winding canyon centerline & half-width in perspective
export function getRiverCenterAndHalfWidth(t: number): { cx: number; halfW: number; y: number } {
  const y = Y_TOP + Math.pow(t, 1.42) * (Y_BOTTOM - Y_TOP);
  const cx = 594 + Math.sin(t * Math.PI * 2.15 + 0.3) * (12 + t * 18);
  const halfW = 28 + Math.pow(t, 1.38) * 196;
  return { cx, halfW, y };
}

// Rocks sitting in the floodwater so currents deflect naturally around them
const ROCKS = [
  { x: 558, y: 365, r: 22 },
  { x: 652, y: 410, r: 24 },
  { x: 496, y: 446, r: 20 },
];

export const FloodRiverCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // Seed deterministic particles for rich, continuous flood flow
    const streaks: WaterStreak[] = Array.from({ length: 68 }).map((_, i) => ({
      z: (i * 0.0147) % 1,
      lane: ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 1.72 - 0.86,
      speed: 0.24 + ((i * 7) % 11) * 0.018,
      len: 0.045 + ((i * 5) % 9) * 0.012,
      kind: i % 3 === 0 ? 'foam' : i % 3 === 1 ? 'highlight' : 'eddy',
      phase: i * 0.9,
    }));

    const foams: FoamBubble[] = Array.from({ length: 95 }).map((_, i) => ({
      z: (i * 0.0105) % 1,
      lane: ((Math.cos(i * 78.233) * 19341.123) % 1) * 1.8 - 0.9,
      speed: 0.28 + ((i * 3) % 9) * 0.022,
      size: 1.4 + (i % 4) * 0.7,
      alpha: 0.35 + (i % 5) * 0.11,
      wobble: i * 1.7,
    }));

    let rafId: number | null = null;
    let lastTime = performance.now();
    let elapsedTotal = 0;

    const clipRiverChannel = () => {
      ctx.beginPath();
      const steps = 24;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const { cx, halfW, y } = getRiverCenterAndHalfWidth(t);
        const x = cx - halfW;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const { cx, halfW, y } = getRiverCenterAndHalfWidth(t);
        ctx.lineTo(cx + halfW, y);
      }
      ctx.closePath();
      ctx.clip();
    };

    const drawFrame = (dt: number, timeSec: number) => {
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      clipRiverChannel();

      // 1. Base floodwater depth gradient (misty canyon horizon -> deep roaring foreground)
      const waterGrad = ctx.createLinearGradient(0, Y_TOP, 0, Y_BOTTOM);
      waterGrad.addColorStop(0, '#96ADB3');
      waterGrad.addColorStop(0.18, '#6B8D96');
      waterGrad.addColorStop(0.55, '#4A6E78');
      waterGrad.addColorStop(1, '#31515C');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(340, Y_TOP, 520, Y_BOTTOM - Y_TOP);

      // 2. Subtle muddy-turbulent flood swell bands moving down perspective
      const bandCount = 12;
      for (let b = 0; b < bandCount; b++) {
        const z = ((b / bandCount) + timeSec * 0.22) % 1;
        const { cx, halfW, y } = getRiverCenterAndHalfWidth(z);
        const waveAmp = 3 + z * 10;
        ctx.beginPath();
        ctx.moveTo(cx - halfW, y);
        for (let s = -1; s <= 1; s += 0.2) {
          const px = cx + s * halfW;
          const py = y + Math.sin(s * 4 + timeSec * 5 + b) * waveAmp * 0.45;
          ctx.lineTo(px, py);
        }
        ctx.strokeStyle =
          b % 2 === 0
            ? `rgba(196, 220, 224, ${(0.08 + z * 0.14).toFixed(2)})`
            : `rgba(28, 48, 55, ${(0.1 + z * 0.16).toFixed(2)})`;
        ctx.lineWidth = 2 + z * 9;
        ctx.stroke();
      }

      // 3. Flowing current ribbons that accelerate toward foreground & bend around boulders
      for (const st of streaks) {
        if (!prefersReducedMotion) {
          // Perspective speed: distant water advances slower in screen space, foreground surges fast!
          st.z += dt * st.speed * (0.45 + st.z * 1.15);
          if (st.z > 1.05) {
            st.z = -0.02;
          }
        }

        const zHead = Math.max(0, Math.min(1, st.z));
        const zTail = Math.max(0, zHead - st.len * (0.45 + zHead * 0.9));
        if (zHead <= zTail + 0.002) continue;

        ctx.beginPath();
        const segs = 5;
        for (let i = 0; i <= segs; i++) {
          const z = zTail + ((zHead - zTail) * i) / segs;
          const { cx, halfW, y } = getRiverCenterAndHalfWidth(z);
          const sway = Math.sin(z * 11 + st.phase + timeSec * 2.5) * 0.06;
          let px = cx + (st.lane + sway) * halfW;

          // Deflect streamlines around boulders
          for (const rock of ROCKS) {
            const dx = px - rock.x;
            const dy = y - rock.y;
            const dist = Math.hypot(dx, dy);
            if (dist < rock.r * 2.2 && dist > 0.1) {
              const push = (1 - dist / (rock.r * 2.2)) * rock.r * 0.85;
              px += (dx >= 0 ? 1 : -1) * push;
            }
          }

          if (i === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }

        const perspectiveWidth = 0.8 + Math.pow(zHead, 1.3) * 4.2;
        if (st.kind === 'foam') {
          ctx.strokeStyle = `rgba(248, 246, 238, ${(0.28 + zHead * 0.55).toFixed(2)})`;
          ctx.lineWidth = perspectiveWidth;
        } else if (st.kind === 'highlight') {
          ctx.strokeStyle = `rgba(205, 228, 232, ${(0.22 + zHead * 0.35).toFixed(2)})`;
          ctx.lineWidth = perspectiveWidth * 0.9;
        } else {
          ctx.strokeStyle = `rgba(26, 44, 52, ${(0.18 + zHead * 0.28).toFixed(2)})`;
          ctx.lineWidth = perspectiveWidth * 1.1;
        }
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // 4. Churning whitewater foam flecks & bubbles
      for (const fm of foams) {
        if (!prefersReducedMotion) {
          fm.z += dt * fm.speed * (0.45 + fm.z * 1.25);
          if (fm.z > 1.03) fm.z = 0;
        }
        const z = fm.z;
        const { cx, halfW, y } = getRiverCenterAndHalfWidth(z);
        const jitter = Math.sin(timeSec * 6 + fm.wobble) * (1.5 + z * 4);
        const px = cx + fm.lane * halfW + jitter;
        const r = fm.size * (0.4 + z * 1.5);

        ctx.beginPath();
        ctx.ellipse(px, y, r * 1.3, r * 0.72, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(250, 248, 242, ${(fm.alpha * (0.45 + z * 0.55)).toFixed(2)})`;
        ctx.fill();
      }

      // 5. Trailing V-shaped whitewater wakes behind each submerged boulder
      for (const rock of ROCKS) {
        for (let w = 0; w < 3; w++) {
          const pulse = ((timeSec * 1.4 + w * 0.33) % 1);
          const wakeLen = 22 + pulse * 36;
          const wakeSpread = 12 + pulse * 18;
          const alpha = (1 - pulse) * 0.72;

          ctx.beginPath();
          ctx.moveTo(rock.x - rock.r * 0.7, rock.y + 2);
          ctx.quadraticCurveTo(
            rock.x - wakeSpread * 0.6,
            rock.y + wakeLen * 0.5,
            rock.x - wakeSpread,
            rock.y + wakeLen
          );
          ctx.moveTo(rock.x + rock.r * 0.7, rock.y + 2);
          ctx.quadraticCurveTo(
            rock.x + wakeSpread * 0.6,
            rock.y + wakeLen * 0.5,
            rock.x + wakeSpread,
            rock.y + wakeLen
          );
          ctx.strokeStyle = `rgba(250, 248, 242, ${alpha.toFixed(2)})`;
          ctx.lineWidth = 2.4 - pulse * 1.2;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }

      // 6. Bankside foaming churn where floodwater hits canyon cliffs
      for (const side of [-1, 1] as const) {
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const z = i / 24;
          const { cx, halfW, y } = getRiverCenterAndHalfWidth(z);
          const foamWave = Math.sin(z * 18 - timeSec * 8 + side) * (1.5 + z * 4);
          const x = cx + side * (halfW - 3 - z * 5) + foamWave;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(248, 246, 238, 0.58)';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // 7. Soft canyon cliff shadows + atmospheric horizon mist blend
      const edgeGrad = ctx.createLinearGradient(390, 0, 810, 0);
      edgeGrad.addColorStop(0, 'rgba(31, 36, 41, 0.36)');
      edgeGrad.addColorStop(0.18, 'rgba(31, 36, 41, 0)');
      edgeGrad.addColorStop(0.82, 'rgba(31, 36, 41, 0)');
      edgeGrad.addColorStop(1, 'rgba(31, 36, 41, 0.36)');
      ctx.fillStyle = edgeGrad;
      ctx.fillRect(360, Y_TOP, 480, Y_BOTTOM - Y_TOP);

      const mistGrad = ctx.createLinearGradient(0, Y_TOP, 0, Y_TOP + 65);
      mistGrad.addColorStop(0, 'rgba(235, 229, 217, 0.72)');
      mistGrad.addColorStop(1, 'rgba(235, 229, 217, 0)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(500, Y_TOP, 220, 65);

      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsedTotal += dt;
      drawFrame(dt, elapsedTotal);
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(loop);
      }
    };

    drawFrame(0, 0);
    if (!prefersReducedMotion) {
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
};
