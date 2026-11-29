import { describe, expect, it } from 'vitest';
import { FIGMA_REF_HEIGHT, FIGMA_REF_WIDTH, getHudLayout } from './getHudLayout';

describe('getHudLayout', () => {
  it('ở kích thước chuẩn Figma 1855×1146 → trả về đúng kích thước và khoảng cách gốc', () => {
    const layout = getHudLayout(FIGMA_REF_WIDTH, FIGMA_REF_HEIGHT);
    expect(layout.scale).toBe(1);
    expect(layout.margin).toBe(24);
    expect(layout.mapRect).toEqual({ x: 24, y: 24, width: 381, height: 345 });
    expect(layout.waveRect).toEqual({ x: 24, y: 381, width: 381, height: 77 });
    expect(layout.resourcesRect).toEqual({ x: 24, y: 773, width: 214, height: 349 });
    expect(layout.settingsBtnRect).toEqual({ x: 1775, y: 24, width: 56, height: 60 });
    expect(layout.commandsRect).toEqual({ x: 1278, y: 823, width: 553, height: 93 });
    expect(layout.selectedRect).toEqual({ x: 1278, y: 926, width: 553, height: 196 });
  });

  it('ở màn hình 1280×720 → các cụm HUD không chồng lấn nhau và nằm gọn trong viewport', () => {
    const layout = getHudLayout(1280, 720);
    // Wave HUD nằm dưới Map và phía trên Resources HUD
    expect(layout.waveRect.y).toBeGreaterThan(layout.mapRect.y + layout.mapRect.height);
    expect(layout.waveRect.y + layout.waveRect.height).toBeLessThan(layout.resourcesRect.y);
    // Commands bar nằm ngay phía trên Selected panel
    expect(layout.commandsRect.y + layout.commandsRect.height).toBeLessThan(layout.selectedRect.y);
    // Không chồng ngang giữa bottom-left và bottom-right
    expect(layout.resourcesRect.x + layout.resourcesRect.width).toBeLessThan(layout.selectedRect.x);
    // Tất cả nằm trong [0..1280, 0..720]
    expect(layout.selectedRect.x + layout.selectedRect.width).toBeLessThan(1280);
    expect(layout.selectedRect.y + layout.selectedRect.height).toBeLessThan(720);
  });
});
