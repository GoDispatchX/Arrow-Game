package com.shapearrowescape.game.monetization

import android.app.Activity
import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdListener
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback

enum class RewardType {
    HINT_BUNDLE,
    ACCURACY_REVIVE,
    EXTRA_MOVES
}

/**
 * Google Mobile Ads SDK (AdMob) wrapper for Banner, Interstitial, and Rewarded placements.
 * Uses official Google test Ad Unit IDs during development and fails gracefully when offline or unloaded
 * so gameplay never crashes or blocks.
 */
class AdMobAndBillingManager(private val context: Context) {
    companion object {
        const val TEST_BANNER_AD_UNIT = "ca-app-pub-3940256099942544/6300978111"
        const val TEST_INTERSTITIAL_AD_UNIT = "ca-app-pub-3940256099942544/1033173712"
        const val TEST_REWARDED_AD_UNIT = "ca-app-pub-3940256099942544/5224354917"
        const val LEVELS_BETWEEN_INTERSTITIALS = 5
    }

    private var rewardedAd: RewardedAd? = null
    private var interstitialAd: InterstitialAd? = null

    fun isNetworkAvailable(): Boolean {
        return runCatching {
            val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
                ?: return false
            val network = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(network) ?: return false
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        }.getOrDefault(false)
    }

    fun initialize() {
        runCatching {
            MobileAds.initialize(context) {
                preloadRewarded()
                preloadInterstitial()
            }
        }
    }

    fun preloadRewarded() {
        if (!isNetworkAvailable()) return
        runCatching {
            val request = AdRequest.Builder().build()
            RewardedAd.load(
                context,
                TEST_REWARDED_AD_UNIT,
                request,
                object : RewardedAdLoadCallback() {
                    override fun onAdLoaded(ad: RewardedAd) {
                        rewardedAd = ad
                    }

                    override fun onAdFailedToLoad(error: LoadAdError) {
                        rewardedAd = null
                    }
                }
            )
        }.onFailure {
            rewardedAd = null
        }
    }

    fun preloadInterstitial() {
        if (!isNetworkAvailable()) return
        runCatching {
            val request = AdRequest.Builder().build()
            InterstitialAd.load(
                context,
                TEST_INTERSTITIAL_AD_UNIT,
                request,
                object : InterstitialAdLoadCallback() {
                    override fun onAdLoaded(ad: InterstitialAd) {
                        interstitialAd = ad
                    }

                    override fun onAdFailedToLoad(error: LoadAdError) {
                        interstitialAd = null
                    }
                }
            )
        }.onFailure {
            interstitialAd = null
        }
    }

    fun showRewardedAd(
        activity: Activity,
        rewardType: RewardType,
        onRewardEarned: (RewardType) -> Unit,
        onUnavailable: () -> Unit
    ) {
        val ad = rewardedAd
        if (ad == null || !isNetworkAvailable()) {
            preloadRewarded()
            onUnavailable()
            return
        }
        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() {
                rewardedAd = null
                preloadRewarded()
            }

            override fun onAdFailedToShowFullScreenContent(error: AdError) {
                rewardedAd = null
                preloadRewarded()
                onUnavailable()
            }
        }
        runCatching {
            ad.show(activity) {
                onRewardEarned(rewardType)
            }
        }.onFailure {
            rewardedAd = null
            onUnavailable()
        }
    }

    fun maybeShowInterstitialAfterSet(
        activity: Activity,
        levelsClearedSinceLastAd: Int,
        isAdFree: Boolean,
        onCompleted: () -> Unit
    ) {
        if (isAdFree || levelsClearedSinceLastAd % LEVELS_BETWEEN_INTERSTITIALS != 0 || !isNetworkAvailable()) {
            onCompleted()
            return
        }
        val ad = interstitialAd
        if (ad == null) {
            preloadInterstitial()
            onCompleted()
            return
        }
        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
            override fun onAdDismissedFullScreenContent() {
                interstitialAd = null
                preloadInterstitial()
                onCompleted()
            }

            override fun onAdFailedToShowFullScreenContent(error: AdError) {
                interstitialAd = null
                preloadInterstitial()
                onCompleted()
            }
        }
        runCatching {
            ad.show(activity)
        }.onFailure {
            interstitialAd = null
            onCompleted()
        }
    }
}

@Composable
fun AdMobBannerView(
    isAdFree: Boolean,
    modifier: Modifier = Modifier
) {
    if (isAdFree) return
    var failedToLoad by remember { mutableStateOf(false) }
    if (failedToLoad) return

    AndroidView(
        modifier = modifier.fillMaxWidth(),
        factory = { ctx ->
            AdView(ctx).apply {
                setAdSize(AdSize.BANNER)
                adUnitId = AdMobAndBillingManager.TEST_BANNER_AD_UNIT
                adListener = object : AdListener() {
                    override fun onAdFailedToLoad(error: LoadAdError) {
                        failedToLoad = true
                    }
                }
                runCatching {
                    loadAd(AdRequest.Builder().build())
                }.onFailure {
                    failedToLoad = true
                }
            }
        }
    )
}
