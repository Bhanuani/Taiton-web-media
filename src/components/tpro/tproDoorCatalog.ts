import type { TProProductCategoryOption } from './tproTypes';

/**
 * Phase 1 Product Categories displayed after room image upload.
 * Only Aluminium Door is active in Phase 1; other categories remain
 * disabled/marked Coming Later so unsupported workflows never show fake results.
 */
export const PRODUCT_CATEGORY_OPTIONS: readonly TProProductCategoryOption[] = [
  {
    id: 'shower-enclosure',
    label: 'Shower Enclosure',
    enabled: false,
    statusLabel: 'Coming Later',
    description: 'Wet-zone frameless & sliding shower workflows planned for a later phase.',
  },
  {
    id: 'sliding-folding',
    label: 'Sliding & Folding',
    enabled: false,
    statusLabel: 'Coming Later',
    description: 'Multi-panel architectural sliding & bi-fold systems planned for a future phase.',
  },
  {
    id: 'office-partition',
    label: 'Office Partition',
    enabled: false,
    statusLabel: 'Coming Later',
    description: 'Modular office glazing & acoustic partition workflows planned for a later phase.',
  },
  {
    id: 'automatic-door',
    label: 'Automatic Door',
    enabled: false,
    statusLabel: 'Coming Later',
    description: 'Sensor-operated entrance workflows planned for a later phase.',
  },
  {
    id: 'patch-fittings',
    label: 'Patch Fittings',
    enabled: false,
    statusLabel: 'Coming Later',
    description: 'Frameless patch fitting workflows planned for a later phase.',
  },
  {
    id: 'aluminium-door',
    label: 'Aluminium Door',
    enabled: true,
    statusLabel: 'Active',
    description: 'AI room analysis, site sizing, TRILLIONS catalogue designs & interactive 3D studio.',
  },
  {
    id: 'telescopic-sliding',
    label: 'Telescopic Sliding System',
    enabled: true,
    statusLabel: 'Active',
    description: 'TAVIC 1+0 to 4+1 track-linked telescopic sliding partition & door systems.',
  },
  {
    id: 'aluminium-window',
    label: 'Aluminium Window',
    enabled: false,
    statusLabel: 'Coming Later',
    description: 'Window framing workflows planned for a later phase.',
  },
] as const;

