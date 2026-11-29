import { describe, expect, it } from 'vitest';
import { getBuildMenuLayout } from './getBuildMenuLayout';
import { getBuildMenuSlotAt } from './getBuildMenuSlotAt';

const layout = getBuildMenuLayout(6, 1280, 720);

describe('getBuildMenuSlotAt', () => {
  it('điểm trong ô đầu tiên → 0', () => {
    const first = layout.slots[0];
    expect(getBuildMenuSlotAt(layout, first.x + first.width / 2, first.y + first.height / 2)).toBe(0);
  });

  it('điểm trong ô cuối (ô 6 / index 5) → 5', () => {
    const last = layout.slots[5];
    expect(getBuildMenuSlotAt(layout, last.x + last.width / 2, last.y + last.height / 2)).toBe(5);
  });

  it('điểm ở khe giữa 2 ô (vẫn trong khung) → null', () => {
    const first = layout.slots[0];
    const second = layout.slots[1];
    const gapX = (first.x + first.width + second.x) / 2;
    const midY = first.y + first.height / 2;
    expect(getBuildMenuSlotAt(layout, gapX, midY)).toBeNull();
  });

  it('điểm ngoài menu → null', () => {
    expect(getBuildMenuSlotAt(layout, 100, 100)).toBeNull();
  });
});
