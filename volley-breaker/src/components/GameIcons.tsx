import type { ChestTier, PowerUpId } from '../game/types';

export function PowerIcon({ id, size = 32 }: { id: PowerUpId; size?: number }) {
  if (id === 'black_hole') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id="vb-bh-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#090A0F" />
            <stop offset="48%" stopColor="#7C3AED" />
            <stop offset="78%" stopColor="#4F46E5" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#4F46E5" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="28" fill="url(#vb-bh-glow)" />
        <ellipse cx="32" cy="32" rx="24" ry="10" transform="rotate(-24 32 32)" stroke="#E9D5FF" strokeWidth="2.6" strokeLinecap="round" />
        <ellipse cx="32" cy="32" rx="19" ry="7" transform="rotate(28 32 32)" stroke="#A855F7" strokeWidth="2" strokeLinecap="round" />
        <circle cx="32" cy="32" r="10.5" fill="#07080C" stroke="#C084FC" strokeWidth="2" />
      </svg>
    );
  }

  if (id === 'lightning') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="vb-bolt-g" x1="16" y1="6" x2="46" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="55%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="26" fill="rgba(250, 204, 21, 0.14)" stroke="rgba(250, 204, 21, 0.32)" strokeWidth="1.5" />
        <path
          d="M36 9L17 35H30L25 55L47 28H34L36 9Z"
          fill="url(#vb-bolt-g)"
          stroke="#FEF9C3"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (id === 'nova_bomb') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id="vb-nova-core" cx="40%" cy="35%" r="60%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="45%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#9F1239" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="25" stroke="#FB7185" strokeWidth="1.5" strokeDasharray="5 5" opacity="0.7" />
        <circle cx="32" cy="34" r="17" fill="url(#vb-nova-core)" stroke="#FED7AA" strokeWidth="2" />
        <path d="M32 10V17M47 18L42 23M17 18L22 23" stroke="#FDE047" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="27" cy="29" r="3.5" fill="rgba(255,255,255,0.65)" />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="vb-fire-g" x1="32" y1="8" x2="32" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#DC2626" />
        </linearGradient>
      </defs>
      <path
        d="M34 8C34 18 46 22 46 36C46 46 39.5 54 31 54C22.5 54 16 46.5 16 37C16 29.5 20.5 23.5 24 20C24 26 27 28 28 28C26 20 29.5 12 34 8Z"
        fill="url(#vb-fire-g)"
        stroke="#FDE68A"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M32 29C35.5 33 38 36.5 38 41.5C38 45.8 35 49 31.2 49C27.4 49 24.5 46 24.5 42C24.5 38.2 28.5 34.5 32 29Z"
        fill="#FEF9C3"
      />
    </svg>
  );
}

export function CoinIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="vb-coin-mirror" cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFFDF2" />
          <stop offset="22%" stopColor="#FFE680" />
          <stop offset="56%" stopColor="#E6A91A" />
          <stop offset="86%" stopColor="#9A5B06" />
          <stop offset="100%" stopColor="#5C3103" />
        </radialGradient>
        <linearGradient id="vb-coin-rim" x1="5" y1="4" x2="27" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBE6" />
          <stop offset="45%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#78350F" />
        </linearGradient>
        <linearGradient id="vb-coin-sheen" x1="6" y1="5" x2="24" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
          <stop offset="38%" stopColor="#FEF08A" stopOpacity="0.22" />
          <stop offset="68%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#FDE047" stopOpacity="0.34" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="13.5" fill="url(#vb-coin-mirror)" stroke="url(#vb-coin-rim)" strokeWidth="1.6" />
      <ellipse cx="13.2" cy="11.2" rx="7.6" ry="4.4" transform="rotate(-28 13.2 11.2)" fill="url(#vb-coin-sheen)" />
      <circle cx="16" cy="16" r="10.8" stroke="#FFFBEB" strokeOpacity="0.28" strokeWidth="0.9" />
    </svg>
  );
}

export function ChestIcon({
  tier,
  open,
  size = 76,
}: {
  tier: ChestTier;
  open: boolean;
  size?: number;
}) {
  const bodyColor =
    tier === 'royal' ? '#6D28D9' : tier === 'epic' ? '#0E7490' : '#78350F';
  const trimColor =
    tier === 'royal' ? '#FDE047' : tier === 'epic' ? '#67E8F9' : '#D4AF37';
  const glowColor =
    tier === 'royal'
      ? 'rgba(253, 224, 71, 0.55)'
      : tier === 'epic'
      ? 'rgba(56, 189, 248, 0.5)'
      : 'rgba(212, 175, 55, 0.45)';

  return (
    <svg width={size} height={size} viewBox="0 0 88 88" fill="none" aria-hidden="true">
      {open && (
        <ellipse cx="44" cy="40" rx="34" ry="20" fill={glowColor} />
      )}
      {/* Chest Base */}
      <rect x="14" y="42" width="60" height="32" rx="6" fill={bodyColor} stroke={trimColor} strokeWidth="3" />
      <rect x="18" y="54" width="52" height="5" fill={trimColor} opacity="0.45" />
      {/* Chest Lid */}
      {open ? (
        <path
          d="M14 42L20 18H68L74 42H14Z"
          fill={bodyColor}
          stroke={trimColor}
          strokeWidth="3"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M14 42V32C14 25.4 19.4 20 26 20H62C68.6 20 74 25.4 74 32V42H14Z"
          fill={bodyColor}
          stroke={trimColor}
          strokeWidth="3"
        />
      )}
      {/* Gold Clasp */}
      <rect x="38" y="37" width="12" height="14" rx="3" fill={trimColor} stroke="#0D0E12" strokeWidth="2" />
      {open && (
        <>
          <circle cx="34" cy="36" r="4" fill="#FEF08A" />
          <circle cx="44" cy="31" r="5" fill="#FACC15" />
          <circle cx="55" cy="36" r="4" fill="#FEF08A" />
        </>
      )}
    </svg>
  );
}
