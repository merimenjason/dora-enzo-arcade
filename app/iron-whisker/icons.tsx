'use client';

import type { CarKind } from '@/lib/iron-whisker-game';

const BASE = {
  width: 16,
  height: 16,
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
};

export function CarIcon({ kind, size = 16 }: { kind: CarKind; size?: number }) {
  const props = { ...BASE, width: size, height: size };
  switch (kind) {
    case 'locomotive':
      return (
        <svg {...props}>
          <path d="M3 13h13v-4h-4V6H8v3H3z" />
          <path d="M13 6V3.5l2-1H12l1 1" />
          <circle cx="6.5" cy="15.5" r="1.8" />
          <circle cx="13.5" cy="15.5" r="1.8" />
        </svg>
      );
    case 'mortar':
      return (
        <svg {...props}>
          <path d="M5 14l8-8 3 3-8 8H5v-3z" />
          <path d="M12.5 5.5l2 2" />
          <path d="M3 16h14" />
        </svg>
      );
    case 'kettle':
      return (
        <svg {...props}>
          <circle cx="10" cy="11.5" r="5.2" />
          <path d="M7.5 6.3a3 3 0 0 1 5 0" />
          <path d="M15 9.5l2.5-2" />
          <path d="M10 11.5l1.8-1.5" />
        </svg>
      );
    case 'caboose':
      return (
        <svg {...props}>
          <rect x="3" y="8" width="14" height="7" rx="1" />
          <rect x="6.5" y="4.5" width="7" height="3.5" />
          <circle cx="6.5" cy="16.5" r="1.4" />
          <circle cx="13.5" cy="16.5" r="1.4" />
        </svg>
      );
    case 'roaster':
      return (
        <svg {...props}>
          <path d="M4 16V10a6 6 0 0 1 12 0v6H4z" />
          <path d="M8 16v-4h4v4" />
          <path d="M10 2.5v2" />
        </svg>
      );
    case 'magnet':
      return (
        <svg {...props}>
          <path d="M5 5v6a5 5 0 0 0 10 0V5" />
          <path d="M3.5 5h3M13.5 5h3" />
        </svg>
      );
    case 'grinder':
      return (
        <svg {...props}>
          <circle cx="10" cy="10" r="4.5" />
          <circle cx="10" cy="10" r="1.6" />
          <path d="M10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M15.3 4.7l-1.6 1.6M6.3 13.7l-1.6 1.6" />
        </svg>
      );
    case 'tesla':
      return (
        <svg {...props}>
          <path d="M11.5 2.5L5.5 11h4.5l-1.5 6.5 6-8.5H10z" />
        </svg>
      );
    case 'dustbath':
      return (
        <svg {...props}>
          <path d="M3 10h14v2a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-2z" />
          <path d="M6.5 7.5a2 2 0 0 1 3.5-1 2.2 2.2 0 0 1 3.5 1" />
        </svg>
      );
    case 'springboard':
      return (
        <svg {...props}>
          <path d="M4 5h12" />
          <path d="M6 8l8 2-8 2 8 2-8 2" />
          <path d="M5 17.5h10" />
        </svg>
      );
  }
}

export function ScrapIcon({ size = 14 }: { size?: number }) {
  return (
    <svg {...BASE} width={size} height={size}>
      <polygon points="10,2.5 16.5,6.2 16.5,13.8 10,17.5 3.5,13.8 3.5,6.2" />
      <circle cx="10" cy="10" r="2.6" />
    </svg>
  );
}

export function FlameIcon({ size = 14 }: { size?: number }) {
  return (
    <svg {...BASE} width={size} height={size}>
      <path d="M10 2.5c2.5 3.2 5 5.6 5 9a5 5 0 0 1-10 0c0-2 1-3.8 2.2-5 .3 1.4 1.1 2 1.8 2 .4-2 0-4 1-6z" />
    </svg>
  );
}

export function WrenchIcon({ size = 14 }: { size?: number }) {
  return (
    <svg {...BASE} width={size} height={size}>
      <path d="M14.5 3.5a3.5 3.5 0 0 0-4.4 4.4L4.2 13.8a1.5 1.5 0 1 0 2.1 2.1l5.9-5.9a3.5 3.5 0 0 0 4.4-4.4l-2 2-2.1-2.1 2-2z" />
    </svg>
  );
}

export function SoundIcon({
  muted,
  size = 15,
}: {
  muted: boolean;
  size?: number;
}) {
  return (
    <svg {...BASE} width={size} height={size}>
      <path d="M3.5 8v4h3.2l4.3 3.5V4.5L6.7 8H3.5z" />
      {muted ? (
        <path d="M13.5 7.5l4 5M17.5 7.5l-4 5" />
      ) : (
        <>
          <path d="M13.8 7.4a3.5 3.5 0 0 1 0 5.2" />
          <path d="M16 5.2a6.4 6.4 0 0 1 0 9.6" />
        </>
      )}
    </svg>
  );
}

export function CrestIcon({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="18" cy="18" r="15.5" />
      <circle cx="18" cy="18" r="12" strokeDasharray="2.5 2.5" />
      <path d="M9 21h17v-6h-5v-4h-5v4H9z" />
      <path d="M21 11V8l2.5-1.2h-4l1.5 1.2" />
      <circle cx="13.5" cy="23.5" r="2.2" />
      <circle cx="22.5" cy="23.5" r="2.2" />
      <path d="M7 26.5h22" />
    </svg>
  );
}

/** Analog brass-bezel steam pressure dial with live sweeping crimson needle */
export function SteamDial({
  steamPct,
  speed,
}: {
  steamPct: number;
  speed: number;
}) {
  const clamped = Math.max(0, Math.min(100, steamPct));
  const angle = -115 + (clamped / 100) * 230;
  const hot = clamped > 86;

  return (
    <div className="iw-dial" title={`Steam Pressure ${Math.round(clamped)}%`}>
      <svg
        width="54"
        height="54"
        viewBox="0 0 60 60"
        aria-hidden="true"
        className="iw-dial-svg"
      >
        {/* Brass bezel + cream enamel dial face */}
        <circle
          cx="30"
          cy="30"
          r="27"
          fill="#c48d36"
          stroke="#18100a"
          strokeWidth="2.5"
        />
        <circle
          cx="30"
          cy="30"
          r="22.5"
          fill="#f4e9cf"
          stroke="#3b2616"
          strokeWidth="1.5"
        />
        {/* Danger redline arc on right */}
        <path
          d="M 43 16 A 18 18 0 0 1 46 39"
          fill="none"
          stroke="#b83424"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Dial tick marks */}
        {[-115, -70, -25, 20, 65, 115].map((deg) => {
          const rad = ((deg - 90) * Math.PI) / 180;
          return (
            <line
              key={deg}
              x1={30 + Math.cos(rad) * 16}
              y1={30 + Math.sin(rad) * 16}
              x2={30 + Math.cos(rad) * 20}
              y2={30 + Math.sin(rad) * 20}
              stroke="#2d1d12"
              strokeWidth="1.6"
            />
          );
        })}
        {/* Sweeping crimson indicator needle */}
        <g transform={`rotate(${angle} 30 30)`}>
          <line
            x1="30"
            y1="33"
            x2="30"
            y2="12"
            stroke={hot ? '#c92a1d' : '#8f241c'}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>
        <circle
          cx="30"
          cy="30"
          r="3.8"
          fill="#c48d36"
          stroke="#18100a"
          strokeWidth="1.5"
        />
        <text
          x="30"
          y="46"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="700"
          fontFamily="'Courier New', monospace"
          fill="#2b1b10"
        >
          {Math.round(speed)}
        </text>
      </svg>
    </div>
  );
}
