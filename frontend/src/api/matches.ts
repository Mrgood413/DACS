import { authHeaders } from './auth';
import { getErrorMessage, readJsonObject } from './http';

export type MatchOutcome = 'victory' | 'defeat';

export type MatchResult = {
  playerName: string;
  outcome: MatchOutcome;
  durationSeconds: number;
  resources: {
    copper: number;
    iron: number;
  };
  waveReached: number;
  enemiesDefeated: number;
  mapName?: string;
};

export type LeaderboardEntry = MatchResult & {
  id: string;
  score: number;
  finishedAt: string;
};

/**
 * Gửi kết quả trận đấu tới backend; từ chối nếu API báo lỗi.
 * @param result Kết quả trận vừa kết thúc.
 * @returns ID của bản ghi đã lưu.
 */
export async function saveMatchResult(result: MatchResult): Promise<string> {
  const response = await fetch('/api/matches', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(result),
  });
  const body = await readJsonObject(response);
  if (!response.ok || typeof body.id !== 'string') {
    throw new Error(getErrorMessage(body, 'Không thể lưu kết quả trận đấu.'));
  }
  return body.id;
}

/**
 * Lấy các trận có tổng tài nguyên cao nhất từ backend.
 * @returns Bảng xếp hạng đã được sắp thứ tự.
 */
export async function getLeaderboard(): Promise<LeaderboardEntry[]> {
  const response = await fetch('/api/leaderboard?limit=10');
  const body = await readJsonObject(response);
  if (!response.ok || !Array.isArray(body.entries)) {
    throw new Error(getErrorMessage(body, 'Không thể tải bảng điểm.'));
  }
  return body.entries as LeaderboardEntry[];
}
