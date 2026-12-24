import { describe, expect, it } from 'vitest';
import { TERRAIN_COPPER_ORE, TERRAIN_GRASS } from '../config';
import type { ScriptMap } from '../spawn/types';
import { getMapSummary } from './getMapSummary';

describe('getMapSummary', () => {
  it('chỉ liệt kê quặng và kẻ địch có trên map', () => {
    const map = {
      width: 2,
      height: 2,
      terrain: new Uint8Array([TERRAIN_COPPER_ORE, TERRAIN_GRASS, TERRAIN_COPPER_ORE, TERRAIN_GRASS]),
      wall: new Uint8Array(4),
    };
    const script = { groups: [{ unit: 'small_spider' }] } as unknown as ScriptMap;

    expect(getMapSummary(map, script)).toEqual({
      ores: [{ id: 'copper', name: 'Đồng', tiles: 2 }],
      enemies: [{ id: 'small_spider', name: 'Nhện nhỏ' }],
    });
  });
});
