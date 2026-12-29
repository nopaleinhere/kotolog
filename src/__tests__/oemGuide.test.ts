import { describe, expect, test } from '@rstest/core';

import {
  detectOemRomFamily,
  formatDetectedDeviceName,
  OEM_ROM_GUIDE_MAP,
  OEM_ROM_GUIDES,
} from '../features/profile/logic/oemGuide';

describe('oemGuide', () => {
  test('detects Flyme, HyperOS/MIUI, ColorOS, Vivo, Samsung, and Generic devices', () => {
    expect(detectOemRomFamily({ manufacturer: 'Meizu', display: 'Flyme 10.5.0.0A' })).toBe('flyme');
    expect(detectOemRomFamily({ manufacturer: 'Xiaomi', brand: 'POCO', model: '23127PN0CG' })).toBe(
      'miui',
    );
    expect(detectOemRomFamily({ manufacturer: 'OPPO', brand: 'realme' })).toBe('coloros');
    expect(detectOemRomFamily({ manufacturer: 'OnePlus', model: 'CPH2449' })).toBe('coloros');
    expect(detectOemRomFamily({ manufacturer: 'vivo', brand: 'iQOO' })).toBe('vivo');
    expect(detectOemRomFamily({ manufacturer: 'samsung', model: 'SM-S928B' })).toBe('samsung');
    expect(detectOemRomFamily({ manufacturer: 'Google', model: 'Pixel 9' })).toBe('generic');
  });

  test('formats detected device name cleanly without duplicating brand prefix', () => {
    expect(formatDetectedDeviceName({ brand: 'Meizu', model: 'Meizu 21' })).toBe('Meizu 21');
    expect(formatDetectedDeviceName({ brand: 'Xiaomi', model: '23127PN0CG' })).toBe(
      'Xiaomi 23127PN0CG',
    );
    expect(formatDetectedDeviceName({})).toBe('Perangkat Android');
  });

  test('provides step-by-step whitelist guides for all ROM families', () => {
    expect(OEM_ROM_GUIDES.length).toBe(6);
    for (const guide of OEM_ROM_GUIDES) {
      expect(OEM_ROM_GUIDE_MAP[guide.id]).toBe(guide);
      expect(guide.steps.length).toBeGreaterThanOrEqual(2);
    }
  });
});
