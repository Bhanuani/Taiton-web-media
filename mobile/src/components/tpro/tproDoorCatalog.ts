import type {
  TProAluminiumDoorProductSpec,
  TProProductCategoryOption,
  TProResolvedDoorVisuals,
  TProSelectedDoorOptions,
} from './tproTypes';

/**
 * Phase 1 Product Categories displayed after room image upload.
 * Only Aluminium Door is functional in Phase 1; other categories remain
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
    statusLabel: 'Phase 1 Active',
    description: 'AI room analysis, installation-area marking, interactive 3D placement & door open/close.',
  },
  {
    id: 'aluminium-window',
    label: 'Aluminium Window',
    enabled: false,
    statusLabel: 'Coming Later',
    description: 'Window framing workflows planned for a later phase.',
  },
] as const;

/**
 * Supplied TAITON Aluminium Door Registry.
 * Keep empty until official TAITON product codes, reference images, prices,
 * finishes, handles, dimensions, and opening mechanisms are supplied.
 */
export const SUPPLIED_ALUMINIUM_DOOR_PRODUCTS: readonly TProAluminiumDoorProductSpec[] = [];

/**
 * Temporary Development Placeholder used strictly when SUPPLIED_ALUMINIUM_DOOR_PRODUCTS is empty.
 * Never fabricates official TAITON SKUs, prices, dimensions, or proprietary finish names.
 */
export const DEV_PLACEHOLDER_ALUMINIUM_DOOR: TProAluminiumDoorProductSpec = {
  id: 'dev-placeholder-aluminium-door',
  isDevelopmentPlaceholder: true,
  name: 'Aluminium Door (Development Placeholder)',
  subtitle:
    'Temporary development model only — supply official TAITON Aluminium Door product references, images, and specs to replace.',
  defaultMechanism: 'hinged',
  defaultHingeSide: 'left',
  defaultOptions: {
    openingMechanism: 'dev-mech-hinged',
    profileFinish: 'dev-finish-silver',
    glassType: 'dev-glass-clear',
  },
  customizationGroups: [
    {
      key: 'openingMechanism',
      label: 'Mechanism (Dev Placeholder)',
      options: [
        {
          id: 'dev-mech-hinged',
          label: 'Hinged Swing (Placeholder)',
          isPlaceholder: true,
          mechanism: 'hinged',
          hingeSide: 'left',
          panelCount: 1,
          handleStyle: 'lever',
        },
        {
          id: 'dev-mech-sliding',
          label: 'Sliding Track (Placeholder)',
          isPlaceholder: true,
          mechanism: 'sliding',
          panelCount: 2,
          handleStyle: 'bar',
        },
      ],
    },
    {
      key: 'profileFinish',
      label: 'Frame Tone (Dev Placeholder)',
      options: [
        {
          id: 'dev-finish-silver',
          label: 'Silver Tone',
          isPlaceholder: true,
          frameColorHex: '#AEB6C0',
          metalness: 0.78,
          roughness: 0.28,
        },
        {
          id: 'dev-finish-dark',
          label: 'Dark Tone',
          isPlaceholder: true,
          frameColorHex: '#25282E',
          metalness: 0.62,
          roughness: 0.42,
        },
        {
          id: 'dev-finish-bronze',
          label: 'Warm Tone',
          isPlaceholder: true,
          frameColorHex: '#8E6B47',
          metalness: 0.72,
          roughness: 0.3,
        },
      ],
    },
    {
      key: 'glassType',
      label: 'Glass Preview (Dev Placeholder)',
      options: [
        {
          id: 'dev-glass-clear',
          label: 'Clear Glazing',
          isPlaceholder: true,
          glassTintHex: '#CBE8FA',
          glassOpacity: 0.32,
          frosted: false,
        },
        {
          id: 'dev-glass-frosted',
          label: 'Frosted Glazing',
          isPlaceholder: true,
          glassTintHex: '#E8EFF5',
          glassOpacity: 0.74,
          frosted: true,
        },
      ],
    },
  ],
  specificationNotes: [
    'Temporary placeholder mesh for verifying door placement, 360° orbit, open/close mechanics, and data-driven option switching.',
    'Do not treat placeholder labels or tones as official TAITON SKUs, pricing, or dimensions.',
  ],
};

export function getAvailableAluminiumDoorProducts(): readonly TProAluminiumDoorProductSpec[] {
  return SUPPLIED_ALUMINIUM_DOOR_PRODUCTS.length > 0
    ? SUPPLIED_ALUMINIUM_DOOR_PRODUCTS
    : [DEV_PLACEHOLDER_ALUMINIUM_DOOR];
}

export function buildInitialDoorOptions(
  product: TProAluminiumDoorProductSpec,
): TProSelectedDoorOptions {
  const initial: TProSelectedDoorOptions = { ...product.defaultOptions };
  for (const group of product.customizationGroups) {
    if (!initial[group.key] && group.options.length > 0) {
      initial[group.key] = group.options[0].id;
    }
  }
  return initial;
}

export function resolveDoorVisualConfig(
  product: TProAluminiumDoorProductSpec,
  selectedOptions: TProSelectedDoorOptions,
): TProResolvedDoorVisuals {
  const resolved: TProResolvedDoorVisuals = {
    mechanism: product.defaultMechanism,
    hingeSide: product.defaultHingeSide,
    panelCount: product.defaultMechanism === 'sliding' || product.defaultMechanism === 'folding' ? 2 : 1,
    frameColorHex: '#AEB6C0',
    metalness: 0.78,
    roughness: 0.28,
    glassTintHex: '#CBE8FA',
    glassOpacity: 0.32,
    frosted: false,
    handleStyle: product.defaultMechanism === 'sliding' ? 'bar' : 'lever',
    profileStyle: 'slim',
  };

  for (const group of product.customizationGroups) {
    const selectedId = selectedOptions[group.key] ?? product.defaultOptions[group.key];
    const opt =
      group.options.find((o) => o.id === selectedId) ?? group.options[0];
    if (!opt) continue;

    if (opt.mechanism !== undefined) resolved.mechanism = opt.mechanism;
    if (opt.hingeSide !== undefined) resolved.hingeSide = opt.hingeSide;
    if (opt.panelCount !== undefined) resolved.panelCount = opt.panelCount;
    if (opt.frameColorHex !== undefined) resolved.frameColorHex = opt.frameColorHex;
    if (opt.metalness !== undefined) resolved.metalness = opt.metalness;
    if (opt.roughness !== undefined) resolved.roughness = opt.roughness;
    if (opt.glassTintHex !== undefined) resolved.glassTintHex = opt.glassTintHex;
    if (opt.glassOpacity !== undefined) resolved.glassOpacity = opt.glassOpacity;
    if (opt.frosted !== undefined) resolved.frosted = opt.frosted;
    if (opt.handleStyle !== undefined) resolved.handleStyle = opt.handleStyle;
    if (opt.profileStyle !== undefined) resolved.profileStyle = opt.profileStyle;
  }

  return resolved;
}
