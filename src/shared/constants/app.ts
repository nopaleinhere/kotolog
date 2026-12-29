declare const __APP_VERSION__: string | undefined;

export const APP_NAME = 'KotoLog';
export const APP_SUBTITLE = 'Language Immersion Tracker';
export const APP_VERSION =
  typeof __APP_VERSION__ === 'string' && __APP_VERSION__.trim().length > 0
    ? __APP_VERSION__.trim()
    : '0.0.0';
