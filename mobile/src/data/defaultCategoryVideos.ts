import type { HomepageCategory } from './homepageCatalog';

export interface VideoGalleryOriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface VideoGallerySession {
  category: HomepageCategory;
  categoryTitle: string;
  categoryLabel: string;
  coverImage: string;
  originRect: VideoGalleryOriginRect;
  savedScrollY: number;
  nonce: number;
}

export interface CategoryVideoItem {
  id: string;
  category: Exclude<HomepageCategory, 'all'>;
  title: string;
  filename: string;
  description: string;
  videoSrc: string;
  previewTime: number;
  thumbnailUrl?: string;
}

const UPLOADED_VIDEO_FILE = 'hero-banner.mp4';
const UPLOADED_VIDEO_PATH = `${import.meta.env.BASE_URL}videos/${UPLOADED_VIDEO_FILE}`;
const posterPath = (id: string) => `${import.meta.env.BASE_URL}posters/${id}.webp`;

export const UPLOADED_CATEGORY_VIDEOS: CategoryVideoItem[] = [
  {
    id: 'vid-se-01',
    category: 'shower-enclosures',
    title: 'Frameless Pivot Shower Enclosure',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Frameless 10 mm low-iron architectural glass enclosure with brushed gold 316L pivot hardware and marble backdrop.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 0.4,
    thumbnailUrl: posterPath('vid-se-01'),
  },
  {
    id: 'vid-se-02',
    category: 'shower-enclosures',
    title: 'Brushed Brass Hinge Articulation',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Precision-machined stainless steel pivot hinges carrying dual glass panels with silent self-centering hydraulic action.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 2.2,
    thumbnailUrl: posterPath('vid-se-02'),
  },
  {
    id: 'vid-dp-01',
    category: 'doors-pivots',
    title: 'Tubular Pull Bar & Pivot Door Leaf',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Full-height tempered architectural door leaf paired with milled vertical pull handle and concealed top pivot track.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 3.6,
    thumbnailUrl: posterPath('vid-dp-01'),
  },
  {
    id: 'vid-dp-02',
    category: 'doors-pivots',
    title: 'Synchronized Threshold Motion',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Smooth damped pivot swing and flush threshold seal engineered for residential sanctuaries and hospitality suites.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 5.0,
    thumbnailUrl: posterPath('vid-dp-02'),
  },
  {
    id: 'vid-pg-01',
    category: 'profiles-glass',
    title: 'Anodized Frame & Perimeter Channel',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Slimline brushed metallic perimeter extrusions uniting concealed wall fixings with edge-polished tempered glazing.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 1.5,
    thumbnailUrl: posterPath('vid-pg-01'),
  },
  {
    id: 'vid-pg-02',
    category: 'profiles-glass',
    title: 'Low-Iron Glass Optical Clarity',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Crystal-clear tempered architectural glazing engineered to preserve interior stone veining and warm timber slats.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 4.4,
    thumbnailUrl: posterPath('vid-pg-02'),
  },
  {
    id: 'vid-pt-01',
    category: 'partitions',
    title: 'Acoustic Glass Enclosure Division',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Modular glass partition geometry separating serene interior zones without breaking spatial light continuity.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 2.8,
    thumbnailUrl: posterPath('vid-pt-01'),
  },
  {
    id: 'vid-pt-02',
    category: 'partitions',
    title: 'Timber Baffle & Stone Interior Suite',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Minimalist corner glazing junction framed between vertical wood battens and dark honed architectural stone walls.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 6.1,
    thumbnailUrl: posterPath('vid-pt-02'),
  },
  {
    id: 'vid-se-03',
    category: 'shower-enclosures',
    title: 'Overhead Rain Head & Splash Study',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Dynamic water containment along flush-mounted floor perimeter seals and beveled frameless corner glass joints.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 6.8,
    thumbnailUrl: posterPath('vid-se-03'),
  },
  {
    id: 'vid-se-04',
    category: 'shower-enclosures',
    title: 'Evening Marble Spa Reflection',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Warm ambient hospitality lighting reflected across low-iron tempered glass and brushed metallic 316L fittings.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 7.9,
    thumbnailUrl: posterPath('vid-se-04'),
  },
  {
    id: 'vid-dp-03',
    category: 'doors-pivots',
    title: 'Concealed Hardware Clearance Check',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Calibrated ±0.05 mm hinge reveal maintaining uniform shadow gaps across tall architectural glass openings.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 7.2,
    thumbnailUrl: posterPath('vid-dp-03'),
  },
  {
    id: 'vid-pg-03',
    category: 'profiles-glass',
    title: 'Mitered Metallic Corner Joinery',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Continuous 45-degree extruded corners machined for zero-gap glass retention and refined tactile finish.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 8.4,
    thumbnailUrl: posterPath('vid-pg-03'),
  },
  {
    id: 'vid-pt-03',
    category: 'partitions',
    title: 'Full-Height Monolithic Sightline',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Minimal bottom rail and concealed ceiling channel delivering unobstructed full-height transparency.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 0.9,
    thumbnailUrl: posterPath('vid-pt-03'),
  },
  {
    id: 'vid-dp-04',
    category: 'doors-pivots',
    title: 'Vertical Stile Pull Integration',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Ergonomic solid brass and stainless back-to-back tubular pull mounted through precision CNC glass bores.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 5.7,
    thumbnailUrl: posterPath('vid-dp-04'),
  },
  {
    id: 'vid-pg-04',
    category: 'profiles-glass',
    title: 'PVD Brushed Surface Endurance',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Vapour-deposited metallic coat tested for long-term architectural durability in high-moisture interiors.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 3.1,
    thumbnailUrl: posterPath('vid-pg-04'),
  },
  {
    id: 'vid-pt-04',
    category: 'partitions',
    title: 'Floor-to-Ceiling Acoustic Seal',
    filename: UPLOADED_VIDEO_FILE,
    description:
      'Recessed EPDM perimeter gasket isolating studio and sanctuary spaces with refined edge detailing.',
    videoSrc: UPLOADED_VIDEO_PATH,
    previewTime: 7.5,
    thumbnailUrl: posterPath('vid-pt-04'),
  },
];
