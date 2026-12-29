function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export interface TProSampleRoomAsset {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
}

export const TPRO_SAMPLE_ROOMS: TProSampleRoomAsset[] = [
  {
    id: 'sample-entrance-opening',
    title: 'Sample Living Entrance Opening',
    subtitle: 'Neutral interior wall opening for placement testing',
    imageUrl: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">
      <defs>
        <linearGradient id="wallBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f2f3f5"/>
          <stop offset="100%" stop-color="#dfe3e8"/>
        </linearGradient>
        <linearGradient id="floorBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c9c3ba"/>
          <stop offset="100%" stop-color="#a59d93"/>
        </linearGradient>
      </defs>
      <rect width="800" height="390" fill="url(#wallBg)"/>
      <polygon points="0,390 800,390 800,520 0,520" fill="url(#floorBg)"/>
      <line x1="0" y1="390" x2="800" y2="390" stroke="#999289" stroke-width="3"/>
      <rect x="0" y="0" width="800" height="36" fill="#e5e8ec"/>
      <rect x="275" y="105" width="250" height="285" fill="#c7ced6" stroke="#b0b8c2" stroke-width="3"/>
      <rect x="285" y="115" width="230" height="275" fill="#aeb7c2"/>
      <rect x="75" y="145" width="120" height="150" rx="4" fill="#d9e7f3" stroke="#9aa8b8" stroke-width="4"/>
      <rect x="595" y="255" width="145" height="90" rx="6" fill="#7c634d"/>
      <rect x="615" y="345" width="12" height="45" fill="#3a332d"/>
      <rect x="708" y="345" width="12" height="45" fill="#3a332d"/>
    </svg>`),
  },
  {
    id: 'sample-office-corridor',
    title: 'Sample Office Passage',
    subtitle: 'Commercial corridor span for door fitting tests',
    imageUrl: svgDataUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">
      <defs>
        <linearGradient id="offWall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f7f8fa"/>
          <stop offset="100%" stop-color="#e3e7ec"/>
        </linearGradient>
        <linearGradient id="offFloor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#bcc3cc"/>
          <stop offset="100%" stop-color="#969fa9"/>
        </linearGradient>
      </defs>
      <rect width="800" height="385" fill="url(#offWall)"/>
      <rect x="0" y="385" width="800" height="135" fill="url(#offFloor)"/>
      <rect x="190" y="88" width="420" height="297" fill="#d6dee6" stroke="#b6c0cb" stroke-width="4"/>
      <rect x="210" y="100" width="380" height="285" fill="#c2ccd6"/>
      <rect x="60" y="220" width="95" height="165" fill="#8b745d"/>
      <rect x="645" y="140" width="105" height="145" fill="#d8e9f5" stroke="#99a8b8" stroke-width="4"/>
      <rect x="140" y="16" width="520" height="12" rx="6" fill="#fffdf5"/>
    </svg>`),
  },
];
