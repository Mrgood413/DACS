import type { GameMode } from '../sim/gameState';
import type { MatchSummary } from '../match/matchProgress';
import { getErrorMessage, readJsonObject } from './http';

export type MatchOutcome = 'victory' | 'defeat';

export type LeaderboardEntry = MatchSummary & {
  id: string;
  playerName: string;
  outcome: MatchOutcome;
  finishedAt: string;
};

export async function getLeaderboard(mode: GameMode): Promise<LeaderboardEntry[]> {
  const response = await fetch(`/api/leaderboard?mode=${mode}&limit=10`);
  const body = await readJsonObject(response);
  if (!response.ok || !Array.isArray(body.entries)) {
    throw new Error(getErrorMessage(body, 'Không thể tải bảng điểm.'));
  }
  return body.entries as LeaderboardEntry[];
}
