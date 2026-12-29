# KotoLog Styles Architecture

KotoLog menggunakan arsitektur **Global Layers + Feature-Owned Stylesheets**, dengan seluruh `@import` tetap dikumpulkan secara deterministik di [`src/App.css`](../App.css) agar urutan *cascade* CSS dan override 3 tema (`dark`, `midnight`, `light`) tetap konsisten di ReactLynx.

## 1. Global Layers (`src/styles/`)
Berisi token, tema, layout dasar, dan komponen yang dipakai lintas layar:
- `00-tokens-and-themes.css` — Design tokens, CSS variables, `.AppShell` (`dark` / `midnight` / `light`), & `TopHeader`
- `01-layout-and-primitives.css` — `ScreenScroll`, `Card`, `PrimaryButton` / `SecondaryButton`, `EmptyState`, `BarChart`, `Heatmap`, & `Achievements`
- `02-modals-and-navigation.css` — `ModalBackdrop`, `ProfileCard`, `TabBar`, `SplashScreen`, `OnboardingDialog`, & `SubScreen`
- `03-bottomsheet-and-forms.css` — Global form precision system, standardized `BottomSheet`, `CatalogSearchFilterRow`, `FormStatusRow`, & VirtualList spacers

## 2. Feature-Owned Stylesheets (`src/features/<feature>/<feature>.css`)
Berisi style spesifik per screen/fitur agar mudah dicari dan dirawat tepat di sebelah komponennya:
- `src/features/track/track.css` — TrackScreen pickers, `TimerCard`, Focus Mode, Pomodoro, Ambient Soundscape, & Auto-Detect Media
- `src/features/history/history.css` — Flag language selector, Multi-Filter History, expandable session cards, Edit Log sheet, & AnkiDroid Mining/TTS
- `src/features/profile/profile.css` — Daily Goals grid, OEM Guide, Update Checker, App Icon Picker, Avatar Picker, AuthScreen, & network status
- `src/features/stats/stats.css` — Streak Hero, Rule Info, Comprehension Pulse, Heatmaps, Weekly Wrapped, `PaceGoalsCard`, Insights, Trends, & Reflection/Timeline
- `src/features/dashboard/dashboard.css` — `HubGrid`, `ChallengeSprintCard`, Missions, & Shadowing Voice Lab
- `src/features/catalogs/catalogs.css` — Refold Category & Media Type dedicated list screens (drag/drop, swipe-delete, dialogs)
- `src/features/library/library.css` — Pustaka Konten (`LibraryCard*`)
- `src/features/phrasebook/phrasebook.css` — Bank Kalimat, `PhraseTtsBtn`, `DictionaryLookupSheet`, & `FlashcardReviewSheet`

## Aturan Penambahan Style
1. **Khusus 1 fitur/screen** → taruh di `src/features/<feature>/<feature>.css`.
2. **Dipakai di 2+ fitur** → taruh di file layer global `src/styles/`.
3. **Tema `light` / `midnight`** → selalu tulis selector eksplisit `.AppShell--light .<Class>` / `.AppShell--midnight .<Class>` (jangan override CSS custom properties di dalam `.AppShell--light`).
