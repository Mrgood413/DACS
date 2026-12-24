import { describe, expect, it } from 'vitest';
import { MINIMAP_MARGIN } from '../config';
import { createWaveHUD, getWaveHUDRect, getWaveHUDTexts, WAVE_HUD_GAP, WAVE_HUD_HEIGHT } from './createWaveHUD';

describe('createWaveHUD', () => {
  it('đặt ngay dưới minimap, canh thẳng mép trái và có chiều rộng bằng minimap', () => {
    const minimapWidth = 200;
    const minimapHeight = 200;

    const rect = getWaveHUDRect(minimapWidth, minimapHeight);
    expect(rect).toEqual({
      x: MINIMAP_MARGIN,
      y: MINIMAP_MARGIN + minimapHeight + WAVE_HUD_GAP,
      width: minimapWidth,
      height: WAVE_HUD_HEIGHT,
    });

    const hud = createWaveHUD(minimapWidth, minimapHeight);
    expect(hud.position.x).toBe(MINIMAP_MARGIN);
    expect(hud.position.y).toBe(MINIMAP_MARGIN + minimapHeight + WAVE_HUD_GAP);
  });

  it('thích ứng theo kích thước minimap không vuông', () => {
    const rect = getWaveHUDRect(120, 200);
    expect(rect.x).toBe(MINIMAP_MARGIN);
    expect(rect.y).toBe(MINIMAP_MARGIN + 200 + WAVE_HUD_GAP);
    expect(rect.width).toBe(120);
  });

  it('hiện wave và đồng hồ đếm ngược tới wave kế', () => {
    expect(getWaveHUDTexts(null)).toEqual({ wave: 'Wave: --', timer: 'Time: --:--' });
    expect(getWaveHUDTexts({ number: 0, countdown: 120 })).toEqual({ wave: 'Wave: 1', timer: 'Bắt đầu sau: 2:00' });
    expect(getWaveHUDTexts({ number: 7, countdown: 9 })).toEqual({ wave: 'Wave: 7', timer: 'Wave tiếp: 0:09' });
  });
});
