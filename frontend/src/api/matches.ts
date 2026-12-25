import type { GameMode } from '../sim/gameState';
import type { MatchSummary } from '../match/matchProgress';
import { authHeaders } from './auth';
import { getErrorMessage, readJsonObject } from './http';

export type MatchOutcome = 'victory' | 'defeat';

export type LeaderboardEntry = MatchSummary & {
  id: string;
  rank: number;
  playerName: string;
  outcome: MatchOutcome;
  finishedAt: string;
};

/** `own`: dòng của người đang đăng nhập, kể cả khi chưa vào top. */
export type Leaderboard = { entries: LeaderboardEntry[]; own: LeaderboardEntry | null };

export async function getLeaderboard(mode: GameMode): Promise<Leaderboard> {
  const response = await fetch(`/api/leaderboard?mode=${mode}`, { headers: authHeaders() });
  const body = await readJsonObject(response);
  if (!response.ok || !Array.isArray(body.entries)) {
    throw new Error(getErrorMessage(body, 'Không thể tải bảng điểm.'));
  }
  return { entries: body.entries as LeaderboardEntry[], own: (body.own ?? null) as LeaderboardEntry | null };
}
