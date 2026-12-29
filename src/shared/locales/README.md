# KotoLog String Resources (`src/shared/locales/`)

Seluruh teks narasi, label tombol, placeholder, dan pesan error ReactLynx dipusatkan di folder ini agar komponen tetap ringkas dan siap mendukung multi-bahasa UI (`KTL-044`).

## Struktur
- `id/common.ts` — Tombol umum, label scope, dan satuan waktu
- `id/dashboard.ts` — Beranda, Hub, Misi, & Tantangan/Sprint
- `id/phrasebook.ts` — Kamus Cepat & Mini-Flashcard Review
- `id/stats.ts` — Perbandingan & Tren, Refleksi Mingguan, & Timeline
- `id/profile.ts` — Impor YouTube Takeout
- `index.ts` — Ekspor `STRINGS` bertipe ketat & helper `formatString(template, vars)`

## Android Native
Untuk kode Java/Kotlin Android (notifikasi, channel, closing lines, adaptive nudges), seluruh teks disimpan di `android/app/src/main/res/values/`:
- `strings.xml` — Label channel notifikasi, aksi cepat, judul/isi notifikasi harian, & shortcut
- `notification_strings.xml` — `<string-array>` closing lines & kumpulan nudge kontekstual (`morning`, `midday`, `afternoon`, `evening`, `general`)
