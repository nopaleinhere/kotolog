import '@testing-library/jest-dom';
import { fireEvent, render, waitFor } from '@lynx-js/react/testing-library';
import { beforeEach, expect, test } from '@rstest/core';

import { App } from '../App';
import { resetMemoryStorageForTest } from '../services/storage';

beforeEach(() => {
  resetMemoryStorageForTest();
  if (typeof globalThis.localStorage !== 'undefined') {
    globalThis.localStorage.clear();
  }
});

test('renders onboarding welcome & goal dialogs, profile daily goal card, and quick log flow', async () => {
  const { findByText, findByTestId, queryByText } = render(<App skipSplash />);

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
  expect(queryByText('Immersion Initiate')).not.toBeInTheDocument();
  expect(await findByText('Gelar Baru Terbuka!')).toBeInTheDocument();
  fireEvent.tap(await findByText('Pakai Sekarang'));
  expect(await findByText('Immersion Initiate')).toBeInTheDocument();
  await waitFor(() => {
    expect(queryByText('Gelar Baru Terbuka!')).not.toBeInTheDocument();
  });

  // Tap profile header to open dedicated Profile screen with Target Harian & App Settings
  fireEvent.tap(await findByText('Naufal'));
  expect(await findByText('Profil')).toBeInTheDocument();
  expect(await findByText('Target Harian')).toBeInTheDocument();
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

  // Open Achievement modal from Profile screen and close it
  fireEvent.tap(await findByText('Achievement (2/11)'));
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
  expect(await findByText('Refold Milestones')).toBeInTheDocument();
  expect(queryByText('Target Harian')).not.toBeInTheDocument();
  expect(queryByText('Gelar & Achievement')).not.toBeInTheDocument();
});
