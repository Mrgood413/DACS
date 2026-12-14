import { describe, expect, it } from 'vitest';
import { getWirePath } from './drawPowerLines';

describe('getWirePath', () => {
  it('đi ngang rồi dọc, không đi chéo; thẳng hàng thì một đoạn', () => {
    expect(getWirePath({ x: 16, y: 16 }, { x: 80, y: 48 })).toEqual([
      { x: 16, y: 16 },
      { x: 80, y: 16 },
      { x: 80, y: 48 },
    ]);
    expect(getWirePath({ x: 16, y: 16 }, { x: 16, y: 80 })).toHaveLength(2);
  });
});
