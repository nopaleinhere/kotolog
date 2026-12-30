import { idCore } from './core';
import { idFeatures } from './features';
import { idStatsAndProfile } from './statsAndProfile';

export const idStrings = {
  ...idCore,
  ...idFeatures,
  ...idStatsAndProfile,
} as const;
