import { describe, expect, it } from 'vitest';
import { getBuildCells } from './getBuildCells';

describe('getBuildCells', () => {
  it('đắp từ hàng dưới lên, hàng sau quét ngược lại', () => {
    expect(getBuildCells(5, 3, 2)).toEqual([
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 0 },
      { x: 1, y: 0 },
    ]);
  });

  it('số ô nằm trong [0, tổng số ô]', () => {
    expect(getBuildCells(-1, 3, 2)).toEqual([]);
    expect(getBuildCells(99, 3, 2)).toHaveLength(6);
  });
});
