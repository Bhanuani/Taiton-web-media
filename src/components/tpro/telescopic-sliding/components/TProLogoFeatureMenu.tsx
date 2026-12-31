import React from 'react';
import {
  TAVIC_FEATURE_OPTIONS,
  TProGlobalLogoMenu,
  type TProGlobalLogoFeatureOption,
} from '../../components/TProGlobalLogoMenu';
import type { TelescopicFeatureId } from '../data/tavicTelescopicTypes';

export { TAVIC_FEATURE_OPTIONS };
export type TProFeatureOptionSpec = TProGlobalLogoFeatureOption;

interface TProLogoFeatureMenuProps {
  activeFeature: TelescopicFeatureId;
  isOpen: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onSelectFeature: (featureId: TelescopicFeatureId) => void;
}

/**
 * Thin compatibility wrapper delegating TAVIC's feature selector directly to
 * the global reusable TAITON 3D Logo component.
 */
export const TProLogoFeatureMenu: React.FC<TProLogoFeatureMenuProps> = ({
  activeFeature,
  isOpen,
  onToggleOpen,
  onClose,
  onSelectFeature,
}) => (
  <TProGlobalLogoMenu
    categoryId="telescopic-sliding"
    activeFeature={activeFeature}
    isOpen={isOpen}
    onToggleOpen={onToggleOpen}
    onClose={onClose}
    onSelectFeature={(id) => onSelectFeature(id as TelescopicFeatureId)}
  />
);
