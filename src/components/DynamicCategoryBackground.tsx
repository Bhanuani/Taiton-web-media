import { memo } from 'react';

interface CategoryBackgroundTheme {
  id: string;
  compositeBackground: string;
}

/**
 * Exact light-sky studio gradient themes extracted from the official TAITON website
 * (Taiton-web-media), flattened into a single GPU-friendly layer per category.
 */
const CATEGORY_BACKGROUND_THEMES: Record<string, string> = {
  all:
    'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.72) 0%, rgba(135,206,235,0.42) 44%, rgba(20,54,125,0.08) 80%), linear-gradient(125deg, rgba(135,206,235,0.3) 0%, rgba(255,255,255,0) 52%, rgba(20,54,125,0.22) 100%), radial-gradient(ellipse 88% 72% at 50% 34%, #F2F9FF 0%, #CEE8FA 46%, #9BC4E2 82%, #729ECA 100%)',
  'glass-door-fittings':
    'radial-gradient(circle at 48% 40%, rgba(255,255,255,0.78) 0%, rgba(162,211,242,0.46) 46%, rgba(42,84,132,0.14) 82%), linear-gradient(135deg, rgba(215,238,255,0.48) 0%, rgba(255,255,255,0) 50%, rgba(20,54,125,0.28) 100%), radial-gradient(ellipse 86% 74% at 50% 32%, #EEF6FC 0%, #C6DEF0 45%, #89B2D4 80%, #5B83AB 100%)',
  'shower-cubicle-fittings':
    'radial-gradient(circle at 52% 38%, rgba(255,255,255,0.8) 0%, rgba(116,216,240,0.48) 46%, rgba(34,108,142,0.16) 82%), linear-gradient(130deg, rgba(226,250,255,0.52) 0%, rgba(255,255,255,0) 48%, rgba(36,102,138,0.28) 100%), radial-gradient(ellipse 88% 76% at 52% 30%, #F1FCFF 0%, #C7EFF8 42%, #7FCFE6 78%, #4793B5 100%)',
  'door-control-hardware':
    'radial-gradient(circle at 46% 42%, rgba(255,248,238,0.75) 0%, rgba(186,192,200,0.44) 48%, rgba(74,84,96,0.16) 84%), linear-gradient(140deg, rgba(242,226,204,0.4) 0%, rgba(255,255,255,0) 52%, rgba(62,76,92,0.3) 100%), radial-gradient(ellipse 84% 72% at 48% 35%, #F4F1EC 0%, #D9D6D0 44%, #A5ACB4 78%, #6D7782 100%)',
  hinges:
    'radial-gradient(circle at 54% 38%, rgba(255,255,255,0.82) 0%, rgba(168,186,206,0.46) 46%, rgba(56,76,98,0.16) 84%), linear-gradient(125deg, rgba(236,244,252,0.52) 0%, rgba(255,255,255,0) 50%, rgba(44,64,88,0.3) 100%), radial-gradient(ellipse 85% 74% at 50% 34%, #F4F7FA 0%, #D6E0EB 44%, #9FB0C4 80%, #637890 100%)',
  'automatic-sensor-doors':
    'radial-gradient(circle at 50% 38%, rgba(255,255,255,0.78) 0%, rgba(92,196,240,0.52) 45%, rgba(20,64,128,0.18) 84%), linear-gradient(135deg, rgba(164,235,255,0.48) 0%, rgba(255,255,255,0) 50%, rgba(20,54,125,0.34) 100%), radial-gradient(ellipse 86% 74% at 50% 32%, #EBFAFF 0%, #B3E8FA 44%, #61B8E4 80%, #2C6BA8 100%)',
  'acoustic-movable-partition':
    'radial-gradient(circle at 46% 42%, rgba(255,249,242,0.74) 0%, rgba(212,188,162,0.46) 48%, rgba(88,68,54,0.18) 84%), linear-gradient(138deg, rgba(246,230,210,0.44) 0%, rgba(255,255,255,0) 52%, rgba(86,66,52,0.32) 100%), radial-gradient(ellipse 84% 72% at 48% 36%, #F4EFE9 0%, #DDD0C2 46%, #B49F8C 80%, #7C6858 100%)',
  'rfid-card-locks-digital-locks':
    'radial-gradient(circle at 52% 40%, rgba(255,255,255,0.76) 0%, rgba(132,164,235,0.46) 46%, rgba(34,54,112,0.18) 84%), linear-gradient(132deg, rgba(210,226,255,0.46) 0%, rgba(255,255,255,0) 50%, rgba(26,46,104,0.34) 100%), radial-gradient(ellipse 86% 74% at 50% 34%, #EDF2FF 0%, #C6D5F7 44%, #829EDB 80%, #445E9E 100%)',
  tavic:
    'radial-gradient(circle at 48% 40%, rgba(255,252,245,0.78) 0%, rgba(224,200,158,0.48) 46%, rgba(114,88,52,0.18) 84%), linear-gradient(136deg, rgba(250,238,216,0.48) 0%, rgba(255,255,255,0) 50%, rgba(108,82,48,0.32) 100%), radial-gradient(ellipse 86% 74% at 50% 34%, #FAF4EA 0%, #EAE0CE 44%, #CCB693 80%, #967D58 100%)',
  'office-partition':
    'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.76) 0%, rgba(146,174,204,0.46) 46%, rgba(42,64,92,0.18) 84%), linear-gradient(130deg, rgba(220,234,248,0.45) 0%, rgba(255,255,255,0) 50%, rgba(36,56,82,0.34) 100%), radial-gradient(ellipse 86% 74% at 50% 34%, #EFF4FA 0%, #CBD8E6 44%, #8CA4BE 80%, #4F6885 100%)',
  railing:
    'radial-gradient(circle at 52% 40%, rgba(255,255,255,0.78) 0%, rgba(132,214,204,0.46) 46%, rgba(32,96,94,0.18) 84%), linear-gradient(132deg, rgba(220,252,246,0.5) 0%, rgba(255,255,255,0) 50%, rgba(30,90,90,0.3) 100%), radial-gradient(ellipse 86% 74% at 50% 32%, #EEFBF8 0%, #C5ECE6 44%, #7CC7BE 80%, #3E8B89 100%)',
  '5d-embossed-glass-printing':
    'radial-gradient(circle at 48% 38%, rgba(255,255,255,0.78) 0%, rgba(176,158,224,0.46) 46%, rgba(62,50,108,0.18) 84%), linear-gradient(136deg, rgba(238,230,255,0.48) 0%, rgba(255,255,255,0) 50%, rgba(56,46,102,0.32) 100%), radial-gradient(ellipse 86% 74% at 50% 34%, #F5F1FC 0%, #DBD2F2 44%, #A896D6 80%, #635396 100%)',
};

interface DynamicCategoryBackgroundProps {
  activeSheetId: string | null;
}

export const DynamicCategoryBackground = memo(function DynamicCategoryBackground({
  activeSheetId,
}: DynamicCategoryBackgroundProps) {
  const activeThemeId =
    activeSheetId && CATEGORY_BACKGROUND_THEMES[activeSheetId] ? activeSheetId : 'all';

  return (
    <div
      aria-hidden="true"
      data-testid="dynamic-category-background"
      data-active-theme={activeThemeId}
      style={{
        backgroundImage: CATEGORY_BACKGROUND_THEMES[activeThemeId],
      }}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#DDEAF6]"
    />
  );
});

export type { CategoryBackgroundTheme };
