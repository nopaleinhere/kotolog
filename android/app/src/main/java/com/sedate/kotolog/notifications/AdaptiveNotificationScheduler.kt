package com.sedate.kotolog.notifications

import android.content.Context
import android.content.SharedPreferences
import com.sedate.kotolog.KotoLogNavigationModule
import com.sedate.kotolog.R
import com.sedate.kotolog.storage.KotoLogStorage
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.Random
import java.util.TimeZone
import org.json.JSONArray
import org.json.JSONObject

/**
 * Computes smart, timezone-aware random nudge schedules by blending:
 * - 60% local user behavior histogram (app opens + logged sessions)
 * - 40% circadian cognitive & spaced language-acquisition windows
 * And scales the interval cadence based on 7-day activity frequency.
 */
object AdaptiveNotificationScheduler {
    private const val PREF_RECENT_NUDGE_KEYS = "kotolog_recent_nudge_keys"
    private const val PREF_APP_OPEN_TIMESTAMPS = "kotolog_app_open_ts"
    private const val MAX_RECENT_NUDGE_KEYS = 5
    private const val MAX_APP_OPEN_TIMESTAMPS = 40
    private const val APP_OPEN_THROTTLE_MS = 10L * 60L * 1000L
    private const val SEVEN_DAYS_MS = 7L * 24L * 60L * 60L * 1000L

    private val random = Random()

    private fun loadNudgeArray(context: Context, resId: Int): Array<Array<String>> =
        context.resources.getStringArray(resId).mapNotNull { entry ->
            val sep = entry.indexOf('|')
            if (sep <= 0 || sep >= entry.length - 1) null
            else arrayOf(entry.substring(0, sep), entry.substring(sep + 1))
        }.toTypedArray()

    @JvmStatic
    fun recordAppOpen(context: Context?) {
        if (context == null) return
        try {
            val prefs = prefs(context)
            val now = System.currentTimeMillis()
            val arr = readJsonArray(prefs, PREF_APP_OPEN_TIMESTAMPS)
            if (arr.length() > 0 && now - arr.optLong(arr.length() - 1, 0L) < APP_OPEN_THROTTLE_MS) {
                return
            }
            arr.put(now)
            val trimmed = JSONArray()
            val start = maxOf(0, arr.length() - MAX_APP_OPEN_TIMESTAMPS)
            for (i in start until arr.length()) {
                val ts = arr.optLong(i, 0L)
                if (ts > 0L) trimmed.put(ts)
            }
            prefs.edit().putString(PREF_APP_OPEN_TIMESTAMPS, trimmed.toString()).apply()
        } catch (_: Exception) {
            // Local-only behavioral timestamp recording; never crash the app
        }
    }

    @JvmStatic
    fun pickContextualNudge(context: Context): Array<String> {
        val hour = localCalendar(System.currentTimeMillis()).get(Calendar.HOUR_OF_DAY)
        val (bucket, primaryResId) = when (hour) {
            in 7..10 -> "m" to R.array.nudges_morning
            in 11..14 -> "d" to R.array.nudges_midday
            in 15..17 -> "a" to R.array.nudges_afternoon
            else -> "e" to R.array.nudges_evening
        }
        val primaryPool = loadNudgeArray(context, primaryResId)
        val generalPool = loadNudgeArray(context, R.array.nudges_general)

        val keys = ArrayList<String>(primaryPool.size + generalPool.size)
        val pool = ArrayList<Array<String>>(primaryPool.size + generalPool.size)
        primaryPool.forEachIndexed { idx, msg ->
            keys.add("$bucket$idx")
            pool.add(msg)
        }
        generalPool.forEachIndexed { idx, msg ->
            keys.add("g$idx")
            pool.add(msg)
        }

        val sp = prefs(context)
        val recentArr = readJsonArray(sp, PREF_RECENT_NUDGE_KEYS)
        val recentSet = HashSet<String>()
        for (i in 0 until recentArr.length()) {
            recentSet.add(recentArr.optString(i, ""))
        }

        val candidates = keys.indices.filter { keys[it] !in recentSet }
        val chosenIdx = if (candidates.isEmpty()) {
            random.nextInt(pool.size)
        } else {
            candidates[random.nextInt(candidates.size)]
        }

        val nextRecent = JSONArray().apply { put(keys[chosenIdx]) }
        for (i in 0 until recentArr.length()) {
            if (nextRecent.length() >= MAX_RECENT_NUDGE_KEYS) break
            val k = recentArr.optString(i, "")
            if (k.isNotEmpty() && k != keys[chosenIdx]) nextRecent.put(k)
        }
        sp.edit().putString(PREF_RECENT_NUDGE_KEYS, nextRecent.toString()).apply()

        return pool[chosenIdx]
    }

    @JvmStatic
    fun computeNextNudgeTriggerMs(
        context: Context,
        state: JSONObject?,
        endOfDayHour: Int,
        mainHour: Int,
        mainMinute: Int,
    ): Long {
        val now = System.currentTimeMillis()
        val activeDays7d = countRecentActiveDays(state, endOfDayHour, now)
        val appOpens7d = countRecentAppOpens(context, now)

        val (minDelayHours, maxDelayHours) = when {
            activeDays7d >= 5 || appOpens7d >= 14 -> 10 to 18
            activeDays7d >= 2 || appOpens7d >= 5 -> 6 to 12
            else -> 4 to 8
        }

        val userHist = buildUserHourHistogram(context, state)
        val maxUser = userHist.maxOrNull() ?: 0.0
        val mainMinuteOfDay = mainHour * 60 + mainMinute

        val candidateTimes = ArrayList<Long>()
        val candidateWeights = ArrayList<Double>()

        val cursor = localCalendar(now + minDelayHours * 3_600_000L).apply {
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val windowEnd = now + maxDelayHours * 3_600_000L + 6L * 3_600_000L

        while (cursor.timeInMillis <= windowEnd) {
            val hour = cursor.get(Calendar.HOUR_OF_DAY)
            val scienceWeight = learningScienceHourWeight(hour)
            if (scienceWeight > 0.0) {
                val minute = random.nextInt(56)
                val candidate = localCalendar(cursor.timeInMillis).apply {
                    set(Calendar.MINUTE, minute)
                }
                val minOfDay = candidate.get(Calendar.HOUR_OF_DAY) * 60 + minute
                val inFriendlyWindow = minOfDay in (7 * 60 + 30)..(21 * 60 + 45)
                val clearOfDaily = kotlin.math.abs(minOfDay - mainMinuteOfDay) >= 60

                if (inFriendlyWindow && clearOfDaily && candidate.timeInMillis > now + 60_000L) {
                    val userNorm = if (maxUser > 0.0) userHist[hour] / maxUser else 0.5
                    candidateTimes.add(candidate.timeInMillis)
                    candidateWeights.add(0.60 * (0.25 + userNorm) + 0.40 * scienceWeight)
                }
            }
            cursor.add(Calendar.HOUR_OF_DAY, 1)
        }

        if (candidateTimes.isNotEmpty()) {
            val total = candidateWeights.sum()
            val pick = random.nextDouble() * total
            var acc = 0.0
            for (i in candidateTimes.indices) {
                acc += candidateWeights[i]
                if (pick <= acc) return candidateTimes[i]
            }
            return candidateTimes.last()
        }

        return localCalendar(now + (minDelayHours + 2) * 3_600_000L).apply {
            set(Calendar.HOUR_OF_DAY, 10 + random.nextInt(9))
            set(Calendar.MINUTE, random.nextInt(55))
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= now + 60_000L) add(Calendar.DAY_OF_YEAR, 1)
        }.timeInMillis
    }

    private fun learningScienceHourWeight(hour: Int): Double = when (hour) {
        in 8..10 -> 1.40 // Morning prefrontal alertness peak
        11 -> 1.00
        in 12..13 -> 1.15 // Midday micro-immersion / SRS review
        in 14..15 -> 0.65 // Post-lunch circadian dip
        in 16..18 -> 1.30 // Late afternoon consolidation & shadowing
        in 19..21 -> 1.45 // Evening extensive immersion & pre-sleep lock-in
        else -> 0.0 // Sleep quiet window (22:00 - 07:29)
    }

    private fun buildUserHourHistogram(context: Context, state: JSONObject?): DoubleArray {
        val raw = DoubleArray(24)
        val opens = readJsonArray(prefs(context), PREF_APP_OPEN_TIMESTAMPS)
        for (i in 0 until opens.length()) {
            val ts = opens.optLong(i, 0L)
            if (ts > 0L) raw[localCalendar(ts).get(Calendar.HOUR_OF_DAY)] += 1.0
        }

        val logs = state?.optJSONArray("logs")
        if (logs != null) {
            val start = maxOf(0, logs.length() - 60)
            for (i in start until logs.length()) {
                val entry = logs.optJSONObject(i) ?: continue
                val parsedMs = parseIsoTimestampMs(entry.optString("createdAt", ""))
                if (parsedMs > 0L) raw[localCalendar(parsedMs).get(Calendar.HOUR_OF_DAY)] += 1.5
            }
        }

        return DoubleArray(24) { h ->
            raw[(h + 23) % 24] * 0.25 + raw[h] * 0.50 + raw[(h + 1) % 24] * 0.25
        }
    }

    private fun countRecentAppOpens(context: Context, nowMs: Long): Int {
        val opens = readJsonArray(prefs(context), PREF_APP_OPEN_TIMESTAMPS)
        val cutoff = nowMs - SEVEN_DAYS_MS
        var count = 0
        for (i in 0 until opens.length()) {
            if (opens.optLong(i, 0L) >= cutoff) count++
        }
        return count
    }

    private fun countRecentActiveDays(state: JSONObject?, endOfDayHour: Int, nowMs: Long): Int {
        val logs = state?.optJSONArray("logs") ?: return 0
        val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply {
            timeZone = TimeZone.getDefault()
        }
        val validKeys = (0 until 7).mapTo(HashSet()) { d ->
            localCalendar(nowMs).apply {
                add(Calendar.HOUR_OF_DAY, -endOfDayHour)
                add(Calendar.DAY_OF_YEAR, -d)
            }.let { fmt.format(it.time) }
        }
        val hits = HashSet<String>()
        for (i in 0 until logs.length()) {
            val dk = logs.optJSONObject(i)?.optString("dateKey", "") ?: ""
            if (dk in validKeys) hits.add(dk)
        }
        return hits.size
    }

    private fun parseIsoTimestampMs(iso: String): Long {
        if (iso.isEmpty()) return 0L
        val patterns = arrayOf(
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            "yyyy-MM-dd'T'HH:mm:ss'Z'",
        )
        for (pattern in patterns) {
            try {
                val sdf = SimpleDateFormat(pattern, Locale.US).apply {
                    timeZone = TimeZone.getTimeZone("UTC")
                }
                sdf.parse(iso)?.time?.let { return it }
            } catch (_: Exception) {
                // Try next pattern
            }
        }
        return 0L
    }

    private fun localCalendar(timeMs: Long): Calendar =
        Calendar.getInstance(TimeZone.getDefault(), Locale.getDefault()).apply {
            timeInMillis = timeMs
        }

    private fun prefs(context: Context): SharedPreferences =
        KotoLogStorage.prefs(context, KotoLogNavigationModule.PREFS_NAME)

    private fun readJsonArray(prefs: SharedPreferences, key: String): JSONArray = try {
        val raw = prefs.getString(key, "[]")
        if (!raw.isNullOrEmpty()) JSONArray(raw) else JSONArray()
    } catch (_: Exception) {
        JSONArray()
    }
}
