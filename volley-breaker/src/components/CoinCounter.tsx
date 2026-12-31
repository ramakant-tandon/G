import { useEffect, useRef, useState } from 'react';
import { CoinIcon } from './GameIcons';

interface CoinCounterProps {
  value: number;
  size?: 'sm' | 'md' | 'lg';
  reducedMotion?: boolean;
}

/**
 * Phase 14: Coin counter that rolls up smoothly over 500ms while always converging
 * on the confirmed saved coin total.
 */
export function CoinCounter({ value, size = 'md', reducedMotion = false }: CoinCounterProps) {
  const [display, setDisplay] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    if (reducedMotion || currentRef.current === value) {
      currentRef.current = value;
      setDisplay(value);
      return;
    }

    const startVal = currentRef.current;
    const diff = value - startVal;
    const duration = 500;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + diff * ease);
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = value;
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, reducedMotion]);

  const textClass =
    size === 'lg'
      ? 'text-xl font-bold'
      : size === 'sm'
      ? 'text-xs font-semibold'
      : 'text-sm font-bold';

  return (
    <span className={`inline-flex items-center gap-1.5 font-mono-num text-[#F3D97C] whitespace-nowrap shrink-0 ${textClass}`}>
      <CoinIcon size={size === 'lg' ? 22 : size === 'sm' ? 15 : 18} />
      <span>{display.toLocaleString()}</span>
    </span>
  );
}
