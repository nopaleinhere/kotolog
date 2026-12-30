import { fetchGitHubReleasesNative } from '../../../shared/hooks/useAndroidBackHandler';
import { APP_VERSION } from '../../../shared/constants/app';
import { formatString, STRINGS } from '../../../shared/locales';

export { APP_VERSION };
export const GITHUB_RELEASES_API = 'https://api.github.com/repos/nopaleinhere/kotolog/releases?per_page=10';
export const GITHUB_RELEASES_PAGE = 'https://github.com/nopaleinhere/kotolog/releases';

export function getInstalledAppVersion(): string {
  const host = globalThis as typeof globalThis & {
    lynx?: { __globalProps?: Record<string, unknown> };
  };
  const appVersion = host.lynx?.__globalProps?.appVersion;
  return typeof appVersion === 'string' && appVersion.trim()
    ? appVersion.trim()
    : APP_VERSION;
}

export interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

export interface GitHubReleaseItem {
  tag_name?: string;
  name?: string;
  draft?: boolean;
  prerelease?: boolean;
  html_url?: string;
  assets?: GitHubReleaseAsset[];
}

export type UpdateCheckStatus = 'idle' | 'checking' | 'update_available' | 'up_to_date' | 'error';

export interface UpdateCheckResult {
  status: Exclude<UpdateCheckStatus, 'idle' | 'checking'>;
  currentVersion: string;
  latestVersion?: string;
  releaseName?: string;
  downloadUrl?: string;
  releaseUrl?: string;
  isPrerelease?: boolean;
  message: string;
}

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string | null;
  prereleaseNum: number;
}

export function parseVersion(raw: string): ParsedSemver | null {
  const cleaned = raw.trim().replace(/^v/i, '');
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([a-zA-Z]+)\.?(\d+)?)?/.exec(cleaned);
  if (!match) return null;
  return {
    major: Number.parseInt(match[1], 10),
    minor: Number.parseInt(match[2], 10),
    patch: Number.parseInt(match[3], 10),
    prerelease: match[4] ? match[4].toLowerCase() : null,
    prereleaseNum: match[5] ? Number.parseInt(match[5], 10) : 0,
  };
}

/**
 * Compares two version strings.
 * Returns > 0 if `latest` is newer than `current`, 0 if equal, < 0 if older.
 */
export function compareVersions(current: string, latest: string): number {
  const a = parseVersion(current);
  const b = parseVersion(latest);
  if (!a || !b) return 0;

  if (b.major !== a.major) return b.major - a.major;
  if (b.minor !== a.minor) return b.minor - a.minor;
  if (b.patch !== a.patch) return b.patch - a.patch;

  // Final release (no prerelease) is newer than any prerelease of the same version
  if (a.prerelease && !b.prerelease) return 1;
  if (!a.prerelease && b.prerelease) return -1;
  if (!a.prerelease && !b.prerelease) return 0;

  if (a.prerelease !== b.prerelease) {
    return (b.prerelease ?? '').localeCompare(a.prerelease ?? '');
  }
  return b.prereleaseNum - a.prereleaseNum;
}

export function selectLatestRelease(
  releases: readonly GitHubReleaseItem[],
  includePrereleases = false,
): GitHubReleaseItem | null {
  let best: GitHubReleaseItem | null = null;

  for (const item of releases) {
    if (!item || item.draft) continue;
    const tag = (item.tag_name ?? '').trim();
    if (!tag || tag === 'dev-latest') continue;
    if (!parseVersion(tag)) continue;
    if (item.prerelease && !includePrereleases) continue;

    if (!best || compareVersions(best.tag_name ?? '', tag) > 0) {
      best = item;
    }
  }
  return best;
}

export async function checkForAppUpdate(
  currentVersion = getInstalledAppVersion(),
  fetcher?: typeof fetch,
): Promise<UpdateCheckResult> {
  const currentParsed = parseVersion(currentVersion);
  const includePrereleases = Boolean(currentParsed?.prerelease);

  try {
    let payload: GitHubReleaseItem[];
    const nativeRes = fetcher ? null : await fetchGitHubReleasesNative(GITHUB_RELEASES_API);

    if (nativeRes !== null) {
      if (nativeRes.status === 0) {
        return {
          status: 'error',
          currentVersion,
          releaseUrl: GITHUB_RELEASES_PAGE,
          message: STRINGS.profile.update.githubUnreachable,
        };
      }
      if (nativeRes.status < 200 || nativeRes.status >= 300) {
        return {
          status: 'error',
          currentVersion,
          releaseUrl: GITHUB_RELEASES_PAGE,
          message: formatString(STRINGS.profile.update.httpError, { status: nativeRes.status }),
        };
      }
      payload = JSON.parse(nativeRes.body) as GitHubReleaseItem[];
    } else {
      const response = await (fetcher ?? fetch)(GITHUB_RELEASES_API, {
        headers: {
          Accept: 'application/vnd.github+json',
        },
      });
      if (!response.ok) {
        return {
          status: 'error',
          currentVersion,
          releaseUrl: GITHUB_RELEASES_PAGE,
          message: formatString(STRINGS.profile.update.httpError, { status: response.status }),
        };
      }
      payload = (await response.json()) as GitHubReleaseItem[];
    }

    if (!Array.isArray(payload)) {
      return {
        status: 'error',
        currentVersion,
        releaseUrl: GITHUB_RELEASES_PAGE,
        message: STRINGS.profile.update.invalidPayload,
      };
    }

    const latest = selectLatestRelease(payload, includePrereleases);
    if (!latest || !latest.tag_name) {
      return {
        status: 'up_to_date',
        currentVersion,
        releaseUrl: GITHUB_RELEASES_PAGE,
        message: formatString(STRINGS.profile.update.upToDateShort, { version: currentVersion }),
      };
    }

    const latestClean = latest.tag_name.replace(/^v/i, '');
    const apkAsset = latest.assets?.find((asset) =>
      typeof asset.name === 'string' && asset.name.toLowerCase().endsWith('.apk'),
    );
    const downloadUrl = apkAsset?.browser_download_url || latest.html_url || GITHUB_RELEASES_PAGE;
    const releaseUrl = latest.html_url || GITHUB_RELEASES_PAGE;

    if (compareVersions(currentVersion, latestClean) > 0) {
      return {
        status: 'update_available',
        currentVersion,
        latestVersion: latestClean,
        releaseName: latest.name || latest.tag_name,
        downloadUrl,
        releaseUrl,
        isPrerelease: Boolean(latest.prerelease),
        message: formatString(STRINGS.profile.update.available, { version: latestClean }),
      };
    }

    return {
      status: 'up_to_date',
      currentVersion,
      latestVersion: latestClean,
      releaseName: latest.name || latest.tag_name,
      downloadUrl,
      releaseUrl,
      isPrerelease: Boolean(latest.prerelease),
      message: formatString(STRINGS.profile.update.upToDate, { version: currentVersion }),
    };
  } catch {
    return {
      status: 'error',
      currentVersion,
      releaseUrl: GITHUB_RELEASES_PAGE,
      message: 'Tidak dapat terhubung ke GitHub. Periksa koneksi internetmu.',
    };
  }
}
