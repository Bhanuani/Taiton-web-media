import { useId } from 'react';
import contactUsIconImg from '../assets/contact-us-icon.png';
import taitonHome3dImg from '../assets/taiton-home-3d.png';
import taitonProfile3dImg from '../assets/taiton-profile-3d.png';
import taitonShop3dImg from '../assets/taiton-shop-3d.png';
import taitonLogoImg from '../assets/taiton-logo.png';

interface LiquidGlassIconProps {
  active: boolean;
}

/**
 * Navigation icons dedicated to the mobile Bottom Navigation bar,
 * using exact uploaded 3D Home, Shop, Profile, Contact Us imagery and authentic TAITON mark.
 */
export function HomeLiquidGlassIcon({ active }: LiquidGlassIconProps) {
  return (
    <span
      className={`relative flex h-[23px] w-[26px] shrink-0 items-center justify-center transition-all duration-200 ${
        active
          ? 'drop-shadow-[0_2px_6px_rgba(0,102,204,0.28)]'
          : 'opacity-85 drop-shadow-[0_1px_2px_rgba(29,29,31,0.16)]'
      }`}
    >
      <img
        src={taitonHome3dImg}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="h-full w-full select-none object-contain"
      />
    </span>
  );
}

/**
 * Renders ONLY the exact authentic TAITON triangle logo artwork without any
 * white square/rounded backdrop pill, sized consistently with the other 4 nav icons.
 */
export function TaitonLiquidGlassLogo() {
  return (
    <span className="relative block aspect-[260/282] h-[20px] shrink-0 overflow-hidden [filter:drop-shadow(0_1px_2px_rgba(29,29,31,0.18))]">
      <img
        src={taitonLogoImg}
        alt=""
        aria-hidden="true"
        className="h-full w-auto max-w-none select-none object-left object-contain"
      />
    </span>
  );
}

export function ShopLiquidGlassIcon({ active }: LiquidGlassIconProps) {
  return (
    <span
      className={`relative flex h-[22px] w-[28px] shrink-0 items-center justify-center transition-all duration-200 ${
        active
          ? 'drop-shadow-[0_2px_6px_rgba(0,102,204,0.28)]'
          : 'opacity-85 drop-shadow-[0_1px_2px_rgba(29,29,31,0.16)]'
      }`}
    >
      <img
        src={taitonShop3dImg}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="h-full w-full select-none object-contain"
      />
    </span>
  );
}

export function ProfileLiquidGlassIcon({ active }: LiquidGlassIconProps) {
  return (
    <span
      className={`relative flex h-[22px] w-[22px] shrink-0 items-center justify-center transition-all duration-200 ${
        active
          ? 'drop-shadow-[0_2px_6px_rgba(0,102,204,0.28)]'
          : 'opacity-85 drop-shadow-[0_1px_2px_rgba(29,29,31,0.16)]'
      }`}
    >
      <img
        src={taitonProfile3dImg}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="h-full w-full select-none object-contain"
      />
    </span>
  );
}

export function ContactUsLiquidGlassIcon({ active }: LiquidGlassIconProps) {
  return (
    <span
      className={`relative flex h-[22px] w-[22px] shrink-0 items-center justify-center transition-all duration-200 ${
        active
          ? 'drop-shadow-[0_2px_6px_rgba(0,102,204,0.28)]'
          : 'opacity-90 drop-shadow-[0_1px_2px_rgba(29,29,31,0.16)]'
      }`}
    >
      <img
        src={contactUsIconImg}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="h-full w-full select-none object-contain"
      />
    </span>
  );
}

export function DownloadsLiquidGlassIcon({ active }: LiquidGlassIconProps) {
  const uid = useId().replace(/:/g, '');
  const pillId = `nav-dl-pill-${uid}`;

  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-[20px] w-[20px] transition-all duration-200 ${
        active
          ? 'drop-shadow-[0_2px_6px_rgba(0,102,204,0.28)]'
          : 'opacity-85 drop-shadow-[0_1px_2px_rgba(29,29,31,0.16)]'
      }`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={pillId} x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#0071E3' : '#FFFFFF'} stopOpacity={active ? 0.98 : 0.92} />
          <stop offset="52%" stopColor={active ? '#0066CC' : '#F5F5F7'} stopOpacity={active ? 0.96 : 0.92} />
          <stop offset="100%" stopColor={active ? '#004C99' : '#E6E6E8'} stopOpacity={active ? 0.98 : 0.95} />
        </linearGradient>
      </defs>

      {/* Frosted square badge backplate */}
      <rect
        x="3.6"
        y="3.6"
        width="16.8"
        height="16.8"
        rx="5"
        fill={`url(#${pillId})`}
        stroke={active ? '#0066CC' : '#D6D6D6'}
        strokeOpacity={0.95}
        strokeWidth="1.25"
      />
      {/* Top specular highlight bevel inside glass plate */}
      <path
        d="M5 7.8C5 5.9 6.2 4.8 8.2 4.8H16.2L9.5 14.5H5V7.8Z"
        fill="#FFFFFF"
        fillOpacity={active ? 0.24 : 0.45}
      />
      {/* Crisp down arrow + dock tray */}
      <path
        d="M12 7.4V14.2M12 14.2L9.1 11.4M12 14.2L14.9 11.4"
        stroke={active ? '#FFFFFF' : '#1D1D1F'}
        strokeOpacity={0.96}
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.8 16.9H16.2"
        stroke={active ? '#FFFFFF' : '#1D1D1F'}
        strokeOpacity={0.96}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
