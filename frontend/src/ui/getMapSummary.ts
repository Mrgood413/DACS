import { TERRAIN_COPPER_ORE, TERRAIN_IRON_ORE } from '../config';
import type { Wave } from '../spawn/types';
import type { EnvironmentMap } from '../types';

export type OreSummary = { id: 'copper' | 'iron'; name: string; tiles: number };
export type EnemySummary = { id: 'spider' | 'small_spider'; name: string; count: number };
export type MapSummaryInfo = { ores: OreSummary[]; enemies: EnemySummary[] };

/**
 * Tổng hợp thông tin hiển thị khi chọn map: loại quặng có trên map và loại kẻ địch trong lịch wave.
 * @param map Địa hình của map.
 * @param waves Lịch wave; số địch được cộng cho một vòng lịch.
 * @returns Chỉ gồm những loại thực sự xuất hiện.
 */
export function getMapSummary(map: EnvironmentMap, waves: Wave[]): MapSummaryInfo {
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
    { id: 'spider', name: 'Nhện', count: 0 },
    { id: 'small_spider', name: 'Nhện nhỏ', count: 0 },
  ];
  for (const group of waves.flatMap((wave) => wave.spawnGroups)) {
    const entries = group.entries ?? [{ enemyType: group.enemyType, count: group.totalCount }];
    for (const entry of entries) {
      // Mọi loại khác small_spider đều được sinh ra là nhện thường (xem spawnManager).
      enemies[entry.enemyType === 'small_spider' ? 1 : 0].count += entry.count;
    }
  }

  return {
    ores: ores.filter((ore) => ore.tiles > 0),
    enemies: enemies.filter((enemy) => enemy.count > 0),
  };
}
