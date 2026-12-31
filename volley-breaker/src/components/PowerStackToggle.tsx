import { useEffect, useState } from 'react';
import { POWER_UPS } from '../game/config';
import type { PowerUpId } from '../game/types';

interface PowerStackToggleProps {
  powerStock: Record<PowerUpId, number>;
  fireballArmed: boolean;
  activeBlackHole: boolean;
  disabledGlobal: boolean;
  forceClose?: boolean;
  onUsePower: (powerId: PowerUpId) => void;
}

interface PowerVisualMeta {
  id: PowerUpId;
  color: string;
}

// Bottom-to-top display order (Fireball sits closest to the bottom main button)
const STACK_ORDER: PowerVisualMeta[] = [
  { id: 'black_hole', color: '#C084FC' },
  { id: 'lightning', color: '#FACC15' },
  { id: 'nova_bomb', color: '#FB7185' },
  { id: 'fireball', color: '#F97316' },
];

const COLOR_MAP: Record<PowerUpId, string> = {
  fireball: '#F97316',
  nova_bomb: '#FB7185',
  lightning: '#FACC15',
  black_hole: '#C084FC',
};

function PowerEmblemSvg({ id, suffix }: { id: PowerUpId; suffix: string }) {
  if (id === 'fireball') {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full block overflow-visible">
        <defs>
          <linearGradient id={`fg1_${suffix}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#DC2626" />
            <stop offset="52%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#FDE047" />
          </linearGradient>
          <linearGradient id={`fg2_${suffix}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#FB923C" />
            <stop offset="65%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#FFFFFF" />
          </linearGradient>
        </defs>
        <g className="vb-anim-fire">
          <path
            d="M33 6 C35 16 46 21 48 34 C50 47 42 56 32 56 C20 56 14 47 16 35 C17 27 22 22 23 17 C24 22 27 24 29 22 C28 15 30 10 33 6 Z"
            fill={`url(#fg1_${suffix})`}
          />
          <path
            d="M32 21 C34 28 41 32 41 41 C41 49 37 54 32 54 C26 54 22 49 23 41 C24 35 28 31 29 27 C30 30 32 26 32 21 Z"
            fill={`url(#fg2_${suffix})`}
          />
          <path
            d="M32 35 C34 39 36 42 36 46 C36 50 34 52 32 52 C29 52 27 50 28 46 C28 42 30 39 32 35 Z"
            fill="#FFFFFF"
          />
        </g>
      </svg>
    );
  }

  if (id === 'nova_bomb') {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full block overflow-visible">
        <defs>
          <radialGradient id={`ng1_${suffix}`} cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="35%" stopColor="#FDE047" />
            <stop offset="72%" stopColor="#FB7185" />
            <stop offset="100%" stopColor="#E11D48" />
          </radialGradient>
        </defs>
        <g className="vb-anim-nova">
          <polygon
            points="32,6 37,22 53,15 44,29 58,36 42,40 47,56 32,46 17,56 22,40 6,36 20,29 11,15 27,22"
            fill={`url(#ng1_${suffix})`}
            stroke="#FFF1F2"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="33" r="8" fill="#FFFFFF" opacity="0.92" />
        </g>
      </svg>
    );
  }

  if (id === 'lightning') {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full block overflow-visible">
        <defs>
          <linearGradient id={`vg1_${suffix}`} x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="38%" stopColor="#FEF08A" />
            <stop offset="100%" stopColor="#EAB308" />
          </linearGradient>
        </defs>
        <g className="vb-anim-volt">
          <polygon
            points="37,6 15,35 30,35 25,58 49,27 34,27"
            fill={`url(#vg1_${suffix})`}
            stroke="#FFFFFF"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polygon
            points="35,13 21,32 32,32 29,48 43,30 32,30"
            fill="#FFFFFF"
            opacity="0.85"
          />
        </g>
      </svg>
    );
  }

  // black_hole (Void Vortex)
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full block overflow-visible">
      <defs>
        <linearGradient id={`vd1_${suffix}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F5D0FE" />
          <stop offset="55%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#6B21A8" />
        </linearGradient>
      </defs>
      <g className="vb-anim-void" fill="none" strokeLinecap="round">
        <path
          d="M32 10 C45 10 54 20 52 33 C50 43 41 48 34 45"
          stroke={`url(#vd1_${suffix})`}
          strokeWidth="4.2"
        />
        <path
          d="M54 32 C54 45 44 54 31 52 C21 50 16 41 19 34"
          stroke={`url(#vd1_${suffix})`}
          strokeWidth="4.2"
        />
        <path
          d="M32 54 C19 54 10 44 12 31 C14 21 23 16 30 19"
          stroke={`url(#vd1_${suffix})`}
          strokeWidth="4.2"
        />
        <path
          d="M10 32 C10 19 20 10 33 12 C43 14 48 23 45 30"
          stroke="#F3E8FF"
          strokeWidth="3.2"
        />
        <circle cx="32" cy="32" r="7.5" fill="#000000" stroke="#E9D5FF" strokeWidth="2.4" />
      </g>
    </svg>
  );
}

/**
 * Interactive Vertical Power Stack Toggle:
 * - Clicking the bottom round toggle opens/closes the vertical stack of 4 powers above gameplay.
 * - Clicking any power in the open stack activates it immediately, updates the bottom toggle's
 *   emblem to that selected power, and keeps the list OPEN for fast mid-play usage until the user
 *   clicks the bottom toggle button again to close it.
 */
export function PowerStackToggle({
  powerStock,
  fireballArmed,
  activeBlackHole,
  disabledGlobal,
  forceClose = false,
  onUsePower,
}: PowerStackToggleProps) {
  const [selectedId, setSelectedId] = useState<PowerUpId>('fireball');
  const [isOpen, setIsOpen] = useState(false);
  const [popKey, setPopKey] = useState(0);

  useEffect(() => {
    if (forceClose && isOpen) {
      setIsOpen(false);
    }
  }, [forceClose, isOpen]);

  const activeColor = COLOR_MAP[selectedId];
  const selectedStock = powerStock[selectedId] ?? 0;
  const selectedIsRunning =
    (selectedId === 'fireball' && fireballArmed) ||
    (selectedId === 'black_hole' && activeBlackHole);

  const handleSelectAndUse = (id: PowerUpId, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedId(id);
    setPopKey((k) => k + 1);
    onUsePower(id);
    // Intentionally keep the vertical stack OPEN until the user clicks the bottom toggle again
  };

  const handleToggleMain = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsOpen((prev) => !prev);
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="relative flex flex-col items-center select-none z-30"
      aria-label="Power Stack Toggle"
    >
      {/* Vertical Stack of 4 Round Powers — stays open until bottom toggle is clicked again */}
      <div
        aria-hidden={!isOpen}
        style={{
          transformOrigin: 'bottom left',
          transform: isOpen
            ? 'translateY(0px) scale(1, 1)'
            : 'translateY(22px) scale(0.72, 0.22)',
          transition:
            'transform 0.34s cubic-bezier(0.22, 1.18, 0.36, 1), opacity 0.2s ease',
        }}
        className={`absolute left-0 bottom-[calc(100%+10px)] flex flex-col items-center gap-2.5 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        {STACK_ORDER.map((item, idx) => {
          const cfg = POWER_UPS[item.id];
          const stock = powerStock[item.id] ?? 0;
          const isRunning =
            (item.id === 'fireball' && fireballArmed) ||
            (item.id === 'black_hole' && activeBlackHole);
          const isSelected = selectedId === item.id;
          const disabled = disabledGlobal || isRunning;
          const delayMs = isOpen ? (STACK_ORDER.length - 1 - idx) * 35 + 20 : 0;

          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={(e) => handleSelectAndUse(item.id, e)}
              title={
                isRunning
                  ? `${cfg.name} Active`
                  : stock > 0
                  ? `${cfg.name} (x${stock})`
                  : `${cfg.name} · Tap to Restock`
              }
              style={{
                borderColor: isSelected || isRunning ? item.color : 'rgba(255,255,255,0.22)',
                background: isSelected
                  ? `radial-gradient(circle at 35% 30%, ${item.color}38 0%, rgba(10,12,18,0.98) 80%)`
                  : 'radial-gradient(circle at 32% 28%, rgba(36,42,56,0.95) 0%, rgba(10,12,18,0.98) 78%)',
                transitionDelay: `${delayMs}ms`,
                transform: isOpen ? 'translateY(0) scale(1)' : 'translateY(14px) scale(0.6)',
                opacity: isOpen ? (disabled ? 0.55 : 1) : 0,
              }}
              className="relative w-[42px] h-[42px] rounded-full border-[1.5px] shadow-[0_6px_16px_rgba(0,0,0,0.72)] flex items-center justify-center cursor-pointer active:scale-90 transition-all duration-200 shrink-0"
            >
              {/* Glossy top rim */}
              <span className="pointer-events-none absolute inset-[2px] rounded-full border-t border-l border-white/20" />

              <span className="w-[24px] h-[24px] flex items-center justify-center pointer-events-none">
                <PowerEmblemSvg id={item.id} suffix={`item_${item.id}`} />
              </span>

              {/* Stock / Active mini badge */}
              <span
                className={`pointer-events-none absolute -bottom-1 -right-1 px-1 py-[1px] rounded-full text-[8px] font-mono-num font-extrabold leading-none border ${
                  isRunning
                    ? 'bg-[#D4AF37] text-[#0D0E12] border-[#FEF08A]'
                    : stock > 0
                    ? 'bg-[#0B0D12] text-[#F1F3F9] border-white/25'
                    : 'bg-emerald-950 text-emerald-300 border-emerald-400/50'
                }`}
              >
                {isRunning ? 'ON' : stock > 0 ? `x${stock}` : '+AD'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bottom Main Round Power Toggle Button — dynamically shows the selected power logo */}
      <button
        key={popKey}
        type="button"
        onClick={handleToggleMain}
        aria-label={isOpen ? 'Close power menu' : 'Open power menu'}
        aria-expanded={isOpen}
        style={{
          borderColor: activeColor,
          background: `radial-gradient(circle at 32% 28%, ${activeColor}36 0%, #090B10 78%)`,
        }}
        className="vb-power-pop relative w-[42px] h-[42px] rounded-full border-2 flex items-center justify-center cursor-pointer hover:scale-105 active:scale-92 transition-transform duration-150 shadow-[0_6px_20px_rgba(0,0,0,0.75)] shrink-0"
      >
        {/* Glossy top rim */}
        <span className="pointer-events-none absolute inset-[2px] rounded-full border-t border-l border-white/25" />

        <span className="w-[24px] h-[24px] flex items-center justify-center pointer-events-none">
          <PowerEmblemSvg id={selectedId} suffix="main" />
        </span>

        {/* Selected power stock / active indicator */}
        <span
          className={`pointer-events-none absolute -bottom-1 -right-1 px-1 py-[1px] rounded-full text-[8px] font-mono-num font-extrabold leading-none border ${
            selectedIsRunning
              ? 'bg-[#D4AF37] text-[#0D0E12] border-[#FEF08A]'
              : selectedStock > 0
              ? 'bg-[#0B0D12] text-[#F1F3F9] border-white/25'
              : 'bg-emerald-950 text-emerald-300 border-emerald-400/50'
          }`}
        >
          {selectedIsRunning ? 'ON' : selectedStock > 0 ? `x${selectedStock}` : '+AD'}
        </span>
      </button>
    </div>
  );
}
