export const navigationStrings = {
  tabs: {
    dashboard: 'Beranda',
    track: 'Catat',
    history: 'Riwayat',
    stats: 'Statistik',
  },
  splash: {
    versionLabel: 'Versi {version}',
  },
  onboarding: {
    welcomeTitle: 'Selamat Datang di KotoLog!',
    welcomeDesc:
      'Bangun kebiasaan imersi bahasamu setiap hari dengan Live Timer, Quick Log, analitik habit, dan gelar RPG.',
    nameLabel: 'Nama Panggilan',
    namePlaceholder: 'Nama panggilanmu',
    nextBtn: 'Lanjut',
    goalTitle: 'Atur Target Harian',
    goalDesc:
      'Pilih target durasi imersi harianmu. Kamu bisa mengubahnya kapan saja di halaman Profil.',
    startBtn: 'Mulai Imersi',
    goalLabels: {
      30: 'Santai • Cocok untuk pemula',
      60: 'Rekomendasi • Konsisten setiap hari',
      90: 'Fokus • Progres lebih cepat',
      120: 'Intensif • Target imersi penuh',
    } as Record<number, string>,
  },
} as const;
