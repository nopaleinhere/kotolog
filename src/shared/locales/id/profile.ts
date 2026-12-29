export const profileStrings = {
  youtubeImport: {
    sheetTitle: 'Impor YouTube Takeout',
    sheetSubtitle: '{videos} video • {channels} channel teratas ({file})',
    confirmBtn: 'Impor {count} Sesi',
    groupScript: 'Filter Aksara / Bahasa Judul',
    groupChannel: 'Filter Channel / Judul',
    channelPlaceholder: 'Cari nama channel atau kata kunci...',
    groupSettings: 'Pengaturan Log Imersi',
    fieldLanguage: 'Bahasa Target',
    fieldDuration: 'Estimasi Durasi per Video',
    totalEstimate: 'Total estimasi: {hours} jam ({count} video terpilih)',
    unknownChannel: 'Channel Tidak Diketahui',
    scripts: {
      all: 'Semua',
      ja: 'Jepang',
      ko: 'Korea',
      zh: 'Mandarin',
      ar: 'Arab',
    },
    errors: {
      emptyFile: 'File YouTube Takeout kosong.',
      invalidJson: 'Format JSON tidak valid atau file rusak.',
      notArray: 'File harus berupa array watch-history.json dari Google Takeout.',
      noEntries: 'Tidak ada riwayat tontonan YouTube yang valid ditemukan.',
    },
  },
} as const;
