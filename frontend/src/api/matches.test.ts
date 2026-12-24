import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLeaderboard } from './matches';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('API bảng điểm', () => {
  it('báo lỗi rõ ràng khi backend trả phản hồi không phải JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Bad Gateway', { status: 502 })));
    await expect(getLeaderboard('endless')).rejects.toThrow('Backend phản hồi không hợp lệ (HTTP 502).');
  });
});
