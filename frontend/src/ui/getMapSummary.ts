import { ENEMY_UNITS, ITEM_COAL, ITEM_COPPER, ITEM_CRYSTAL, ITEM_IRON, ITEM_NAMES, ORE_ITEMS } from '../config';
import type { EnemyKind, ItemKey } from '../config';
import { ITEM_LABELS } from '../hud/itemLabels';
import type { ScriptMap } from '../spawn/types';
import type { EnvironmentMap } from '../types';

export type OreSummary = { id: ItemKey; name: string; tiles: number };
export type EnemySummary = { id: EnemyKind; name: string };
export type MapSummaryInfo = { ores: OreSummary[]; enemies: EnemySummary[] };

export function getMapSummary(map: EnvironmentMap, script: ScriptMap): MapSummaryInfo {
  const tiles = new Map<number, number>();
  for (const terrain of map.terrain) {
    const item = ORE_ITEMS[terrain];
    if (item !== undefined) {
      tiles.set(item, (tiles.get(item) ?? 0) + 1);
    }
  }
  return {
    ores: [ITEM_COPPER, ITEM_IRON, ITEM_COAL, ITEM_CRYSTAL]
      .map((item) => ({ id: ITEM_NAMES[item], name: ITEM_LABELS[item], tiles: tiles.get(item) ?? 0 }))
      .filter((ore) => ore.tiles > 0),
    enemies: (Object.keys(ENEMY_UNITS) as EnemyKind[])
      .filter((id) => script.groups.some((group) => group.unit === id))
      .map((id) => ({ id, name: ENEMY_UNITS[id].stat.name })),
  };
}
