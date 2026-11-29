# Panduan Integrasi Android Native Host (Back Button & System Bars)

Saat **KotoLog** dibungkus menjadi APK Android mandiri menggunakan `LynxView`, hubungkan `OnBackPressedDispatcher` dan `WindowInsetsControllerCompat` pada `MainActivity` ke hook JS [`useAndroidBackHandler` & `useSystemBars`](../src/hooks/useAndroidBackHandler.ts).

## 1. Native Module: `KotoLogNavigationModule.kt`

Native module ini menerima:
- `setCanGoBack(Boolean)` untuk mendukung *Android predictive back* saat berada di halaman Beranda.
- `exitApp()` untuk menutup aplikasi saat Back ditekan di Beranda.
- `setSystemBars(statusBarColor, navigationBarColor, isLight)` untuk menyinkronkan warna status bar, bottom navigation bar, dan warna icon sistem dengan tema aplikasi (`Dark`, `Midnight`, `Light`).

```kotlin
package com.kotolog.app.bridge

import android.content.Context
import com.lynx.jsbridge.LynxMethod
import com.lynx.jsbridge.LynxModule

class KotoLogNavigationModule(
    context: Context,
    private val onCanGoBackChanged: (Boolean) -> Unit,
    private val onExitApp: () -> Unit,
    private val onSystemBarsChanged: (String, String, Boolean) -> Unit,
) : LynxModule(context) {

    @LynxMethod
    fun setCanGoBack(canGoBack: Boolean) {
        onCanGoBackChanged(canGoBack)
    }

    @LynxMethod
    fun exitApp() {
        onExitApp()
    }

    @LynxMethod
    fun setSystemBars(statusBarColor: String, navigationBarColor: String, isLight: Boolean) {
        onSystemBarsChanged(statusBarColor, navigationBarColor, isLight)
    }
}
```

## 2. Activity Host: `MainActivity.kt`

Aktifkan `enableEdgeToEdge()`, daftarkan module di `LynxViewBuilder`, lalu teruskan gesture/tombol Back sistem serta update warna status bar & bottom navigation bar:

```kotlin
package com.kotolog.app

import android.graphics.Color
import android.os.Bundle
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowInsetsControllerCompat
import com.kotolog.app.bridge.KotoLogNavigationModule
import com.lynx.react.bridge.JavaOnlyArray
import com.lynx.tasm.LynxView
import com.lynx.tasm.LynxViewBuilder

class MainActivity : AppCompatActivity() {
    private lateinit var lynxView: LynxView

    private val backCallback = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() {
            // Kirim event ke ReactLynx GlobalEventEmitter ('onBackPress')
            lynxView.sendGlobalEvent("onBackPress", JavaOnlyArray())
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)

        onBackPressedDispatcher.addCallback(this, backCallback)

        val builder = LynxViewBuilder()
        builder.registerModule(
            "KotoLogNavigation",
            KotoLogNavigationModule::class.java,
            arrayOf(
                { canGoBack: Boolean ->
                    runOnUiThread { backCallback.isEnabled = canGoBack }
                },
                {
                    runOnUiThread {
                        backCallback.isEnabled = false
                        finish()
                    }
                },
                { statusHex: String, navHex: String, isLight: Boolean ->
                    runOnUiThread {
                        val controller = WindowInsetsControllerCompat(window, window.decorView)
                        controller.isAppearanceLightStatusBars = isLight
                        controller.isAppearanceLightNavigationBars = isLight
                        @Suppress("DEPRECATION")
                        run {
                            window.statusBarColor = Color.parseColor(statusHex)
                            window.navigationBarColor = Color.parseColor(navHex)
                        }
                    }
                },
            ),
        )

        lynxView = builder.build(this)
        setContentView(lynxView)
        lynxView.renderTemplateUrl("main.lynx.bundle", "")
    }
}
```

## Alur Back Navigation di ReactLynx

1. `AchievementsModal` → kembali ke `Profil`
2. `Edit Profile` → kembali ke `Profil`
3. `Profil` → kembali ke tab aktif sebelumnya
4. Tab `Catat` / `Riwayat` / `Statistik` → kembali ke `Beranda`
5. Sudah di `Beranda` (`canGoBack = false`) → `backCallback.isEnabled = false`, sistem keluar dari aplikasi secara normal (mendukung Predictive Back Android 14+).
