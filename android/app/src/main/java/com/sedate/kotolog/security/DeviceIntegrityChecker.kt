package com.sedate.kotolog.security

import android.content.Context
import com.scottyab.rootbeer.RootBeer
import com.sedate.kotolog.BuildConfig

data class DeviceIntegrityReport(
    val isCompromised: Boolean,
    val shouldBlock: Boolean,
    val isDevEnvironment: Boolean,
    val signals: List<String>,
) {
    companion object {
        @JvmStatic
        fun clean(isDevEnvironment: Boolean): DeviceIntegrityReport = DeviceIntegrityReport(
            isCompromised = false,
            shouldBlock = false,
            isDevEnvironment = isDevEnvironment,
            signals = emptyList(),
        )
    }
}

/**
 * Combines RootBeer (Java + native C++) checks with KotoLog's custom native C++ checks.
 * - Production flavor: blocks access when compromised.
 * - Development flavor: shows warning with a manual bypass option for QA/testing.
 */
object DeviceIntegrityChecker {
    @JvmStatic
    fun check(context: Context): DeviceIntegrityReport {
        val isProd = BuildConfig.APP_ENV == "production"
        val isDev = !isProd
        val signals = LinkedHashSet<String>()

        try {
            val rootBeer = RootBeer(context.applicationContext)
            if (rootBeer.isRooted) {
                signals.add("RootBeer: Perangkat terindikasi root")
            }
            if (rootBeer.detectRootManagementApps()) {
                signals.add("RootBeer: Aplikasi manajemen root terdeteksi")
            }
            if (rootBeer.detectPotentiallyDangerousApps()) {
                signals.add("RootBeer: Aplikasi berbahaya/root helper terdeteksi")
            }
            if (rootBeer.checkForSuBinary()) {
                signals.add("RootBeer: Binary su ditemukan")
            }
            if (rootBeer.checkForRootNative()) {
                signals.add("RootBeer Native: Sinyal root terdeteksi")
            }
            if (rootBeer.checkSuExists()) {
                signals.add("RootBeer: Perintah su tersedia di PATH")
            }
            if (rootBeer.checkForMagiskBinary()) {
                signals.add("RootBeer: Binary Magisk ditemukan")
            }
        } catch (_: Throwable) {
            // Keep integrity check resilient against OEM quirks
        }

        signals.addAll(NativeSecurityBridge.evaluate(isProduction = isProd))

        val isCompromised = signals.isNotEmpty()
        return DeviceIntegrityReport(
            isCompromised = isCompromised,
            shouldBlock = isCompromised && isProd,
            isDevEnvironment = isDev,
            signals = signals.toList(),
        )
    }
}
