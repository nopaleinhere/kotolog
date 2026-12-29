import type { PersistedState } from '../../../shared/types/immersion';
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
    emailError = 'Masukkan alamat email yang valid.';
  }
  if (password.length === 0) {
    passwordError = 'Kata sandi wajib diisi.';
  } else if (mode === 'signup' && password.length < 6) {
    passwordError = 'Kata sandi minimal 6 karakter.';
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

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export function formatSyncTimestamp(iso: string | null | undefined): string {
  if (!iso || iso.trim().length === 0) return 'Belum pernah disinkronkan';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const dd = String(dt.getDate());
  const mon = SHORT_MONTHS_ID[dt.getMonth()] ?? '';
  const yyyy = dt.getFullYear();
  return `${dd} ${mon} ${yyyy} • ${hh}:${mm}`;
}
