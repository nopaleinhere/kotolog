export const historyStrings = {
  filters: {
    filter: 'Filter',
    filterWithCount: 'Filter ({count})',
    all: 'Semua',
    today: 'Hari Ini',
    last7Days: '7 Hari Terakhir',
    last30Days: '30 Hari Terakhir',
    noActivity: 'Tanpa Aktivitas',
    applyWithCount: 'Terapkan ({count} Sesi)',
    showingFiltered: 'Menampilkan {shown} dari {total} sesi',
    totalLogged: '{total} total sesi tercatat',
    sessionCount: '{count} sesi imersi',
    hasNotes: 'Ada catatan',
    unspecified: 'Tidak ditentukan',
    notSelected: 'Belum dipilih',
    deleteConfirmDesc:
      'Sesi "{title}" ({duration}) pada {date} akan dihapus permanen dari riwayat.',
  },
  anki: {
    accents: {
      ocean: 'Ocean',
      emerald: 'Emerald',
      sakura: 'Sakura',
    },
    presets: {
      main: 'Utama',
      expression: 'Ekspresi',
      favorite: 'Favorit',
    },
    validation: {
      emptyFront: 'Isi kalimat atau kosakata pada bagian Depan terlebih dahulu.',
      invalidInput: 'Input tidak valid.',
    },
    html: {
      sourceWithTitle: 'Sumber: {title} • {media}',
      sourceWithoutTitle: 'Sumber: {media} • {language}',
      meaningAndNotes: 'ARTI &amp; CATATAN',
      noMeaningYet: 'BELUM ADA ARTI',
      noMeaningDesc:
        'Ingat maknanya dari konteks aslinya atau ketuk <b>Edit</b> di AnkiDroid untuk menambahkan arti.',
      lookupJisho: 'Cari Arti di Jisho ↗',
      lookupDictionary: 'Cari Arti di Kamus ↗',
    },
    notice: {
      addedSuccess: 'Kartu berhasil ditambahkan ke AnkiDroid!',
      sentSuccess: 'Kartu berhasil dikirim.',
      sendFailed: 'Gagal mengirim kartu.',
      androidOnly: 'Integrasi AnkiDroid hanya tersedia pada aplikasi Android.',
      previewEmptyFront: 'Isi kalimat atau kosakata terlebih dahulu untuk mendengar preview.',
      previewAndroidOnly: 'Preview suara pengucapan hanya tersedia di aplikasi Android.',
      openAppFailed: 'Tidak dapat membuka aplikasi AnkiDroid.',
    },
    status: {
      ready: 'AnkiDroid terhubung • Langsung masuk ke deck',
      permissionRequired: 'Izin database AnkiDroid diperlukan',
      notInstalled: 'AnkiDroid belum terpasang • Mode Bagikan',
    },
    submit: {
      sendingWithAudio: 'Membuat audio & mengirim...',
      sending: 'Mengirim...',
      allowAnki: 'Izinkan AnkiDroid',
      sendToAnki: 'Kirim ke AnkiDroid',
    },
    success: {
      deckLabel: 'Deck: {deckName}',
      descWithAudio:
        'Kartumu sudah masuk ke deck beserta audio pengucapannya. Siap langsung direview kapan aja di AnkiDroid!',
      descWithoutAudio:
        'Kartumu sudah tersimpan rapi di deck AnkiDroid. Buka Anki sekarang atau lanjut kirim kosakata lain.',
    },
    advanced: {
      hide: 'Sembunyikan Opsi Lanjutan ▴',
      show: 'Opsi Lanjutan (Deck & Audio) ▾',
    },
  },
} as const;
