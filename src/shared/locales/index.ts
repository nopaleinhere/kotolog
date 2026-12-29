import { catalogsStrings } from './id/catalogs';
import { catalogsUiStrings } from './id/catalogs.ui';
import { commonStrings } from './id/common';
import { dashboardStrings } from './id/dashboard';
import { dashboardUiStrings } from './id/dashboard.ui';
import { historyStrings } from './id/history';
import { historyUiStrings } from './id/history.ui';
import { libraryStrings } from './id/library';
import { libraryUiStrings } from './id/library.ui';
import { navigationStrings } from './id/navigation';
import { navigationUiStrings } from './id/navigation.ui';
import { phrasebookStrings } from './id/phrasebook';
import { phrasebookUiStrings } from './id/phrasebook.ui';
import { profileStrings } from './id/profile';
import { profileUiStrings } from './id/profile.ui';
import { statsStrings } from './id/stats';
import { statsUiStrings } from './id/stats.ui';
import { trackStrings } from './id/track';
import { trackUiStrings } from './id/track.ui';

export const STRINGS = {
  catalogs: { ...catalogsStrings, ui: catalogsUiStrings },
  common: commonStrings,
  navigation: { ...navigationStrings, ui: navigationUiStrings },
  dashboard: { ...dashboardStrings, ui: dashboardUiStrings },
  track: { ...trackStrings, ui: trackUiStrings },
  history: { ...historyStrings, ui: historyUiStrings },
  library: { ...libraryStrings, ui: libraryUiStrings },
  phrasebook: { ...phrasebookStrings, ui: phrasebookUiStrings },
  stats: { ...statsStrings, ui: statsUiStrings },
  profile: { ...profileStrings, ui: profileUiStrings },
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
