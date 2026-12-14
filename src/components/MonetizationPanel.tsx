import React from 'react';
import { Gift, ShieldCheck, Sparkles, Tv } from 'lucide-react';
import type { PlayerProgressState } from '../lib/gameRepository';
import { ADMOB_TEST_IDS } from './AdBannerSlot';

interface MonetizationPanelProps {
  progress: PlayerProgressState;
  isOnline: boolean;
  onTriggerRewardHints: () => void;
  onTriggerInterstitialPreview: () => void;
  onToggleAdFree: () => void;
  onGrantBonusPack: () => void;
}

export const MonetizationPanel: React.FC<MonetizationPanelProps> = ({
  progress,
  isOnline,
  onTriggerRewardHints,
  onTriggerInterstitialPreview,
  onToggleAdFree,
  onGrantBonusPack,
}) => {
  return (
    <div className="space-y-6">
      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 space-y-2">
        <h2 className="font-display text-3xl font-semibold text-[#1E2438]">
          VeloDrift Store &amp; Google AdMob
        </h2>
        <p className="text-sm text-[#565D72]">
          Banner, Interstitial, and Rewarded placements configured with standard Google AdMob test Ad Unit IDs. All entitlements and hint balances are saved 100% locally on your device.
        </p>
        <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-mono text-[#565D72]">
          <div className="p-2 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] truncate">
            Banner: {ADMOB_TEST_IDS.banner}
          </div>
          <div className="p-2 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] truncate">
            Interstitial: {ADMOB_TEST_IDS.interstitial}
          </div>
          <div className="p-2 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] truncate">
            Rewarded: {ADMOB_TEST_IDS.rewarded}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-[#F3F4F6] text-[#1E2438] flex items-center justify-center">
              <Gift className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-semibold text-[#1E2438]">
              Rewarded Ad: +3 Hints
            </h3>
            <p className="text-sm text-[#565D72]">
              Earn 3 Hint credits or an Accuracy Revive through an opt-in Rewarded Ad placement. Fails gracefully if offline.
            </p>
            <div className="text-xs text-[#565D72] font-mono tabular-nums pt-1">
              Current Hint Balance: {progress.hintCredits}
            </div>
          </div>
          <button
            type="button"
            onClick={onTriggerRewardHints}
            className="w-full py-2.5 px-4 rounded-xl bg-[#1E2438] hover:opacity-90 text-[#FFFFFF] text-sm font-semibold transition-opacity cursor-pointer"
          >
            {isOnline ? 'Preview Rewarded Ad (+3 Hints)' : 'Rewarded Ad (Offline Fallback)'}
          </button>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-[#F3F4F6] text-[#1E2438] flex items-center justify-center">
              <Tv className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-semibold text-[#1E2438]">
              Interstitial &amp; Banner Ads
            </h3>
            <p className="text-sm text-[#565D72]">
              Interstitial triggers every 5 cleared levels and automatically skips when Ad-Free is active, offline, or unloaded.
            </p>
            <div className="text-xs text-[#565D72] font-mono tabular-nums pt-1">
              Set Progress: {progress.interstitialCounter % 5} / 5 levels
            </div>
          </div>
          <button
            type="button"
            onClick={onTriggerInterstitialPreview}
            className="w-full py-2.5 px-4 rounded-xl border border-[#E5E7EB] hover:bg-[#F8FAFC] text-[#1E2438] text-sm font-semibold transition-colors cursor-pointer"
          >
            Test Interstitial Hook
          </button>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-[#F3F4F6] text-[#1E2438] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-display text-xl font-semibold text-[#1E2438]">
              Ad-Free &amp; Starter Pack
            </h3>
            <p className="text-sm text-[#565D72]">
              Persists <span className="font-mono text-xs">adFree</span> and <span className="font-mono text-xs">hintCredits</span> 100% locally on your device.
            </p>
            <div className="text-xs text-[#565D72] pt-1">
              Status:{' '}
              <span className="font-semibold text-[#1E2438]">
                {progress.adFree ? 'Ad-Free Active' : 'Standard Free Tier'}
              </span>
            </div>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={onToggleAdFree}
              className="w-full py-2.5 px-4 rounded-xl bg-[#1E2438] text-[#FFFFFF] text-sm font-semibold transition-opacity cursor-pointer hover:opacity-90"
            >
              {progress.adFree ? 'Ad-Free Enabled (Toggle)' : 'Unlock Ad-Free + 25 Hints'}
            </button>
            <button
              type="button"
              onClick={onGrantBonusPack}
              className="w-full py-2 px-4 rounded-xl border border-[#E5E7EB] text-xs font-semibold text-[#1E2438] hover:bg-[#F8FAFC] cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Add +10 Hint Credits (Local Test)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
