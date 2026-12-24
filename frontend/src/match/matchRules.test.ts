import { describe, expect, it } from 'vitest';
import { getEndlessScore, getResourceScore, getSurvivalMapScore, parseModes, parseScoring } from './matchRules';

const scoring = parseScoring({ items: { copper: 1, iron: 2, glass: 8, steel: 10 }, wave: 100 });
const rule = { base: 1000, par: 3000, lose: 2, floor: 50 };

describe('luật điểm', () => {
  it('điểm tài nguyên theo bảng, loại không có trong bảng = 0', () => {
    expect(getResourceScore({ copper: 2000, iron: 800, steel: 100, glass: 50, sand: 999 }, scoring)).toBe(5000);
  });

  it('sinh tồn trừ điểm khi vượt par, không thấp hơn floor', () => {
    expect([2000, 3000, 3600, 9000].map((seconds) => getSurvivalMapScore(rule, 5000, seconds))).toEqual([
      6000, 6000, 4800, 3000,
    ]);
  });

  it('vô tận cộng điểm wave và tài nguyên', () => {
    expect(getEndlessScore(scoring, 25, 5000)).toBe(7500);
  });
});

describe('đọc modes', () => {
  it('từ chối map không tồn tại', () => {
    expect(parseModes({ survival: ['map-1'], endless: ['map-1'] }, ['map-1']).survival).toEqual(['map-1']);
    expect(() => parseModes({ survival: ['map-9'], endless: ['map-1'] }, ['map-1'])).toThrow('không có map "map-9"');
  });
});
