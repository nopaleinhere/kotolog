---
name: kotolog-workflow
description: >-
  Panduan standar pengembangan, arsitektur Feature-First v3.x, CSS co-location,
  lokalisasi zero-hardcode, komponen global, aturan ReactLynx & Android, serta
  alur kerja Trello (KAS-01 / KTL-XXX) -> Git Branch -> PR -> CI/CD untuk
  aplikasi KotoLog. WAJIB dibaca sebelum mengerjakan tiket KTL-XXX atau
  mengubah kode di KotoLog.
---

# KotoLog Engineering & Ticket Workflow (v3.x Standard)

Skill ini menjaga setiap perubahan pada KotoLog tetap konsisten, terarah,
ringkas, mudah dirawat, dan siap berkembang untuk multi-bahasa UI (`KTL-044`).

---

## 1. Alur Kerja Tiket (`Trello KAS-01` -> `GitHub PR` -> `CI/CD`)

- **Board Trello:** `KAS-01 (Kotolog Apps)` (`https://trello.com/b/dQ2T1GGI/kas-01-kotolog-apps`)
- **Format Kode Tiket:** `KTL-XXX` (contoh: `KTL-041`).
- **Urutan Eksekusi per Tiket:**
  1. **Mulai (`To Do` -> `In Progress`):**
     - Baca deskripsi tiket & estimasi `Mandays (MD)` dari Trello.
     - Pindahkan card ke `In Progress` dan set `Due Date` sesuai `MD` (jam 17:00 WIB dalam UTC ISO 8601).
     - Buat branch baru dari `staging`: `feat/KTL-XXX-<slug-singkat>` (atau `fix/KTL-XXX-...`).
  2. **Implementasi & Testing:**
     - Ikuti arsitektur & standarisasi di Bagian 2–5 di bawah.
     - Tambahkan/perbarui unit test atau UI test di `src/__tests__/`.
     - Wajib jalankan verifikasi lokal sebelum push:
       1) `npx tsc --noEmit`
       2) `npm run test` (`rstest run`)
       3) `npm run build` (`rsbuild build`)
     - Jika menyentuh kode Android (`.java`/`.kt`/`.xml`), jalankan juga `gradle assembleDevDebug --no-daemon`.
  3. **Review (`In Progress` -> `In Review`):**
     - Commit dengan pesan jelas: `feat(KTL-XXX): ...`, `fix(KTL-XXX): ...`, atau `refactor(...): ...`.
     - Push branch ke `origin` dan buat PR ke `staging`.
     - Pindahkan card Trello ke `In Review` dan tambahkan komentar ringkasan perubahan serta hasil verifikasi.
  4. **Release (`staging` -> `main` -> `Done`):**
     - Bump versi hanya di `package.json` (`APP_VERSION` & Gradle `versionCode`/`versionName` ikut otomatis).
     - Perbarui `README.md` & `WHATS-NEW.md` agar ramah pengguna.
     - Merge ke `staging` -> `main`, buat tag `vX.Y.Z`, push, lalu pindahkan card Trello ke `Done` + beri label `Released`.

---

## 2. Arsitektur Feature-First (`src/`)

- `src/features/<feature>/` — Satu folder per fitur/domain (`dashboard`, `track`, `history`, `stats`, `profile`, `catalogs`, `library`, `phrasebook`). Setiap fitur terbagi tegas ke dalam subfolder:
  - `views/` — Halaman utama (`*Screen.tsx`, `*Overlay.tsx`) yang fokus pada tampilan UI
  - `components/` — Sub-komponen UI khusus fitur (`*Card.tsx`, `*Sheet.tsx`, `*Modal.tsx`, `*Dialog.tsx`)
  - `logic/` — Logika domain/helper murni (`.ts`) & controller hook (`use*Controller.ts`)
  - `<feature>.css` — Stylesheet khusus fitur (co-located di root fitur)
  - `index.ts` — Public barrel export untuk import dari luar fitur
- `src/shared/components/` — Komponen global reusable lintas fitur (lihat Bagian 4).
- `src/shared/constants/` — Konstanta terpisah per domain (`app.ts`, `languages.ts`, `immersion.ts`, `index.ts`).
- `src/shared/types/` — Type domain terpisah (`catalog.ts`, `settings.ts`, `features.ts`, `immersion.ts`, `index.ts`).
- `src/shared/services/` — Service & utilitas murni (`dateUtils.ts`, `analytics.ts`, `storage.ts`, `storageMigration.ts`, `datadogRum.ts`, `index.ts`).
- `src/shared/hooks/` — Native bridge & hooks terpisah per domain (`nativeBridge.ts`, `useBackNavigation.ts`, `useSystemPermissions.ts`, `useTimerBridge.ts`, `useNativeHttpAndUpdates.ts`, `useBackupAndMediaBridge.ts`, `useCloudBridge.ts`, `useLearningToolsBridge.ts`, `index.ts`). `useAndroidBackHandler.ts` hanya berupa re-export facade demi *backward compatibility*.
- `src/shared/locales/` — Seluruh teks UI / narasi / pesan error (lihat Bagian 3).
- `src/state/` — State management berbasis **Zustand (`zustand/vanilla`)** dengan ReactLynx selector hook (`createLynxStore.ts`): `appStore.ts` (state persisten) & `timerStore.ts` (detak timer frekuensi tinggi agar terisolasi dari re-render screen lain). `useKotoLogStore.ts` menyediakan facade *backward-compatible*.
- `src/styles/` — Hanya layer CSS global (`00-tokens-and-themes.css`, `01-layout-and-primitives.css`, `02-modals-and-navigation.css`, `03-bottomsheet-and-forms.css`).

---

## 3. Aturan Wajib: Zero-Hardcode Narasi & Lokalisasi

- **ReactLynx (`src/shared/locales/id/`):**
  - **DILARANG** menulis narasi panjang, label tombol, placeholder, atau pesan error baru langsung di JSX/helper.
  - Simpan di file domain `src/shared/locales/id/<domain>.ts` (`common.ts`, `navigation.ts`, `dashboard.ts`, `phrasebook.ts`, `stats.ts`, `profile.ts`, dll.) dan ekspor lewat `STRINGS` di `src/shared/locales/index.ts`.
  - Gunakan `formatString(STRINGS.<domain>.<key>, { var })` untuk interpolasi `{var}`.
- **Android Native (`android/app/src/main/res/values/`):**
  - **DILARANG** hardcode teks notifikasi, channel name/description, action label, atau daftar nudge di file `.java`/`.kt`.
  - Simpan di `strings.xml` (`<string>`) dan `notification_strings.xml` (`<string-array>`), lalu akses melalui `context.getString(R.string.*)` / `context.resources.getStringArray(R.array.*)`.

---

## 4. Aturan Komponen Global Reusable & CSS Co-location

### Gunakan Komponen Global (`src/shared/components/`)
Sebelum membuat UI baru, selalu cek dan pakai komponen global:
- `AppButton` — Tombol fleksibel (`variant: 'primary' | 'secondary' | 'danger' | 'add'`, `size: 'sm' | 'md'`, `flex`, `disabled`, `prefix`).
- `IconButton` — Tombol ikon (`variant: 'header' | 'catalog' | 'compact' | 'tts'`, `active`, `stopPropagation`).
- `FormField` — Input standar dengan `label`, `hint`, `error`, `clearable`, dan `type: 'text' | 'digit' | 'password'`.
- `AppCard` — Container/card standar (`variant: 'card' | 'metric' | 'group' | 'subtle'`, `accentColor`, `headerRight`).
- `ToggleSwitch` — Toggle on/off dengan `label` & `description` opsional.
- `OptionChips` — Pilihan chip single-select (`value`/`onChange`) maupun multi-select (`selectedValues`/`onToggle`).
- `HorizontalIndicator` — Progress bar tunggal (`percentage`) maupun split bar multi-segmen (`segments`).
- `BottomSheet` — Sheet standar (gunakan `hideCloseButton` jika footer sudah memiliki tombol **`Tutup`** / **`Batal`** agar ikon `✕` tidak ganda).
- `ConfirmDialog` — Dialog konfirmasi dengan `useBackDismissable` bawaan.
- `ToastBanner` — Notifikasi toast (`success` / `error`).
- `SegmentedControl` — Pemilih tab/opsi (`variant: 'status' | 'chip' | 'window'`).
- `EmptyStateCard` — Empty state fleksibel (`variant: 'card' | 'dashed'`).
- `ProgressBar`, `Icon`, `CategoryBadge`, `VirtualizedList`, `PageTransitionLayer`.

### CSS Co-location & 3 Tema
- **Style spesifik 1 fitur** -> `src/features/<feature>/<feature>.css`.
- **Style lintas 2+ fitur / token global** -> `src/styles/00..03-*.css`.
- Semua file CSS wajib di-`@import` secara deterministik di `src/App.css` (global dulu, lalu fitur).
- Setiap class baru **wajib mendukung 3 tema**: `Dark` (default), `Midnight` (`.AppShell--midnight .<Class>`), dan `Light` (`.AppShell--light .<Class>`). Jangan override CSS custom properties di dalam `.AppShell--light`.

---

## 5. Aturan Teknis ReactLynx, Versi & Android

- **Elemen & Event Lynx:** Gunakan `<view>`, `<text>`, `<image>`, `<input>`, `<scroll-view>` dengan `bindtap` / `catchtap` / `bindinput`.
- **Input Terkontrol di Lynx:** `<input>` memakai `default-value` (BUKAN `value`). Gunakan `key` untuk reset/isi ulang terprogram dan `type="digit"` untuk angka.
- **Single Source of Truth Versi:** Versi aplikasi hanya diubah di `package.json`. ReactLynx membacanya lewat `APP_VERSION` (`src/shared/constants/app.ts` yang disuntik `__APP_VERSION__` oleh `rsbuild.config.ts` & `rstest.config.ts`). Jangan hardcode string versi di kode.
- **Backward Compatibility Storage:** Setiap field baru di `PersistedState` atau `ImmersionLog` wajib opsional dan disanitasi dengan default aman di `src/shared/services/storageMigration.ts`.
- **Jangan Commit Rahasia / Build Output:** `**/google-services.json`, `.env.development`, `.env.production`, `android/kotolog-release.jks`, `android/keystore.properties`, dan `android/app/src/main/assets/main.lynx.bundle` harus tetap ter-ignore.
- **Gradle di CI & Lokal:** Gunakan system `gradle` (bukan `./gradlew`).
