import { useId } from 'react';

export function LiquidGlassFolderIcon({ className = 'h-9 w-9' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const shellId = `lgOuterShell-${uid}`;
  const backId = `lgFolderBack-${uid}`;
  const frontId = `lgFolderFront-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={shellId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="50%" stopColor="#F5F5F7" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#E6E6E8" stopOpacity="0.98" />
        </linearGradient>
        <linearGradient id={backId} x1="16" y1="18" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0071E3" />
          <stop offset="55%" stopColor="#0066CC" />
          <stop offset="100%" stopColor="#004C99" />
        </linearGradient>
        <linearGradient id={frontId} x1="14" y1="26" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="48%" stopColor="#E8F1FC" stopOpacity="0.94" />
          <stop offset="100%" stopColor="#0066CC" stopOpacity="0.92" />
        </linearGradient>
      </defs>

      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="16"
        fill={`url(#${shellId})`}
        stroke="#D6D6D6"
        strokeOpacity="0.9"
        strokeWidth="1.5"
      />
      <rect
        x="5.5"
        y="5.5"
        width="53"
        height="53"
        rx="14.5"
        stroke="#FFFFFF"
        strokeOpacity="0.7"
        strokeWidth="1"
      />

      {/* Back folder tab */}
      <path
        d="M15 22C15 19.8 16.8 18 19 18H26.4C27.7 18 28.9 18.6 29.7 19.6L31.4 21.8H45C47.2 21.8 49 23.6 49 25.8V42.5C49 44.7 47.2 46.5 45 46.5H19C16.8 46.5 15 44.7 15 42.5V22Z"
        fill={`url(#${backId})`}
      />

      {/* Middle crisp paper sheet */}
      <rect
        x="17"
        y="24"
        width="30"
        height="16"
        rx="4"
        fill="#FFFFFF"
        fillOpacity="0.96"
        stroke="#D6D6D6"
        strokeWidth="0.9"
      />

      {/* Front frosted folder pocket */}
      <rect
        x="14"
        y="27"
        width="36"
        height="21"
        rx="5.5"
        fill={`url(#${frontId})`}
        stroke="#FFFFFF"
        strokeOpacity="0.85"
        strokeWidth="1.2"
      />
      <path
        d="M16 32.5C24 29.5 34 36.5 48 33.5"
        stroke="#FFFFFF"
        strokeOpacity="0.55"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
