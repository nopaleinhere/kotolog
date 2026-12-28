package com.sedate.kotolog.storage

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import com.tencent.mmkv.MMKV
import java.util.Collections

/**
 * Centralized high-performance key-value storage backed by Tencent MMKV (native C++ mmap).
 * Automatically performs a one-time, zero-data-loss migration from legacy XML SharedPreferences
 * and falls back gracefully if MMKV initialization fails on any exotic ROM.
 */
object KotoLogStorage {
    private const val TAG = "KotoLogStorage"
    private const val KEY_MIGRATED_FLAG = "__mmkv_migrated_v1__"

    @Volatile
    private var initialized = false

    @Volatile
    private var mmkvReady = false

    private val migratedIds: MutableSet<String> = Collections.synchronizedSet(HashSet())

    @JvmStatic
    fun init(context: Context) {
        if (initialized) return
        synchronized(this) {
            if (initialized) return
            try {
                MMKV.initialize(context.applicationContext)
                mmkvReady = true
                Log.i(TAG, "MMKV initialized successfully")
            } catch (t: Throwable) {
                mmkvReady = false
                Log.w(TAG, "MMKV unavailable, falling back to SharedPreferences", t)
            } finally {
                initialized = true
            }
        }
    }

    @JvmStatic
    fun prefs(context: Context, name: String): SharedPreferences {
        val appContext = context.applicationContext
        if (!initialized) {
            init(appContext)
        }
        if (!mmkvReady) {
            return appContext.getSharedPreferences(name, Context.MODE_PRIVATE)
        }
        return try {
            val mmkv = MMKV.mmkvWithID(name, MMKV.MULTI_PROCESS_MODE)
            if (!migratedIds.contains(name)) {
                synchronized(this) {
                    if (!migratedIds.contains(name)) {
                        if (!mmkv.decodeBool(KEY_MIGRATED_FLAG, false)) {
                            val legacy = appContext.getSharedPreferences(name, Context.MODE_PRIVATE)
                            val count = legacy.all.size
                            if (count > 0) {
                                mmkv.importFromSharedPreferences(legacy)
                                Log.i(TAG, "Migrated $count entries from SharedPreferences($name) -> MMKV")
                            }
                            mmkv.encode(KEY_MIGRATED_FLAG, true)
                        }
                        migratedIds.add(name)
                    }
                }
            }
            mmkv
        } catch (t: Throwable) {
            Log.w(TAG, "MMKV open failed for '$name', falling back to SharedPreferences", t)
            appContext.getSharedPreferences(name, Context.MODE_PRIVATE)
        }
    }
}
