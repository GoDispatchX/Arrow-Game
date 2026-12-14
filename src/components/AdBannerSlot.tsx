import React, { useEffect, useState } from 'react';

export const ADMOB_TEST_IDS = {
  appId: 'ca-app-pub-3940256099942544~3347511713',
  banner: 'ca-app-pub-3940256099942544/6300978111',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
} as const;

interface AdBannerSlotProps {
  adFree: boolean;
  isOnline: boolean;
}

/**
 * Non-blocking Google AdMob Banner placement using Google's official test Ad Unit ID.
 * Automatically hides when Ad-Free is active, device is offline, or banner load fails.
 */
export const AdBannerSlot: React.FC<AdBannerSlotProps> = ({ adFree, isOnline }) => {
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      setLoadFailed(true);
    } else {
      setLoadFailed(false);
    }
  }, [isOnline]);

  if (adFree || !isOnline || loadFailed) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="AdMob test banner placement"
      className="w-full max-w-[500px] mx-auto mt-2 px-4 py-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] flex items-center justify-between gap-3"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="px-1.5 py-0.5 rounded bg-[#F3F4F6] text-[10px] font-mono font-semibold text-[#1E2438]">
            AD
          </span>
          <span className="text-xs font-semibold text-[#1E2438] truncate">
            AdMob Test Banner Placement
          </span>
        </div>
        <div className="text-[11px] font-mono text-[#565D72] truncate mt-0.5">
          {ADMOB_TEST_IDS.banner}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setLoadFailed(true)}
        className="text-[11px] font-medium text-[#565D72] hover:text-[#1E2438] px-2 py-1 rounded-md border border-[#E5E7EB] cursor-pointer shrink-0"
      >
        Hide
      </button>
    </div>
  );
};
