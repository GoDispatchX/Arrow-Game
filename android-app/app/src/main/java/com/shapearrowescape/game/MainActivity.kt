package com.shapearrowescape.game

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.graphics.Color
import androidx.lifecycle.lifecycleScope
import com.shapearrowescape.game.data.AuthAndSyncRepository
import com.shapearrowescape.game.monetization.AdMobAndBillingManager
import com.shapearrowescape.game.monetization.RewardType
import com.shapearrowescape.game.ui.GameViewModel
import com.shapearrowescape.game.ui.ShapeArrowEscapeRoot
import kotlinx.coroutines.launch

private val PureWhiteColorScheme = lightColorScheme(
    primary = Color(0xFF1E2438),
    onPrimary = Color.White,
    background = Color.White,
    onBackground = Color(0xFF1E2438),
    surface = Color.White,
    onSurface = Color(0xFF1E2438)
)

class MainActivity : ComponentActivity() {
    private val viewModel: GameViewModel by viewModels()
    private lateinit var adManager: AdMobAndBillingManager
    private val authRepo = AuthAndSyncRepository()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        adManager = AdMobAndBillingManager(this).apply { initialize() }

        setContent {
            MaterialTheme(colorScheme = PureWhiteColorScheme) {
                ShapeArrowEscapeRoot(
                    viewModel = viewModel,
                    onShowRewardHint = {
                        adManager.showRewardedAd(
                            activity = this,
                            rewardType = RewardType.HINT_BUNDLE,
                            onRewardEarned = { viewModel.grantRewardHints(3) },
                            onUnavailable = {
                                adManager.preloadRewarded()
                                viewModel.setStatusNotice("Rewarded ad unavailable offline or still loading.")
                            }
                        )
                    },
                    onShowRewardHeart = {
                        adManager.showRewardedAd(
                            activity = this,
                            rewardType = RewardType.ACCURACY_REVIVE,
                            onRewardEarned = { viewModel.reviveHeart() },
                            onUnavailable = {
                                adManager.preloadRewarded()
                                viewModel.setStatusNotice("Rewarded ad unavailable. Tap Restart Level to continue.")
                            }
                        )
                    },
                    onAdvanceLevelWithInterstitial = { nextLevel, clearedCount, isAdFree ->
                        adManager.maybeShowInterstitialAfterSet(
                            activity = this,
                            levelsClearedSinceLastAd = clearedCount,
                            isAdFree = isAdFree,
                            onCompleted = { viewModel.loadLevel(nextLevel) }
                        )
                    },
                    onShowGoogleSignIn = {
                        lifecycleScope.launch {
                            runCatching {
                                authRepo.signInWithGoogleOneTap(
                                    context = this@MainActivity,
                                    webClientId = "973018672905-4l65hc8mn78n1thbtfgliv8iad4j2spa.apps.googleusercontent.com"
                                )
                            }.onSuccess { user ->
                                viewModel.onAuthUpdated(user, "google")
                            }.onFailure { err ->
                                viewModel.setStatusNotice(err.localizedMessage ?: "Google Sign-In unavailable offline.")
                            }
                        }
                    },
                    onEmailAuth = { email, password, isSignUp ->
                        lifecycleScope.launch {
                            runCatching {
                                authRepo.authenticateWithEmailPassword(email, password, isSignUp)
                            }.onSuccess { user ->
                                viewModel.onAuthUpdated(user, "password")
                            }.onFailure { err ->
                                viewModel.setStatusNotice(err.localizedMessage ?: "Email authentication failed.")
                            }
                        }
                    },
                    onSignOut = {
                        authRepo.signOut()
                        viewModel.onAuthUpdated(null, "local")
                    }
                )
            }
        }
    }
}
