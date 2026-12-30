import type { AppLocale } from '../types/settings';
import { enOverrides } from './en';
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
import { jaOverrides } from './ja';

const idStrings = {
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

export type AppStrings = typeof idStrings;

export const APP_LOCALES: readonly { id: AppLocale; label: string }[] = [
  { id: 'id', label: 'Indonesia' },
  { id: 'en', label: 'English' },
  { id: 'ja', label: '日本語' },
] as const;

function deepMerge<T extends Record<string, unknown>>(
  base: T,
  override: Record<string, unknown>,
): T {
  const result: Record<string, unknown> = { ...base };
  for (const [key, val] of Object.entries(override)) {
    const baseVal = result[key];
    if (
      val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      baseVal &&
      typeof baseVal === 'object' &&
      !Array.isArray(baseVal)
    ) {
      result[key] = deepMerge(
        baseVal as Record<string, unknown>,
        val as Record<string, unknown>,
      );
    } else if (val !== undefined) {
      result[key] = val;
    }
  }
  return result as T;
}

const LOCALE_BUNDLES: Record<AppLocale, AppStrings> = {
  id: idStrings,
  en: deepMerge(idStrings as unknown as Record<string, unknown>, enOverrides as unknown as Record<string, unknown>) as unknown as AppStrings,
  ja: deepMerge(idStrings as unknown as Record<string, unknown>, jaOverrides as unknown as Record<string, unknown>) as unknown as AppStrings,
};

let activeLocale: AppLocale = 'id';

export function getActiveLocale(): AppLocale {
  return activeLocale;
}

export function setActiveLocale(locale: AppLocale): void {
  if (locale === 'id' || locale === 'en' || locale === 'ja') {
    activeLocale = locale;
  }
}

function createLocaleProxy<T extends object>(getter: () => T): T {
  return new Proxy({} as T, {
    get(_, prop) {
      const target = getter() as Record<PropertyKey, unknown>;
      const val = target[prop];
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        return createLocaleProxy(() => (getter() as Record<PropertyKey, unknown>)[prop] as object);
      }
      return val;
    },
    has(_, prop) {
      return prop in getter();
    },
    ownKeys() {
      return Reflect.ownKeys(getter());
    },
    getOwnPropertyDescriptor(_, prop) {
      return Reflect.getOwnPropertyDescriptor(getter(), prop);
    },
  });
}

/**
 * Reactive locale strings proxy backed by the currently active AppLocale (`id` | `en` | `ja`).
 */
export const STRINGS: AppStrings = createLocaleProxy(() => LOCALE_BUNDLES[activeLocale]);

/**
 * Simple template formatter for `{key}` placeholders.
 */
export function formatString(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : `{${key}}`,
  );
}
