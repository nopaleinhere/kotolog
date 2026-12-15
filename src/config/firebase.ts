export type AppEnvironment = 'development' | 'production';

export interface FirebaseEnvConfig {
  env: AppEnvironment;
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
}

function normalizeAppEnv(raw: unknown): AppEnvironment {
  if (raw === 'production' || raw === 'prod') return 'production';
  return 'development';
}

function getNativeGlobalProp(key: string): unknown {
  try {
    if (typeof lynx !== 'undefined' && lynx.__globalProps) {
      return (lynx.__globalProps as Record<string, unknown>)[key];
    }
  } catch {
    // Ignore outside Lynx native runtime
  }
  return undefined;
}

/**
 * Returns the active app environment (`development` | `staging` | `production`),
 * preferring the native Android build flavor (`BuildConfig.APP_ENV`) when available.
 */
export function getAppEnvironment(): AppEnvironment {
  const nativeEnv = getNativeGlobalProp('appEnv');
  if (typeof nativeEnv === 'string' && nativeEnv.length > 0) {
    return normalizeAppEnv(nativeEnv);
  }
  const envFromBuild =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.PUBLIC_APP_ENV
      : undefined;
  return normalizeAppEnv(envFromBuild);
}

/**
 * Returns the Firebase configuration resolved for the active environment.
 */
export function getFirebaseConfig(): FirebaseEnvConfig {
  return {
    env: getAppEnvironment(),
    apiKey: import.meta.env.PUBLIC_FIREBASE_API_KEY ?? '',
    authDomain: import.meta.env.PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: import.meta.env.PUBLIC_FIREBASE_PROJECT_ID ?? '',
    storageBucket: import.meta.env.PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
    messagingSenderId: import.meta.env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId: import.meta.env.PUBLIC_FIREBASE_APP_ID ?? '',
    measurementId: import.meta.env.PUBLIC_FIREBASE_MEASUREMENT_ID ?? '',
  };
}

/**
 * Indicates whether Firebase has been configured either natively (`google-services.json`)
 * or via JS environment variables (`PUBLIC_FIREBASE_*`).
 */
export function isFirebaseConfigured(): boolean {
  if (getNativeGlobalProp('firebaseInitialized') === true) {
    return true;
  }
  const cfg = getFirebaseConfig();
  return cfg.apiKey.length > 0 && cfg.projectId.length > 0 && cfg.appId.length > 0;
}
