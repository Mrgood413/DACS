import { describe, expect, it } from 'vitest';
import { TERRAIN_COPPER_ORE, TERRAIN_GRASS } from '../config';
import type { Wave } from '../spawn/types';
import { getMapSummary } from './getMapSummary';

describe('getMapSummary', () => {
  it('chỉ liệt kê quặng và kẻ địch có trên map', () => {
    const map = {
      width: 2,
      height: 2,
      terrain: new Uint8Array([TERRAIN_COPPER_ORE, TERRAIN_GRASS, TERRAIN_COPPER_ORE, TERRAIN_GRASS]),
      wall: new Uint8Array(4),
    };
    const wave = {
      spawnGroups: [
        { entries: [{ enemyType: 'spider', count: 2 }, { enemyType: 'small_spider', count: 3 }] },
        { entries: [{ enemyType: 'spider', count: 1 }] },
      ],
    } as unknown as Wave;

    expect(getMapSummary(map, [wave])).toEqual({
      ores: [{ id: 'copper', name: 'Đồng', tiles: 2 }],
      enemies: [
        { id: 'spider', name: 'Nhện', count: 3 },
        { id: 'small_spider', name: 'Nhện nhỏ', count: 3 },
      ],
    });
  });
});
