export type PomodoroPhase = 'focus' | 'break';

export interface PomodoroConfig {
  enabled: boolean;
  focusMinutes: number;
  breakMinutes: number;
}

export interface PomodoroPreset {
  id: string;
  label: string;
  focusMinutes: number;
  breakMinutes: number;
}

export const POMODORO_PRESETS: readonly PomodoroPreset[] = [
  { id: 'classic', label: '25 / 5', focusMinutes: 25, breakMinutes: 5 },
  { id: 'deep', label: '45 / 10', focusMinutes: 45, breakMinutes: 10 },
  { id: 'immersion', label: '50 / 10', focusMinutes: 50, breakMinutes: 10 },
];

export const DEFAULT_POMODORO_CONFIG: PomodoroConfig = {
  enabled: false,
  focusMinutes: 25,
  breakMinutes: 5,
};

export function clampPomodoroFocusMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 25;
  return Math.max(5, Math.min(90, Math.round(minutes)));
}

export function clampPomodoroBreakMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 5;
  return Math.max(1, Math.min(30, Math.round(minutes)));
}

export function getNextPomodoroState(
  currentPhase: PomodoroPhase,
  currentCycle: number,
  config: PomodoroConfig,
): { phase: PomodoroPhase; cycle: number; remainingSeconds: number } {
  if (currentPhase === 'focus') {
    return {
      phase: 'break',
      cycle: currentCycle,
      remainingSeconds: clampPomodoroBreakMinutes(config.breakMinutes) * 60,
    };
  }
  return {
    phase: 'focus',
    cycle: currentCycle + 1,
    remainingSeconds: clampPomodoroFocusMinutes(config.focusMinutes) * 60,
  };
}
