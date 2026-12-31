import React, { useEffect, useRef } from 'react';
import {
  Box,
  Check,
  GripHorizontal,
  Layers,
  Move,
  Palette,
  Sliders,
} from 'lucide-react';
import taitonLogo3d from '../../../../assets/taiton-logo-3d.png';
import type { TelescopicFeatureId } from '../data/tavicTelescopicTypes';

export interface TProFeatureOptionSpec {
  id: TelescopicFeatureId;
  label: string;
  shortLabel: string;
  description: string;
  Icon: React.ComponentType<{ className?: string }>;
}

export const TAVIC_FEATURE_OPTIONS: readonly TProFeatureOptionSpec[] = [
  {
    id: 'adjustment',
    label: 'Adjustment',
    shortLabel: 'Adjustment',
    description: 'Room 3D camera, corners & alignment',
    Icon: Move,
  },
  {
    id: 'glass',
    label: 'Glass Options',
    shortLabel: 'Glass',
    description: 'Clear, Tinted, Fluted & Smoked glass',
    Icon: Layers,
  },
  {
    id: 'profile-finish',
    label: 'Profile / Finish',
    shortLabel: 'Finish',
    description: 'TAVIC extrusions & anodized finishes',
    Icon: Palette,
  },
  {
    id: 'configuration',
    label: 'Configuration',
    shortLabel: 'Config',
    description: '1+0 to 4+1 tracks, direction & duty',
    Icon: Sliders,
  },
  {
    id: 'handles',
    label: 'Handles & Lock',
    shortLabel: 'Handles',
    description: 'TAV-HL-35, H-35, STH & key lock',
    Icon: GripHorizontal,
  },
  {
    id: 'view-360',
    label: '360° Product View',
    shortLabel: '360° View',
    description: 'Isolated 360° profile & hardware spin',
    Icon: Box,
  },
];

interface TProLogoFeatureMenuProps {
  activeFeature: TelescopicFeatureId;
  isOpen: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onSelectFeature: (featureId: TelescopicFeatureId) => void;
}

/**
 * Interactive TAITON 3D Logo feature selector mounted in the top-right corner of the room preview.
 * Preserves exact triangular 3D emblem proportions with zero distortion or cropping.
 */
export const TProLogoFeatureMenu: React.FC<TProLogoFeatureMenuProps> = ({
  activeFeature,
  isOpen,
  onToggleOpen,
  onClose,
  onSelectFeature,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const activeOption =
    TAVIC_FEATURE_OPTIONS.find((o) => o.id === activeFeature) ?? TAVIC_FEATURE_OPTIONS[3];

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('pointerdown', handleOutside, true);
    return () => document.removeEventListener('pointerdown', handleOutside, true);
  }, [isOpen, onClose]);

  return (
    <div
      ref={rootRef}
      data-testid="tpro-logo-feature-control"
      className="absolute top-2.5 right-2.5 z-30 flex flex-col items-end pointer-events-auto"
    >
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={`TAITON 3D Feature Selector — Active: ${activeOption.label}`}
        data-testid="tpro-taiton-logo-trigger"
        data-active-feature={activeFeature}
        className="group flex flex-col items-center focus:outline-none touch-manipulation"
      >
        <div
          className={`w-12 h-12 rounded-2xl p-1.5 flex items-center justify-center transition-all shadow-md backdrop-blur-md border ${
            isOpen
              ? 'bg-white ring-2 ring-[#0071E3] border-[#0071E3] scale-105'
              : 'bg-white/95 border-white/80 hover:border-[#0071E3]/60'
          }`}
        >
          <img
            src={taitonLogo3d}
            alt="TAITON 3D Logo"
            draggable={false}
            data-testid="tpro-taiton-logo-img"
            className="w-full h-full object-contain aspect-square select-none pointer-events-none"
          />
        </div>
        <span
          data-testid="tpro-logo-active-badge"
          className="mt-1 px-2 py-0.5 rounded-full bg-white/95 border border-[#C6DCF7] shadow-xs text-[9px] font-bold tracking-tight text-[#0057B8] leading-tight whitespace-nowrap"
        >
          {activeOption.shortLabel}
        </span>
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="TAITON Studio Features"
          data-testid="tpro-logo-feature-menu"
          className="mt-1.5 w-52 rounded-2xl border border-[#D4E0EE] bg-white shadow-xl p-1.5 space-y-0.5"
        >
          <div className="px-2.5 py-1 border-b border-[#EFEFF4] flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E6E73]">
              TAITON Tools
            </span>
            <span className="text-[9.5px] font-semibold text-[#0071E3]">
              {activeOption.shortLabel}
            </span>
          </div>

          {TAVIC_FEATURE_OPTIONS.map((opt) => {
            const active = opt.id === activeFeature;
            const Icon = opt.Icon;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                data-testid={`tpro-logo-feature-${opt.id}`}
                data-selected={active ? 'true' : 'false'}
                onClick={() => onSelectFeature(opt.id)}
                className={`w-full px-2.5 py-2 rounded-xl flex items-center gap-2 text-left transition-colors ${
                  active
                    ? 'bg-[#EAF3FF] text-[#005BB5]'
                    : 'text-[#1D1D1F] hover:bg-[#F5F5F7]'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-[#0071E3] text-white'
                      : 'bg-[#F2F2F7] text-[#55555C]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-bold leading-tight truncate">
                    {opt.label}
                  </span>
                  <span className="block text-[9.5px] text-[#707070] leading-tight truncate mt-0.5">
                    {opt.description}
                  </span>
                </span>
                {active && <Check className="w-3.5 h-3.5 text-[#0071E3] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
