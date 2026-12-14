package com.shapearrowescape.game.data

import android.content.Context
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.shapearrowescape.game.engine.DifficultyTier
import kotlinx.coroutines.tasks.await
import java.util.Calendar
import kotlin.math.abs

data class PlayerProgress(
    val userId: String = "local-device",
    val nickname: String = "SwiftArrow101",
    val authProvider: String = "local",
    val highestLevel: Int = 1,
    val unlockedTier: DifficultyTier = DifficultyTier.EASY,
    val totalScore: Int = 0,
    val weeklyScore: Int = 0,
    val weekKey: String = currentWeekKey(),
    val flawlessCount: Int = 0,
    val totalMoves: Int = 0,
    val correctMoves: Int = 0,
    val ascensionRank: Int = 0,
    val adFree: Boolean = false,
    val hintCredits: Int = 5,
    val interstitialCounter: Int = 0,
    val soundMuted: Boolean = false
)

data class LeaderboardEntry(
    val userId: String,
    val nickname: String,
    val score: Int,
    val weeklyScore: Int,
    val highestLevel: Int,
    val flawlessCount: Int,
    val accuracyAvg: Double,
    val ascensionRank: Int,
    val tier: String
)

fun currentWeekKey(): String {
    val cal = Calendar.getInstance()
    val year = cal.get(Calendar.YEAR)
    val week = cal.get(Calendar.WEEK_OF_YEAR)
    return "%04d-W%02d".format(year, week)
}

/**
 * Handles Firebase Authentication (Google Sign-In & Email/Password only)
 * and local benchmark rankings. No cloud database or SMS auth is used.
 */
class AuthAndSyncRepository(
    private val auth: FirebaseAuth = FirebaseAuth.getInstance()
) {
    private val adjectives = listOf("Swift", "Crisp", "Prism", "Vector", "Apex", "Cobalt", "Bright", "Kinetic")
    private val nouns = listOf("Arrow", "Vertex", "Hex", "Facet", "Compass", "Spark", "Beacon", "Glyph")

    fun currentUser(): FirebaseUser? = auth.currentUser

    fun generateLocalNickname(seed: String): String {
        val hash = abs(seed.hashCode())
        val adj = adjectives[hash % adjectives.size]
        val noun = nouns[(hash / 8) % nouns.size]
        val num = (hash % 900) + 100
        return "$adj$noun$num"
    }

    suspend fun signInWithGoogleOneTap(context: Context, webClientId: String): FirebaseUser {
        val credentialManager = CredentialManager.create(context)
        val googleIdOption = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(webClientId)
            .build()

        val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build()

        val result = credentialManager.getCredential(context, request)
        val googleIdTokenCredential = GoogleIdTokenCredential.createFrom(result.credential.data)
        val firebaseCred = GoogleAuthProvider.getCredential(googleIdTokenCredential.idToken, null)
        return requireNotNull(auth.signInWithCredential(firebaseCred).await().user)
    }

    suspend fun authenticateWithEmailPassword(
        email: String,
        password: String,
        isSignUp: Boolean
    ): FirebaseUser {
        val trimmed = email.trim()
        return if (isSignUp) {
            requireNotNull(auth.createUserWithEmailAndPassword(trimmed, password).await().user)
        } else {
            requireNotNull(auth.signInWithEmailAndPassword(trimmed, password).await().user)
        }
    }

    fun signOut() {
        auth.signOut()
    }

    fun buildLocalRankings(progress: PlayerProgress, weeklyOnly: Boolean): List<LeaderboardEntry> {
        val myAccuracy = if (progress.totalMoves > 0) {
            ((progress.correctMoves.toDouble() / progress.totalMoves.toDouble()) * 1000.0).toInt() / 10.0
        } else 100.0

        val entries = listOf(
            LeaderboardEntry(
                userId = progress.userId,
                nickname = progress.nickname,
                score = progress.totalScore,
                weeklyScore = progress.weeklyScore,
                highestLevel = progress.highestLevel,
                flawlessCount = progress.flawlessCount,
                accuracyAvg = myAccuracy,
                ascensionRank = DifficultyTier.ascensionRank(progress.highestLevel),
                tier = DifficultyTier.forLevel(progress.highestLevel).id
            ),
            LeaderboardEntry("bench-1", "PrismVertex", 18400, 4200, 145, 92, 98.4, 0, "easy"),
            LeaderboardEntry("bench-2", "CobaltCompass", 42500, 7650, 310, 214, 97.1, 0, "hard"),
            LeaderboardEntry("bench-3", "ApexBeacon", 96000, 12400, 640, 478, 99.1, 0, "master"),
            LeaderboardEntry("bench-4", "KineticGlyph", 162000, 18900, 1042, 810, 99.6, 1, "ascension")
        )

        return if (weeklyOnly) {
            entries.sortedByDescending { it.weeklyScore }
        } else {
            entries.sortedByDescending { it.score }
        }
    }

    fun findNextRival(entries: List<LeaderboardEntry>, myUid: String): LeaderboardEntry? {
        val myIndex = entries.indexOfFirst { it.userId == myUid }
        if (myIndex <= 0) return null
        return entries[myIndex - 1]
    }
}
