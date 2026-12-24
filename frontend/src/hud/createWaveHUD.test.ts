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

  it('sinh tồn hiện map và wave trên tổng, wave cuối nhắc diệt hết quái', () => {
    const info = { mode: 'survival' as const, mapName: 'map-1', mapIndex: 0, mapCount: 2, waveEnd: 15, score: 1200 };
    expect(getWaveHUDTexts({ ...info, wave: { number: 0, countdown: 120 } })).toEqual({
      wave: 'map-1 (1/2) · Wave: 1/15',
      timer: 'Bắt đầu sau: 2:00',
      score: 'Điểm: 1.2k',
    });
    expect(getWaveHUDTexts({ ...info, wave: { number: 15, countdown: 0 } }).timer).toBe('Wave cuối: diệt hết quái');
  });

  it('vô tận hiện số wave và đồng hồ tới wave kế, kể cả khi qua waveend', () => {
    const info = { mode: 'endless' as const, mapName: 'map-2', mapIndex: 0, mapCount: 1, waveEnd: 15, score: 0 };
    expect(getWaveHUDTexts({ ...info, wave: { number: 20, countdown: 9 } })).toEqual({
      wave: 'map-2 · Wave: 20',
      timer: 'Wave tiếp: 0:09',
      score: 'Điểm: 0',
    });
  });
});
