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
};

export type LeaderboardEntry = MatchResult & {
  id: string;
  score: number;
  finishedAt: string;
};

async function readJsonObject(response: Response): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Backend phản hồi không hợp lệ (HTTP ${response.status}).`);
    }
    throw error;
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error(`Backend phản hồi không hợp lệ (HTTP ${response.status}).`);
  }
  return body as Record<string, unknown>;
}

function getErrorMessage(body: Record<string, unknown>, fallback: string): string {
  return typeof body.error === 'string' ? body.error : fallback;
}

/**
 * Gửi kết quả trận đấu tới backend; từ chối nếu API báo lỗi.
 * @param result Kết quả trận vừa kết thúc.
 * @returns ID của bản ghi đã lưu.
 */
export async function saveMatchResult(result: MatchResult): Promise<string> {
  const response = await fetch('/api/matches', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
