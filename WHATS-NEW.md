### 🚀 Update Besar KotoLog v3.0.0!

Rilis mayor dengan peningkatan performa menyeluruh, migrasi penyimpanan lokal ke **Tencent MMKV**, dukungan **Live Update Android 16**, **Quick Settings Tile**, login **Google Native**, serta arsitektur modular dan proteksi produksi yang lebih kuat.

**Yang baru di v3.0.0:**

* ⚡ **Penyimpanan Lokal Instan dengan Tencent MMKV (KTL-037)** — Seluruh data lokal dimigrasikan dari XML `SharedPreferences` ke **Tencent MMKV** untuk baca/tulis jauh lebih cepat, lengkap dengan migrasi otomatis dari versi sebelumnya.
* 📜 **Scroll Lebih Mulus dengan Native Virtualized List (KTL-036)** — Layar **Riwayat**, **Pustaka Konten**, dan **Bank Kalimat** kini menggunakan native Lynx `<list>` agar tetap ringan dan responsif meski data sudah sangat banyak.
* 🫧 **Quick Settings Tile & Live Update Android 16** — Tambahkan **KotoLog** langsung ke panel Quick Settings HP untuk akses cepat timer. Di Android 16+, timer imersi kini mendukung **Live Update** lengkap dengan chip `mm:ss` di status bar dan bagian atas laci notifikasi.
* 🔐 **Login Google Native & Auto-Link Akun** — Masuk dengan Google kini memakai **Android Credential Manager** yang lebih cepat dan native. Akun Google & GitHub dengan email yang sama akan otomatis tertaut, dan waktu sinkronisasi cloud tersimpan permanen dengan format tanggal Indonesia yang jelas.
* ✋ **Drag & Drop Katalog Lebih Presisi** — Pengurutan **Kategori Refold** dan **Jenis Media** kini menempel 1:1 mengikuti jari, placeholder pas di slot tanpa tumpang tindih atau melebar, serta daftar otomatis bergulir mengikuti posisi kartu.
* 🛡️ **Arsitektur Modular & Hardening Produksi (KTL-033, KTL-034, KTL-035)** — Host Android berbasis **Kotlin & Jetpack Compose**, perlindungan anti-root berlapis (RootBeer + library native C++), obfuscation **R8/ProGuard** & minify JS untuk build produksi, serta struktur kode dan CSS modular berbasis *feature-first*.

> **Cara pasang:** Download APK di bagian **Assets** di bawah, buka di HP Android kamu, dan lanjutkan sesi imersimu.
