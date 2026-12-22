---
name: kotolog-workflow
description: >-
  Panduan standar pengembangan, arsitektur, aturan ReactLynx & Android, serta
  alur kerja Trello (KAS-01 / KTL-XXX) -> Git Branch -> PR -> CI/CD untuk
  aplikasi KotoLog. WAJIB dibaca sebelum mengerjakan tiket KTL-XXX atau
  mengubah kode di KotoLog.
---

# KotoLog Engineering & Ticket Workflow

Skill ini menjaga setiap perubahan pada KotoLog tetap konsisten, terarah,
ringkas, dan sesuai arsitektur ReactLynx + Android (`com.sedate.kotolog`).

---

## 1. Alur Kerja Tiket (`Trello KAS-01` -> `GitHub PR` -> `CI/CD`)

- **Board Trello:** `KAS-01 (Kotolog Apps)` (`https://trello.com/b/dQ2T1GGI/kas-01-kotolog-apps`)
- **Format Kode Tiket:** `KTL-XXX` (contoh: `KTL-009`).
- **Urutan Eksekusi per Tiket:**
  1. **Mulai (`To Do` -> `In Progress`):**
     - Baca deskripsi tiket & estimasi `Mandays (MD)` dari Trello.
     - Pindahkan card ke `In Progress` dan set `Due Date` sesuai `MD` (jam 17:00 WIB dalam UTC ISO 8601).
     - Buat branch baru dari `staging`: `feat/KTL-XXX-<slug-singkat>` (atau `fix/KTL-XXX-...`).
  2. **Implementasi & Testing:**
     - Lakukan perubahan hanya pada ruang lingkup tiket (hindari refactor melebar).
     - Tambahkan/perbarui unit test atau UI test di `src/__tests__/`.
     - Wajib jalankan verifikasi lokal sebelum push:
       1) `npx tsc --noEmit`
       2) `npm run test` (`rstest run`)
       3) `npm run build` (`rsbuild build`)
  3. **Review (`In Progress` -> `In Review`):**
     - Commit dengan pesan jelas: `feat(KTL-XXX): ...` atau `fix(KTL-XXX): ...`.
     - Push branch ke `origin` (otomatis memicu typecheck, test, dan build Lynx bundle; branch/PR tidak membangun APK).
     - Buat PR ke `staging` terlebih dahulu (bukan langsung ke `main`).
     - Pindahkan card Trello ke `In Review` dan tambahkan komentar berisi link PR ke `staging`, ringkasan perubahan, dan hasil cek lokal.
  4. **Revisi / Merge ke `staging` -> `main` -> Selesai:**
     - Jika ada note saat manual review di device, perbaiki di branch yang sama lalu push ulang.
     - Uji perangkat memakai APK dari tag, bukan push branch: `dev-latest` menyimpan APK development sebagai Actions artifact; `vX.Y.Z-rc.N` menerbitkan APK RC sebagai GitHub pre-release; `vX.Y.Z` membangun APK production dan GitHub Release.
     - Setelah PR di-merge ke `staging` dan terverifikasi aman, buat PR dari `staging` ke `main` untuk rilis produksi, lalu pindahkan card ke `Done` (dan beri label `Released` saat rilis versi).

---

## 2. Arsitektur & Konvensi Kode KotoLog

### Struktur Utama (`src/`)
- `src/types/immersion.ts` — Semua type domain (`ImmersionLog`, `LanguageCode`, `PersistedState`, dll.).
- `src/constants/immersion.ts` — Konstanta bahasa berbendera (`LANGUAGES`), 9 kategori Refold (`CATEGORIES`), 15 media (`MEDIA_TYPES`), preset aktivitas & target harian.
- `src/services/storage.ts` — Load/save `PersistedState` dengan validasi defensif & fallback aman untuk data lama.
- `src/services/analytics.ts` — Kalkulasi durasi, streak, habit heatmap 28 hari, dan filter per bahasa.
- `src/state/useKotoLogStore.ts` — Central state hook (`useKotoLogStore`). Semua mutasi state & persistensi lewat sini.
- `src/screens/` — Layar utama (`DashboardScreen`, `TrackScreen`, `HistoryScreen`, `StatsScreen`, `ProfileScreen`, `EditProfileScreen`).
- `src/components/` — Komponen reusable (`FocusModeOverlay`, `OnboardingDialogs`, `CategoryBadge`, `Icon`, `ProgressBar`, dll.).

### Aturan Teknis ReactLynx & CSS
- **Elemen & Event Lynx:** Gunakan `<view>`, `<text>`, `<image>`, `<input>`, `<scroll-view>` dengan `bindtap` / `catchtap` / `bindinput`.
- **Input Terkontrol di Lynx:** `<input>` di Lynx memakai `default-value` (BUKAN `value`). Jika nilai perlu di-reset atau diisi ulang secara programatis (mis. klik preset), ubah `key` pada `<input>`.
- **3 Tema Wajib Konsisten:** Setiap class CSS baru di `src/App.css` wajib mendukung tema `Dark` (default), `Midnight` (`.AppShell--midnight`), dan `Light` (`.AppShell--light`).
- **Multi-Bahasa:**
  - `Beranda`, `Catat`, `Riwayat`, dan `Target Harian` mengikuti bahasa aktif (`selectedLanguage`).
  - `Statistik` (Streak, Heatmap, Distribusi Bahasa, Refold Milestones) tetap bersifat global lintas bahasa.
- **Backward Compatibility Storage:** Setiap field baru di `PersistedState` atau `ImmersionLog` harus opsional atau punya default/migrasi aman di `loadPersistedState()`.

### Aturan Android & Keamanan Repo
- **Package ID:** `com.sedate.kotolog` (`dev` dan `prod` flavors di `android/app/build.gradle`).
- **Jangan Pernah Commit Rahasia / Build Output:**
  - `**/google-services.json`, `.env.development`, `.env.production`, `android/kotolog-release.jks`, `android/keystore.properties`, dan `android/app/src/main/assets/main.lynx.bundle` harus tetap ter-ignore di `.gitignore`.
- **Gradle di CI & Lokal:** Proyek menggunakan system `gradle` (bukan `./gradlew`).
- **Dokumentasi User:** Saat rilis versi baru, jaga `README.md` tetap ramah untuk pengguna umum (bukan catatan teknis dev yang terlalu dalam) dan sinkron dengan deskripsi GitHub Release.
