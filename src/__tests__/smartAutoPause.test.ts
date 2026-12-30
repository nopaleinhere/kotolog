import { describe, expect, it } from '@rstest/core';

import { evaluateSmartAutoPause } from '../features/track/logic/smartAutoPause';

describe('smartAutoPause (KTL-048)', () => {
  it('does not pause when feature is disabled or timer is stopped', () => {
    expect(
      evaluateSmartAutoPause({
        enabled: false,
        timerRunning: true,
        mediaWasPlaying: true,
        mediaIsPlaying: false,
        inPhoneCall: true,
      }),
    ).toEqual({ shouldPause: false, reason: null });

    expect(
      evaluateSmartAutoPause({
        enabled: true,
        timerRunning: false,
        mediaWasPlaying: true,
        mediaIsPlaying: false,
        inPhoneCall: false,
      }),
    ).toEqual({ shouldPause: false, reason: null });
  });

  it('pauses with phone_call reason when a call is active', () => {
    expect(
      evaluateSmartAutoPause({
        enabled: true,
        timerRunning: true,
        mediaWasPlaying: true,
        mediaIsPlaying: true,
        inPhoneCall: true,
      }),
    ).toEqual({ shouldPause: true, reason: 'phone_call' });
  });

  it('pauses with media_paused reason only on playing -> paused transition', () => {
    expect(
      evaluateSmartAutoPause({
        enabled: true,
        timerRunning: true,
        mediaWasPlaying: true,
        mediaIsPlaying: false,
        inPhoneCall: false,
      }),
    ).toEqual({ shouldPause: true, reason: 'media_paused' });

    expect(
      evaluateSmartAutoPause({
        enabled: true,
        timerRunning: true,
        mediaWasPlaying: false,
        mediaIsPlaying: false,
        inPhoneCall: false,
      }),
    ).toEqual({ shouldPause: false, reason: null });
  });
});
