import React, { useEffect, useState } from 'react';
import { ADMOB_TEST_IDS } from './AdBannerSlot';

export interface ActiveAdRequest {
  kind: 'rewarded' | 'interstitial';
  title: string;
  rewardLabel: string;
  onComplete: () => void;
  onUnavailable?: () => void;
}

interface AdPreviewModalProps {
  request: ActiveAdRequest | null;
  isOnline: boolean;
  onDismiss: () => void;
}

export const AdPreviewModal: React.FC<AdPreviewModalProps> = ({
  request,
  isOnline,
  onDismiss,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(3);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!request) return;

    // If offline when an interstitial is triggered, continue gameplay immediately without blocking
    if (!isOnline && request.kind === 'interstitial') {
      request.onComplete();
      onDismiss();
      return;
    }

    setLoadFailed(!isOnline);
    setSecondsLeft(3);

    if (!isOnline) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [request, isOnline, onDismiss]);

  if (!request) return null;
  if (!isOnline && request.kind === 'interstitial') return null;

  const canClaim = secondsLeft === 0 && !loadFailed;
  const adUnitId =
    request.kind === 'rewarded' ? ADMOB_TEST_IDS.rewarded : ADMOB_TEST_IDS.interstitial;

  return (
    <div className="fixed inset-0 z-50 bg-[#1E2438]/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl max-w-sm w-full p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between text-xs text-[#565D72]">
          <span>Google AdMob (Test ID)</span>
          <span className="font-mono tabular-nums">
            {request.kind === 'rewarded' ? 'Rewarded Video' : 'Interstitial Break'}
          </span>
        </div>

        <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-[#1E2438] space-y-2 text-center">
          <p className="font-display text-xl font-semibold text-[#1E2438]">{request.title}</p>
          <p className="text-xs text-[#565D72]">{request.rewardLabel}</p>
          <p className="text-[11px] font-mono text-[#565D72] break-all pt-1">{adUnitId}</p>
        </div>

        {loadFailed ? (
          <div className="space-y-3">
            <p className="text-xs text-[#565D72] text-center leading-relaxed">
              Ad failed to load while offline or unavailable. Gameplay continues normally without interruption.
            </p>
            <button
              type="button"
              onClick={() => {
                if (request.kind === 'interstitial') {
                  request.onComplete();
                } else {
                  request.onUnavailable?.();
                }
                onDismiss();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#1E2438] text-[#FFFFFF] text-sm font-semibold hover:opacity-90 cursor-pointer"
            >
              Continue Playing
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            {request.kind === 'rewarded' && (
              <button
                type="button"
                onClick={onDismiss}
                className="flex-1 py-2.5 px-4 rounded-xl border border-[#E5E7EB] text-xs font-semibold text-[#565D72] hover:bg-[#F8FAFC] cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={!canClaim}
              onClick={() => {
                request.onComplete();
                onDismiss();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#1E2438] text-[#FFFFFF] text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer font-mono tabular-nums"
            >
              {canClaim
                ? request.kind === 'rewarded'
                  ? 'Claim Reward'
                  : 'Continue'
                : `Wait ${secondsLeft}s`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
