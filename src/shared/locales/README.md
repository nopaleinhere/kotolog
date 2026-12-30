# KotoLog String Resources (`src/shared/locales/`)

Seluruh teks narasi, label tombol, placeholder, pesan error, nama bahasa/media/pemahaman, preset aktivitas, dan status aplikasi ReactLynx dipusatkan di folder ini dengan dukungan 3 bahasa UI aktif (`KTL-044`):
- `id` — Indonesia (base / fallback)
- `en` — English
- `ja` — 日本語

## Struktur Folder (Simetris untuk `id/`, `en/`, `ja/`)
Setiap folder locale memiliki 4 file dengan struktur identik:
- `<locale>/core.ts` — `common` (tombol umum, label scope, satuan waktu, nama bahasa, label jenis media, tingkat pemahaman, preset aktivitas), `navigation`, `dashboard`, dan `track`
- `<locale>/features.ts` — `history`, `library`, `phrasebook`, dan `catalogs`
- `<locale>/statsAndProfile.ts` — `stats` (tata letak kartu, perbandingan & tren, refleksi mingguan, timeline, smart insights, dan achievement) serta `profile` (cloud sync, auth, impor YouTube Takeout, dan pembaruan aplikasi)
- `<locale>/index.ts` — Barrel export (`idStrings`, `enOverrides`, `jaOverrides`)

File entry point:
- `index.ts` — Ekspor `STRINGS` (reactive `Proxy` yang selalu membaca locale aktif dengan fallback aman ke `id` via `deepMerge`), `AppStrings`, `APP_LOCALES`, `getActiveLocale()`, `setActiveLocale(locale)`, dan `formatString(template, vars)`

## Panduan Pengembangan Multi-Bahasa
1. **Tambahkan key ke semua locale:** Setiap key baru wajib ditambahkan di `id/` (sumber tipe `AppStrings`) sekaligus diterjemahkan di `en/` dan `ja/` agar tidak jatuh ke fallback Indonesia.
2. **Jangan tangkap `STRINGS.*` di top-level:** Hindari menyimpan properti `STRINGS.*` di konstanta module-level di luar komponen karena nilainya akan membeku pada locale awal. Baca `STRINGS.*` di dalam body komponen/hook, fungsi helper, atau gunakan ES getter pada objek konstanta global.
3. **Verifikasi sebelum commit:** Jalankan `npx tsc --noEmit` dan `npm run test` (termasuk `src/__tests__/i18n.test.ts`) untuk memverifikasi kelengkapan tipe dan pergantian locale.

## Android Native
Untuk kode Java/Kotlin Android (notifikasi, channel, closing lines, adaptive nudges), seluruh teks disimpan di `android/app/src/main/res/values/`:
- `strings.xml` — Label channel notifikasi, aksi cepat, judul/isi notifikasi harian, & shortcut
- `notification_strings.xml` — `<string-array>` closing lines & kumpulan nudge kontekstual (`morning`, `midday`, `afternoon`, `evening`, `general`)
