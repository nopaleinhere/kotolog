# KotoLog

**Language Immersion Tracker** berbasis metode Refold untuk Android, dibangun menggunakan **Lynx (ReactLynx + Rsbuild + TypeScript)** dan integrasi **Android Native**.

![Version](https://img.shields.io/badge/version-1.0.0-0EA5E9?style=flat-square)
![Platform](https://img.shields.io/badge/platform-Android%20(SDK%2024%E2%80%9336)-34D399?style=flat-square)
![Package](https://img.shields.io/badge/package-com.sedate.kotolog-818CF8?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-A855F7?style=flat-square)
![Stack](https://img.shields.io/badge/stack-ReactLynx%20%7C%20TypeScript%20%7C%20Java-F59E0B?style=flat-square)

---

## Fitur Utama

### ⏱️ Pelacakan Imersi & Mode Fokus
- **Live Timer & Quick Log**: Mulai timer real-time atau catat sesi secara cepat berdasarkan kategori (*Active Listening*, *Passive Listening*, *Reading*, *Anki / SRS*, *Output*) dan media (*Anime*, *YouTube*, *Podcast*, *Manga*, *Novel*, *SRS*, *Lainnya*).
- **Mode Fokus**: Tampilan layar penuh bebas distraksi dengan pilihan kategori via dropdown, tombol ikon *Play/Pause* & *Reset*, serta fitur **auto-dim 5 detik** yang meredupkan kontrol selain angka timer dan menahan ketukan hingga layar disentuh kembali.

### 🔔 Background Timer & Kapsul Mengambang
- **Foreground Service Notification**: Timer tetap berjalan di latar belakang lewat notifikasi persisten dengan kontrol langsung **Jeda/Lanjut**, **Reset**, dan **Simpan**.
- **Kapsul Timer Mengambang (`SYSTEM_ALERT_WINDOW`)**: Saat aplikasi diminimize atau ditutup ketika timer berjalan, muncul pil timer mengambang yang bisa digeser; ketuk pil untuk membuka kartu kontrol ringkas (*Jeda/Lanjut*, *Simpan*, atau ketuk untuk masuk kembali ke KotoLog).

### 📱 Widget Home Screen & Quick Shortcut
- **Widget KotoLog Imersi (`4×2`)**: Menampilkan total imersi hari ini vs target harian, progress bar (berubah hijau saat target tercapai), badge streak, strip habit 7 hari terakhir, total durasi kumulatif, dan tombol cepat **Mulai**.
- **Widget KotoLog Timer (`4×1`)**: Kontrol timer langsung dari layar utama (*Play/Pause*, *Reset*, *Simpan*) dengan *chronometer* real-time dan penyimpanan otomatis ke riwayat sesi meskipun aplikasi sedang tertutup.
- **Launcher App Shortcut**: Tekan lama ikon aplikasi **KotoLog** lalu pilih **Mulai Timer** untuk langsung masuk ke tab timer dan memulai sesi.

### 📊 Statistik, Habit & Gamifikasi
- **Statistik & Heatmap 30 Hari**: Ringkasan durasi harian/mingguan, peta habit 30 hari, distribusi kategori & media, serta progres **Milestone Refold**.
- **11 Gelar & Achievement**: Sistem pencapaian berjenjang (*Common*, *Rare*, *Epic*, *Legendary*) dengan 11 ikon kustom unik, crest header, perayaan *unlock* gelar baru, dan *Edit Profil* untuk memilih gelar aktif.
- **Personalisasi & Offline Persistence**: Pilihan tema **Dark**, **Midnight**, dan **Light**, pengaturan **Akhir Hari (End of Day)**, target harian, pengingat harian, serta penyimpanan lokal permanen melalui Android `SharedPreferences`.

---

## Teknologi

- **UI & State**: ReactLynx (`@lynx-js/react`), TypeScript, CSS
- **Bundler & Test**: Rsbuild, Rstest (`@rstest/core`, `@testing-library/dom`)
- **Android Host (`com.sedate.kotolog`)**: Java, `LynxView`, `ForegroundService`, `WindowManager` Overlay, `AppWidgetProvider`, App Shortcuts, Android `SharedPreferences`

---

## Struktur Proyek

```text
kotolog/
├── src/
│   ├── assets/          # Logo, avatar, crest plates, title plates, & 11 ikon gelar
│   ├── components/      # BottomTabBar, FocusModeOverlay, AchievementsModal, TitleUnlockCelebration, dll.
│   ├── constants/       # Daftar kategori, media, target harian, & milestone Refold
│   ├── hooks/           # Bridge Android (back handler, system bars, notifikasi, overlay, shortcut)
│   ├── screens/         # DashboardScreen, TrackScreen, HistoryScreen, StatsScreen, ProfileScreen, EditProfileScreen
│   ├── services/        # Analytics, evaluasi achievement, & persistence storage
│   ├── state/           # Store utama aplikasi (useKotoLogStore)
│   └── __tests__/       # Unit & integration test (Rstest)
└── android/
    └── app/src/main/
        ├── java/com/sedate/kotolog/
        │   ├── KotoLogApplication.java
        │   ├── KotoLogNavigationModule.java
        │   ├── KotoLogTemplateProvider.java
        │   ├── KotoLogTimerWidgetProvider.java
        │   ├── KotoLogWidgetProvider.java
        │   ├── MainActivity.java
        │   ├── TimerForegroundService.java
        │   └── TimerOverlayController.java
        └── res/         # Layout notifikasi, overlay, 2 widget, drawables, & shortcuts.xml
```

---

## Prasyarat

- **Node.js**: `^20.19.0` atau `>=22.12.0`
- **Android Studio / JDK 17+** & **Android SDK** (untuk build APK Android)

---

## Menjalankan & Menguji (JS / Lynx)

Install dependencies:

```bash
npm install
```

Perintah yang tersedia:

- `npm run dev` — Menjalankan dev server Rsbuild (preview via QR code di **LynxExplorer**)
- `npm run build` — Mem-build production bundle Lynx ke `dist/main.lynx.bundle`
- `npm run preview` — Menjalankan preview build produksi secara lokal
- `npm run test` — Menjalankan seluruh unit & component test dengan Rstest

---

## Build APK Android

1. Build bundle produksi Lynx lalu salin ke assets Android:

```bash
npm run build
```

Salin `dist/main.lynx.bundle` ke `android/app/src/main/assets/main.lynx.bundle`.

2. Build **Debug APK**:

```bash
cd android
gradle assembleDebug
```

Output debug APK berada di `android/app/build/outputs/apk/debug/app-debug.apk`.

3. Build **Signed Release APK**:

Buat file `android/keystore.properties` (file ini sudah masuk `.gitignore`):

```properties
storeFile=../kotolog-release.jks
keyAlias=kotolog-release
storePassword=YOUR_STORE_PASSWORD
keyPassword=YOUR_KEY_PASSWORD
```

Lalu jalankan:

```bash
cd android
gradle assembleRelease
```

Output release APK berada di `android/app/build/outputs/apk/release/app-release.apk`.

---

## Lisensi

Proyek ini dilisensikan di bawah **MIT License** — lihat file [LICENSE](LICENSE) untuk detail lengkap.
