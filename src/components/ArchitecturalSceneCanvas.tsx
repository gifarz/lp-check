import { useEffect, useRef } from 'react';

interface ArchitecturalSceneCanvasProps {
  /** Ref holding camera scrub progress in [0, 1]: 0 = State 1 straight-on, 1 = State 2 three-quarter view */
  cameraProgressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
  theme: 'light' | 'dark';
}

export function ArchitecturalSceneCanvas({
  cameraProgressRef,
  reducedMotion,
  theme,
}: ArchitecturalSceneCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    // Simple 3D projection helper with camera yaw/pitch/pan driven by progress [0..1]
    const project = (
      x: number,
      y: number,
      z: number,
      yaw: number,
      pitch: number,
      camX: number,
      camY: number,
      camZ: number,
      fov: number
    ) => {
      const dx = x - camX;
      const dy = y - camY;
      const dz = z - camZ;

      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const rx = dx * cosY - dz * sinY;
      const rz1 = dx * sinY + dz * cosY;

      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const ry = dy * cosP - rz1 * sinP;
      const rz = dy * sinP + rz1 * cosP;

      if (rz <= 0.15) return null;
      const scale = fov / rz;
      return {
        sx: width * 0.5 + rx * scale,
        sy: height * 0.48 - ry * scale,
        scale,
        z: rz,
      };
    };

    const render = (now: number) => {
      const t = reducedMotion ? 0 : now * 0.001;
      const p = cameraProgressRef.current; // 0 = Hero straight-on, 1 = Section 2 angled 3/4 view
      const isDark = themeRef.current === 'dark';

      // Flat base surface (#F3F5F8 light alabaster / #181818 dark obsidian)
      ctx.fillStyle = isDark ? '#181818' : '#F3F5F8';
      ctx.fillRect(0, 0, width, height);

      // Camera parameters smoothly interpolated from straight-on to three-quarter architectural angle
      const yaw = p * 0.56 + (reducedMotion ? 0 : Math.sin(t * 0.35) * 0.015);
      const pitch = -0.08 - p * 0.11;
      const camX = p * 2.85;
      const camY = 1.65 + p * 0.65;
      const camZ = -7.6 + p * 1.1;
      const fov = Math.min(width, height) * 0.92;

      // 1. Architectural Perspective Floor Grid
      ctx.lineWidth = 1;
      for (let gz = -2; gz <= 14; gz += 1) {
        const a = project(-9, -1.6, gz, yaw, pitch, camX, camY, camZ, fov);
        const b = project(9, -1.6, gz, yaw, pitch, camX, camY, camZ, fov);
        if (!a || !b) continue;
        const alpha = Math.max(0.02, (isDark ? 0.12 : 0.11) - gz * 0.006);
        ctx.strokeStyle = isDark
          ? `rgba(248, 250, 252, ${alpha.toFixed(3)})`
          : `rgba(11, 19, 32, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }
      for (let gx = -9; gx <= 9; gx += 1.5) {
        const a = project(gx, -1.6, -2, yaw, pitch, camX, camY, camZ, fov);
        const b = project(gx, -1.6, 14, yaw, pitch, camX, camY, camZ, fov);
        if (!a || !b) continue;
        ctx.strokeStyle = isDark ? 'rgba(248, 250, 252, 0.06)' : 'rgba(11, 19, 32, 0.065)';
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }

      // 2. Sculpted AMM Constant-Product Hyperbola Ribbons (x * y = k strata in 3D space)
      const layers = 7;
      for (let l = 0; l < layers; l++) {
        const zDepth = 1.4 + l * 1.15;
        const yOffset = -0.55 + l * 0.24;
        ctx.beginPath();
        let started = false;

        for (let i = -24; i <= 24; i++) {
          const nx = i / 24; // -1..1
          const worldX = nx * 6.2;
          const curve = 1.1 / (1 + nx * nx * 2.4);
          const wave = Math.sin(nx * 3.4 + t * 0.85 + l * 0.6) * 0.14;
          const worldY = yOffset + curve * 1.45 + wave;

          const pt = project(worldX, worldY, zDepth, yaw, pitch, camX, camY, camZ, fov);
          if (!pt) continue;
          if (!started) {
            ctx.moveTo(pt.sx, pt.sy);
            started = true;
          } else {
            ctx.lineTo(pt.sx, pt.sy);
          }
        }

        const isAccent = l === 2 || l === 4;
        ctx.strokeStyle = isAccent
          ? isDark
            ? `rgba(96, 165, 250, ${(0.42 - l * 0.035).toFixed(3)})`
            : `rgba(27, 86, 184, ${(0.34 - l * 0.03).toFixed(3)})`
          : isDark
            ? `rgba(45, 212, 191, ${(0.28 - l * 0.025).toFixed(3)})`
            : `rgba(13, 148, 136, ${(0.22 - l * 0.02).toFixed(3)})`;
        ctx.lineWidth = isAccent ? 1.8 : 1.15;
        ctx.stroke();
      }

      // 3. Central Architectural Portal Frame
      const archCorners = [
        [-2.35, -1.6, 3.2],
        [-2.35, 2.75, 3.2],
        [2.35, 2.75, 3.2],
        [2.35, -1.6, 3.2],
      ];
      const archPts = archCorners
        .map(([x, y, z]) => project(x, y, z, yaw, pitch, camX, camY, camZ, fov))
        .filter(Boolean) as Array<{ sx: number; sy: number; scale: number; z: number }>;

      if (archPts.length === 4) {
        ctx.strokeStyle = isDark ? 'rgba(248, 250, 252, 0.22)' : 'rgba(11, 19, 32, 0.24)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(archPts[0].sx, archPts[0].sy);
        ctx.lineTo(archPts[1].sx, archPts[1].sy);
        ctx.lineTo(archPts[2].sx, archPts[2].sy);
        ctx.lineTo(archPts[3].sx, archPts[3].sy);
        ctx.stroke();

        const innerCorners = [
          [-1.9, -1.6, 3.2],
          [-1.9, 2.35, 3.2],
          [1.9, 2.35, 3.2],
          [1.9, -1.6, 3.2],
        ];
        const innerPts = innerCorners
          .map(([x, y, z]) => project(x, y, z, yaw, pitch, camX, camY, camZ, fov))
          .filter(Boolean) as Array<{ sx: number; sy: number }>;

        if (innerPts.length === 4) {
          ctx.fillStyle = isDark ? 'rgba(39, 39, 39, 0.55)' : 'rgba(255, 255, 255, 0.42)';
          ctx.beginPath();
          ctx.moveTo(innerPts[0].sx, innerPts[0].sy);
          ctx.lineTo(innerPts[1].sx, innerPts[1].sy);
          ctx.lineTo(innerPts[2].sx, innerPts[2].sy);
          ctx.lineTo(innerPts[3].sx, innerPts[3].sy);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = isDark ? 'rgba(96, 165, 250, 0.42)' : 'rgba(27, 86, 184, 0.35)';
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
      }

      // 4. Floating Concentric Liquidity Ring
      const ringCenter = project(0, 0.85, 3.6, yaw, pitch, camX, camY, camZ, fov);
      if (ringCenter) {
        const radius = ringCenter.scale * 1.05;
        ctx.save();
        ctx.translate(ringCenter.sx, ringCenter.sy);
        ctx.scale(1 - p * 0.22, 1);

        ctx.strokeStyle = isDark ? 'rgba(96, 165, 250, 0.45)' : 'rgba(27, 86, 184, 0.36)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();

        const tickCount = 36;
        for (let i = 0; i < tickCount; i++) {
          const ang = (i / tickCount) * Math.PI * 2 + t * 0.08;
          const r1 = radius * 0.86;
          const r2 = radius * (i % 3 === 0 ? 0.96 : 0.91);
          ctx.strokeStyle = isDark
            ? i % 3 === 0
              ? 'rgba(248, 250, 252, 0.35)'
              : 'rgba(248, 250, 252, 0.12)'
            : i % 3 === 0
              ? 'rgba(11, 19, 32, 0.35)'
              : 'rgba(11, 19, 32, 0.14)';
          ctx.lineWidth = i % 3 === 0 ? 1.4 : 1;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
          ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
          ctx.stroke();
        }

        ctx.strokeStyle = isDark ? 'rgba(45, 212, 191, 0.82)' : 'rgba(13, 148, 136, 0.72)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.72, -Math.PI * 0.72 + Math.sin(t * 0.5) * 0.1, -Math.PI * 0.15 + Math.sin(t * 0.5) * 0.1);
        ctx.stroke();

        ctx.restore();
      }

      // 5. Floating Glassmorphic Data Pillars on Left & Right Wings
      const pillars = [
        [-4.2, -1.6, 2.2, 0.45, 2.8],
        [4.2, -1.6, 2.2, 0.45, 2.4],
        [-3.4, -1.6, 5.4, 0.38, 3.3],
        [3.4, -1.6, 5.4, 0.38, 2.9],
      ];
      for (const [px, py, pz, w, h] of pillars) {
        const bl = project(px - w, py, pz, yaw, pitch, camX, camY, camZ, fov);
        const tl = project(px - w, py + h, pz, yaw, pitch, camX, camY, camZ, fov);
        const tr = project(px + w, py + h, pz, yaw, pitch, camX, camY, camZ, fov);
        const br = project(px + w, py, pz, yaw, pitch, camX, camY, camZ, fov);
        if (!bl || !tl || !tr || !br) continue;
        ctx.fillStyle = isDark ? 'rgba(39, 39, 39, 0.75)' : 'rgba(231, 236, 242, 0.65)';
        ctx.strokeStyle = isDark ? 'rgba(248, 250, 252, 0.12)' : 'rgba(11, 19, 32, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bl.sx, bl.sy);
        ctx.lineTo(tl.sx, tl.sy);
        ctx.lineTo(tr.sx, tr.sy);
        ctx.lineTo(br.sx, br.sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [cameraProgressRef, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ display: 'block', width: '100%', height: '100%' }}
    />
  );
}
