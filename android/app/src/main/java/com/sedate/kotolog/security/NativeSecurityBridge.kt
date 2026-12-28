package com.sedate.kotolog.security

/**
 * JNI bridge to the custom native C++ anti-root and anti-tamper library (`libkotolog_security.so`).
 */
object NativeSecurityBridge {
    private const val FLAG_SU_BINARY = 1 shl 0
    private const val FLAG_ROOT_MOUNTS = 1 shl 1
    private const val FLAG_HOOK_MAPS = 1 shl 2
    private const val FLAG_TEST_KEYS_OR_UNSECURE = 1 shl 3
    private const val FLAG_TRACER_PID = 1 shl 4

    private val isLoaded: Boolean = try {
        System.loadLibrary("kotolog_security")
        true
    } catch (_: UnsatisfiedLinkError) {
        false
    }

    @JvmStatic
    private external fun nativeRunSecurityChecks(checkDebugger: Boolean): Int

    fun evaluate(isProduction: Boolean): List<String> {
        if (!isLoaded) {
            return emptyList()
        }
        val flags = try {
            nativeRunSecurityChecks(isProduction)
        } catch (_: UnsatisfiedLinkError) {
            return emptyList()
        }

        val signals = mutableListOf<String>()
        if ((flags and FLAG_SU_BINARY) != 0) {
            signals.add("Native: Artefak binary su/Magisk/KernelSU ditemukan")
        }
        if ((flags and FLAG_ROOT_MOUNTS) != 0) {
            signals.add("Native: Mount point root terdeteksi (/proc/self/mounts)")
        }
        if ((flags and FLAG_HOOK_MAPS) != 0) {
            signals.add("Native: Framework hook terdeteksi (Frida/Xposed/Zygisk)")
        }
        if ((flags and FLAG_TEST_KEYS_OR_UNSECURE) != 0) {
            signals.add("Native: Properti build tidak aman (test-keys / ro.secure=0)")
        }
        if ((flags and FLAG_TRACER_PID) != 0) {
            signals.add("Native: Debugger / ptrace aktif terdeteksi")
        }
        return signals
    }
}
