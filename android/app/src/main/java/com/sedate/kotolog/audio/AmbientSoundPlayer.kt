package com.sedate.kotolog.audio

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import com.sedate.kotolog.R
import java.lang.ref.WeakReference
import java.net.HttpURLConnection
import java.net.URL
import java.util.regex.Pattern
import kotlin.concurrent.thread
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Ambient soundscape player for Focus Mode (KTL-032):
 * - Offline 3-track Lo-Fi playlist, rain, cafe, and brown noise via [MediaPlayer]
 * - Online **Claude FM** (`https://clau.de/radio`) 24/7 stream via a 320x240 off-screen [WebView]
 *   using YouTube IFrame API with automatic fallback to the offline Lo-Fi playlist on error/timeout.
 */
object AmbientSoundPlayer {
    private const val TAG = "AmbientSoundPlayer"
    private const val CLAUDE_FM_REDIRECT_URL = "https://clau.de/radio"
    private const val DEFAULT_CLAUDE_FM_VIDEO_ID = "tRsQsTMvPNg"
    private const val CLAUDE_WATCHDOG_MS = 10_000L

    private val LOFI_PLAYLIST = intArrayOf(
        R.raw.ambient_lofi,
        R.raw.ambient_lofi_2,
        R.raw.ambient_lofi_3
    )

    private val YOUTUBE_ID_PATTERN = Pattern.compile("[?&]v=([a-zA-Z0-9_-]{11})")
    private val mainHandler = Handler(Looper.getMainLooper())

    private var mediaPlayer: MediaPlayer? = null
    private var lofiTrackIndex = 0
    private var claudeWebView: WebView? = null
    private var claudeWebViewParent: WeakReference<ViewGroup>? = null
    private var watchdogRunnable: Runnable? = null
    private var claudeConfirmedPlaying = false
    private var currentType: String = "off"
    private var currentVolume: Float = 0.5f
    private var streamGeneration = 0

    @Synchronized
    fun start(activity: Activity, soundType: String?, volume: Float) {
        val normalized = when (soundType?.trim()?.lowercase()) {
            "claude_fm", "lofi", "rain", "cafe", "brown" -> soundType.trim().lowercase()
            else -> "off"
        }
        val clampedVol = max(0f, min(1f, volume))
        currentVolume = clampedVol

        if (normalized == "off" || clampedVol <= 0.001f) {
            stop()
            return
        }

        // Fast volume-only update if already playing the exact same source
        if (currentType == normalized) {
            if (normalized == "claude_fm" && claudeWebView != null) {
                updateClaudeVolume(clampedVol)
                return
            }
            val existing = mediaPlayer
            if (existing != null) {
                try {
                    existing.setVolume(clampedVol, clampedVol)
                    if (!existing.isPlaying) {
                        existing.start()
                    }
                    return
                } catch (_: IllegalStateException) {
                    stop()
                }
            }
        }

        if (normalized == "claude_fm") {
            if (isNetworkConnected(activity)) {
                startClaudeFm(activity, clampedVol)
                return
            }
            Log.d(TAG, "Offline -> falling back to local Lo-Fi playlist")
            startLocalMedia(activity.applicationContext, "lofi", clampedVol, 0)
            return
        }

        startLocalMedia(activity.applicationContext, normalized, clampedVol, 0)
    }

    private fun startLocalMedia(context: Context, mode: String, volume: Float, playlistIdx: Int) {
        stop()
        val resId = when (mode) {
            "lofi" -> LOFI_PLAYLIST[playlistIdx % LOFI_PLAYLIST.size]
            "rain" -> R.raw.ambient_rain
            "cafe" -> R.raw.ambient_cafe
            "brown" -> R.raw.ambient_brown
            else -> return
        }
        try {
            val afd = context.resources.openRawResourceFd(resId) ?: return
            val player = MediaPlayer()
            player.setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build()
            )
            afd.use {
                player.setDataSource(it.fileDescriptor, it.startOffset, it.length)
            }
            if (mode == "lofi") {
                lofiTrackIndex = playlistIdx % LOFI_PLAYLIST.size
                player.isLooping = false
                player.setOnCompletionListener {
                    synchronized(this@AmbientSoundPlayer) {
                        if (currentType == "lofi") {
                            val nextIdx = (lofiTrackIndex + 1) % LOFI_PLAYLIST.size
                            startLocalMedia(context, "lofi", currentVolume, nextIdx)
                        }
                    }
                }
            } else {
                player.isLooping = true
            }
            player.setVolume(volume, volume)
            player.prepare()
            player.start()
            mediaPlayer = player
            currentType = mode
            Log.d(TAG, "Local media playing: mode=$mode idx=$playlistIdx vol=$volume")
        } catch (t: Throwable) {
            Log.w(TAG, "Failed to start local media mode=$mode: ${t.message}")
            stop()
        }
    }

    private fun startClaudeFm(activity: Activity, volume: Float) {
        stop()
        currentType = "claude_fm"
        claudeConfirmedPlaying = false
        val gen = ++streamGeneration
        val activityRef = WeakReference(activity)
        Log.d(TAG, "Starting Claude FM (gen=$gen vol=$volume)")

        thread(start = true, isDaemon = true, name = "kotolog-claude-fm-resolve") {
            val videoId = resolveClaudeFmVideoId()
            Log.d(TAG, "Resolved Claude FM videoId=$videoId")
            mainHandler.post {
                synchronized(this@AmbientSoundPlayer) {
                    if (gen != streamGeneration || currentType != "claude_fm") return@post
                    val act = activityRef.get() ?: return@post
                    if (act.isFinishing || act.isDestroyed) return@post
                    attachClaudeWebView(act, videoId, currentVolume, gen)
                }
            }
        }
    }

    private fun resolveClaudeFmVideoId(): String {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(CLAUDE_FM_REDIRECT_URL).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = 4000
                readTimeout = 4000
                setRequestProperty("User-Agent", "KotoLogApp/3.1")
            }
            val code = conn.responseCode
            val location = conn.getHeaderField("Location") ?: ""
            if (code in 300..399 && location.isNotEmpty()) {
                val matcher = YOUTUBE_ID_PATTERN.matcher(location)
                if (matcher.find()) {
                    return matcher.group(1) ?: DEFAULT_CLAUDE_FM_VIDEO_ID
                }
            }
            DEFAULT_CLAUDE_FM_VIDEO_ID
        } catch (t: Throwable) {
            Log.w(TAG, "Redirect resolve failed, using default id: ${t.message}")
            DEFAULT_CLAUDE_FM_VIDEO_ID
        } finally {
            conn?.disconnect()
        }
    }

    private class ClaudeBridge(
        private val gen: Int,
        private val appContext: Context,
    ) {
        @JavascriptInterface
        fun onPlaying() {
            mainHandler.post {
                synchronized(this@AmbientSoundPlayer) {
                    if (gen != streamGeneration || currentType != "claude_fm") return@post
                    claudeConfirmedPlaying = true
                    cancelWatchdog()
                    Log.d(TAG, "Claude FM PLAYING (gen=$gen vol=$currentVolume)")
                }
            }
        }

        @JavascriptInterface
        fun onStateChange(state: Int) {
            Log.d(TAG, "Claude FM YT state=$state (gen=$gen)")
        }

        @JavascriptInterface
        fun onError(code: Int) {
            mainHandler.post {
                synchronized(this@AmbientSoundPlayer) {
                    if (gen != streamGeneration || currentType != "claude_fm") return@post
                    Log.w(TAG, "Claude FM YT onError code=$code -> falling back to local Lo-Fi")
                    startLocalMedia(appContext, "lofi", currentVolume, 0)
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled", "AddJavascriptInterface")
    private fun attachClaudeWebView(
        activity: Activity,
        videoId: String,
        volume: Float,
        gen: Int,
    ) {
        try {
            val contentRoot = activity.findViewById<ViewGroup>(android.R.id.content) ?: return
            val appContext = activity.applicationContext
            val webView = WebView(activity)
            webView.translationX = -4000f
            webView.alpha = 0.05f
            webView.isFocusable = false
            webView.isClickable = false
            webView.settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                mediaPlaybackRequiresUserGesture = false
                cacheMode = WebSettings.LOAD_DEFAULT
                userAgentString =
                    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
            }
            webView.webChromeClient = WebChromeClient()
            webView.webViewClient = WebViewClient()
            webView.addJavascriptInterface(ClaudeBridge(gen, appContext), "ClaudeBridge")

            val appOrigin = "https://${activity.packageName}"
            val initialVolPct = (volume * 100f).roundToInt().coerceIn(0, 100)
            val html = """
                <!DOCTYPE html>
                <html>
                <head>
                  <meta name="viewport" content="width=device-width,initial-scale=1">
                  <meta name="referrer" content="strict-origin-when-cross-origin">
                </head>
                <body style="margin:0;padding:0;background:#000;">
                  <div id="player" style="width:320px;height:240px;"></div>
                  <script>
                    var player = null;
                    var targetVol = $initialVolPct;
                    window.__setVol = function(v) {
                      targetVol = v;
                      if (player && typeof player.setVolume === 'function') {
                        player.unMute();
                        player.setVolume(v);
                      }
                    };
                    var tag = document.createElement('script');
                    tag.src = 'https://www.youtube.com/iframe_api';
                    document.head.appendChild(tag);
                    function onYouTubeIframeAPIReady() {
                      player = new YT.Player('player', {
                        height: '240',
                        width: '320',
                        videoId: '$videoId',
                        playerVars: {
                          autoplay: 1,
                          mute: 1,
                          playsinline: 1,
                          controls: 0,
                          rel: 0,
                          origin: '$appOrigin'
                        },
                        events: {
                          onReady: function(e) {
                            e.target.playVideo();
                          },
                          onStateChange: function(e) {
                            if (window.ClaudeBridge && window.ClaudeBridge.onStateChange) {
                              window.ClaudeBridge.onStateChange(e.data);
                            }
                            if (e.data === 1) {
                              e.target.unMute();
                              e.target.setVolume(targetVol);
                              if (window.ClaudeBridge && window.ClaudeBridge.onPlaying) {
                                window.ClaudeBridge.onPlaying();
                              }
                            }
                          },
                          onError: function(e) {
                            if (window.ClaudeBridge && window.ClaudeBridge.onError) {
                              window.ClaudeBridge.onError(e.data);
                            }
                          }
                        }
                      });
                    }
                  </script>
                </body>
                </html>
            """.trimIndent()

            contentRoot.addView(webView, FrameLayout.LayoutParams(320, 240))
            webView.loadDataWithBaseURL(appOrigin, html, "text/html", "UTF-8", null)
            webView.onResume()
            webView.resumeTimers()
            claudeWebView = webView
            claudeWebViewParent = WeakReference(contentRoot)

            cancelWatchdog()
            val timeoutTask = Runnable {
                synchronized(this@AmbientSoundPlayer) {
                    if (gen != streamGeneration || currentType != "claude_fm") return@Runnable
                    if (!claudeConfirmedPlaying) {
                        Log.w(TAG, "Claude FM watchdog timeout (10s) -> falling back to local Lo-Fi")
                        startLocalMedia(appContext, "lofi", currentVolume, 0)
                    }
                }
            }
            watchdogRunnable = timeoutTask
            mainHandler.postDelayed(timeoutTask, CLAUDE_WATCHDOG_MS)
        } catch (t: Throwable) {
            Log.w(TAG, "Failed to attach Claude FM WebView: ${t.message}")
            startLocalMedia(activity.applicationContext, "lofi", volume, 0)
        }
    }

    private fun cancelWatchdog() {
        val r = watchdogRunnable
        watchdogRunnable = null
        if (r != null) {
            mainHandler.removeCallbacks(r)
        }
    }

    private fun updateClaudeVolume(volume: Float) {
        val wv = claudeWebView ?: return
        val pct = (volume * 100f).roundToInt().coerceIn(0, 100)
        mainHandler.post {
            try {
                wv.evaluateJavascript("if (window.__setVol) window.__setVol($pct);", null)
            } catch (_: Throwable) {
                // Ignore
            }
        }
    }

    private fun isNetworkConnected(context: Context): Boolean {
        return try {
            val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
                ?: return false
            val network = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(network) ?: return false
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
        } catch (_: Throwable) {
            false
        }
    }

    @Synchronized
    fun stop() {
        streamGeneration++
        cancelWatchdog()
        claudeConfirmedPlaying = false
        currentType = "off"

        val player = mediaPlayer
        mediaPlayer = null
        if (player != null) {
            try {
                if (player.isPlaying) {
                    player.stop()
                }
            } catch (_: Exception) {
                // Ignore stop errors
            }
            try {
                player.release()
            } catch (_: Exception) {
                // Ignore release errors
            }
        }

        val wv = claudeWebView
        val parentRef = claudeWebViewParent
        claudeWebView = null
        claudeWebViewParent = null
        if (wv != null) {
            mainHandler.post {
                try {
                    wv.stopLoading()
                    wv.loadUrl("about:blank")
                    parentRef?.get()?.removeView(wv)
                    wv.destroy()
                } catch (_: Exception) {
                    // Ignore WebView cleanup errors
                }
            }
        }
    }
}
