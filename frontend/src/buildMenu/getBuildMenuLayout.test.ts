import { describe, expect, it } from 'vitest';
import { FIGMA_REF_HEIGHT, FIGMA_REF_WIDTH } from '../hud/getHudLayout';
import { getBuildMenuLayout } from './getBuildMenuLayout';

describe('getBuildMenuLayout', () => {
  it('ở màn chuẩn Figma 1855×1146 → panel đúng 553×196 cách mép 24px, chia lưới vừa trong panel', () => {
    const layout = getBuildMenuLayout(9, FIGMA_REF_WIDTH, FIGMA_REF_HEIGHT);
    expect(layout.panel).toEqual({ x: 1278, y: 926, width: 553, height: 196 });
    expect(layout.slots).toHaveLength(9);
    for (const slot of layout.slots) {
      expect(slot.x).toBeGreaterThanOrEqual(layout.panel.x);
      expect(slot.y).toBeGreaterThanOrEqual(layout.panel.y);
      expect(slot.x + slot.width).toBeLessThanOrEqual(layout.panel.x + layout.panel.width);
      expect(slot.y + slot.height).toBeLessThanOrEqual(layout.panel.y + layout.panel.height);
    }
  });

  it('0 ô → không có ô nào, giữ nguyên kích thước khung thông tin bottom-right', () => {
    const layout = getBuildMenuLayout(0, 1280, 720);
    expect(layout.slots).toEqual([]);
    expect(layout.panel.width).toBeGreaterThan(0);
    expect(layout.panel.height).toBeGreaterThan(0);
  });

  it('đổi kích thước màn hình → các ô vẫn nằm gọn trong panel góc dưới-phải', () => {
    const layout = getBuildMenuLayout(6, 1280, 720);
    expect(layout.panel.x + layout.panel.width).toBeLessThan(1280);
    expect(layout.panel.y + layout.panel.height).toBeLessThan(720);
    expect(layout.slots).toHaveLength(6);
  });
});
