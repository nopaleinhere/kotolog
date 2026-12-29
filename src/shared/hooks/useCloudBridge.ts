import { useEffect, useRef } from '@lynx-js/react';
import { getNavigationModule } from './nativeBridge';

export function cloudAuthGetUser(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudAuthGetUser === 'function') {
      mod.cloudAuthGetUser();
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function cloudAuthSignIn(email: string, password: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudAuthSignIn === 'function') {
      mod.cloudAuthSignIn(email, password);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function cloudAuthSignInWithProvider(provider: 'google' | 'github'): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudAuthSignInWithProvider === 'function') {
      mod.cloudAuthSignInWithProvider(provider);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function cloudAuthSignUp(email: string, password: string): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudAuthSignUp === 'function') {
      mod.cloudAuthSignUp(email, password);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function cloudAuthSignOut(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudAuthSignOut === 'function') {
      mod.cloudAuthSignOut();
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function cloudSyncPull(): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudSyncPull === 'function') {
      mod.cloudSyncPull();
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function cloudSyncPush(
  stateJson: string,
  logCount: number,
  schemaVersion: number,
): boolean {
  try {
    const mod = getNavigationModule();
    if (mod && typeof mod.cloudSyncPush === 'function') {
      mod.cloudSyncPush(stateJson, logCount, schemaVersion);
      return true;
    }
  } catch {
    // No-op
  }
  return false;
}

export function useCloudSyncListeners(handlers: {
  onAuthState: (signedIn: boolean, email: string, message: string) => void;
  onPullResult: (ok: boolean, stateJson: string, updatedAt: string, message: string) => void;
  onPushResult: (ok: boolean, updatedAt: string, message: string) => void;
}): void {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (typeof lynx === 'undefined' || typeof lynx.getJSModule !== 'function') {
      return;
    }
    const emitter = lynx.getJSModule('GlobalEventEmitter');
    if (!emitter || typeof emitter.addListener !== 'function') {
      return;
    }
    const authListener = (...args: unknown[]) => {
      ref.current.onAuthState(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '',
        typeof args[2] === 'string' ? args[2] : '',
      );
    };
    const pullListener = (...args: unknown[]) => {
      ref.current.onPullResult(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '',
        typeof args[2] === 'string' ? args[2] : '',
        typeof args[3] === 'string' ? args[3] : '',
      );
    };
    const pushListener = (...args: unknown[]) => {
      ref.current.onPushResult(
        args[0] === true,
        typeof args[1] === 'string' ? args[1] : '',
        typeof args[2] === 'string' ? args[2] : '',
      );
    };
    emitter.addListener('onCloudAuthState', authListener);
    emitter.addListener('onCloudSyncPullResult', pullListener);
    emitter.addListener('onCloudSyncPushResult', pushListener);
    return () => {
      emitter.removeListener('onCloudAuthState', authListener);
      emitter.removeListener('onCloudSyncPullResult', pullListener);
      emitter.removeListener('onCloudSyncPushResult', pushListener);
    };
  }, []);
}
