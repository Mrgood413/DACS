import { describe, expect, it } from 'vitest';
import {
  CONVEYOR_FRAME_COUNT,
  CONVEYOR_ART_NAMES,
  CONVEYOR_SHAPES,
  getConveyorArt,
  getAllArtKeys,
  getArtUrl,
  getConveyorArtKey,
  getJunctionArtKey,
} from './buildingArt';

/** Mọi file nằm trong public/assets (đường dẫn dạng /public/assets/...). */
const assetFiles = new Set(Object.keys(import.meta.glob('/public/assets/**/*', { query: '?url', eager: true })));

describe('buildingArt', () => {
  it('khoá ảnh theo kiểu "frames/<số khung có 2 chữ số>/<phần>"', () => {
    expect(getConveyorArtKey('curve_left', 3)).toBe('buildings/conveyor/frames/03/curve');
    expect(getJunctionArtKey(15)).toBe('buildings/junction/frames/15/body');
    expect(getConveyorArtKey('curve_right', 2)).toBe('buildings/conveyor/frames/02/curve');
    expect(getArtUrl('buildings/router/body')).toBe('./assets/buildings/router/body.png');
  });

  it('băng chuyền: 7 kiểu nối nhưng chỉ 5 ảnh, kiểu phải = ảnh trái lật dọc', () => {
    expect(CONVEYOR_FRAME_COUNT).toBe(4);
    expect(CONVEYOR_SHAPES).toHaveLength(7);
    expect(CONVEYOR_ART_NAMES).toHaveLength(5);
    expect(getConveyorArt('curve_right')).toEqual({ name: 'curve', mirrored: true });
    expect(getConveyorArt('tee_right')).toEqual({ name: 'tee', mirrored: true });
    expect(getConveyorArt('curve_left').mirrored).toBe(false);
    const keys = getAllArtKeys();
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(17 + CONVEYOR_FRAME_COUNT * (CONVEYOR_ART_NAMES.length + 1));
  });

  it('mọi ảnh được khai báo đều là file PNG có thật; tên asset là tiếng Anh không dấu/khoảng trắng', () => {
    for (const key of getAllArtKeys()) {
      expect(key).toMatch(/^[a-z0-9_/]+$/);
      expect(assetFiles.has(`/public/assets/${key}.png`), `Thiếu file: public/assets/${key}.png`).toBe(true);
    }
  });

  it('không còn file SVG nào trong public/assets (game chỉ hiển thị PNG)', () => {
    expect([...assetFiles].filter((file) => file.endsWith('.svg'))).toEqual([]);
  });
});
