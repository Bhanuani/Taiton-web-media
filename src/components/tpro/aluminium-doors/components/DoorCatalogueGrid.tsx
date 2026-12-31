import React from 'react';
import { getDesignsForCategoryMode } from '../data/aluminiumDoorCatalog';
import type { TrillionsDoorDesignRecord } from '../data/aluminiumDoorTypes';

interface DoorCatalogueGridProps {
  isDoubleDoor: boolean;
  selectedDesignId: string;
  onSelectDesign: (design: TrillionsDoorDesignRecord) => void;
  onContinueToMarkArea: () => void;
  onBack: () => void;
}

export const DoorCatalogueGrid: React.FC<DoorCatalogueGridProps> = ({
  isDoubleDoor,
  selectedDesignId,
  onSelectDesign,
  onContinueToMarkArea,
  onBack,
}) => {
  const designs = getDesignsForCategoryMode(isDoubleDoor);

  return (
    <div
      className="flex-1 flex flex-col overflow-hidden bg-[#FAFAFC]"
      data-testid="tpro-door-catalogue-step"
    >
      <div className="px-4 py-3 bg-white border-b border-[#E5E5EA]">
        <p className="text-xs font-bold text-[#1D1D1F]">
          Select Original TAITON TRILLIONS {isDoubleDoor ? 'Double Door' : 'Single Door'} Design ({designs.length})
        </p>
        <p className="text-[11px] text-[#707070] mt-0.5">
          Exact product proportions, inlays, glazing apertures, and finish details are preserved in 3D.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-3">
        <div className="max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {designs.map((design) => {
            const active = design.productId === selectedDesignId;
            return (
              <button
                key={design.productId}
                type="button"
                onClick={() => onSelectDesign(design)}
                data-testid={`tpro-design-card-${design.productId}`}
                className={`rounded-2xl border p-2.5 text-left flex flex-col transition-all bg-white ${
                  active
                    ? 'border-[#0071E3] ring-2 ring-[#0071E3]/25'
                    : 'border-[#D6D6D6] hover:border-[#0071E3]/60'
                }`}
              >
                <div className="w-full h-36 rounded-xl bg-[#F5F5F7] border border-[#EAEAEF] overflow-hidden flex items-center justify-center p-1 mb-2">
                  <img
                    src={design.referenceThumbnail}
                    alt={design.productName}
                    className="w-full h-full object-contain"
                  />
                </div>
                <p className="text-[11px] font-bold text-[#1D1D1F] leading-snug line-clamp-2">
                  {design.productName}
                </p>
                <p className="text-[10px] text-[#0071E3] font-semibold mt-0.5 truncate">
                  {design.productCode}
                </p>
                <p className="text-[10px] text-[#707070] mt-1 line-clamp-2">
                  {design.glassSpec.hasGlass
                    ? `${design.glassSpec.glassStyle === 'fluted' ? 'Fluted' : 'Clear'} Glass`
                    : 'Solid Slab'}
                  {design.frameFinishMode === 'black-fixed' ? ' · Black Frame' : ' · Match Frame'}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="px-3.5 pt-2.5 bg-white border-t border-[#E5E5EA] flex items-center gap-2"
        style={{ paddingBottom: 'max(0.75rem, var(--cap-safe-bottom, 0px))' }}
      >
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2.5 rounded-xl border border-[#D6D6D6] bg-white text-xs font-semibold text-[#1D1D1F]"
        >
          Back
        </button>
        <button
          type="button"
          onClick={onContinueToMarkArea}
          data-testid="tpro-continue-to-pen-btn"
          className="flex-1 py-2.5 px-4 rounded-xl bg-[#0071E3] hover:bg-[#0066CC] text-white text-xs font-semibold transition-colors"
        >
          Mark Installation Area in Room
        </button>
      </div>
    </div>
  );
};
