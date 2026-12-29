export const MIN_COUNTDOWN_MINUTES = 1;
export const MAX_COUNTDOWN_MINUTES = 360;

export function clampCountdownMinutes(minutes: number): number {
  return Math.max(MIN_COUNTDOWN_MINUTES, Math.min(MAX_COUNTDOWN_MINUTES, Math.round(minutes)));
}

export function computeIncrementedTargetSeconds(
  currentTargetSec: number,
  elapsedSec: number,
  deltaMinutes: number,
): number {
  const deltaSeconds = Math.round(deltaMinutes * 60);
  const minAllowed = Math.max(MIN_COUNTDOWN_MINUTES * 60, elapsedSec + (deltaSeconds < 0 ? 60 : 0));
  return Math.min(MAX_COUNTDOWN_MINUTES * 60, Math.max(minAllowed, currentTargetSec + deltaSeconds));
}

export function computeCountdownRemainingSeconds(targetSec: number, elapsedSec: number): number {
  return Math.max(0, targetSec - elapsedSec);
}
