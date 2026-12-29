import { describe, expect, it } from '@rstest/core';

import {
  clampPomodoroBreakMinutes,
  clampPomodoroFocusMinutes,
  getNextPomodoroState,
  POMODORO_PRESETS,
} from '../features/track/logic/pomodoro';

describe('KTL-032 pomodoro immersion helpers', () => {
  it('provides standard presets and clamps focus/break minutes safely', () => {
    expect(POMODORO_PRESETS.map((p) => p.label)).toEqual(['25 / 5', '45 / 10', '50 / 10']);
    expect(clampPomodoroFocusMinutes(2)).toBe(5);
    expect(clampPomodoroFocusMinutes(120)).toBe(90);
    expect(clampPomodoroFocusMinutes(Number.NaN)).toBe(25);
    expect(clampPomodoroBreakMinutes(0)).toBe(1);
    expect(clampPomodoroBreakMinutes(45)).toBe(30);
    expect(clampPomodoroBreakMinutes(Number.NaN)).toBe(5);
  });

  it('transitions focus -> break -> next focus cycle cleanly', () => {
    const cfg = { enabled: true, focusMinutes: 25, breakMinutes: 5 };
    const toBreak = getNextPomodoroState('focus', 1, cfg);
    expect(toBreak).toEqual({
      phase: 'break',
      cycle: 1,
      remainingSeconds: 300,
    });

    const toNextFocus = getNextPomodoroState('break', 1, cfg);
    expect(toNextFocus).toEqual({
      phase: 'focus',
      cycle: 2,
      remainingSeconds: 1500,
    });
  });
});
