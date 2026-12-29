import { catalogsStrings } from './id/catalogs';
import { commonStrings } from './id/common';
import { dashboardStrings } from './id/dashboard';
import { navigationStrings } from './id/navigation';
import { phrasebookStrings } from './id/phrasebook';
import { profileStrings } from './id/profile';
import { statsStrings } from './id/stats';

export const STRINGS = {
  catalogs: catalogsStrings,
  common: commonStrings,
  navigation: navigationStrings,
  dashboard: dashboardStrings,
  phrasebook: phrasebookStrings,
  stats: statsStrings,
  profile: profileStrings,
} as const;

export type AppStrings = typeof STRINGS;

/**
 * Simple template formatter for `{key}` placeholders.
 * Keeps resource strings clean and prepares for KTL-044 multi-language UI.
 */
export function formatString(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : `{${key}}`,
  );
}
