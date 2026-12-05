export interface MilestonePlaceholderAsset {
  sceneCode: string;
  year: number;
  title: string;
  subtitle: string;
  /**
   * Assign a future product image URL or imported asset path (for example:
   * `/images/milestones/2019-rfid.jpg` or an ES module asset import).
   * When `null`, renders the structured TAITON 3D milestone placeholder plate.
   * Replacing one entry updates only that scene without affecting the other 12 scenes.
   */
  imageUrl: string | null;
}

export const AUTOMATIC_DOOR_ASSET_SLOT: MilestonePlaceholderAsset = {
  sceneCode: '06-auto-door',
  year: 2021,
  title: 'Automatic Door System',
  subtitle: 'READY FOR AUTOMATIC DOOR REFERENCE IMAGE',
  imageUrl: null,
};

export const MILESTONE_PLACEHOLDER_ASSETS: Record<
  '03' | '07' | '09' | '10' | '11' | '13',
  MilestonePlaceholderAsset
> = {
  '03': {
    sceneCode: '03',
    year: 2019,
    title: 'RFID, Digital Locks & Lockers',
    subtitle: 'SMART ACCESS & DIGITAL LOCKING SYSTEMS',
    imageUrl: null,
  },
  '07': {
    sceneCode: '07',
    year: 2022,
    title: 'Railing',
    subtitle: 'ARCHITECTURAL GLASS & METAL BALUSTRADES',
    imageUrl: null,
  },
  '09': {
    sceneCode: '09',
    year: 2024,
    title: 'Times Glass Glass Industries',
    subtitle: 'ARCHITECTURAL TEMPERED & PROCESSED GLASS',
    imageUrl: null,
  },
  '10': {
    sceneCode: '10',
    year: 2024,
    title: '5D Emboss Glass',
    subtitle: 'SCULPTED RELIEF TEXTURED GLAZING',
    imageUrl: null,
  },
  '11': {
    sceneCode: '11',
    year: 2025,
    title: 'Kitchen Profiles',
    subtitle: 'PRECISION ANODIZED CABINETRY PROFILES',
    imageUrl: null,
  },
  '13': {
    sceneCode: '13',
    year: 2027,
    title: 'Trillions Windows',
    subtitle: 'ARCHITECTURAL ALUMINIUM FENESTRATION SYSTEMS',
    imageUrl: null,
  },
};
