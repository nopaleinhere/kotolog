package com.sedate.kotolog.notifications

import android.content.Context
import android.content.SharedPreferences
import com.sedate.kotolog.KotoLogNavigationModule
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

    private val morningNudges = arrayOf(
        arrayOf("Pagi Produktif!", "Otak masih segar — cocok banget buat 10 menit active listening atau baca berita."),
        arrayOf("Audio Pagi Sambil Siap-siap", "Putar podcast bahasa targetmu saat sarapan atau perjalanan pagi ini."),
        arrayOf("Mulai Hari dengan 1 Klip", "Cuma 5 menit di pagi hari bisa bikin momentum belajarmu lancar seharian."),
        arrayOf("Cek Review Anki Pagi Ini", "Bersihin antrean kartu SRS pagi-pagi bikin sisa harimu lebih ringan."),
        arrayOf("Morning Micro-Immersion!", "Baca 1 artikel pendek atau postingan native sebelum aktivitas utama dimulai."),
        arrayOf("Pemanasan Telinga Pagi", "Dengarkan 1 video pendek bahasa target untuk membangunkan fokus bahasamu."),
        arrayOf("Jaga Ritme dari Pagi", "Catat 1 sesi singkat pagi ini biar target harianmu langsung punya start keren."),
        arrayOf("3 Kalimat Pagi Hari", "Ucapkan rencana hari ini dalam bahasa targetmu sambil minum kopi atau teh."),
    )

    private val middayNudges = arrayOf(
        arrayOf("Break Siang? Imersi Bentar!", "Sambil istirahat makan, tonton 1 klip YouTube singkat bahasa target yuk."),
        arrayOf("Review Cepat Jam Siang", "5 menit review kartu atau Bank Kalimat cukup untuk menyegarkan ingatan."),
        arrayOf("Rehat Tanpa Scroll Kosong", "Ganti feed biasa dengan komentar atau meme native di bahasa targetmu."),
        arrayOf("Micro-Session Tengah Hari", "Dengerin 1 segmen podcast sambil santai sebelum lanjut aktivitas siang."),
        arrayOf("Cari 1 Kalimat Keren", "Temukan 1 frasa baru di jam istirahat lalu simpan ke Bank Kalimat."),
        arrayOf("Refresh Otak dengan Bahasa", "Baca 1 halaman manga atau cerita pendek untuk jeda yang produktif."),
        arrayOf("Jeda 10 Menit Produktif", "Tutup mata sebentar dan nikmati audio santai dalam bahasa targetmu."),
        arrayOf("Cek Misi Dunia Nyata!", "Siapa tahu ada 1 misi ringan yang bisa langsung selesai di jam istirahat ini."),
    )

    private val afternoonNudges = arrayOf(
        arrayOf("Sore yang Pas Buat Shadowing", "Latih intonasi dan pelafalan 1 take singkat di Shadowing Voice Lab."),
        arrayOf("Waktunya Nonton Tanpa Sub!", "Buka anime, drama, atau YouTube favoritmu dan catat sesinya di KotoLog."),
        arrayOf("Telinga Sudah Siap?", "Sore adalah waktu bagus untuk mengulang materi atau mendengarkan dialog cepat."),
        arrayOf("Lanjutkan Seri di Pustaka", "Buka Pustaka Konten dan lanjutkan episode terakhir dengan 1-tap Mulai Timer."),
        arrayOf("Konsolidasi Sore Hari", "Buka 3–5 frasa di Bank Kalimat lalu dengarkan pengucapan TTS-nya."),
        arrayOf("Uji Pemahaman Sore Ini", "Coba dengarkan 1 klip native tanpa pause dan ukur berapa persen yang paham."),
        arrayOf("Audio Pasif Sore Santai", "Putar audiobook atau podcast favorit sambil beres-beres atau olahraga sore."),
        arrayOf("Satu Sesi Menuju Target!", "Tambahkan 15 menit sekarang agar target harian & mingguanmu makin dekat."),
    )

    private val eveningNudges = arrayOf(
        arrayOf("Sesi Malam yang Tenang", "Sebelum istirahat, tutup hari dengan 10–15 menit imersi santai."),
        arrayOf("Waktunya Extensive Immersion", "Nikmati anime, drama, atau buku favoritmu tanpa tekanan sebelum tidur."),
        arrayOf("Jangan Biarkan Hari Ini Kosong", "Catat 1 sesi singkat sekarang biar heatmap tahunanmu tetap berwarna."),
        arrayOf("Review Malam Penguat Memori", "Tinjau sebentar kosakata baru hari ini — otak menguncinya saat kamu tidur."),
        arrayOf("Tulis 2 Kalimat Refleksi", "Ceritakan momen terbaik hari ini dalam bahasa target di catatan atau jurnal."),
        arrayOf("Dengar Audiobook Sambil Rebahan", "Telinga tetap kerja walau badan santai. Mulai timer passive listening sekarang!"),
        arrayOf("Tutup Hari dengan Streak Aman", "Tinggal 1 sesi pendek untuk memastikan streak belajarmu tetap menyala."),
        arrayOf("Chill & Input Malam", "Pilih konten ringan yang kamu suka dan nikmati bahasanya secara alami."),
    )

    private val generalNudges = arrayOf(
        arrayOf("Jaga Streakmu Hari Ini!", "Cuma butuh beberapa menit imersi supaya streak kamu tetap menyala."),
        arrayOf("5 Menit Aja Cukup!", "Dengerin 1 klip pendek atau baca beberapa paragraf sekarang yuk."),
        arrayOf("Ada Kalimat Menarik Hari Ini?", "Simpan kosakata atau kalimat i+1 ke Bank Kalimat sebelum lupa."),
        arrayOf("Yuk Review Deck Anki!", "Sudah cek kartu hasil sentence mining kamu di AnkiDroid hari ini?"),
        arrayOf("Konsistensi > Sempurna", "Sedikit setiap hari jauh lebih ampuh daripada marathon sekali seminggu."),
        arrayOf("Target Mingguan Memanggil", "Satu sesi kecil sekarang bisa langsung mendekatkan target mingguanmu."),
        arrayOf("Mode Fokus Siap Dipakai", "Nyalakan Mode Fokus di KotoLog biar sesi membaca atau listening makin dalam."),
        arrayOf("Cek Pace Predictor Kamu", "Penasaran kapan target belajarmu tercapai? Yuk tambah progres hari ini."),
        arrayOf("Baca 1 Halaman Manga / Artikel", "Nggak harus tamat hari ini — cukup 1 halaman untuk jaga momentum."),
        arrayOf("Momentum Adalah Kunci", "Kamu udah mulai perjalanan ini dengan keren. Jangan sampai kendur hari ini!"),
        arrayOf("Kumpul Kata Baru", "Setiap kata baru yang kamu catat hari ini adalah investasi buat bulan depan."),
        arrayOf("Waktunya Input Seru!", "Belajar bahasa nggak harus kaku — tonton sesuatu yang kamu suka dan catat."),
        arrayOf("Latih Intonasi Sejenak", "Ucapkan keras 3 kalimat favoritmu hari ini agar lidah makin terbiasa."),
        arrayOf("Pahami 1 Lagu Favorit", "Dengarkan 1 lagu sambil mengikuti lirik aslinya — seru dan tetap efektif."),
        arrayOf("Micro-Immersion Time!", "Tonton 1 video pendek bahasa target dan rasakan berapa persen yang kamu paham."),
        arrayOf("Ubah 5 Pikiran Spontan", "Coba ucapkan apa yang sedang kamu pikirkan sekarang dalam bahasa targetmu."),
    )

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
        val (bucket, primaryPool) = when (hour) {
            in 7..10 -> "m" to morningNudges
            in 11..14 -> "d" to middayNudges
            in 15..17 -> "a" to afternoonNudges
            else -> "e" to eveningNudges
        }

        val keys = ArrayList<String>(primaryPool.size + generalNudges.size)
        val pool = ArrayList<Array<String>>(primaryPool.size + generalNudges.size)
        primaryPool.forEachIndexed { idx, msg ->
            keys.add("$bucket$idx")
            pool.add(msg)
        }
        generalNudges.forEachIndexed { idx, msg ->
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
        context.applicationContext.getSharedPreferences(
            KotoLogNavigationModule.PREFS_NAME,
            Context.MODE_PRIVATE,
        )

    private fun readJsonArray(prefs: SharedPreferences, key: String): JSONArray = try {
        val raw = prefs.getString(key, "[]")
        if (!raw.isNullOrEmpty()) JSONArray(raw) else JSONArray()
    } catch (_: Exception) {
        JSONArray()
    }
}
