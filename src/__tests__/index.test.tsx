import '@testing-library/jest-dom';
import { act, createEvent, fireEvent, render, waitFor } from '@lynx-js/react/testing-library';
import { beforeEach, expect, test } from '@rstest/core';

import { App } from '../App';
import { resetMemoryStorageForTest } from '../shared/services/storage';

function fireLynxInput(element: HTMLElement, value: string) {
  const event = createEvent('bindEvent:input', element);
  Object.assign(event, {
    eventType: 'bindEvent',
    eventName: 'input',
    detail: { value },
  });
  act(() => {
    element.dispatchEvent(event);
  });
}

beforeEach(() => {
  resetMemoryStorageForTest();
  if (typeof globalThis.localStorage !== 'undefined') {
    globalThis.localStorage.clear();
  }
});

test('shows dedicated AuthScreen on first launch without Firebase wording and warns on offline mode', async () => {
  const { findByText, findByTestId, queryByText } = render(<App skipSplash />);

  expect(await findByTestId('auth-screen')).toBeInTheDocument();
  expect(await findByTestId('auth-google-btn')).toBeInTheDocument();
  expect(await findByTestId('auth-github-btn')).toBeInTheDocument();
  expect(queryByText(/firebase/i)).not.toBeInTheDocument();

  // Choose offline mode
  fireEvent.tap(await findByTestId('auth-offline-btn'));

  // Complete onboarding
  fireEvent.tap(await findByText('Lanjut'));
  fireEvent.tap(await findByText('Mulai Imersi'));

  // Open Profile and verify offline warning banner is visible and no "Firebase" text appears
  fireEvent.tap(await findByText('Naufal'));
  expect(await findByTestId('profile-offline-warning')).toBeInTheDocument();
  expect(queryByText(/firebase/i)).not.toBeInTheDocument();

  // Tapping Masuk / Daftar Akun reopens AuthScreen
  fireEvent.tap(await findByTestId('profile-open-auth-btn'));
  expect(await findByTestId('auth-screen')).toBeInTheDocument();
  fireEvent.tap(await findByTestId('auth-back-btn'));
});

test('renders onboarding welcome & goal dialogs, profile daily goal card, and quick log flow', async () => {
  const { findByText, findAllByText, findByTestId, queryByText } = render(<App skipSplash skipAuth />);

  // Onboarding: Welcome Dialog -> Target Harian Dialog
  expect(await findByText('Selamat Datang di KotoLog!')).toBeInTheDocument();
  fireEvent.tap(await findByText('Lanjut'));

  expect(await findByText('Atur Target Harian')).toBeInTheDocument();
  fireEvent.tap(await findByText('1j 30m'));
  fireEvent.tap(await findByText('Mulai Imersi'));

  expect(await findByText('Naufal')).toBeInTheDocument();
  expect(await findByText('Novice Wanderer')).toBeInTheDocument();
  expect(await findByText('Target harian: 1j 30m')).toBeInTheDocument();
  expect(await findByText('Belum ada sesi imersi')).toBeInTheDocument();

  // Navigate to Catat tab and switch to Quick Log
  fireEvent.tap(await findByText('Catat'));
  fireEvent.tap(await findByText('Quick Log'));
  fireEvent.tap(await findByText('Catat Imersi'));

  expect(await findByText('Tercatat 30m ke riwayat imersi!')).toBeInTheDocument();
  // KTL-013: Quick Log does NOT unlock Live Timer-only achievements
  expect(queryByText('Immersion Initiate')).not.toBeInTheDocument();
  expect(queryByText('Gelar Baru Terbuka!')).not.toBeInTheDocument();

  // Tap profile header to open dedicated Profile screen with Target Harian & App Settings
  fireEvent.tap(await findByText('Naufal'));
  expect(await findByText('Profil')).toBeInTheDocument();
  expect(await findByText('Target Harian per Bahasa')).toBeInTheDocument();
  expect(await findByText('Edit Profile')).toBeInTheDocument();
  expect(await findByText('Pengaturan Aplikasi')).toBeInTheDocument();
  expect(await findByText('Notifikasi')).toBeInTheDocument();
  expect(await findByText('Tema')).toBeInTheDocument();
  expect(await findByText('Akhir Hari (End of Day)')).toBeInTheDocument();

  // Notification permission: OFF -> tap opens prompt -> Allow -> stays locked ON
  fireEvent.tap(await findByTestId('notification-permission-switch'));
  expect(await findByText('Izinkan Notifikasi KotoLog?')).toBeInTheDocument();
  fireEvent.tap(await findByText('Izinkan'));
  expect(await findByText('Pengingat Harian')).toBeInTheDocument();

  // Tapping again while ON does NOT disable it and informs user
  fireEvent.tap(await findByTestId('notification-permission-switch'));
  expect(
    await findByText('Izin aktif. Matikan melalui Pengaturan sistem perangkat.'),
  ).toBeInTheDocument();

  // Open Edit Profile screen and navigate back using icon button
  fireEvent.tap(await findByText('Edit Profile'));
  expect(await findByText('Nama Profil')).toBeInTheDocument();
  fireEvent.tap(await findByTestId('edit-profile-back-btn'));

  // Open Achievement modal from Profile screen and close it (1/11 since Quick Log does not unlock)
  fireEvent.tap(await findByText('Achievement (1/11)'));
  expect(await findByText('Gelar & Achievement')).toBeInTheDocument();
  fireEvent.tap(await findByText('Tutup'));
  await waitFor(() => {
    expect(queryByText('Gelar & Achievement')).not.toBeInTheDocument();
  });

  // Back to main shell using icon button
  fireEvent.tap(await findByTestId('profile-back-btn'));
  await waitFor(() => {
    expect(queryByText('Profil')).not.toBeInTheDocument();
  });

  // Verify entry appears in Riwayat tab with trash icon button & delete confirmation dialog
  fireEvent.tap(await findByText('Riwayat'));
  const deleteBtn = await findByTestId('history-delete-btn');
  expect(deleteBtn).toBeInTheDocument();
  fireEvent.tap(deleteBtn);
  expect(await findByText('Hapus Sesi Imersi?')).toBeInTheDocument();
  fireEvent.tap(await findByText('Batal'));
  expect(queryByText('Hapus Sesi Imersi?')).not.toBeInTheDocument();

  // Verify Stats tab renders habit & milestones WITHOUT Target Harian or Gelar & Achievement
  fireEvent.tap(await findByText('Statistik'));
  expect(await findByText('Streak Imersi')).toBeInTheDocument();
  expect(await findByText('Distribusi Bahasa')).toBeInTheDocument();
  expect(await findByText('Refold Milestones')).toBeInTheDocument();
  expect(queryByText('Target Harian')).not.toBeInTheDocument();
  expect(queryByText('Gelar & Achievement')).not.toBeInTheDocument();
});

test('supports countdown adjustment, focus mode inline title/notes, activity dropdown, expandable multi-filter history, and global stats', async () => {
  const { findByText, findAllByText, findByTestId, queryByText } = render(<App skipSplash skipAuth />);

  // Complete onboarding quickly
  fireEvent.tap(await findByText('Lanjut'));
  fireEvent.tap(await findByText('Mulai Imersi'));

  // Open Catat tab, switch to Countdown mode and adjust minutes
  fireEvent.tap(await findByText('Catat'));
  fireEvent.tap(await findByTestId('timer-mode-countdown'));
  expect(await findByText('00:25:00')).toBeInTheDocument();
  expect(queryByText('Berjalan: 0m')).not.toBeInTheDocument();
  fireEvent.tap(await findByTestId('countdown-plus-5'));
  expect(await findByText('00:30:00')).toBeInTheDocument();
  expect(queryByText('Durasi: 30m')).not.toBeInTheDocument();

  // Open Mode Fokus (minimal: no title/notes inputs, X icon closes cleanly)
  fireEvent.tap(await findByText('Mode Fokus'));
  expect(queryByText('focus-title-input')).not.toBeInTheDocument();
  expect(queryByText('focus-notes-input')).not.toBeInTheDocument();
  fireEvent.tap(await findByTestId('focus-exit-btn'));
  await waitFor(() => {
    expect(queryByText('Mode Fokus • Hitung Mundur')).not.toBeInTheDocument();
  });

  // Fill Title & Notes in TrackScreen before logging via Quick Log
  fireLynxInput(await findByTestId('session-title-input'), 'Sousou no Frieren Ep 10');
  fireLynxInput(await findByTestId('session-notes-input'), 'Paham 85% dialog utama');

  // Select Activity from dropdown, pick Refold Category & Media, and log via Quick Log
  fireEvent.tap(await findByTestId('activity-dropdown-trigger'));
  fireEvent.tap(await findByTestId('activity-option-Tanpa Subtitle'));
  expect(await findByText('Tanpa Subtitle')).toBeInTheDocument();

  fireEvent.tap(await findByTestId('track-picker-category'));
  fireEvent.tap(await findByTestId('refold-item-reading_intensive'));
  fireEvent.tap(await findByTestId('track-picker-media'));
  fireEvent.tap(await findByText('Visual Novel'));
  fireEvent.tap(await findByText('Quick Log'));
  fireEvent.tap(await findByText('Catat Imersi'));

  // Dismiss achievement celebration if shown
  if (queryByText('Gelar Baru Terbuka!')) {
    fireEvent.tap(await findByText('Nanti'));
  }

  // Verify Riwayat renders single Filter button opening bottom sheet, expandable item card with notes
  fireEvent.tap(await findByText('Riwayat'));
  expect(await findByTestId('history-filter-open-btn')).toBeInTheDocument();
  expect(await findByText('Sousou no Frieren Ep 10')).toBeInTheDocument();

  // Tap item to expand full details including Catatan Sesi
  fireEvent.tap(await findByText('Sousou no Frieren Ep 10'));
  expect(await findByText('Catatan Sesi')).toBeInTheDocument();
  expect(await findByText('Paham 85% dialog utama')).toBeInTheDocument();

  // Open single Filter bottom sheet, select Activity filter, and apply
  fireEvent.tap(await findByTestId('history-filter-open-btn'));
  expect(await findByText('Filter Riwayat')).toBeInTheDocument();
  fireEvent.tap(await findByTestId('filter-activity-Tanpa Subtitle'));
  fireEvent.tap(await findByTestId('filter-sheet-apply-btn'));
  expect(await findByText('Filter (1)')).toBeInTheDocument();
  expect(await findByText('Menampilkan 1 dari 1 sesi')).toBeInTheDocument();

  // Change active language to Inggris from top header -> Riwayat changes to empty for Inggris
  fireEvent.tap(await findByTestId('header-language-btn'));
  fireEvent.tap(await findByTestId('lang-option-en'));
  expect(await findByText('Riwayat Masih Kosong')).toBeInTheDocument();
  expect(queryByText('Sousou no Frieren Ep 10')).not.toBeInTheDocument();

  // Statistik remains global across languages (shows Jepang breakdown & Streak)
  fireEvent.tap(await findByText('Statistik'));
  expect(await findByText('Streak Imersi')).toBeInTheDocument();
  // KTL-016: Quick Log does NOT mark today's streak as completed
  expect(await findByText('Belum imersi hari ini')).toBeInTheDocument();
  expect(await findByText('Distribusi Bahasa')).toBeInTheDocument();
  expect(await findByText('Jepang')).toBeInTheDocument();
  // KTL-015: Info icon opens and closes the rule explanation dialog
  fireEvent.tap(await findByTestId('stats-rule-info-btn'));
  expect(await findByText('Aturan Progres Streak & Gelar')).toBeInTheDocument();
  fireEvent.tap(await findByTestId('rule-info-close-btn'));
  expect(queryByText('Aturan Progres Streak & Gelar')).not.toBeInTheDocument();
});

test('tracks approved Datadog views and actions without attaching user-entered values', async () => {
  const telemetryEvents: string[] = [];
  const previousNativeModules = Object.getOwnPropertyDescriptor(globalThis, 'NativeModules');
  Object.defineProperty(globalThis, 'NativeModules', {
    configurable: true,
    value: {
      KotoLogDatadog: {
        trackView: (viewName: string) => telemetryEvents.push(`view:${viewName}`),
        trackAction: (actionName: string) => telemetryEvents.push(`action:${actionName}`),
      },
    },
  });

  try {
    const { findByText, findByTestId } = render(<App skipSplash skipAuth />);

    fireEvent.tap(await findByText('Lanjut'));
    fireEvent.tap(await findByText('Mulai Imersi'));
    await waitFor(() => {
      expect(telemetryEvents).toContain('action:onboarding_complete');
      expect(telemetryEvents).toContain('view:dashboard');
    });

    fireEvent.tap(await findByText('Catat'));
    fireEvent.tap(await findByText('Mulai'));
    fireEvent.tap(await findByText('Jeda'));
    fireEvent.tap(await findByText('Quick Log'));
    fireEvent.tap(await findByText('Catat Imersi'));
    fireEvent.tap(await findByTestId('header-language-btn'));
    fireEvent.tap(await findByTestId('lang-option-en'));

    await waitFor(() => {
      expect(telemetryEvents).toEqual(
        expect.arrayContaining([
          'view:onboarding',
          'view:track',
          'action:immersion_start',
          'action:immersion_save',
          'action:language_change',
        ]),
      );
    });
    expect(telemetryEvents.some((event) => event.includes('Naufal'))).toBe(false);
  } finally {
    if (previousNativeModules) {
      Object.defineProperty(globalThis, 'NativeModules', previousNativeModules);
    } else {
      Reflect.deleteProperty(globalThis, 'NativeModules');
    }
  }
});

test('allows editing saved history logs and configuring per-language daily goals', async () => {
  const { findByText, findAllByText, findByTestId, queryByText } = render(<App skipSplash skipAuth />);

  // Complete onboarding with default 1j goal
  fireEvent.tap(await findByText('Lanjut'));
  fireEvent.tap(await findByText('Mulai Imersi'));

  // Open Profile and set English daily goal to 30m while keeping Japanese at 1j
  fireEvent.tap(await findByText('Naufal'));
  expect(await findByText('Target Harian per Bahasa')).toBeInTheDocument();
  fireEvent.tap(await findByTestId('goal-lang-en'));
  fireEvent.tap(await findByTestId('goal-option-30'));
  expect(await findByTestId('goal-lang-en')).toHaveTextContent('30m');

  fireEvent.tap(await findByTestId('profile-back-btn'));
  await waitFor(() => {
    expect(queryByText('Target Harian per Bahasa')).not.toBeInTheDocument();
  });

  // Dashboard shows Japanese 1j, then switches to English 30m
  expect(await findByText('Target harian: 1j')).toBeInTheDocument();
  fireEvent.tap(await findByTestId('header-language-btn'));
  fireEvent.tap(await findByTestId('lang-option-en'));
  expect(await findByText('Target harian: 30m')).toBeInTheDocument();

  // Switch back to Japanese, log a quick session, and edit it in Riwayat
  fireEvent.tap(await findByTestId('header-language-btn'));
  fireEvent.tap(await findByTestId('lang-option-ja'));
  fireEvent.tap(await findByText('Catat'));
  fireEvent.tap(await findByText('Quick Log'));
  fireEvent.tap(await findByText('Catat Imersi'));

  if (queryByText('Gelar Baru Terbuka!')) {
    fireEvent.tap(await findByText('Nanti'));
  }

  fireEvent.tap(await findByText('Riwayat'));
  // Edit button is inside expanded details, and noisy "Detail"/"Ketuk untuk lihat rincian" text is removed
  expect(queryByText('Edit Sesi')).not.toBeInTheDocument();
  expect(queryByText('Detail ▾')).not.toBeInTheDocument();
  expect(queryByText('Ketuk untuk lihat rincian')).not.toBeInTheDocument();
  fireEvent.tap(await findByText('Active Listening — Anime'));
  fireEvent.tap(await findByTestId('history-edit-btn'));
  expect(await findByText('Edit Sesi Imersi')).toBeInTheDocument();

  fireLynxInput(await findByTestId('edit-log-duration-input'), '45');
  fireLynxInput(await findByTestId('edit-log-title-input'), 'Yotsuba Vol 2');
  fireEvent.tap(await findByTestId('edit-picker-category'));
  fireEvent.tap(await findByTestId('refold-item-reading'));
  fireEvent.tap(await findByTestId('edit-picker-media'));
  fireEvent.tap(await findByTestId('media-item-manga'));
  fireLynxInput(await findByTestId('edit-log-notes-input'), 'Bab 8-9 lancar');
  fireEvent.tap(await findByTestId('edit-log-save-btn'));

  await waitFor(() => {
    expect(queryByText('Edit Sesi Imersi')).not.toBeInTheDocument();
  });
  expect(await findByText('Yotsuba Vol 2')).toBeInTheDocument();
  expect((await findAllByText('45m')).length).toBeGreaterThanOrEqual(1);
});

test('opens OEM background diagnostics & whitelist guide in Profile and switches ROM tabs', async () => {
  const { findByText, findByTestId, queryByText } = render(<App skipSplash skipAuth />);

  fireEvent.tap(await findByText('Lanjut'));
  fireEvent.tap(await findByText('Mulai Imersi'));

  fireEvent.tap(await findByText('Naufal'));
  fireEvent.tap(await findByTestId('open-oem-guide-btn'));
  expect(await findByText('Diagnostik & Whitelist ROM')).toBeInTheDocument();
  expect(await findByText('Status Izin Latar Belakang')).toBeInTheDocument();

  // Switch between Flyme, MIUI, and ColorOS guides
  fireEvent.tap(await findByTestId('oem-tab-flyme'));
  expect(await findByText('Flyme OS (Meizu)')).toBeInTheDocument();
  expect(await findByText('Izinkan Berjalan di Latar Belakang')).toBeInTheDocument();

  fireEvent.tap(await findByTestId('oem-tab-miui'));
  expect(await findByText('HyperOS & MIUI (Xiaomi / POCO / Redmi)')).toBeInTheDocument();

  fireEvent.tap(await findByTestId('oem-tab-coloros'));
  expect(
    await findByText('ColorOS, Realme UI & OxygenOS (OPPO / Realme / OnePlus)'),
  ).toBeInTheDocument();

  fireEvent.tap(await findByTestId('oem-guide-close-btn'));
  await waitFor(() => {
    expect(queryByText('Diagnostik & Whitelist ROM')).not.toBeInTheDocument();
  });
});
