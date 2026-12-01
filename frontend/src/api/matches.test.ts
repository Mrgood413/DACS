import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLeaderboard, saveMatchResult } from './matches';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('API bảng điểm', () => {
  it('báo lỗi rõ ràng khi backend trả phản hồi không phải JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Bad Gateway', { status: 502 })));
    await expect(getLeaderboard()).rejects.toThrow('Backend phản hồi không hợp lệ (HTTP 502).');
  });

  it('gửi kết quả và trả về id bản ghi', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ id: 'match-1' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    const id = await saveMatchResult({
      playerName: 'Pilot',
      outcome: 'victory',
      durationSeconds: 900,
      resources: { copper: 4, iron: 2 },
      waveReached: 3,
      enemiesDefeated: 4,
    });
    expect(id).toBe('match-1');
  });
});
