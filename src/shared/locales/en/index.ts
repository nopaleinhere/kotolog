import { enCore } from './core';
import { enFeatures } from './features';
import { enStatsAndProfile } from './statsAndProfile';

export const enOverrides = {
  ...enCore,
  ...enFeatures,
  ...enStatsAndProfile,
} as const;
