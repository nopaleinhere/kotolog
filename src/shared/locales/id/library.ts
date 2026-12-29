export const libraryStrings = {
  filters: {
    all: 'Semua',
    ongoing: 'Berjalan',
    completed: 'Selesai',
    paused: 'Ditunda',
    allLanguages: 'Semua Bahasa',
    filter: 'Filter',
    filterWithCount: 'Filter ({count})',
    applyWithCount: 'Terapkan ({count} Seri)',
  },
  header: {
    summary: '{total} seri • {ongoing} berjalan',
  },
  card: {
    durationCollected: '{duration} terkumpul',
    sessionCount: '{count} sesi',
  },
  form: {
    editTitle: 'Ubah Seri Konten',
    addTitle: 'Tambah Seri Konten',
    saveEdit: 'Simpan',
    saveAdd: 'Tambahkan',
    titleRequired: 'Judul seri/konten wajib diisi.',
    invalidTotalUnits: 'Total episode/bab harus berupa angka positif.',
  },
  delete: {
    confirmDesc: '"{title}" akan dihapus dari pustaka. Riwayat sesi lama tetap tersimpan aman.',
  },
} as const;
