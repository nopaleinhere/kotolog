import { jaCommunity } from './community';
import { jaCore } from './core';
import { jaFeatures } from './features';
import { jaStatsAndProfile } from './statsAndProfile';

export const jaOverrides = {
  ...jaCore,
  ...jaFeatures,
  ...jaStatsAndProfile,
  ...jaCommunity,
} as const;
