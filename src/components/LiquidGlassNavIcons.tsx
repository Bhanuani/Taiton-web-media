import { useId } from 'react';
import contactUsIconImg from '../assets/contact-us-icon.png';
import taitonLogoImg from '../assets/taiton-logo.png';

interface LiquidGlassIconProps {
  active: boolean;
}

/**
 * 3D Crystal Liquid Glass icons dedicated ONLY to the mobile Bottom Navigation bar
 * (blue & white translucent crystal fill, dimensional rim highlight, and glossy specular facet).
 */
export function HomeLiquidGlassIcon({ active }: LiquidGlassIconProps) {
  const uid = useId().replace(/:/g, '');
  const bodyId = `nav-home-body-${uid}`;
  const roofId = `nav-home-roof-${uid}`;
  const shineId = `nav-home-shine-${uid}`;

  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-[20px] w-[20px] transition-all duration-200 ${
        active
          ? 'drop-shadow-[0_2px_7px_rgba(57,189,245,0.58)]'
          : 'opacity-85 drop-shadow-[0_1px_3px_rgba(6,16,42,0.35)]'
      }`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bodyId} x1="4" y1="7" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#FFFFFF' : '#E6F6FF'} stopOpacity={active ? 0.92 : 0.45} />
          <stop offset="48%" stopColor={active ? '#6AD4FF' : '#9FD8F7'} stopOpacity={active ? 0.85 : 0.34} />
          <stop offset="100%" stopColor={active ? '#1E6AE6' : '#3C7EC7'} stopOpacity={active ? 0.9 : 0.45} />
        </linearGradient>
        <linearGradient id={roofId} x1="3" y1="3" x2="21" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={active ? 0.98 : 0.72} />
          <stop offset="100%" stopColor={active ? '#39BDF5' : '#87CEEB'} stopOpacity={active ? 0.92 : 0.52} />
        </linearGradient>
        <linearGradient id={shineId} x1="6" y1="6" x2="14" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={active ? 0.88 : 0.55} />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Frosted glass house body */}
      <path
        d="M5 10.5L12 5L19 10.5V19C19 20.1 18.1 21 17 21H7C5.9 21 5 20.1 5 19V10.5Z"
        fill={`url(#${bodyId})`}
        stroke={active ? '#C9F0FF' : '#BFE4FA'}
        strokeOpacity={active ? 0.95 : 0.72}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Specular diagonal crystal reflection inside left facet */}
      <path
        d="M6.2 11.1L12 6.6L14.2 8.4L8.6 18.5H7.2C6.65 18.5 6.2 18.05 6.2 17.5V11.1Z"
        fill={`url(#${shineId})`}
      />
      {/* Translucent glass roof bevel */}
      <path
        d="M3.2 10.6L11.25 4.05C11.69 3.69 12.31 3.69 12.75 4.05L20.8 10.6"
        stroke={`url(#${roofId})`}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Frosted crystal doorway */}
      <rect
        x="9.75"
        y="13.5"
        width="4.5"
        height="7.5"
        rx="1.6"
        fill={active ? '#0E2E73' : '#14367D'}
        fillOpacity={active ? 0.52 : 0.42}
        stroke="#FFFFFF"
        strokeOpacity={active ? 0.75 : 0.45}
        strokeWidth="0.9"
      />
    </svg>
  );
}

/**
 * Renders ONLY the exact authentic TAITON triangle logo artwork without any
 * white square/rounded backdrop pill, sized consistently with the other 4 nav icons.
 */
export function TaitonLiquidGlassLogo() {
  return (
    <span className="relative block aspect-[260/282] h-[20px] shrink-0 overflow-hidden drop-shadow-[0_1px_4px_rgba(6,16,42,0.38)]">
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
  const uid = useId().replace(/:/g, '');
  const bagId = `nav-shop-bag-${uid}`;
  const shineId = `nav-shop-shine-${uid}`;

  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-[20px] w-[20px] transition-all duration-200 ${
        active
          ? 'drop-shadow-[0_2px_7px_rgba(57,189,245,0.58)]'
          : 'opacity-85 drop-shadow-[0_1px_3px_rgba(6,16,42,0.35)]'
      }`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bagId} x1="4" y1="6" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#FFFFFF' : '#E6F6FF'} stopOpacity={active ? 0.94 : 0.45} />
          <stop offset="45%" stopColor={active ? '#64D2FF' : '#9FD8F7'} stopOpacity={active ? 0.88 : 0.34} />
          <stop offset="100%" stopColor={active ? '#1962DE' : '#3C7EC7'} stopOpacity={active ? 0.92 : 0.45} />
        </linearGradient>
        <linearGradient id={shineId} x1="6" y1="8" x2="14" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={active ? 0.85 : 0.52} />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Glass bag handle loop */}
      <path
        d="M8.5 8V6.3C8.5 4.48 9.98 3 11.8 3H12.2C14.02 3 15.5 4.48 15.5 6.3V8"
        stroke={active ? '#FFFFFF' : '#C8E9FF'}
        strokeOpacity={active ? 0.95 : 0.72}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* 3D crystal bag body */}
      <path
        d="M5.2 8.2C5.28 7.52 5.86 7 6.55 7H17.45C18.14 7 18.72 7.52 18.8 8.2L19.75 17.7C19.91 19.32 18.64 20.72 17.01 20.72H6.99C5.36 20.72 4.09 19.32 4.25 17.7L5.2 8.2Z"
        fill={`url(#${bagId})`}
        stroke={active ? '#D3F3FF' : '#BFE4FA'}
        strokeOpacity={active ? 0.95 : 0.72}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Left specular crystal bevel */}
      <path
        d="M6.4 8.3H12.2L9.4 19.4H6.9C6.0 19.4 5.35 18.62 5.44 17.73L6.4 8.3Z"
        fill={`url(#${shineId})`}
      />
      {/* Inner horizontal rim refraction */}
      <path
        d="M9.2 11.2C9.7 12.6 10.75 13.4 12 13.4C13.25 13.4 14.3 12.6 14.8 11.2"
        stroke="#FFFFFF"
        strokeOpacity={active ? 0.92 : 0.65}
        strokeWidth="1.45"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ProfileLiquidGlassIcon({ active }: LiquidGlassIconProps) {
  const uid = useId().replace(/:/g, '');
  const glassId = `nav-prof-glass-${uid}`;
  const headShineId = `nav-prof-head-${uid}`;

  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-[20px] w-[20px] transition-all duration-200 ${
        active
          ? 'drop-shadow-[0_2px_7px_rgba(57,189,245,0.58)]'
          : 'opacity-85 drop-shadow-[0_1px_3px_rgba(6,16,42,0.35)]'
      }`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={glassId} x1="5" y1="4" x2="19" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#FFFFFF' : '#E6F6FF'} stopOpacity={active ? 0.95 : 0.45} />
          <stop offset="50%" stopColor={active ? '#64D2FF' : '#9FD8F7'} stopOpacity={active ? 0.88 : 0.34} />
          <stop offset="100%" stopColor={active ? '#1A62DE' : '#3C7EC7'} stopOpacity={active ? 0.92 : 0.48} />
        </linearGradient>
        <linearGradient id={headShineId} x1="9" y1="4.5" x2="14" y2="10.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Dimensional crystal avatar head */}
      <circle
        cx="12"
        cy="7.8"
        r="3.9"
        fill={`url(#${glassId})`}
        stroke={active ? '#D3F3FF' : '#BFE4FA'}
        strokeOpacity={active ? 0.95 : 0.72}
        strokeWidth="1.25"
      />
      <ellipse cx="10.8" cy="6.6" rx="1.6" ry="1.05" fill={`url(#${headShineId})`} />

      {/* Crystal shoulders bust */}
      <path
        d="M4.8 19.6C5.25 15.8 8.2 13.7 12 13.7C15.8 13.7 18.75 15.8 19.2 19.6C19.3 20.38 18.68 21 17.9 21H6.1C5.32 21 4.7 20.38 4.8 19.6Z"
        fill={`url(#${glassId})`}
        stroke={active ? '#D3F3FF' : '#BFE4FA'}
        strokeOpacity={active ? 0.95 : 0.72}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M6.4 19.6C6.8 17.05 8.7 15.25 11.4 14.95L9.2 19.6H6.4Z"
        fill="#FFFFFF"
        fillOpacity={active ? 0.42 : 0.22}
      />
    </svg>
  );
}

export function ContactUsLiquidGlassIcon({ active }: LiquidGlassIconProps) {
  return (
    <span
      className={`relative flex h-[22px] w-[22px] shrink-0 items-center justify-center transition-all duration-200 ${
        active
          ? 'drop-shadow-[0_2px_7px_rgba(57,189,245,0.62)]'
          : 'opacity-95 drop-shadow-[0_1px_3px_rgba(6,16,42,0.35)]'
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
          ? 'drop-shadow-[0_2px_7px_rgba(57,189,245,0.58)]'
          : 'opacity-85 drop-shadow-[0_1px_3px_rgba(6,16,42,0.35)]'
      }`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={pillId} x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#FFFFFF' : '#E6F6FF'} stopOpacity={active ? 0.96 : 0.48} />
          <stop offset="52%" stopColor={active ? '#64D2FF' : '#9FD8F7'} stopOpacity={active ? 0.9 : 0.36} />
          <stop offset="100%" stopColor={active ? '#1A62DE' : '#3C7EC7'} stopOpacity={active ? 0.94 : 0.48} />
        </linearGradient>
      </defs>

      {/* Frosted glass rounded square badge backplate */}
      <rect
        x="3.6"
        y="3.6"
        width="16.8"
        height="16.8"
        rx="5"
        fill={`url(#${pillId})`}
        stroke={active ? '#D3F3FF' : '#BFE4FA'}
        strokeOpacity={active ? 0.95 : 0.72}
        strokeWidth="1.25"
      />
      {/* Top specular highlight bevel inside glass plate */}
      <path
        d="M5 7.8C5 5.9 6.2 4.8 8.2 4.8H16.2L9.5 14.5H5V7.8Z"
        fill="#FFFFFF"
        fillOpacity={active ? 0.36 : 0.18}
      />
      {/* Crisp down arrow + dock tray */}
      <path
        d="M12 7.4V14.2M12 14.2L9.1 11.4M12 14.2L14.9 11.4"
        stroke={active ? '#0E2E73' : '#FFFFFF'}
        strokeOpacity={active ? 0.92 : 0.92}
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.8 16.9H16.2"
        stroke={active ? '#0E2E73' : '#FFFFFF'}
        strokeOpacity={active ? 0.92 : 0.92}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
