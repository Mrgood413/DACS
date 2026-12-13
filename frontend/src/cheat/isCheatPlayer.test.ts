import { describe, expect, it } from 'vitest';
import { isCheatPlayer } from './isCheatPlayer';

describe('isCheatPlayer', () => {
  it('chỉ bật khi tên đúng là "cheat" (bỏ qua hoa thường và khoảng trắng hai đầu)', () => {
    expect(isCheatPlayer('cheat')).toBe(true);
    expect(isCheatPlayer(' Cheat ')).toBe(true);
    expect(isCheatPlayer('cheater')).toBe(false);
    expect(isCheatPlayer('')).toBe(false);
  });
});
