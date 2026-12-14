import React, { useMemo, useState } from 'react';
import { RefreshCw, Trophy, TrendingUp } from 'lucide-react';
import { TIER_CONFIG, toRomanNumeral } from '../engine/levelGenerator';
import type { LeaderboardRow, PlayerProgressState } from '../lib/gameRepository';

interface LeaderboardPanelProps {
  rows: LeaderboardRow[];
  progress: PlayerProgressState;
  onRefresh: () => void;
}

export const LeaderboardPanel: React.FC<LeaderboardPanelProps> = ({
  rows,
  progress,
  onRefresh,
}) => {
  const [scope, setScope] = useState<'global' | 'weekly'>('global');

  const sortedRows = useMemo(() => {
    const list = [...rows];
    list.sort((a, b) => (scope === 'weekly' ? b.weeklyScore - a.weeklyScore : b.score - a.score));
    return list;
  }, [rows, scope]);

  const myIndex = sortedRows.findIndex((r) => r.userId === progress.userId);
  const nextRival = myIndex > 0 ? sortedRows[myIndex - 1] : null;
  const myScore = scope === 'weekly' ? progress.weeklyScore : progress.totalScore;
  const rivalScore = nextRival ? (scope === 'weekly' ? nextRival.weeklyScore : nextRival.score) : 0;
  const pointsToBeat = nextRival ? Math.max(1, rivalScore - myScore + 1) : 0;

  return (
    <div className="space-y-6">
      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-[#565D72]">
            <TrendingUp className="w-4 h-4 text-[#1E2438]" />
            <span>Beat Next Rival</span>
            <span aria-hidden="true">·</span>
            <span>{scope === 'weekly' ? 'Weekly Sprint' : 'All-Time Milestones'}</span>
          </div>
          {myIndex === 0 && sortedRows.length > 0 ? (
            <h2 className="font-display text-2xl font-semibold text-[#1E2438]">
              You hold Rank #1 with {myScore.toLocaleString()} pts
            </h2>
          ) : nextRival ? (
            <h2 className="font-display text-2xl font-semibold text-[#1E2438]">
              {pointsToBeat.toLocaleString()} pts needed to overtake {nextRival.nickname} (Rank #{myIndex})
            </h2>
          ) : (
            <h2 className="font-display text-2xl font-semibold text-[#1E2438]">
              {progress.nickname} · {myScore.toLocaleString()} pts · Level {progress.highestLevel}
            </h2>
          )}
          <p className="text-sm text-[#565D72]">
            Rankings and milestone rivals run 100% locally on your device — no server database required.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[#F8FAFC] rounded-lg border border-[#E5E7EB]">
            <button
              type="button"
              onClick={() => setScope('global')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                scope === 'global'
                  ? 'bg-[#FFFFFF] text-[#1E2438] shadow-xs border border-[#E5E7EB]'
                  : 'text-[#565D72]'
              }`}
            >
              All-Time
            </button>
            <button
              type="button"
              onClick={() => setScope('weekly')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                scope === 'weekly'
                  ? 'bg-[#FFFFFF] text-[#1E2438] shadow-xs border border-[#E5E7EB]'
                  : 'text-[#565D72]'
              }`}
            >
              Weekly
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="px-3.5 py-2 rounded-lg border border-[#E5E7EB] bg-[#FFFFFF] text-xs font-semibold text-[#1E2438] hover:bg-[#F8FAFC] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl overflow-hidden">
        {sortedRows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Trophy className="w-8 h-8 text-[#9CA3AF] mx-auto" />
            <h3 className="font-display text-xl font-semibold text-[#1E2438]">
              No local ranking entries yet
            </h3>
            <p className="text-sm text-[#565D72] max-w-md mx-auto">
              Clear Level 1 to record your score locally.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-xs font-semibold text-[#565D72]">
                  <th className="py-3.5 px-5">Rank</th>
                  <th className="py-3.5 px-4">Player</th>
                  <th className="py-3.5 px-4">Tier</th>
                  <th className="py-3.5 px-4 text-right">Level</th>
                  <th className="py-3.5 px-4 text-right">Flawless</th>
                  <th className="py-3.5 px-4 text-right">Accuracy</th>
                  <th className="py-3.5 px-5 text-right">{scope === 'weekly' ? 'Weekly Pts' : 'Total Pts'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6] text-sm">
                {sortedRows.map((row, idx) => {
                  const isMe = row.userId === progress.userId;
                  const scoreVal = scope === 'weekly' ? row.weeklyScore : row.score;
                  return (
                    <tr
                      key={row.userId}
                      className={isMe ? 'bg-[#F8FAFC] font-medium' : 'hover:bg-[#F8FAFC]'}
                    >
                      <td className="py-3.5 px-5 font-mono tabular-nums text-[#565D72]">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4 text-[#1E2438]">
                        {row.nickname}
                        {isMe && (
                          <span className="ml-2 text-xs text-[#565D72] font-semibold">
                            (You)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-[#565D72]">
                        {row.ascensionRank > 0
                          ? `Ascension ${toRomanNumeral(row.ascensionRank)}`
                          : TIER_CONFIG[row.tier]?.label || 'Easy'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#1E2438]">
                        {row.highestLevel}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#1E2438]">
                        {row.flawlessCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#565D72]">
                        {row.accuracyAvg.toFixed(1)}%
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono font-bold tabular-nums text-[#1E2438]">
                        {scoreVal.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
