import defaultStat from './data/defaultstat.json' with { type: 'json' };
import type { Point } from './types';

export type ItemKey = 'copper' | 'iron' | 'coal' | 'crystal' | 'steel' | 'glass';

type ItemRule = {
  onlytake?: Partial<Record<ItemKey, number>>;
  delayout?: number | 'depend';
};

export type BuildingStat = {
  name: string;
  size: string;
  health: number;
  cost: Partial<Record<ItemKey, number>> | null;
  storage?: number;
  powerusage: number;
  buildtime: number | null;
  tag?: {
    item?: ItemRule;
    power?: { range?: number; ontime?: number };
    ShootBullet?: {
      range: number;
      damage: number;
      delayshot: number;
      bulletspeed: number;
      ammo: Partial<Record<ItemKey, number>>;
      rotatespeed: number;
    };
    ShootElectric?: { range: number; damage: number; delayshot: number; target: number; chainrange: number };
    ShootLaser?: { range: number; damage: number; delayshot: number; rotatespeed: number };
  };
};

export type EnemyStat = {
  name: string;
  size: number;
  health: number;
  speed: number;
  damage: number;
  delayattack: number;
  attackrange: number;
  bulletspeed?: number;
};

const BUILDING_STATS = defaultStat.building as unknown as Record<string, BuildingStat>;
const DRONE_STAT = defaultStat.entity.drone;

export const MAP_WIDTH = 100;
export const MAP_HEIGHT = 100;
export const TILE_SIZE = 32;
export const CHEAT_PLAYER_NAME = 'cheat';
export const CHEAT_RESOURCE_AMOUNT = 999999;
export const VISIBILITY_SHADE_ALPHA = 0.78;

export const CORRIDOR_WIDTH = 24;
export const ORE_LANE_WIDTH = 3;
export const ORE_LANE_LENGTH = 14;
export const ORE_LANE_WALL_GAP = 2;
export const ORE_LANE_BOTTOM_MARGIN = 4;
export const CORE_GAP_ABOVE_LANES = 4;
export const DRONE_GAP_ABOVE_CORE = 2;

export const TILE_GRASS = 1;
export const TILE_COLORS: Record<number, number> = {
  [TILE_GRASS]: 0x76b947,
};
export const UNKNOWN_TILE_COLOR = 0xff00ff;

export const GRID_LINE_COLOR = 0x000000;
export const GRID_LINE_ALPHA = 0.16;
export const GRID_LINE_WIDTH = 1;

export const BORDER_COLOR = 0xffd37f;
export const BORDER_WIDTH = 4;

export const BACKGROUND_COLOR = 0x161616;

export const CAMERA_SPEED = 600;
export const CAMERA_ZOOM_DEFAULT = 1;
export const CAMERA_ZOOM_MIN = 0.4;
export const CAMERA_ZOOM_MAX = 2.5;
export const CAMERA_ZOOM_STEP = 1.15;

export const EDGE_SCROLL_MARGIN = 24;

export const MINIMAP_SIZE = 200;
export const MINIMAP_MARGIN = 10;
export const MINIMAP_BACKGROUND_COLOR = 0x000000;
export const MINIMAP_CAMERA_COLOR = 0xffffff;
export const MINIMAP_OWN_COLOR = 0x2cff2c;
export const MINIMAP_ENEMY_COLOR = 0xff2b2b;

export const SELECTION_COLOR = 0x6ecdff;
export const SELECTION_FILL_ALPHA = 0.15;

export const SELECTION_DRAG_THRESHOLD = 5;

export const UNIT_SELECTED_COLOR = 0x7cff6b;
export const DRONE_SPEED = DRONE_STAT.speed;

export const SOURCE_PIXELS_PER_TILE = 8;

export const BUILD_MENU_COLUMNS = 4;
export const BUILD_MENU_SLOT_SIZE = 48;
export const BUILD_MENU_GAP = 4;
export const BUILD_MENU_PADDING = 6;
export const BUILD_MENU_MARGIN = 10;
export const BUILD_MENU_BACKGROUND_COLOR = 0x1b1c21;
export const BUILD_MENU_BACKGROUND_ALPHA = 0.9;
export const BUILD_MENU_SLOT_COLOR = 0x2c2f37;
export const BUILD_MENU_SELECTED_COLOR = 0xffd37f;

export const DEFAULT_MAX_HP = 100;
export const BUILD_TIME_SECONDS = 1;

export const DRONE_BUILD_SPEED = DRONE_STAT.buildspeed;
export const REPAIR_HP_PER_SECOND = DRONE_STAT.repairspeed;
export const DRONE_MINE_PER_SECOND = 1 / DRONE_STAT.delaymine;
export const DRONE_CARGO_CAPACITY = DRONE_STAT.storage;
export const CORE_DEPOSIT_RANGE = DRONE_STAT.depositrange;
export const DRONE_ACCELERATION = 18;
export const DRONE_TURN_SPEED = 10;
export const DRONE_HOVER_PIXELS = 2.5;
export const DRONE_HOVER_PERIOD_SECONDS = 1.6;
export const ENEMY_CORNER_RADIUS = 0.45;
export const ENEMY_TURN_SPEED = 9;
/** Không xây được trong bán kính này (ô) quanh mỗi quái. */
export const NO_BUILD_RANGE = 4;

export const BUILD_PLAN_ALPHA = 0.35;
export const BUILD_PREVIEW_ALPHA = 0.55;
export const UNBUILDABLE_TILE_COLOR = 0xff3b3b;
export const UNBUILDABLE_TILE_ALPHA = 0.5;
export const BUILD_RANGE = DRONE_STAT.buildrange;
export const BUILD_GHOST_ALPHA = 0.25;
export const BUILD_CELL_SIZE = 4;
export const BUILD_HOT_CELLS = 9;

export const NANO_PARTICLE_SPEED = 220;
export const NANO_PARTICLE_RATE = 28;

export const HEALTH_BAR_HEIGHT = 4;
export const HEALTH_BAR_OFFSET = 2;
export const HEALTH_BAR_BACKGROUND_COLOR = 0x2b2b2b;
export const HEALTH_BAR_COLOR = 0x6ee06e;
export const HEALTH_BAR_HOVER_RADIUS = 3;

export const ITEM_COPPER = 1;
export const ITEM_IRON = 2;
export const ITEM_COAL = 3;
export const ITEM_CRYSTAL = 4;
export const ITEM_STEEL = 5;
export const ITEM_GLASS = 6;
export const ITEM_TYPES = [ITEM_COPPER, ITEM_IRON, ITEM_COAL, ITEM_CRYSTAL, ITEM_STEEL, ITEM_GLASS];
export const ITEM_NAMES: Record<number, ItemKey> = {
  [ITEM_COPPER]: 'copper',
  [ITEM_IRON]: 'iron',
  [ITEM_COAL]: 'coal',
  [ITEM_CRYSTAL]: 'crystal',
  [ITEM_STEEL]: 'steel',
  [ITEM_GLASS]: 'glass',
};
export const ITEM_SIZE = 8;
export const ITEM_ICON_URLS: Record<number, string> = Object.fromEntries(
  ITEM_TYPES.map((item) => [item, `./assets/objects/${ITEM_NAMES[item]}/item.png`]),
);

export function toItemAmounts(amounts: Partial<Record<ItemKey, number>> | null | undefined): Map<number, number> {
  return new Map(ITEM_TYPES.flatMap((item): [number, number][] => {
    const amount = amounts?.[ITEM_NAMES[item]];
    return amount === undefined ? [] : [[item, amount]];
  }));
}
export const ITEM_ICON_CONTENT_RATIO = 12 / 16;

export const TURRET_BULLET_HIT_RADIUS = 0.55;
export const BULLET_COLOR = 0xffd37f;
export const ENEMY_BULLET = 2;
export const AMMO_BAR_BACKGROUND_COLOR = 0x111111;
export const AMMO_BAR_COLOR = 0xd4a017;
export const ENEMY_HEALTH_BAR_COLOR = 0xe5484d;

export const ENEMY_SPAWN_INTERVAL = 5;
export const ENEMY_MAX_SPAWNS = 8;

export const ENEMY_SPAWN_NODES: Point[] = [
  { x: -5, y: 50 },
  { x: 105, y: 50 },
  { x: 50, y: -5 },
  { x: 50, y: 105 },
];

export const TERRAIN_GRASS = 1;
export const TERRAIN_IRON_ORE = 2;
export const TERRAIN_COPPER_ORE = 3;
export const TERRAIN_SAND = 4;
export const TERRAIN_WATER = 5;
export const TERRAIN_COAL_ORE = 6;
export const TERRAIN_CRYSTAL_ORE = 7;

export const ORE_ITEMS: Record<number, number> = {
  [TERRAIN_COPPER_ORE]: ITEM_COPPER,
  [TERRAIN_IRON_ORE]: ITEM_IRON,
  [TERRAIN_COAL_ORE]: ITEM_COAL,
  [TERRAIN_CRYSTAL_ORE]: ITEM_CRYSTAL,
};

export const ENV_WALL_NONE = 0;
export const ENV_WALL_STONE = 1;

export const BUILDING_CORE = 1;
export const BUILDING_TURRET = 2;
export const BUILDING_ELECTRIC_TURRET = 3;
export const BUILDING_DRILL = 4;
export const DRILL_ROTOR_SPEED = 2.5;
export const CORE_DOOR_SLIDE = 24;
export const CORE_LANDING_SECONDS = 1.6;
export const TURRET_RECOIL_DISTANCE = 3.5;
export const TURRET_RECOIL_SECONDS = 0.35;
export const BUILDING_IRON_WALL = 5;
export const BUILDING_COPPER_WALL = 6;
export const BUILDING_CONVEYOR = 7;
export const UNIT_DRONE = 8;
export const UNIT_BUG = 9;
export const BUILDING_ROUTER = 10;
export const BUILDING_JUNCTION = 11;
export const BUILDING_WINDMILL = 12;
export const BUILDING_POWER_NODE = 13;
export const UNIT_SMALL_SPIDER = 14;
export const BUILDING_STEEL_FURNACE = 15;
export const BUILDING_GLASS_FURNACE = 16;
export const BUILDING_POWER_PLANT = 17;
export const BUILDING_WALL_DRILL = 18;
export const BUILDING_DUCT = 19;
export const BUILDING_TURRET_2 = 20;
export const BUILDING_LASER_TURRET = 21;
export const BUILDING_STEEL_WALL = 22;
export const UNIT_ANT = 23;
export const UNIT_SNAIL = 24;
export const BUILDING_SORTER = 25;

export const STAT_BY_BUILDING: Record<number, BuildingStat> = {
  [BUILDING_CORE]: BUILDING_STATS.Main_base,
  [BUILDING_TURRET]: BUILDING_STATS.Gun_turret,
  [BUILDING_ELECTRIC_TURRET]: BUILDING_STATS.Electric_turret,
  [BUILDING_DRILL]: BUILDING_STATS.Drill,
  [BUILDING_IRON_WALL]: BUILDING_STATS.Iron_wall,
  [BUILDING_COPPER_WALL]: BUILDING_STATS.Copper_wall,
  [BUILDING_CONVEYOR]: BUILDING_STATS.Conveyor,
  [BUILDING_ROUTER]: BUILDING_STATS.Router,
  [BUILDING_JUNCTION]: BUILDING_STATS.Junction,
  [BUILDING_SORTER]: BUILDING_STATS.Sorter,
  [BUILDING_WINDMILL]: BUILDING_STATS.Windmill,
  [BUILDING_POWER_NODE]: BUILDING_STATS.Power_node,
  [BUILDING_STEEL_FURNACE]: BUILDING_STATS.Steel_furnace,
  [BUILDING_GLASS_FURNACE]: BUILDING_STATS.Glass_furnace,
  [BUILDING_POWER_PLANT]: BUILDING_STATS.Power_plant,
  [BUILDING_WALL_DRILL]: BUILDING_STATS.Wall_drill,
  [BUILDING_DUCT]: BUILDING_STATS.Duct,
  [BUILDING_TURRET_2]: BUILDING_STATS.Gun_turret_2,
  [BUILDING_LASER_TURRET]: BUILDING_STATS.Laser_turret,
  [BUILDING_STEEL_WALL]: BUILDING_STATS.Steel_wall,
};

export function getStorage(type: number): number {
  return STAT_BY_BUILDING[type]?.storage ?? 0;
}

export function getItemDelay(type: number): number {
  const delay = STAT_BY_BUILDING[type]?.tag?.item?.delayout;
  return typeof delay === 'number' ? delay : DEFAULT_ITEM_DELAY;
}

export const DEFAULT_ITEM_DELAY = 0.2;
export const CONVEYOR_ITEM_SPACING = 0.25;

export function isBelt(type: number): boolean {
  return type === BUILDING_CONVEYOR || type === BUILDING_DUCT;
}

/** Tốc độ chạy của item khi đi vào hoặc đi trong khối này: mỗi `delayout` giây ra một item. */
export function getItemSpeed(type: number): number {
  return CONVEYOR_ITEM_SPACING / (isBelt(type) ? getItemDelay(type) : DEFAULT_ITEM_DELAY);
}

export const CONVEYOR_SPEED_TILES_PER_SECOND = getItemSpeed(BUILDING_CONVEYOR);
export const CONVEYOR_BELT_CYCLE_SECONDS = CONVEYOR_ITEM_SPACING / CONVEYOR_SPEED_TILES_PER_SECOND;

export type FurnaceRecipe = { inputs: Map<number, number>; output: number; seconds: number };

export const FURNACE_RECIPES: Record<number, FurnaceRecipe> = {
  [BUILDING_STEEL_FURNACE]: {
    inputs: toItemAmounts(BUILDING_STATS.Steel_furnace.tag?.item?.onlytake),
    output: ITEM_STEEL,
    seconds: getItemDelay(BUILDING_STEEL_FURNACE),
  },
  [BUILDING_GLASS_FURNACE]: {
    inputs: toItemAmounts(BUILDING_STATS.Glass_furnace.tag?.item?.onlytake),
    output: ITEM_GLASS,
    seconds: getItemDelay(BUILDING_GLASS_FURNACE),
  },
};

export const POWER_PLANT_FUEL = toItemAmounts(BUILDING_STATS.Power_plant.tag?.item?.onlytake);
export const POWER_PLANT_ON_SECONDS = BUILDING_STATS.Power_plant.tag?.power?.ontime ?? 0;

export const WINDMILL_BLADE_SPEED = 3.2;
export const POWER_NODE_RANGE = BUILDING_STATS.Power_node.tag?.power?.range ?? 0;
export const POWER_CLUSTER_GAP = 2;
export const POWER_DETOUR_LIMIT = 8;
export const POWER_LINE_COLOR_ACTIVE = 0xffd37f;
export const POWER_LINE_COLOR_IDLE = 0x7b8394;


export const CORE_ENTITY_ID = 1;

export const INTRO_CAMERA_ZOOM = 1.6;
export const MAP_COMPLETE_SCREEN_SECONDS = 4;

export type TurretStat =
  | { kind: 'bullet'; range: number; damage: number; interval: number; bulletSpeed: number; ammo: Map<number, number>; turnSpeed: number }
  | { kind: 'electric'; range: number; damage: number; interval: number; targets: number; chainRange: number }
  | { kind: 'laser'; range: number; damage: number; interval: number; turnSpeed: number };

function toTurretStat(stat: BuildingStat): TurretStat {
  const { ShootBullet: bullet, ShootElectric: electric, ShootLaser: laser } = stat.tag ?? {};
  if (bullet !== undefined) {
    return {
      kind: 'bullet',
      range: bullet.range,
      damage: bullet.damage,
      interval: bullet.delayshot,
      bulletSpeed: bullet.bulletspeed,
      ammo: toItemAmounts(bullet.ammo),
      turnSpeed: (bullet.rotatespeed * Math.PI) / 180,
    };
  }
  if (electric !== undefined) {
    return {
      kind: 'electric',
      range: electric.range,
      damage: electric.damage,
      interval: electric.delayshot,
      targets: electric.target,
      chainRange: electric.chainrange,
    };
  }
  if (laser !== undefined) {
    return {
      kind: 'laser',
      range: laser.range,
      damage: laser.damage,
      interval: laser.delayshot,
      turnSpeed: (laser.rotatespeed * Math.PI) / 180,
    };
  }
  throw new Error(`${stat.name} không có thông số bắn.`);
}

export const TURRET_STATS: Record<number, TurretStat> = Object.fromEntries(
  [BUILDING_TURRET, BUILDING_TURRET_2, BUILDING_ELECTRIC_TURRET, BUILDING_LASER_TURRET].map((type) => [
    type,
    toTurretStat(STAT_BY_BUILDING[type]),
  ]),
);
export const TURRET_AIM_TOLERANCE = 0.05;
export const LASER_CHARGE_SECONDS = 40 / 60;
export const LASER_HALF_WIDTH = 0.35;
export const POWER_WIRE_COLOR = 0xb45a28;

export type EnemyKind = 'spider' | 'small_spider' | 'ant' | 'snail';

function toEnemyUnit(kind: EnemyKind, type: number): { type: number; radius: number; stat: EnemyStat } {
  const stat: EnemyStat = defaultStat.entity[kind];
  return { type, radius: stat.size / 2, stat };
}

export const ENEMY_UNITS: Record<EnemyKind, { type: number; radius: number; stat: EnemyStat }> = {
  spider: toEnemyUnit('spider', UNIT_BUG),
  small_spider: toEnemyUnit('small_spider', UNIT_SMALL_SPIDER),
  ant: toEnemyUnit('ant', UNIT_ANT),
  snail: toEnemyUnit('snail', UNIT_SNAIL),
};
export const MAX_ENEMY_RADIUS = Math.max(...Object.values(ENEMY_UNITS).map((unit) => unit.radius));

const STAT_BY_ENEMY = new Map(Object.values(ENEMY_UNITS).map(({ type, stat }) => [type, stat]));

export function isEnemyType(type: number): boolean {
  return STAT_BY_ENEMY.has(type);
}

export function getEnemyStat(type: number): EnemyStat {
  const stat = STAT_BY_ENEMY.get(type);
  if (stat === undefined) {
    throw new Error(`Loại kẻ thù không hợp lệ: ${type}`);
  }
  return stat;
}

export const BUILD_MENU_UNAFFORDABLE_ALPHA = 0.3;
