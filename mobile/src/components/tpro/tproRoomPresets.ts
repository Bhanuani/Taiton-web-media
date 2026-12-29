import type { TProRoomPreset } from './tproTypes';

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const TPRO_ROOM_PRESETS: TProRoomPreset[] = [
  {
    id: 'preset-bath',
    roomType: 'bathroom',
    title: 'Modern Wet-Zone Bath',
    subtitle: 'Frameless shower niche & vanity wall',
    tag: 'Shower',
    accentHex: '#0071E3',
    imageUrl: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#e8edf2"/>
          <stop offset="68%" stop-color="#d5dde5"/>
          <stop offset="100%" stop-color="#b9c3ce"/>
        </linearGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#d8f0ff" stop-opacity="0.55"/>
          <stop offset="50%" stop-color="#ffffff" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#8ec5e8" stop-opacity="0.4"/>
        </linearGradient>
        <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c4cbd3"/>
          <stop offset="100%" stop-color="#9ca5af"/>
        </linearGradient>
      </defs>
      <rect width="800" height="520" fill="url(#bg)"/>
      <polygon points="0,375 800,375 800,520 0,520" fill="url(#floor)"/>
      <g stroke="#ffffff" stroke-opacity="0.45" stroke-width="1">
        <line x1="0" y1="90" x2="800" y2="90"/><line x1="0" y1="180" x2="800" y2="180"/>
        <line x1="0" y1="270" x2="800" y2="270"/><line x1="160" y1="0" x2="160" y2="375"/>
        <line x1="320" y1="0" x2="320" y2="375"/><line x1="480" y1="0" x2="480" y2="375"/>
        <line x1="640" y1="0" x2="640" y2="375"/>
      </g>
      <rect x="65" y="55" width="330" height="320" fill="#cdd8e3" stroke="#9eaab7" stroke-width="2"/>
      <rect x="85" y="75" width="290" height="295" fill="url(#glass)" stroke="#6898be" stroke-width="2"/>
      <rect x="195" y="108" width="24" height="8" rx="4" fill="#5e6873"/>
      <line x1="207" y1="116" x2="207" y2="155" stroke="#47515c" stroke-width="6"/>
      <circle cx="207" cy="158" r="14" fill="#9fb0c2" stroke="#47515c" stroke-width="2"/>
      <rect x="460" y="218" width="270" height="100" rx="8" fill="#8b6f56"/>
      <rect x="454" y="210" width="282" height="14" rx="4" fill="#f3f5f8"/>
      <rect x="520" y="190" width="110" height="22" rx="6" fill="#ffffff" stroke="#c7d0d9" stroke-width="2"/>
      <rect x="495" y="65" width="200" height="122" rx="14" fill="#eef6fc" stroke="#b8c7d4" stroke-width="4"/>
      <rect x="110" y="395" width="180" height="12" rx="6" fill="#6d7b89" opacity="0.5"/>
    </svg>`),
  },
  {
    id: 'preset-office',
    roomType: 'office',
    title: 'Executive Office Cabin',
    subtitle: 'Full-height glass bay & acoustic door',
    tag: 'Office',
    accentHex: '#1D1D1F',
    imageUrl: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520">
      <defs>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f2f3f5"/>
          <stop offset="100%" stop-color="#dcdfe4"/>
        </linearGradient>
        <linearGradient id="fl" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#a89e92"/>
          <stop offset="100%" stop-color="#7c7368"/>
        </linearGradient>
      </defs>
      <rect width="800" height="520" fill="url(#wall)"/>
      <rect x="0" y="370" width="800" height="150" fill="url(#fl)"/>
      <rect x="60" y="45" width="680" height="325" fill="#dfe9f2" stroke="#2f333a" stroke-width="8"/>
      <line x1="255" y1="45" x2="255" y2="370" stroke="#2f333a" stroke-width="6"/>
      <line x1="485" y1="45" x2="485" y2="370" stroke="#2f333a" stroke-width="6"/>
      <rect x="290" y="88" width="160" height="282" fill="#cfe2f1" opacity="0.65" stroke="#1f2328" stroke-width="3"/>
      <rect x="424" y="196" width="8" height="72" rx="4" fill="#1f2328"/>
      <rect x="95" y="255" width="140" height="14" rx="3" fill="#6b513d"/>
      <rect x="115" y="269" width="10" height="101" fill="#3a3d42"/>
      <rect x="210" y="269" width="10" height="101" fill="#3a3d42"/>
      <rect x="550" y="232" width="155" height="90" rx="4" fill="#2c3540"/>
      <rect x="130" y="20" width="540" height="10" rx="5" fill="#fff7e2"/>
      <polygon points="100,370 700,370 780,520 20,520" fill="#ffffff" opacity="0.09"/>
    </svg>`),
  },
  {
    id: 'preset-lobby',
    roomType: 'living-lobby',
    title: 'Grand Glass Entrance',
    subtitle: 'Double sensor / pivot lobby doorway',
    tag: 'Entrance',
    accentHex: '#0066CC',
    imageUrl: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c6ddf5"/>
          <stop offset="100%" stop-color="#eef5fc"/>
        </linearGradient>
        <linearGradient id="marble" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ece8e1"/>
          <stop offset="100%" stop-color="#c9c2b8"/>
        </linearGradient>
      </defs>
      <rect width="800" height="520" fill="#e6e4df"/>
      <rect x="0" y="382" width="800" height="138" fill="url(#marble)"/>
      <rect x="150" y="54" width="500" height="328" fill="url(#sky)" stroke="#23262b" stroke-width="10"/>
      <line x1="150" y1="128" x2="650" y2="128" stroke="#23262b" stroke-width="6"/>
      <line x1="400" y1="128" x2="400" y2="382" stroke="#23262b" stroke-width="4"/>
      <rect x="366" y="198" width="9" height="118" rx="4" fill="#c9a252"/>
      <rect x="425" y="198" width="9" height="118" rx="4" fill="#c9a252"/>
      <rect x="342" y="68" width="116" height="18" rx="6" fill="#1d1d1f"/>
      <circle cx="400" cy="77" r="4" fill="#2ea8ff"/>
      <rect x="52" y="130" width="56" height="252" fill="#d4ccc2"/>
      <rect x="692" y="130" width="56" height="252" fill="#d4ccc2"/>
      <rect x="275" y="420" width="250" height="10" rx="5" fill="#9ea3a8" opacity="0.5"/>
    </svg>`),
  },
  {
    id: 'preset-puja',
    roomType: 'puja-feature',
    title: '5D Puja & Feature Wall',
    subtitle: 'Backlit embossed glass & sliding doors',
    tag: '5D Glass',
    accentHex: '#C49945',
    imageUrl: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520">
      <defs>
        <radialGradient id="glow" cx="50%" cy="42%" r="48%">
          <stop offset="0%" stop-color="#ffeab8"/>
          <stop offset="55%" stop-color="#d7b272"/>
          <stop offset="100%" stop-color="#6e5331"/>
        </radialGradient>
        <linearGradient id="flw" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#dfd5c7"/>
          <stop offset="100%" stop-color="#b9aa97"/>
        </linearGradient>
      </defs>
      <rect width="800" height="520" fill="#efe9df"/>
      <rect x="0" y="388" width="800" height="132" fill="url(#flw)"/>
      <rect x="210" y="50" width="380" height="338" rx="18" fill="url(#glow)" stroke="#8c6838" stroke-width="10"/>
      <path d="M400 96 C445 162, 470 218, 400 315 C330 218, 355 162, 400 96 Z" fill="#fff6dc" opacity="0.72"/>
      <circle cx="400" cy="204" r="56" fill="none" stroke="#fff3cf" stroke-width="3" opacity="0.75"/>
      <rect x="255" y="318" width="290" height="70" rx="4" fill="#7d5836"/>
      <rect x="115" y="60" width="90" height="328" fill="#efe2cc" stroke="#9e7b49" stroke-width="4" opacity="0.65"/>
      <rect x="595" y="60" width="90" height="328" fill="#efe2cc" stroke="#9e7b49" stroke-width="4" opacity="0.65"/>
      <rect x="330" y="210" width="14" height="5" rx="2" fill="#ffe7a8"/>
      <rect x="456" y="210" width="14" height="5" rx="2" fill="#ffe7a8"/>
    </svg>`),
  },
];
