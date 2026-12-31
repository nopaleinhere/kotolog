export type DatadogView =
  | 'dashboard'
  | 'track'
  | 'history'
  | 'stats'
  | 'community'
  | 'profile'
  | 'edit_profile'
  | 'achievements'
  | 'onboarding'
  | 'language_picker'
  | 'focus_mode';

export type DatadogAction =
  | 'immersion_start'
  | 'immersion_save'
  | 'onboarding_complete'
  | 'language_change';

interface DatadogNativeModule {
  trackView?: (viewName: DatadogView) => void;
  trackAction?: (actionName: DatadogAction) => void;
}

function getDatadogModule(): DatadogNativeModule | undefined {
  'background only';
  if (typeof NativeModules === 'undefined') return undefined;
  return NativeModules?.KotoLogDatadog as DatadogNativeModule | undefined;
}

export function trackDatadogView(viewName: DatadogView): void {
  'background only';
  getDatadogModule()?.trackView?.(viewName);
}

export function trackDatadogAction(actionName: DatadogAction): void {
  'background only';
  getDatadogModule()?.trackAction?.(actionName);
}
