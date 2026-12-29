import { describe, expect, test } from '@rstest/core';

import pkg from '../../package.json';
import {
  APP_VERSION,
  checkForAppUpdate,
  compareVersions,
  getInstalledAppVersion,
  selectLatestRelease,
  type GitHubReleaseItem,
} from '../features/profile/logic/updateChecker';

describe('updateChecker', () => {
  test('reads fallback APP_VERSION dynamically from package.json', () => {
    expect(APP_VERSION).toBe(pkg.version);
  });

  test('reads the installed version from Android host global props', () => {
    const previousDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'lynx');
    Object.defineProperty(globalThis, 'lynx', {
      configurable: true,
      value: { __globalProps: { appVersion: '1.6.0-rc.17-dev' } },
      writable: true,
    });

    try {
      expect(getInstalledAppVersion()).toBe('1.6.0-rc.17-dev');
    } finally {
      if (previousDescriptor) {
        Object.defineProperty(globalThis, 'lynx', previousDescriptor);
      } else {
        Reflect.deleteProperty(globalThis, 'lynx');
      }
    }
  });

  test('compares semver and release candidate versions accurately', () => {
    expect(compareVersions('1.5.0', '1.6.0')).toBeGreaterThan(0);
    expect(compareVersions('1.6.0-rc.1', '1.6.0')).toBeGreaterThan(0);
    expect(compareVersions('1.6.0-rc.1', '1.6.0-rc.2')).toBeGreaterThan(0);
    expect(compareVersions('1.6.0', '1.6.0-rc.2')).toBeLessThan(0);
    expect(compareVersions('v1.6.0', '1.6.0')).toBe(0);
  });

  test('ignores drafts and dev-latest rolling tag when selecting latest release', () => {
    const releases: GitHubReleaseItem[] = [
      { tag_name: 'dev-latest', prerelease: true },
      { tag_name: 'v2.0.0', draft: true },
      { tag_name: 'v1.6.0-rc.1', prerelease: true },
      { tag_name: 'v1.5.0', prerelease: false },
    ];

    expect(selectLatestRelease(releases, false)?.tag_name).toBe('v1.5.0');
    expect(selectLatestRelease(releases, true)?.tag_name).toBe('v1.6.0-rc.1');
  });

  test('orders consecutive staging prerelease versions numerically', () => {
    expect(compareVersions('1.6.0-rc.17-dev', '1.6.0-rc.18')).toBeGreaterThan(0);
  });

  test('reports update_available with APK download URL when newer release exists', async () => {
    const mockFetch = (async () => ({
      ok: true,
      status: 200,
      json: async () => [
        {
          tag_name: 'v1.6.0',
          name: 'KotoLog v1.6.0',
          prerelease: false,
          html_url: 'https://github.com/nopaleinhere/kotolog/releases/tag/v1.6.0',
          assets: [
            {
              name: 'kotolog-v1.6.0.apk',
              browser_download_url:
                'https://github.com/nopaleinhere/kotolog/releases/download/v1.6.0/kotolog-v1.6.0.apk',
            },
          ],
        },
      ],
    })) as unknown as typeof fetch;

    const result = await checkForAppUpdate('1.6.0-rc.1', mockFetch);
    expect(result.status).toBe('update_available');
    expect(result.latestVersion).toBe('1.6.0');
    expect(result.downloadUrl).toContain('kotolog-v1.6.0.apk');
  });

  test('reports up_to_date when current version matches latest release', async () => {
    const mockFetch = (async () => ({
      ok: true,
      status: 200,
      json: async () => [
        {
          tag_name: 'v1.6.0-rc.1',
          name: 'KotoLog v1.6.0-rc.1',
          prerelease: true,
          html_url: 'https://github.com/nopaleinhere/kotolog/releases/tag/v1.6.0-rc.1',
          assets: [],
        },
      ],
    })) as unknown as typeof fetch;

    const result = await checkForAppUpdate('1.6.0-rc.1', mockFetch);
    expect(result.status).toBe('up_to_date');
  });
});
