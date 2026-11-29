import { describe, expect, it } from 'vitest';
import { isEntityVisibleInMap } from './isEntityVisibleInMap';

const map = { width: 100, height: 100 };

describe('isEntityVisibleInMap', () => {
  it('nằm hoàn toàn ngoài mép trên (trong vùng đen, y <= -1) → ẩn', () => {
    expect(isEntityVisibleInMap({ x: 50, y: -5, width: 1, height: 1 }, map)).toBe(false);
    expect(isEntityVisibleInMap({ x: 50, y: -1, width: 1, height: 1 }, map)).toBe(false);
  });

  it('vừa bước chạm mép trên (-1 < y < 0) → hiện để lộ dần ra từ border', () => {
    expect(isEntityVisibleInMap({ x: 50, y: -0.9, width: 1, height: 1 }, map)).toBe(true);
    expect(isEntityVisibleInMap({ x: 50, y: -0.1, width: 1, height: 1 }, map)).toBe(true);
  });

  it('nằm hoàn toàn ngoài mép trái/phải/dưới → ẩn; vừa chạm mép → hiện', () => {
    expect(isEntityVisibleInMap({ x: -1, y: 50, width: 1, height: 1 }, map)).toBe(false);
    expect(isEntityVisibleInMap({ x: -0.5, y: 50, width: 1, height: 1 }, map)).toBe(true);
    expect(isEntityVisibleInMap({ x: 100, y: 50, width: 1, height: 1 }, map)).toBe(false);
    expect(isEntityVisibleInMap({ x: 99.5, y: 50, width: 1, height: 1 }, map)).toBe(true);
    expect(isEntityVisibleInMap({ x: 50, y: 100, width: 1, height: 1 }, map)).toBe(false);
  });

  it('nằm trong bản đồ → hiện', () => {
    expect(isEntityVisibleInMap({ x: 48, y: 75, width: 3, height: 3 }, map)).toBe(true);
  });
});
