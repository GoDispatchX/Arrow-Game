package com.shapearrowescape.game.data

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.shapearrowescape.game.engine.DifficultyTier
import kotlinx.coroutines.flow.first
import org.json.JSONObject

private val Context.velodriftDataStore by preferencesDataStore(name = "velodrift_local_progress")

data class LocalLevelRecord(
    val levelNumber: Int,
    val flawless: Boolean,
    val bestAccuracy: Int,
    val bestMoves: Int
)

/**
 * 100% local on-device storage backed by Jetpack DataStore Preferences.
 * Stores unlocked levels, progression, settings, and per-level records offline with zero cloud database.
 */
class LocalProgressStore(private val context: Context) {

    private object Keys {
        val USER_ID = stringPreferencesKey("user_id")
        val NICKNAME = stringPreferencesKey("nickname")
        val AUTH_PROVIDER = stringPreferencesKey("auth_provider")
        val HIGHEST_LEVEL = intPreferencesKey("highest_level")
        val TOTAL_SCORE = intPreferencesKey("total_score")
        val WEEKLY_SCORE = intPreferencesKey("weekly_score")
        val WEEK_KEY = stringPreferencesKey("week_key")
        val FLAWLESS_COUNT = intPreferencesKey("flawless_count")
        val TOTAL_MOVES = intPreferencesKey("total_moves")
        val CORRECT_MOVES = intPreferencesKey("correct_moves")
        val AD_FREE = booleanPreferencesKey("ad_free")
        val HINT_CREDITS = intPreferencesKey("hint_credits")
        val INTERSTITIAL_COUNTER = intPreferencesKey("interstitial_counter")
        val SOUND_MUTED = booleanPreferencesKey("sound_muted")
        val LEVEL_RECORDS_JSON = stringPreferencesKey("level_records_json")
    }

    suspend fun loadProgress(): PlayerProgress {
        val prefs = context.velodriftDataStore.data.first()
        val weekNow = currentWeekKey()
        val storedWeek = prefs[Keys.WEEK_KEY] ?: weekNow
        val highest = (prefs[Keys.HIGHEST_LEVEL] ?: 1).coerceIn(1, 5000)

        return PlayerProgress(
            userId = prefs[Keys.USER_ID] ?: "local-device",
            nickname = prefs[Keys.NICKNAME] ?: "SwiftArrow101",
            authProvider = prefs[Keys.AUTH_PROVIDER] ?: "local",
            highestLevel = highest,
            unlockedTier = DifficultyTier.forLevel(highest),
            totalScore = prefs[Keys.TOTAL_SCORE] ?: 0,
            weeklyScore = if (storedWeek == weekNow) (prefs[Keys.WEEKLY_SCORE] ?: 0) else 0,
            weekKey = weekNow,
            flawlessCount = prefs[Keys.FLAWLESS_COUNT] ?: 0,
            totalMoves = prefs[Keys.TOTAL_MOVES] ?: 0,
            correctMoves = prefs[Keys.CORRECT_MOVES] ?: 0,
            ascensionRank = DifficultyTier.ascensionRank(highest),
            adFree = prefs[Keys.AD_FREE] ?: false,
            hintCredits = prefs[Keys.HINT_CREDITS] ?: 5,
            interstitialCounter = prefs[Keys.INTERSTITIAL_COUNTER] ?: 0,
            soundMuted = prefs[Keys.SOUND_MUTED] ?: false
        )
    }

    suspend fun saveProgress(
        progress: PlayerProgress,
        completedRecord: LocalLevelRecord? = null
    ) {
        context.velodriftDataStore.edit { prefs ->
            prefs[Keys.USER_ID] = progress.userId
            prefs[Keys.NICKNAME] = progress.nickname.take(32)
            prefs[Keys.AUTH_PROVIDER] = progress.authProvider
            prefs[Keys.HIGHEST_LEVEL] = progress.highestLevel.coerceIn(1, 5000)
            prefs[Keys.TOTAL_SCORE] = progress.totalScore.coerceAtLeast(0)
            prefs[Keys.WEEKLY_SCORE] = progress.weeklyScore.coerceAtLeast(0)
            prefs[Keys.WEEK_KEY] = currentWeekKey()
            prefs[Keys.FLAWLESS_COUNT] = progress.flawlessCount.coerceAtLeast(0)
            prefs[Keys.TOTAL_MOVES] = progress.totalMoves.coerceAtLeast(0)
            prefs[Keys.CORRECT_MOVES] = progress.correctMoves.coerceIn(0, progress.totalMoves)
            prefs[Keys.AD_FREE] = progress.adFree
            prefs[Keys.HINT_CREDITS] = progress.hintCredits.coerceIn(0, 9999)
            prefs[Keys.INTERSTITIAL_COUNTER] = progress.interstitialCounter.coerceAtLeast(0)
            prefs[Keys.SOUND_MUTED] = progress.soundMuted

            if (completedRecord != null) {
                val root = runCatching {
                    JSONObject(prefs[Keys.LEVEL_RECORDS_JSON] ?: "{}")
                }.getOrDefault(JSONObject())

                val key = completedRecord.levelNumber.toString()
                val prevObj = root.optJSONObject(key)
                val mergedFlawless = (prevObj?.optBoolean("flawless", false) ?: false) || completedRecord.flawless
                val mergedAcc = maxOf(prevObj?.optInt("bestAccuracy", 0) ?: 0, completedRecord.bestAccuracy)
                val prevMoves = prevObj?.optInt("bestMoves", Int.MAX_VALUE) ?: Int.MAX_VALUE
                val mergedMoves = minOf(prevMoves, completedRecord.bestMoves.coerceAtLeast(1))

                val entry = JSONObject().apply {
                    put("flawless", mergedFlawless)
                    put("bestAccuracy", mergedAcc)
                    put("bestMoves", mergedMoves)
                }
                root.put(key, entry)
                prefs[Keys.LEVEL_RECORDS_JSON] = root.toString()
            }
        }
    }
}
