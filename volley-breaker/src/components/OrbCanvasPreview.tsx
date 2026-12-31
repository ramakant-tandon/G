import { useEffect, useRef } from 'react';
import { BALL_SKINS } from '../game/config';
import { drawOrbAtOrigin, getOrbThumbnailSnapshot } from '../game/orbRenderer';
import { BallTrail, getTrailThumbnailSnapshot } from '../game/trailEngine';
import type { BallSkinId, TrailStyleId } from '../game/types';

// Single shared RAF coordinator so multiple orb/trail preview canvases never spin up separate loops
type TickListener = (nowSec: number, dt: number) => void;
const listeners = new Set<TickListener>();
let rafHandle: number | null = null;
let lastTickMs = 0;

function startSharedTicker(): void {
  if (rafHandle !== null) return;
  lastTickMs = performance.now();
  const loop = (nowMs: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTickMs) / 1000));
    lastTickMs = nowMs;
    const nowSec = nowMs / 1000;
    for (const fn of listeners) {
      fn(nowSec, dt);
    }
    if (listeners.size > 0) {
      rafHandle = requestAnimationFrame(loop);
    } else {
      rafHandle = null;
    }
  };
  rafHandle = requestAnimationFrame(loop);
}

function subscribeTicker(fn: TickListener): () => void {
  listeners.add(fn);
  startSharedTicker();
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0 && rafHandle !== null) {
      cancelAnimationFrame(rafHandle);
      rafHandle = null;
    }
  };
}

interface OrbPreviewCanvasProps {
  orbId: BallSkinId;
  size?: number;
  animate?: boolean;
  className?: string;
}

export function OrbPreviewCanvas({
  orbId,
  size = 64,
  animate = true,
  className = '',
}: OrbPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lightBg = Boolean(BALL_SKINS[orbId]?.lightPreview);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxW = Math.round(size * dpr);
    const pxH = Math.round(size * dpr);
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }

    const drawBackdrop = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      if (lightBg) {
        const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size * 0.65);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(1, '#dce2f0');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
      }
    };

    if (!animate) {
      drawBackdrop();
      const snap = getOrbThumbnailSnapshot(orbId, Math.min(128, Math.max(72, pxW)));
      if (snap) {
        const drawSize = size * 0.94;
        const offset = (size - drawSize) * 0.5;
        ctx.drawImage(snap, offset, offset, drawSize, drawSize);
      }
      return;
    }

    const drawFrame = (timeSec: number) => {
      drawBackdrop();
      ctx.save();
      ctx.translate(size / 2, size / 2);
      drawOrbAtOrigin(ctx, orbId, size * 0.28, timeSec, timeSec * 0.85, Math.min(128, pxW));
      ctx.restore();
    };

    drawFrame(performance.now() / 1000);

    let isVisible = true;
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((entry) => entry.isIntersecting);
        },
        { rootMargin: '80px' }
      );
      observer.observe(canvas);
    }

    let accum = 0;
    const unsubscribe = subscribeTicker((nowSec, dt) => {
      if (!isVisible) return;
      accum += dt;
      // Smooth ~28fps live animation for all visible orbs with minimal GPU overhead
      if (accum < 0.035) return;
      accum = 0;
      drawFrame(nowSec);
    });

    return () => {
      unsubscribe();
      observer?.disconnect();
    };
  }, [orbId, size, animate, lightBg]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={`block rounded-lg ${className}`}
    />
  );
}

interface TrailPreviewCanvasProps {
  styleId: TrailStyleId;
  orbId?: BallSkinId;
  width?: number;
  height?: number;
  animate?: boolean;
  className?: string;
}

export function TrailPreviewCanvas({
  styleId,
  orbId,
  width = 180,
  height = 48,
  animate = true,
  className = '',
}: TrailPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trailRef = useRef<BallTrail | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxW = Math.round(width * dpr);
    const pxH = Math.round(height * dpr);
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }

    // Fast cached static thumbnail path for idle cards in the 98-trail grid
    if (!animate && !orbId) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#07090F';
      ctx.fillRect(0, 0, width, height);
      const snap = getTrailThumbnailSnapshot(styleId, Math.round(width), Math.round(height));
      if (snap) {
        ctx.drawImage(snap, 0, 0, width, height);
      }
      return;
    }

    if (!trailRef.current) {
      trailRef.current = new BallTrail(styleId);
    } else {
      trailRef.current.setStyle(styleId);
      trailRef.current.reset();
    }

    const trail = trailRef.current;
    const previewR = Math.max(7, Math.min(11.5, height * 0.2));
    trail.setOrbRadius(previewR);

    // Smooth looping LTR flight (matching the user's trail HTML showcases)
    const speedPx = Math.max(155, width * 0.72);
    const padX = previewR + 18;
    const wrapEnd = width + Math.min(180, width * 0.42);
    let posX = width * 0.14;
    let simT = 0;

    const getY = (t: number) => height * 0.5 + Math.sin(t * 2.4) * (height * 0.14);

    // Warm up trail path so it renders full immediately on mount
    for (let i = 0; i < 28; i++) {
      simT += 0.016;
      posX += speedPx * 0.016;
      if (posX > width * 0.78) posX = width * 0.14;
      trail.update(posX, getY(simT), 0.016, 1.25, 110);
    }

    const renderFrame = (nowSec: number) => {
      const py = getY(simT);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#07090F';
      ctx.fillRect(0, 0, width, height);

      trail.draw(ctx, !orbId, previewR / 12.2);

      if (orbId && posX > -previewR * 2 && posX < width + previewR * 2) {
        ctx.save();
        ctx.translate(posX, py);
        drawOrbAtOrigin(ctx, orbId, previewR * 0.96, nowSec, nowSec * 1.1, 64);
        ctx.restore();
      }
    };

    renderFrame(performance.now() / 1000);
    if (!animate) return;

    return subscribeTicker((nowSec, dt) => {
      simT += dt;
      posX += speedPx * dt;
      if (posX > wrapEnd) {
        posX = -padX;
        trail.reset();
        trail.setOrbRadius(previewR);
      }
      trail.update(posX, getY(simT), dt, 1.2, 110);
      renderFrame(nowSec);
    });
  }, [styleId, orbId, width, height, animate]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height }}
      className={`block rounded-lg ${className}`}
    />
  );
}
