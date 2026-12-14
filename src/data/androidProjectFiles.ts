import settingsGradle from '../../android-app/settings.gradle.kts?raw';
import rootBuildGradle from '../../android-app/build.gradle.kts?raw';
import appBuildGradle from '../../android-app/app/build.gradle.kts?raw';
import androidManifest from '../../android-app/app/src/main/AndroidManifest.xml?raw';
import boardShapesKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/model/BoardShapes.kt?raw';
import levelGeneratorKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/engine/LevelGenerator.kt?raw';
import localProgressStoreKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/data/LocalProgressStore.kt?raw';
import authSyncRepoKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/data/AuthAndSyncRepository.kt?raw';
import adMobBillingKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/monetization/AdMobAndBillingManager.kt?raw';
import gameViewModelKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/ui/GameViewModel.kt?raw';
import arrowEscapeBoardKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/ui/ArrowEscapeBoard.kt?raw';
import screensKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/ui/Screens.kt?raw';
import mainActivityKt from '../../android-app/app/src/main/java/com/shapearrowescape/game/MainActivity.kt?raw';

export interface AndroidSourceFile {
  path: string;
  title: string;
  summary: string;
  content: string;
}

export const ANDROID_PROJECT_FILES: AndroidSourceFile[] = [
  {
    path: 'app/src/main/java/com/shapearrowescape/game/engine/LevelGenerator.kt',
    title: 'LevelGenerator.kt',
    summary: 'Deterministic 1,000+ level PRNG seeded by level number with reverse-extraction solvability guarantee & hint solver.',
    content: levelGeneratorKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/model/BoardShapes.kt',
    title: 'BoardShapes.kt',
    summary: 'Custom non-square geometric silhouettes: Diamond, Hexagon, Cross, Heart, Starburst, Ring Frame, and Crest Shield.',
    content: boardShapesKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/ui/ArrowEscapeBoard.kt',
    title: 'ArrowEscapeBoard.kt',
    summary: 'Jetpack Compose Canvas on pure #FFFFFF white background rendering directional arrows with slide-out and bump animations.',
    content: arrowEscapeBoardKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/ui/GameViewModel.kt',
    title: 'GameViewModel.kt',
    summary: 'AndroidViewModel managing gameplay state, 100% accuracy Flawless fast-track (+2), hints, and local Jetpack DataStore persistence.',
    content: gameViewModelKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/data/LocalProgressStore.kt',
    title: 'LocalProgressStore.kt',
    summary: '100% local on-device Jetpack DataStore Preferences persistence for unlocked levels, scores, settings, and records.',
    content: localProgressStoreKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/data/AuthAndSyncRepository.kt',
    title: 'AuthAndSyncRepository.kt',
    summary: 'Firebase Authentication (Google Sign-In via Credential Manager & Email/Password) plus local benchmark rankings.',
    content: authSyncRepoKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/monetization/AdMobAndBillingManager.kt',
    title: 'AdMobAndBillingManager.kt',
    summary: 'Google AdMob Banner, Interstitial & Rewarded ads using standard Google test Ad Unit IDs with offline/failure-safe fallbacks.',
    content: adMobBillingKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/ui/Screens.kt',
    title: 'Screens.kt',
    summary: 'Material 3 Jetpack Compose screens on pure #FFFFFF background with AdMob Banner, local rankings, and Google/Email auth sheet.',
    content: screensKt,
  },
  {
    path: 'app/src/main/java/com/shapearrowescape/game/MainActivity.kt',
    title: 'MainActivity.kt',
    summary: 'Android Activity entry point wiring PureWhiteColorScheme, AdMob Banner/Interstitial/Rewarded, and Firebase Auth.',
    content: mainActivityKt,
  },
  {
    path: 'app/build.gradle.kts',
    title: 'app/build.gradle.kts',
    summary: 'Module Gradle dependencies: Compose BOM, Jetpack DataStore, Firebase Auth, Credential Manager, Play Services Ads, Billing KTX.',
    content: appBuildGradle,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    title: 'AndroidManifest.xml',
    summary: 'App manifest declaring INTERNET, ACCESS_NETWORK_STATE, and Google AdMob test APPLICATION_ID metadata.',
    content: androidManifest,
  },
  {
    path: 'build.gradle.kts',
    title: 'build.gradle.kts',
    summary: 'Root Gradle plugin declarations for Android, Kotlin 2.0, Compose compiler, and Google Services.',
    content: rootBuildGradle,
  },
  {
    path: 'settings.gradle.kts',
    title: 'settings.gradle.kts',
    summary: 'Gradle project settings and plugin/dependency repositories.',
    content: settingsGradle,
  },
];
