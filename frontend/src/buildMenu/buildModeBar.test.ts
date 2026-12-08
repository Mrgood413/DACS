import { Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { drawBuildModeBar, getBuildModeBarLayout } from './buildModeBar';
import { getBuildMenuLayout } from './getBuildMenuLayout';

describe('buildModeBar', () => {
  it('đặt ngay phía trên panel thông tin với cùng chiều rộng', () => {
    const menuLayout = getBuildMenuLayout(7, 1280, 720);
    const barLayout = getBuildModeBarLayout(menuLayout.panel);

    expect(barLayout.panel.x).toBe(menuLayout.panel.x);
    expect(barLayout.panel.width).toBe(menuLayout.panel.width);
    expect(barLayout.panel.y + barLayout.panel.height).toBeLessThan(menuLayout.panel.y);
    expect(barLayout.buttons.map((b) => b.mode)).toEqual(['build', 'deconstruct', 'interact']);
    expect(barLayout.buttons.map((b) => `${b.label} [${b.hotkey}]`)).toEqual([
      'Xây dựng [Q]',
      'Phá bỏ [E]',
      'Tương tác [R]',
    ]);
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
