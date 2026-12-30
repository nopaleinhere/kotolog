import type { PersistedState } from '../../../shared/types/immersion';
import { getActiveLocale, STRINGS } from '../../../shared/locales';
import { mergePersistedStates, parseBackupJson } from './backup';

export interface CloudAuthValidationResult {
  ok: boolean;
  email: string;
  password: string;
  error?: string;
  emailError?: string;
  passwordError?: string;
}

export function validateCloudAuthInput(
  emailRaw: string,
  passwordRaw: string,
  mode: 'signin' | 'signup',
): CloudAuthValidationResult {
  const email = emailRaw.trim();
  const password = passwordRaw;

  let emailError: string | undefined;
  let passwordError: string | undefined;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    emailError = STRINGS.profile.extra.authEmailInvalid;
  }
  if (password.length === 0) {
    passwordError = STRINGS.profile.extra.authPasswordRequired;
  } else if (mode === 'signup' && password.length < 6) {
    passwordError = STRINGS.profile.extra.authPasswordMin;
  }

  if (emailError || passwordError) {
    return {
      ok: false,
      email,
      password,
      error: emailError || passwordError,
      ...(emailError ? { emailError } : {}),
      ...(passwordError ? { passwordError } : {}),
    };
  }
  return { ok: true, email, password };
}

export interface CloudSyncMergeOutcome {
  state: PersistedState;
  addedFromCloud: number;
  skippedDuplicates: number;
  serializedForCloud: string;
}

/**
 * Safely merges remote Firestore backup JSON with current local state.
 * Deduplicates logs by ID so neither device loses sessions.
 */
export function resolveCloudSyncMerge(
  localState: PersistedState,
  remoteStateJson: string | null | undefined,
): CloudSyncMergeOutcome {
  if (!remoteStateJson || remoteStateJson.trim().length === 0) {
    return {
      state: localState,
      addedFromCloud: 0,
      skippedDuplicates: 0,
      serializedForCloud: JSON.stringify(localState),
    };
  }

  const parsed = parseBackupJson(remoteStateJson);
  if (!parsed.ok) {
    return {
      state: localState,
      addedFromCloud: 0,
      skippedDuplicates: 0,
      serializedForCloud: JSON.stringify(localState),
    };
  }

  const merged = mergePersistedStates(localState, parsed.state);
  return {
    state: merged.state,
    addedFromCloud: merged.addedLogs,
    skippedDuplicates: merged.skippedDuplicates,
    serializedForCloud: JSON.stringify(merged.state),
  };
}

const SHORT_MONTHS_BY_LOCALE = {
  id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ja: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
} as const;

export function formatSyncTimestamp(iso: string | null | undefined): string {
  if (!iso || iso.trim().length === 0) return STRINGS.profile.extra.neverSynced;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const locale = getActiveLocale();
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const dd = String(dt.getDate());
  const mon = SHORT_MONTHS_BY_LOCALE[locale][dt.getMonth()] ?? '';
  const yyyy = dt.getFullYear();
  if (locale === 'ja') return `${yyyy}年${mon}${dd}日 • ${hh}:${mm}`;
  return `${dd} ${mon} ${yyyy} • ${hh}:${mm}`;
}
