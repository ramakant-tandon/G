import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { BALL_SKIN_ORDER, BALL_SKINS } from '../game/config';
import { drawOrbAtOrigin } from '../game/orbRenderer';
import type { BallSkinId } from '../game/types';

interface QuickOrbSwitcherProps {
  selectedBall: BallSkinId;
  unlockedBalls: BallSkinId[];
  onSelectBall: (id: BallSkinId) => void;
  locked?: boolean;
  onLockedTap?: () => void;
  align?: 'left' | 'right';
}

const SLOT_W = 54;

/**
 * Docked Power-Bar Orb Switcher (far-left slot):
 * - Rests cleanly inside the Power Bar on the left with a live-rendered equipped orb.
 * - Tap 1 opens Stage 2 ([< Orb >] step bar) floating ABOVE the Power Bar over gameplay.
 * - Tap 2 (on the floating orb or dock button) opens Stage 3 (fast-scroll carousel) ABOVE gameplay.
 * - Auto-collapses on launch with NO lock icon shown while orbs are in flight.
 */
export function QuickOrbSwitcher({
  selectedBall,
  unlockedBalls,
  onSelectBall,
  locked = false,
  onLockedTap,
  align = 'right',
}: QuickOrbSwitcherProps) {
  const orderedUnlocked = useMemo(() => {
    const unlockedSet = new Set(unlockedBalls);
    const list = BALL_SKIN_ORDER.filter((id) => unlockedSet.has(id));
    return list.length > 0 ? list : [selectedBall];
  }, [unlockedBalls, selectedBall]);

  const currentIdx = Math.max(0, orderedUnlocked.indexOf(selectedBall));

  // 1 = closed (dock button only), 2 = floating [< Orb >] above dock, 3 = big fast-scroll popup above dock
  const [stage, setStage] = useState<1 | 2 | 3>(1);
  const [focusIdx, setFocusIdx] = useState<number>(currentIdx);

  const anchorRef = useRef<HTMLDivElement | null>(null);
  const dockCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pillCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const carouselWrapRef = useRef<HTMLDivElement | null>(null);
  const carouselCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrubTrackRef = useRef<HTMLDivElement | null>(null);

  const stageRef = useRef<1 | 2 | 3>(stage);
  const orderedRef = useRef<BallSkinId[]>(orderedUnlocked);
  const selectedBallRef = useRef<BallSkinId>(selectedBall);
  const currentIdxRef = useRef<number>(currentIdx);
  const miniPopScaleRef = useRef<number>(1.0);

  const scrollPosRef = useRef<number>(currentIdx);
  const scrollVelRef = useRef<number>(0);
  const draggingRef = useRef<boolean>(false);
  const dragLastXRef = useRef<number>(0);
  const dragDistRef = useRef<number>(0);
  const lastDragTsRef = useRef<number>(0);
  const scrubbingRef = useRef<boolean>(false);
  const focusIdxRef = useRef<number>(currentIdx);

  stageRef.current = stage;
  orderedRef.current = orderedUnlocked;
  selectedBallRef.current = selectedBall;
  currentIdxRef.current = currentIdx;

  // Pop feedback when equipped orb changes
  const prevBallRef = useRef<BallSkinId>(selectedBall);
  useEffect(() => {
    if (prevBallRef.current !== selectedBall) {
      prevBallRef.current = selectedBall;
      miniPopScaleRef.current = 0.72;
      if (stageRef.current !== 3) {
        scrollPosRef.current = currentIdx;
        focusIdxRef.current = currentIdx;
        setFocusIdx(currentIdx);
      }
    }
  }, [selectedBall, currentIdx]);

  // Auto-collapse immediately when orbs launch
  useEffect(() => {
    if (locked && stageRef.current !== 1) {
      setStage(1);
    }
  }, [locked]);

  const equipIndex = useCallback(
    (rawIdx: number, collapseToStage?: 1 | 2 | 3) => {
      if (locked) {
        onLockedTap?.();
        return;
      }
      const list = orderedRef.current;
      if (list.length === 0) return;
      const wrapped = ((rawIdx % list.length) + list.length) % list.length;
      const nextId = list[wrapped];
      miniPopScaleRef.current = 0.72;
      scrollPosRef.current = wrapped;
      scrollVelRef.current = 0;
      focusIdxRef.current = wrapped;
      setFocusIdx(wrapped);
      if (nextId !== selectedBallRef.current) {
        onSelectBall(nextId);
      }
      if (collapseToStage !== undefined) {
        setStage(collapseToStage);
      }
    },
    [onSelectBall, locked, onLockedTap]
  );

  const enterStage = useCallback((next: 1 | 2 | 3) => {
    setStage(next);
    if (next === 3) {
      const idx = currentIdxRef.current;
      scrollPosRef.current = idx;
      scrollVelRef.current = 0;
      focusIdxRef.current = idx;
      setFocusIdx(idx);
    }
  }, []);

  // Click outside collapses back to Stage 1
  useEffect(() => {
    const onOutsidePointerDown = (e: PointerEvent) => {
      if (stageRef.current === 1) return;
      if (anchorRef.current && !anchorRef.current.contains(e.target as Node)) {
        enterStage(1);
      }
    };
    document.addEventListener('pointerdown', onOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', onOutsidePointerDown);
  }, [enterStage]);

  // Keyboard navigation when expanded
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const st = stageRef.current;
      if (st === 1) return;
      const list = orderedRef.current;
      if (e.key === 'Escape') {
        enterStage(1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (st === 3) {
          const next = Math.min(list.length - 1, Math.round(scrollPosRef.current) + 1);
          scrollPosRef.current = next;
          scrollVelRef.current = 0;
          focusIdxRef.current = next;
          setFocusIdx(next);
        } else {
          equipIndex(currentIdxRef.current + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (st === 3) {
          const prev = Math.max(0, Math.round(scrollPosRef.current) - 1);
          scrollPosRef.current = prev;
          scrollVelRef.current = 0;
          focusIdxRef.current = prev;
          setFocusIdx(prev);
        } else {
          equipIndex(currentIdxRef.current - 1);
        }
      } else if (e.key === 'Enter' && st === 3) {
        e.preventDefault();
        equipIndex(Math.round(scrollPosRef.current), 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enterStage, equipIndex]);

  // Unified RAF loop for dock orb, Stage 2 floating orb, and Stage 3 fast-scroll carousel
  useEffect(() => {
    let rafId = 0;
    let lastTs = 0;
    let miniAccum = 0;

    const drawSingleOrbCanvas = (
      canvas: HTMLCanvasElement | null,
      fallbackSize: number,
      nowSec: number,
      popScale: number
    ) => {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || fallbackSize;
      const cssH = canvas.clientHeight || fallbackSize;
      const pxW = Math.max(1, Math.round(cssW * dpr));
      const pxH = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const id = selectedBallRef.current;
      const lightBg = Boolean(BALL_SKINS[id]?.lightPreview);
      if (lightBg) {
        const g = ctx.createRadialGradient(
          cssW / 2,
          cssH / 2,
          2,
          cssW / 2,
          cssH / 2,
          cssW * 0.6
        );
        g.addColorStop(0, '#ffffff');
        g.addColorStop(1, '#dce2f0');
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = '#000000';
      }
      ctx.fillRect(0, 0, cssW, cssH);

      ctx.save();
      ctx.translate(cssW * 0.5, cssH * 0.5);
      const radius = cssW * 0.33 * popScale;
      drawOrbAtOrigin(ctx, id, radius, nowSec, nowSec * 0.9, Math.min(128, pxW));
      ctx.restore();
    };

    const tick = (ts: number) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) * 0.001));
      lastTs = ts;
      const nowSec = ts * 0.001;

      miniPopScaleRef.current += (1.0 - miniPopScaleRef.current) * Math.min(1, dt * 13);

      miniAccum += dt;
      const isPopping = Math.abs(1.0 - miniPopScaleRef.current) > 0.005;
      if (isPopping || miniAccum >= 0.032) {
        miniAccum = 0;
        drawSingleOrbCanvas(dockCanvasRef.current, 34, nowSec, miniPopScaleRef.current);
        if (stageRef.current >= 2) {
          drawSingleOrbCanvas(pillCanvasRef.current, 36, nowSec, miniPopScaleRef.current);
        }
      }

      if (stageRef.current === 3) {
        const list = orderedRef.current;
        const maxIdx = Math.max(0, list.length - 1);

        if (!draggingRef.current && !scrubbingRef.current) {
          scrollPosRef.current += scrollVelRef.current * dt;
          scrollVelRef.current *= Math.pow(0.085, dt);

          if (scrollPosRef.current < 0) {
            scrollPosRef.current += (0 - scrollPosRef.current) * Math.min(1, dt * 16);
            scrollVelRef.current *= 0.65;
          } else if (scrollPosRef.current > maxIdx) {
            scrollPosRef.current += (maxIdx - scrollPosRef.current) * Math.min(1, dt * 16);
            scrollVelRef.current *= 0.65;
          } else if (Math.abs(scrollVelRef.current) < 0.32) {
            const target = Math.max(0, Math.min(maxIdx, Math.round(scrollPosRef.current)));
            scrollPosRef.current += (target - scrollPosRef.current) * Math.min(1, dt * 11);
          }
        }

        const clampedFocus = Math.max(0, Math.min(maxIdx, Math.round(scrollPosRef.current)));
        if (clampedFocus !== focusIdxRef.current) {
          focusIdxRef.current = clampedFocus;
          setFocusIdx(clampedFocus);
        }

        const wrap = carouselWrapRef.current;
        const car = carouselCanvasRef.current;
        if (wrap && car) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const cssW = wrap.clientWidth || 232;
          const cssH = wrap.clientHeight || 68;
          const pxW = Math.max(1, Math.round(cssW * dpr));
          const pxH = Math.max(1, Math.round(cssH * dpr));
          if (car.width !== pxW || car.height !== pxH) {
            car.width = pxW;
            car.height = pxH;
          }
          const ctx = car.getContext('2d');
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, cssW, cssH);

            const centerX = cssW * 0.5;
            const centerY = cssH * 0.5;

            ctx.save();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.arc(centerX, centerY, 23, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            const curPos = scrollPosRef.current;
            const visibleHalf = Math.ceil(cssW / SLOT_W) + 1;
            const startI = Math.max(0, Math.floor(curPos) - visibleHalf);
            const endI = Math.min(maxIdx, Math.ceil(curPos) + visibleHalf);

            for (let i = startI; i <= endI; i++) {
              const rel = i - curPos;
              const cx = centerX + rel * SLOT_W;
              if (cx < -40 || cx > cssW + 40) continue;

              const dist = Math.abs(rel);
              const scale = Math.max(0.62, 1.0 - dist * 0.2);
              const alpha = Math.max(0.34, 1.0 - dist * 0.32);
              const orbId = list[i];
              const isEquipped = orbId === selectedBallRef.current;

              ctx.save();
              ctx.globalAlpha = alpha;
              if (BALL_SKINS[orbId]?.lightPreview) {
                const bgR = 20 * scale;
                const g = ctx.createRadialGradient(cx, centerY, 1.5, cx, centerY, bgR);
                g.addColorStop(0, '#ffffff');
                g.addColorStop(1, 'rgba(220, 226, 240, 0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(cx, centerY, bgR, 0, Math.PI * 2);
                ctx.fill();
              }

              ctx.translate(cx, centerY);
              drawOrbAtOrigin(
                ctx,
                orbId,
                17 * scale,
                nowSec + i * 0.55,
                nowSec * 0.85 + i * 0.4,
                72
              );
              ctx.restore();

              if (isEquipped) {
                ctx.save();
                ctx.fillStyle = '#F3D97C';
                ctx.beginPath();
                ctx.arc(cx, centerY + 23 * scale + 4, 2.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Wheel scrolling on the carousel
  useEffect(() => {
    const wrap = carouselWrapRef.current;
    if (!wrap) return;
    const onWheel = (e: WheelEvent) => {
      if (stageRef.current !== 3) return;
      e.preventDefault();
      e.stopPropagation();
      const maxIdx = Math.max(0, orderedRef.current.length - 1);
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      scrollPosRef.current = Math.max(0, Math.min(maxIdx, scrollPosRef.current + delta * 0.009));
      scrollVelRef.current = 0;
    };
    wrap.addEventListener('wheel', onWheel, { passive: false });
    return () => wrap.removeEventListener('wheel', onWheel);
  }, []);

  const handleDockButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (locked) {
      onLockedTap?.();
      return;
    }
    if (stage === 1) enterStage(2);
    else if (stage === 2) enterStage(3);
    else enterStage(1);
  };

  const handleFloatingPillOrbClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (locked) {
      onLockedTap?.();
      return;
    }
    if (stage === 2) enterStage(3);
    else enterStage(2);
  };

  // Carousel drag/flick & tap-to-equip
  const handleCarouselPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    draggingRef.current = true;
    dragLastXRef.current = e.clientX;
    dragDistRef.current = 0;
    scrollVelRef.current = 0;
    lastDragTsRef.current = performance.now();
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCarouselPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!draggingRef.current) return;
    const now = performance.now();
    const dx = e.clientX - dragLastXRef.current;
    const dtMs = Math.max(8, now - lastDragTsRef.current);
    dragLastXRef.current = e.clientX;
    lastDragTsRef.current = now;
    dragDistRef.current += Math.abs(dx);

    const maxIdx = Math.max(0, orderedRef.current.length - 1);
    const deltaIdx = (-dx / SLOT_W) * 1.25;
    scrollPosRef.current = Math.max(
      -0.45,
      Math.min(maxIdx + 0.45, scrollPosRef.current + deltaIdx)
    );
    const instVel = (deltaIdx / dtMs) * 1000;
    const boost = Math.abs(instVel) > 6 ? 1.55 : 1.15;
    scrollVelRef.current = scrollVelRef.current * 0.35 + instVel * boost * 0.65;
  };

  const handleCarouselPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (dragDistRef.current < 10) {
      const rect = e.currentTarget.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickedIdx = Math.round(
        scrollPosRef.current + (clickX - rect.width * 0.5) / SLOT_W
      );
      if (clickedIdx >= 0 && clickedIdx < orderedRef.current.length) {
        equipIndex(clickedIdx, 1);
      }
    }
  };

  // Fast-scrub rail handlers
  const applyScrubClientX = (clientX: number) => {
    const track = scrubTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const maxIdx = Math.max(0, orderedRef.current.length - 1);
    scrollPosRef.current = ratio * maxIdx;
    scrollVelRef.current = 0;
  };

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    scrubbingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    applyScrubClientX(e.clientX);
  };

  const handleScrubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!scrubbingRef.current) return;
    applyScrubClientX(e.clientX);
  };

  const handleScrubPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!scrubbingRef.current) return;
    scrubbingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const focusedOrb = BALL_SKINS[orderedUnlocked[focusIdx] ?? selectedBall];
  const isExpanded = stage >= 2;
  const isPopupOpen = stage === 3;
  const maxIdx = Math.max(1, orderedUnlocked.length - 1);
  const scrubPercent = orderedUnlocked.length <= 1 ? 0 : (focusIdx / maxIdx) * 100;

  const isRight = align === 'right';

  return (
    <div
      ref={anchorRef}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="relative flex items-center justify-center select-none z-30"
      aria-label="Orb Switcher"
    >
      {/* BOTH TOGGLES OPEN ABOVE THE BOTTOM BAR OVER GAMEPLAY */}
      {/* STAGE 3: COMPACT FAST-SCROLL CAROUSEL POPUP */}
      <div
        aria-hidden={!isPopupOpen}
        style={{
          width: 'min(248px, calc(100vw - 24px))',
          transformOrigin: isRight ? 'bottom right' : 'bottom left',
          transform: isPopupOpen
            ? 'translateY(0px) scale(1, 1)'
            : 'translateY(16px) scale(0.32, 0.18)',
          transition:
            'transform 0.28s cubic-bezier(0.22, 1.18, 0.36, 1), opacity 0.18s ease',
        }}
        className={`absolute ${isRight ? 'right-0' : 'left-0'} bottom-[calc(100%+60px)] z-40 rounded-[18px] bg-gradient-to-b from-[#12151C]/96 to-[#090B10]/98 border border-white/18 p-2 shadow-[0_10px_28px_rgba(0,0,0,0.82)] flex flex-col items-center gap-1.5 ${
          isPopupOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          ref={carouselWrapRef}
          onPointerDown={handleCarouselPointerDown}
          onPointerMove={handleCarouselPointerMove}
          onPointerUp={handleCarouselPointerUp}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className="relative w-full h-[68px] rounded-[12px] bg-black border border-white/10 overflow-hidden cursor-grab active:cursor-grabbing touch-none"
        >
          <canvas ref={carouselCanvasRef} className="block w-full h-full bg-black" />
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-7"
            style={{ background: 'linear-gradient(90deg, #000000 0%, rgba(0,0,0,0) 100%)' }}
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-7"
            style={{ background: 'linear-gradient(270deg, #000000 0%, rgba(0,0,0,0) 100%)' }}
          />
        </div>

        <div className="w-full px-1 flex items-center gap-2">
          <span className="text-[11px] font-bold text-[#F8FAFC] truncate shrink-0 max-w-[48%]">
            {focusedOrb.name}
          </span>
          {orderedUnlocked.length > 1 && (
            <div
              ref={scrubTrackRef}
              onPointerDown={handleScrubPointerDown}
              onPointerMove={handleScrubPointerMove}
              onPointerUp={handleScrubPointerUp}
              onPointerCancel={() => {
                scrubbingRef.current = false;
              }}
              className="relative flex-1 h-4 flex items-center cursor-ew-resize touch-none"
            >
              <div className="w-full h-1 rounded-full bg-white/14 overflow-hidden">
                <div
                  className="h-full bg-white/45 rounded-full"
                  style={{ width: `${Math.max(8, scrubPercent)}%` }}
                />
              </div>
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.65)]"
                style={{ left: `${scrubPercent}%` }}
              />
            </div>
          )}
        </div>

        <div
          className={`pointer-events-none absolute -bottom-[6px] ${
            isRight ? 'right-[48px]' : 'left-[48px]'
          } w-3 h-3 bg-[#0A0C12] border-r border-b border-white/18 rotate-45`}
        />
      </div>

      {/* STAGE 2: FLOATING [< Orb >] TOGGLE BAR ABOVE GAMEPLAY */}
      <div
        aria-hidden={!isExpanded}
        style={{
          transformOrigin: isRight ? 'bottom right' : 'bottom left',
          transform: isExpanded
            ? 'translateY(0px) scale(1)'
            : 'translateY(12px) scale(0.78)',
          transition:
            'transform 0.26s cubic-bezier(0.22, 1.15, 0.36, 1), opacity 0.16s ease',
        }}
        className={`absolute ${isRight ? 'right-0' : 'left-0'} bottom-[calc(100%+8px)] z-30 flex items-center gap-1.5 px-2 py-1 rounded-full bg-gradient-to-b from-[#161A23]/96 to-[#0A0C12]/98 border shadow-[0_6px_22px_rgba(0,0,0,0.75)] backdrop-blur-md ${
          isPopupOpen ? 'border-white/55' : 'border-white/30'
        } ${isExpanded ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            equipIndex(currentIdxRef.current - 1);
          }}
          aria-label="Previous orb"
          className="w-[28px] h-[28px] rounded-full bg-white/8 hover:bg-white/18 active:scale-90 border border-white/16 text-[#E2E8F0] flex items-center justify-center shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
        </button>

        <button
          type="button"
          onClick={handleFloatingPillOrbClick}
          aria-label="Open fast orb selector"
          className="relative w-[36px] h-[36px] rounded-full bg-black border-[1.5px] border-white/30 hover:border-white/70 hover:scale-105 active:scale-92 overflow-hidden p-0 shrink-0 transition-transform duration-150 cursor-pointer"
        >
          <canvas ref={pillCanvasRef} className="block w-full h-full bg-black" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            equipIndex(currentIdxRef.current + 1);
          }}
          aria-label="Next orb"
          className="w-[28px] h-[28px] rounded-full bg-white/8 hover:bg-white/18 active:scale-90 border border-white/16 text-[#E2E8F0] flex items-center justify-center shrink-0 cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>

      {/* FAR-RIGHT BOTTOM ROUND ORB TRIGGER (NO LOCK BADGE AFTER LAUNCH) */}
      <button
        type="button"
        onClick={handleDockButtonClick}
        aria-label="Orb switcher"
        className={`vb-press relative w-[42px] h-[42px] rounded-full border-2 flex items-center justify-center transition-all shadow-[0_6px_20px_rgba(0,0,0,0.75)] shrink-0 ${
          isExpanded
            ? 'bg-[#1D1B14] border-[#D4AF37]'
            : 'bg-[#0C0E14] border-white/25 hover:border-[#D4AF37]/75'
        } ${locked ? 'cursor-default' : 'cursor-pointer'}`}
      >
        <span className="w-[32px] h-[32px] rounded-full bg-black border border-white/20 overflow-hidden block shrink-0">
          <canvas ref={dockCanvasRef} className="block w-full h-full bg-black" />
        </span>
      </button>
    </div>
  );
}
