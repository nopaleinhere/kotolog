import type { NativeDeviceInfo } from '../../../shared/hooks/useAndroidBackHandler';

export type OemRomFamily = 'flyme' | 'miui' | 'coloros' | 'vivo' | 'samsung' | 'generic';

export interface OemStepGuide {
  title: string;
  path: string;
  detail: string;
}

export interface OemRomGuide {
  id: OemRomFamily;
  shortLabel: string;
  romName: string;
  strictness: 'strict' | 'moderate' | 'standard';
  summary: string;
  steps: readonly OemStepGuide[];
}

export const OEM_ROM_GUIDES: readonly OemRomGuide[] = [
  {
    id: 'flyme',
    shortLabel: 'Flyme',
    romName: 'Flyme OS (Meizu)',
    strictness: 'strict',
    summary:
      'Flyme otomatis menghentikan service latar belakang saat aplikasi di-swipe dari Recent Apps kecuali diizinkan manual.',
    steps: [
      {
        title: 'Izinkan Berjalan di Latar Belakang',
        path: 'Security / Pengaturan → Aplikasi → KotoLog → Manajemen Daya',
        detail:
          'Pilih "Izinkan berjalan di latar belakang" (Allow background running), bukan Smart Background.',
      },
      {
        title: 'Aktifkan Mulai Otomatis (Auto-Launch)',
        path: 'Security → Izin (Permissions) → Manajemen Latar Belakang / Auto-launch',
        detail: 'Aktifkan switch untuk KotoLog agar service timer tetap menyala otomatis.',
      },
      {
        title: 'Kunci KotoLog di Recent Apps',
        path: 'Buka Recent Apps → Tekan lama kartu KotoLog → Pilih Ikon Gembok (Lock)',
        detail: 'Mencegah tombol "Bersihkan Semua" mematikan notifikasi timer yang sedang berjalan.',
      },
    ],
  },
  {
    id: 'miui',
    shortLabel: 'HyperOS / MIUI',
    romName: 'HyperOS & MIUI (Xiaomi / POCO / Redmi)',
    strictness: 'strict',
    summary:
      'HyperOS & MIUI memutus Foreground Service saat swipe Recents jika Mulai Otomatis (Autostart) belum aktif.',
    steps: [
      {
        title: 'Aktifkan Mulai Otomatis (Autostart)',
        path: 'Setelan → Aplikasi → Kelola Aplikasi → KotoLog → Mulai Otomatis',
        detail: 'Nyalakan switch "Mulai otomatis di latar belakang" (Background autostart).',
      },
      {
        title: 'Penghemat Baterai: Tanpa Pembatasan',
        path: 'Info Aplikasi KotoLog → Penghemat Baterai (Battery Saver)',
        detail: 'Pilih opsi paling atas "Tanpa pembatasan" (No restrictions).',
      },
      {
        title: 'Kunci di Recent Apps',
        path: 'Buka Recent Apps → Tekan lama KotoLog → Ketuk Ikon Gembok',
        detail: 'Menjaga timer tetap hidup meski kamu membersihkan daftar Recent Apps.',
      },
    ],
  },
  {
    id: 'coloros',
    shortLabel: 'ColorOS / Realme',
    romName: 'ColorOS, Realme UI & OxygenOS (OPPO / Realme / OnePlus)',
    strictness: 'strict',
    summary:
      'ColorOS & Realme UI membekukan aplikasi latar belakang secara agresif jika aktivitas latar belakang dibatasi.',
    steps: [
      {
        title: 'Izinkan Aktivitas Latar Belakang',
        path: 'Info Aplikasi KotoLog → Penggunaan Baterai',
        detail:
          'Aktifkan "Izinkan aktivitas latar belakang" (Allow background activity) dan "Izinkan mulai otomatis".',
      },
      {
        title: 'Matikan Optimasi Cepat / App Freeze',
        path: 'Pengaturan → Baterai → Pengaturan Lainnya → Optimalkan Penggunaan Baterai',
        detail: 'Cari KotoLog lalu pilih "Jangan optimalkan" (Don\'t optimize).',
      },
      {
        title: 'Kunci Kartu di Recent Apps',
        path: 'Recent Apps → Ketuk ikon titik tiga (⋮) di KotoLog → Kunci (Lock)',
        detail: 'Supaya notifikasi timer tidak hilang saat menekan tombol Close All.',
      },
    ],
  },
  {
    id: 'vivo',
    shortLabel: 'Vivo / iQOO',
    romName: 'Funtouch OS & OriginOS (Vivo / iQOO)',
    strictness: 'strict',
    summary:
      'Funtouch OS & OriginOS membutuhkan izin konsumsi daya latar belakang tinggi agar timer tidak dihentikan.',
    steps: [
      {
        title: 'Penggunaan Baterai Tidak Dibatasi',
        path: 'Info Aplikasi KotoLog → Baterai → Penggunaan Baterai Latar Belakang',
        detail: 'Pilih "Tidak dibatasi" (Unrestricted / High background power usage).',
      },
      {
        title: 'Aktifkan Autostart',
        path: 'Pengaturan → Aplikasi → Autostart → KotoLog',
        detail: 'Nyalakan izin Autostart untuk KotoLog.',
      },
      {
        title: 'Kunci di Recent Apps',
        path: 'Recent Apps → Ketuk panah kecil di atas KotoLog → Kunci (Lock)',
        detail: 'Menjaga sesi timer aman dari pembersihan memori.',
      },
    ],
  },
  {
    id: 'samsung',
    shortLabel: 'One UI',
    romName: 'One UI (Samsung)',
    strictness: 'moderate',
    summary:
      'One UI bisa memasukkan aplikasi yang jarang dibuka ke daftar Tidur Pulas (Deep Sleeping Apps).',
    steps: [
      {
        title: 'Set Baterai ke Tidak Dibatasi',
        path: 'Info Aplikasi KotoLog → Baterai',
        detail: 'Pilih "Tidak dibatasi" (Unrestricted), bukan Dioptimalkan.',
      },
      {
        title: 'Masukkan ke Aplikasi Tidak Pernah Tidur',
        path: 'Pengaturan → Perawatan Perangkat → Baterai → Batas Penggunaan Latar Belakang',
        detail: 'Tambahkan KotoLog ke daftar "Aplikasi yang tidak pernah tidur" (Never sleeping apps).',
      },
    ],
  },
  {
    id: 'generic',
    shortLabel: 'Standar',
    romName: 'Android Standar (Pixel / AOSP / Lainnya)',
    strictness: 'standard',
    summary:
      'Pada Android standar, cukup pastikan izin Notifikasi aktif dan penggunaan baterai diset Tidak Dibatasi.',
    steps: [
      {
        title: 'Penggunaan Baterai Tidak Dibatasi',
        path: 'Info Aplikasi KotoLog → Penggunaan Baterai Aplikasi',
        detail: 'Pilih "Tidak dibatasi" (Unrestricted) agar timer akurat di latar belakang.',
      },
      {
        title: 'Pastikan Notifikasi Timer Aktif',
        path: 'Info Aplikasi KotoLog → Notifikasi',
        detail: 'Pastikan kategori notifikasi Live Timer menyala.',
      },
    ],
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
    return 'Perangkat Android';
  }
  if (brand && model && !model.toLowerCase().startsWith(brand.toLowerCase())) {
    return `${brand} ${model}`;
  }
  return model || brand;
}
