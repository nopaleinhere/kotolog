export type AutoPauseReason = 'media_paused' | 'phone_call';

export interface SmartAutoPauseInput {
  enabled: boolean;
  timerRunning: boolean;
  mediaWasPlaying: boolean;
  mediaIsPlaying: boolean;
  inPhoneCall: boolean;
}

export interface SmartAutoPauseDecision {
  shouldPause: boolean;
  reason: AutoPauseReason | null;
}

export function evaluateSmartAutoPause(input: SmartAutoPauseInput): SmartAutoPauseDecision {
  if (!input.enabled || !input.timerRunning) {
    return { shouldPause: false, reason: null };
  }
  if (input.inPhoneCall) {
    return { shouldPause: true, reason: 'phone_call' };
  }
  if (input.mediaWasPlaying && !input.mediaIsPlaying) {
    return { shouldPause: true, reason: 'media_paused' };
  }
  return { shouldPause: false, reason: null };
}
