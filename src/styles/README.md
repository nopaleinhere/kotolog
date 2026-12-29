# KotoLog CSS Architecture (`src/styles/`)

Arsitektur CSS menggunakan pola **Numbered Layered ITCSS + Feature Modules**. Seluruh file di-import berurutan dari [App.css](../App.css) agar urutan *cascade* CSS tetap deterministik dan bebas regresi visual di tema **Dark**, **Midnight**, dan **Light**.

## Struktur Layer

| File | Isi / Tanggung Jawab |
| :--- | :--- |
| `00-tokens-and-themes.css` | Design tokens (`:root`), fondasi `.AppShell`, `.AppShell--midnight`, `.AppShell--light`, dan `TopHeader` |
| `01-layout-and-primitives.css` | `ScreenScroll`, `Card`, `Button`, `.CardInfoMeta`, base `TimerCard`, `EmptyState`, `BarChart`, `Breakdown`, `Milestone`, `Heatmap`, `Achievement` |
| `02-modals-profile-nav.css` | `ModalBackdrop`, `ProfileCard`, `TabBar`, `SplashScreen`, `OnboardingDialog`, `SubScreen` |
| `03-focus-and-timer.css` | `TimerCard__header`, `FocusOverlay`, dan animasinya |
| `04-history-and-filters.css` | Pemilih bahasa berbendera, filter multi-kriteria **Riwayat**, kartu tanggal/sesi expandable, dan bottom sheet **Edit Sesi** |
| `05-profile-settings-oem.css` | Grid target harian 4×2, panduan whitelist OEM, cek update APK, Streak Hero, Rule Info dialog, dan App Icon Picker |
| `06-stats-and-wrapped.css` | Comprehension Pulse, Annual Heatmap (365 hari), kartu bagikan **KotoLog Wrapped**, dan polish UI Statistik |
| `07-auth-and-track-pickers.css` | Bottom-sheet picker di `TrackScreen`, Avatar picker, layar `AuthScreen`, banner offline, dan indikator jaringan |
| `08-anki-media-missions-forms.css` | AnkiDroid 1-tap & TTS, Auto-Detect Media, Misi Dunia Nyata & Shadowing Voice Lab, serta sistem presisi form field global |
| `09-catalog-screens.css` | Layar daftar **Kategori Refold** dan **Jenis Media** (drag-drop, swipe-delete, kartu & dialog solid) |
| `10-hub-library-phrasebook-sheet.css` | `HubGrid`, `PaceGoalsCard`, **Pustaka Konten**, **Bank Kalimat**, global `BottomSheet`, dan override tema Light |

## Konvensi & Design Pattern

1. **Penamaan BEM:** `Block__element--modifier` (contoh: `.PhraseCard__sentence`, `.CardInfoMeta--done`).
2. **Satu Fitur = Satu File:** Tambahkan style baru pada modul fitur yang paling relevan agar mudah dicari dan dirawat.
3. **Urutan Cascade:** Jangan mengubah urutan `@import` di `src/App.css` kecuali telah memverifikasi dampaknya pada ketiga tema.
4. **Aturan Penting Tema Light di Lynx Android:**
   - **JANGAN** meng-override `--text-primary`, `--text-secondary`, atau `--border-subtle` di dalam `.AppShell--light` (pada Lynx Android nilainya gagal kembali saat berpindah dari `Light` ke `Dark`/`Midnight`).
   - Selalu gunakan selector eksplisit `.AppShell--light .<ClassName>` di samping style default.
