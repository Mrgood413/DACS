import { describe, expect, it } from 'vitest';
import { getDashSegments } from './getDashSegments';

describe('getDashSegments', () => {
  it('tổng độ dài vạch bằng nửa chu vi', () => {
    const total = getDashSegments(34, 30, 3).reduce((sum, [x0, y0, x1, y1]) => sum + Math.hypot(x1 - x0, y1 - y0), 0);
    expect(total).toBeCloseTo(64);
  });

  it('vạch đi qua góc được tách thành hai đoạn bám theo hai cạnh', () => {
    const segments = getDashSegments(10, 10, 0);
    expect(segments).toContainEqual([8, 0, 10, 0]);
    expect(segments).toContainEqual([10, 0, 10, 2]);
  });
});
