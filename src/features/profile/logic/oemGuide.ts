import type { NativeDeviceInfo } from '../../../shared/hooks/useAndroidBackHandler';
import { STRINGS } from '../../../shared/locales';

export type OemRomFamily = 'flyme' | 'miui' | 'coloros' | 'vivo' | 'samsung' | 'generic';

export interface OemStepGuide {
  title: string;
  path: string;
  detail: string;
}

export interface OemRomGuide {
  id: OemRomFamily;
  readonly shortLabel: string;
  readonly romName: string;
  strictness: 'strict' | 'moderate' | 'standard';
  readonly summary: string;
  readonly steps: readonly OemStepGuide[];
}

export const OEM_ROM_GUIDES: readonly OemRomGuide[] = [
  {
    id: 'flyme',
    strictness: 'strict',
    get shortLabel() { return STRINGS.profile.oemGuides.flyme.shortLabel; },
    get romName() { return STRINGS.profile.oemGuides.flyme.romName; },
    get summary() { return STRINGS.profile.oemGuides.flyme.summary; },
    get steps() { return STRINGS.profile.oemGuides.flyme.steps; },
  },
  {
    id: 'miui',
    strictness: 'strict',
    get shortLabel() { return STRINGS.profile.oemGuides.miui.shortLabel; },
    get romName() { return STRINGS.profile.oemGuides.miui.romName; },
    get summary() { return STRINGS.profile.oemGuides.miui.summary; },
    get steps() { return STRINGS.profile.oemGuides.miui.steps; },
  },
  {
    id: 'coloros',
    strictness: 'strict',
    get shortLabel() { return STRINGS.profile.oemGuides.coloros.shortLabel; },
    get romName() { return STRINGS.profile.oemGuides.coloros.romName; },
    get summary() { return STRINGS.profile.oemGuides.coloros.summary; },
    get steps() { return STRINGS.profile.oemGuides.coloros.steps; },
  },
  {
    id: 'vivo',
    strictness: 'strict',
    get shortLabel() { return STRINGS.profile.oemGuides.vivo.shortLabel; },
    get romName() { return STRINGS.profile.oemGuides.vivo.romName; },
    get summary() { return STRINGS.profile.oemGuides.vivo.summary; },
    get steps() { return STRINGS.profile.oemGuides.vivo.steps; },
  },
  {
    id: 'samsung',
    strictness: 'moderate',
    get shortLabel() { return STRINGS.profile.oemGuides.samsung.shortLabel; },
    get romName() { return STRINGS.profile.oemGuides.samsung.romName; },
    get summary() { return STRINGS.profile.oemGuides.samsung.summary; },
    get steps() { return STRINGS.profile.oemGuides.samsung.steps; },
  },
  {
    id: 'generic',
    strictness: 'standard',
    get shortLabel() { return STRINGS.profile.oemGuides.generic.shortLabel; },
    get romName() { return STRINGS.profile.oemGuides.generic.romName; },
    get summary() { return STRINGS.profile.oemGuides.generic.summary; },
    get steps() { return STRINGS.profile.oemGuides.generic.steps; },
  },
] as const;

export const OEM_ROM_GUIDE_MAP: Record<OemRomFamily, OemRomGuide> = {
  flyme: OEM_ROM_GUIDES[0],
  miui: OEM_ROM_GUIDES[1],
  coloros: OEM_ROM_GUIDES[2],
  vivo: OEM_ROM_GUIDES[3],
  samsung: OEM_ROM_GUIDES[4],
  generic: OEM_ROM_GUIDES[5],
};

export function detectOemRomFamily(device: Partial<NativeDeviceInfo>): OemRomFamily {
  const combined = [
    device.manufacturer ?? '',
    device.brand ?? '',
    device.model ?? '',
    device.display ?? '',
  ]
    .join(' ')
    .toLowerCase();

  if (combined.includes('meizu') || combined.includes('flyme')) {
    return 'flyme';
  }
  if (
    combined.includes('xiaomi') ||
    combined.includes('redmi') ||
    combined.includes('poco') ||
    combined.includes('miui') ||
    combined.includes('hyperos')
  ) {
    return 'miui';
  }
  if (
    combined.includes('oppo') ||
    combined.includes('realme') ||
    combined.includes('oneplus') ||
    combined.includes('oplus') ||
    combined.includes('coloros')
  ) {
    return 'coloros';
  }
  if (combined.includes('vivo') || combined.includes('iqoo') || combined.includes('funtouch')) {
    return 'vivo';
  }
  if (combined.includes('samsung')) {
    return 'samsung';
  }
  return 'generic';
}

export function formatDetectedDeviceName(device: Partial<NativeDeviceInfo>): string {
  const brand = (device.brand || device.manufacturer || '').trim();
  const model = (device.model || '').trim();
  if (!brand && !model) {
    return STRINGS.profile.oemGuides.defaultDeviceName;
  }
  if (brand && model && !model.toLowerCase().startsWith(brand.toLowerCase())) {
    return `${brand} ${model}`;
  }
  return model || brand;
}
