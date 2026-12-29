# ==============================================================================
# KotoLog Production R8 / ProGuard Obfuscation Rules
# ==============================================================================

-repackageclasses 'k'
-allowaccessmodification
-renamesourcefileattribute SourceFile
-keepattributes SourceFile,LineNumberTable,*Annotation*,Signature,InnerClasses,EnclosingMethod

# Strip verbose, debug, and info logs in release builds
-assumenosideeffects class android.util.Log {
    public static int v(...);
    public static int d(...);
    public static int i(...);
}

# ------------------------------------------------------------------------------
# Native JNI Security Bridge
# ------------------------------------------------------------------------------
-keepclasseswithmembernames,includedescriptorclasses class com.sedate.kotolog.security.NativeSecurityBridge {
    native <methods>;
}

# ------------------------------------------------------------------------------
# Lynx Runtime, Modules & JS Bridge
# ------------------------------------------------------------------------------
-keep class com.lynx.** { *; }
-keep class org.lynxsdk.** { *; }

-keep class * extends com.lynx.jsbridge.LynxModule {
    public <init>(android.content.Context);
    @com.lynx.jsbridge.LynxMethod <methods>;
}
-keepclassmembers class * extends com.lynx.jsbridge.LynxModule {
    @com.lynx.jsbridge.LynxMethod <methods>;
}

-keep class com.sedate.kotolog.KotoLogNavigationModule { *; }
-keep class com.sedate.kotolog.KotoLogDatadogModule { *; }

# Keep Android entry points declared in AndroidManifest.xml
-keep class com.sedate.kotolog.KotoLogApplication { *; }
-keep class com.sedate.kotolog.MainActivity { *; }
-keep class com.sedate.kotolog.DailyReminderReceiver { *; }
-keep class com.sedate.kotolog.KotoLogMediaListenerService { *; }
-keep class com.sedate.kotolog.TimerForegroundService { *; }
-keep class com.sedate.kotolog.KotoLogWidgetProvider { *; }
-keep class com.sedate.kotolog.KotoLogTimerWidgetProvider { *; }
-keep class com.sedate.kotolog.services.KotoLogTileService { *; }

# ------------------------------------------------------------------------------
# Fresco Image Loader
# ------------------------------------------------------------------------------
-keep class com.facebook.common.** { *; }
-keep class com.facebook.imagepipeline.** { *; }
-keep class com.facebook.drawee.** { *; }
-keep class com.facebook.fresco.** { *; }
-keep class com.facebook.binaryresource.** { *; }
-keep class com.facebook.cache.** { *; }
-keep class com.facebook.datasource.** { *; }
-keep class com.facebook.imageformat.** { *; }
-keep class com.facebook.imageutils.** { *; }
-keep class com.facebook.soloader.** { *; }
-keep class * implements com.facebook.imagepipeline.producers.Producer { *; }

# ------------------------------------------------------------------------------
# RootBeer Anti-Root Library (includes JNI native methods)
# ------------------------------------------------------------------------------
-keep class com.scottyab.rootbeer.** { *; }

# ------------------------------------------------------------------------------
# Tencent MMKV (native C++ mmap key-value storage)
# ------------------------------------------------------------------------------
-keep class com.tencent.mmkv.** { *; }

# ------------------------------------------------------------------------------
# Native Google Sign-In (Android Credential Manager)
# ------------------------------------------------------------------------------
-keep class com.google.android.libraries.identity.googleid.** { *; }
-dontwarn androidx.credentials.**

# ------------------------------------------------------------------------------
# Firebase & Datadog SDKs
# ------------------------------------------------------------------------------
-keep class com.google.firebase.** { *; }
-keep class com.datadog.** { *; }

# Kotlin Metadata (needed for reflection/Compose)
-keep class kotlin.Metadata { *; }

# Suppress harmless optional warnings from third-party SDKs
-dontwarn com.facebook.**
-dontwarn com.lynx.**
-dontwarn org.lynxsdk.**
-dontwarn com.datadog.**
-dontwarn javax.annotation.**
-dontwarn okhttp3.**
-dontwarn okio.**
