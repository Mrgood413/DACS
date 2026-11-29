import { Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { drawBuildModeBar, getBuildModeBarLayout, getBuildModeButtonAt } from './buildModeBar';
import { getBuildMenuLayout } from './getBuildMenuLayout';

describe('buildModeBar', () => {
  it('đặt ngay phía trên panel thông tin với cùng chiều rộng', () => {
    const menuLayout = getBuildMenuLayout(7, 1280, 720);
    const barLayout = getBuildModeBarLayout(menuLayout.panel);

    expect(barLayout.panel.x).toBe(menuLayout.panel.x);
    expect(barLayout.panel.width).toBe(menuLayout.panel.width);
    expect(barLayout.panel.y + barLayout.panel.height).toBeLessThan(menuLayout.panel.y);
    expect(barLayout.buttons.map((b) => b.mode)).toEqual(['build', 'deconstruct', 'repair']);
    expect(barLayout.buttons.map((b) => `${b.label} [${b.hotkey}]`)).toEqual([
      'Xây dựng [Q]',
      'Phá bỏ [E]',
      'Sửa chữa [R]',
    ]);
  });

  it('getBuildModeButtonAt → trả về đúng chế độ khi bấm trúng nút, ngoài nút trả về null', () => {
    const menuLayout = getBuildMenuLayout(7, 1280, 720);
    const barLayout = getBuildModeBarLayout(menuLayout.panel);

    for (const btn of barLayout.buttons) {
      const cx = btn.rect.x + btn.rect.width / 2;
      const cy = btn.rect.y + btn.rect.height / 2;
      expect(getBuildModeButtonAt(barLayout, cx, cy)).toBe(btn.mode);
    }

    expect(getBuildModeButtonAt(barLayout, 0, 0)).toBeNull();
  });

  it('drawBuildModeBar → vẽ nền + nhãn & phím tắt cho 3 chế độ và không tăng số con khi vẽ lại', () => {
    const menuLayout = getBuildMenuLayout(7, 1280, 720);
    const barLayout = getBuildModeBarLayout(menuLayout.panel);
    const container = new Container();

    drawBuildModeBar(container, barLayout, 'none');
    expect(container.children).toHaveLength(7);

    drawBuildModeBar(container, barLayout, 'deconstruct');
    expect(container.children).toHaveLength(7);
  });
});
