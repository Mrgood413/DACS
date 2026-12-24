import { TERRAIN_COPPER_ORE, TERRAIN_IRON_ORE } from '../config';
import type { ScriptMap } from '../spawn/types';
import type { EnvironmentMap } from '../types';

export type OreSummary = { id: 'copper' | 'iron'; name: string; tiles: number };
export type EnemySummary = { id: 'spider' | 'small_spider'; name: string };
export type MapSummaryInfo = { ores: OreSummary[]; enemies: EnemySummary[] };

export function getMapSummary(map: EnvironmentMap, script: ScriptMap): MapSummaryInfo {
  const ores: OreSummary[] = [
    { id: 'copper', name: 'Đồng', tiles: 0 },
    { id: 'iron', name: 'Sắt', tiles: 0 },
  ];
  for (const terrain of map.terrain) {
    if (terrain === TERRAIN_COPPER_ORE) {
      ores[0].tiles++;
    } else if (terrain === TERRAIN_IRON_ORE) {
      ores[1].tiles++;
    }
  }

  const enemies: EnemySummary[] = [
    { id: 'spider', name: 'Nhện' },
    { id: 'small_spider', name: 'Nhện nhỏ' },
  ];

  return {
    ores: ores.filter((ore) => ore.tiles > 0),
    enemies: enemies.filter((enemy) => script.groups.some((group) => group.unit === enemy.id)),
  };
}
