import { describe, expect, it } from 'vitest';
import {
  TERRAIN_COPPER_ORE,
  TERRAIN_GRASS,
  TERRAIN_IRON_ORE,
  TERRAIN_SAND,
  TERRAIN_WATER,
  UNKNOWN_TILE_COLOR,
} from '../config';
import { getTerrainColor } from './getTerrainColor';

describe('getTerrainColor', () => {
  it('cỏ → #76B947', () => {
    expect(getTerrainColor(TERRAIN_GRASS)).toBe(0x76b947);
  });

  it('quặng sắt → #748EA4', () => {
    expect(getTerrainColor(TERRAIN_IRON_ORE)).toBe(0x748ea4);
  });

  it('quặng đồng → #D97A38', () => {
    expect(getTerrainColor(TERRAIN_COPPER_ORE)).toBe(0xd97a38);
  });

  it('cát → #E3CF8E', () => {
    expect(getTerrainColor(TERRAIN_SAND)).toBe(0xe3cf8e);
  });

  it('nước → #4E9ED6', () => {
    expect(getTerrainColor(TERRAIN_WATER)).toBe(0x4e9ed6);
  });

  it('mỗi loại địa hình có màu riêng', () => {
    const colors = [
      getTerrainColor(TERRAIN_GRASS),
      getTerrainColor(TERRAIN_IRON_ORE),
      getTerrainColor(TERRAIN_COPPER_ORE),
      getTerrainColor(TERRAIN_SAND),
      getTerrainColor(TERRAIN_WATER),
    ];
    expect(new Set(colors).size).toBe(colors.length);
  });

  it('ID không hợp lệ → UNKNOWN_TILE_COLOR (hồng tím)', () => {
    expect(getTerrainColor(0)).toBe(UNKNOWN_TILE_COLOR);
    expect(getTerrainColor(6)).toBe(UNKNOWN_TILE_COLOR);
    expect(getTerrainColor(99)).toBe(UNKNOWN_TILE_COLOR);
    expect(getTerrainColor(-1)).toBe(UNKNOWN_TILE_COLOR);
  });
});
