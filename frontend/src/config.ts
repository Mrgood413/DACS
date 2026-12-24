import type { Point } from './types';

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
export const DRONE_SPEED = 6;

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

export const BUILD_HP_PER_SECOND = 10;
export const WALL_BUILD_MULTIPLIER = 45;
export const REPAIR_HP_PER_SECOND = 10;
export const DRONE_MINE_PER_SECOND = 5;
export const DRONE_CARGO_CAPACITY = 40;
export const CORE_DEPOSIT_RANGE = 4;
export const DRONE_ACCELERATION = 18;
export const DRONE_TURN_SPEED = 10;
export const DRONE_HOVER_PIXELS = 2.5;
export const DRONE_HOVER_PERIOD_SECONDS = 1.6;
export const ENEMY_CORNER_RADIUS = 0.45;
export const ENEMY_TURN_SPEED = 9;

export const BUILD_PLAN_ALPHA = 0.35;
export const BUILD_PREVIEW_ALPHA = 0.55;
export const UNBUILDABLE_TILE_COLOR = 0xff3b3b;
export const UNBUILDABLE_TILE_ALPHA = 0.5;
export const BUILD_RANGE = 5;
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
export const ITEM_NAMES: Record<number, string> = {
  [ITEM_COPPER]: 'copper',
  [ITEM_IRON]: 'iron',
};
export const ITEM_SIZE = 8;
export const ITEM_ICON_URLS: Record<number, string> = {
  [ITEM_COPPER]: './assets/objects/copper/item.png',
  [ITEM_IRON]: './assets/objects/iron/item.png',
};
export const ITEM_ICON_CONTENT_RATIO = 12 / 16;

export const TURRET_MAX_AMMO = 5;
export const TURRET_RANGE = 8;
export const TURRET_DAMAGE = 10;
export const TURRET_FIRE_INTERVAL = 4;
export const TURRET_BULLET_SPEED = 18;
export const TURRET_BULLET_HIT_RADIUS = 0.55;
export const TURRET_BULLET_COLOR = 0xffd37f;
export const TURRET_BULLET_TRAIL_COLOR = 0xd9772b;
export const AMMO_BAR_BACKGROUND_COLOR = 0x111111;
export const AMMO_BAR_COLOR = 0xd4a017;
export const ENEMY_HEALTH_BAR_COLOR = 0xe5484d;

export const ENEMY_SPEED = 2;
export const ENEMY_MAX_HP = 30;
export const SMALL_SPIDER_SPEED = 2.6;
export const SMALL_SPIDER_MAX_HP = 5;
export const ENEMY_ATTACK_RANGE = 0.5;
export const ENEMY_DAMAGE = 30;
export const ENEMY_ATTACK_INTERVAL = 1;
export const ENEMY_SPAWN_INTERVAL = 5;
export const ENEMY_MAX_SPAWNS = 8;

export const ENEMY_SPAWN_NODES: Point[] = [
  { x: -5, y: 50 },
  { x: 105, y: 50 },
  { x: 50, y: -5 },
  { x: 50, y: 105 },
];

export const CONVEYOR_SPEED_TILES_PER_SECOND = 1.2;
export const CONVEYOR_ITEM_SPACING = 0.25;
export const CONVEYOR_ITEM_CAPACITY = 4;
export const CONVEYOR_BELT_CYCLE_SECONDS = 0.25 / CONVEYOR_SPEED_TILES_PER_SECOND;

export const TERRAIN_GRASS = 1;
export const TERRAIN_IRON_ORE = 2;
export const TERRAIN_COPPER_ORE = 3;
export const TERRAIN_SAND = 4;
export const TERRAIN_WATER = 5;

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
export const ROUTER_CAPACITY = 20;
export const BUILDING_JUNCTION = 11;
export const JUNCTION_CAPACITY = 6;
export const BUILDING_WINDMILL = 12;
export const BUILDING_POWER_NODE = 13;
export const UNIT_SMALL_SPIDER = 14;

export function isEnemyType(type: number): boolean {
  return type === UNIT_BUG || type === UNIT_SMALL_SPIDER;
}
export const WINDMILL_POWER_OUTPUT = 10;
export const WINDMILL_BLADE_SPEED = 3.2;
export const POWER_NODE_RANGE = 8;
export const ELECTRIC_TURRET_POWER_DEMAND = 50;
export const POWER_NODE_MAX_LINKS = 6;
export const POWER_CLUSTER_GAP = 2;
export const POWER_DETOUR_LIMIT = 8;
export const ELECTRIC_TURRET_RANGE = 6;
export const ELECTRIC_TURRET_DAMAGE = 3;
export const ELECTRIC_TURRET_FIRE_INTERVAL = 2;
export const POWER_LINE_COLOR_ACTIVE = 0xffd37f;
export const POWER_LINE_COLOR_IDLE = 0x7b8394;


export const CORE_ENTITY_ID = 1;

export const INTRO_CAMERA_ZOOM = 1.6;
export const MAP_COMPLETE_SCREEN_SECONDS = 4;
export const TURRET_TURN_SECONDS = 0.32;
export const TURRET_RETARGET_ANGLE = 0.2;
export const ELECTRIC_CHAIN_TARGETS = 3;
export const ELECTRIC_CHAIN_RANGE = 4;
export const POWER_WIRE_COLOR = 0xb45a28;

export const TURRET_COPPER_PER_AMMO = 2;
export const DRILL_ITEM_CAPACITY = 60;
export const SMALL_SPIDER_DAMAGE = 20;
export const SPIDER_SIZE_TILES = 1.25;
export const SMALL_SPIDER_SIZE_TILES = 0.5;

export type EnemyKind = 'spider' | 'small_spider';

export const ENEMY_UNITS: Record<EnemyKind, { type: number; radius: number }> = {
  spider: { type: UNIT_BUG, radius: SPIDER_SIZE_TILES / 2 },
  small_spider: { type: UNIT_SMALL_SPIDER, radius: SMALL_SPIDER_SIZE_TILES / 2 },
};
export const MAX_ENEMY_RADIUS = Math.max(...Object.values(ENEMY_UNITS).map((unit) => unit.radius));

export const BUILDING_MAX_HP: Record<number, number> = {
  [BUILDING_CORE]: 1000,
  [BUILDING_ELECTRIC_TURRET]: 100,
  [BUILDING_DRILL]: 50,
  [BUILDING_IRON_WALL]: 1800,
  [BUILDING_COPPER_WALL]: 1800,
  [BUILDING_CONVEYOR]: 5,
  [BUILDING_ROUTER]: 5,
  [BUILDING_JUNCTION]: 5,
  [BUILDING_WINDMILL]: 20,
  [BUILDING_POWER_NODE]: 10,
};

export const BUILDING_COSTS: Record<number, { copper?: number; iron?: number }> = {
  [BUILDING_CONVEYOR]: { iron: 1 },
  [BUILDING_ROUTER]: { iron: 5 },
  [BUILDING_JUNCTION]: { iron: 5 },
  [BUILDING_DRILL]: { copper: 12 },
  [BUILDING_COPPER_WALL]: { copper: 6 },
  [BUILDING_IRON_WALL]: { iron: 6 },
  [BUILDING_TURRET]: { copper: 20, iron: 10 },
  [BUILDING_WINDMILL]: { copper: 20, iron: 10 },
  [BUILDING_POWER_NODE]: { copper: 5, iron: 5 },
  [BUILDING_ELECTRIC_TURRET]: { copper: 30, iron: 30 },
};

export const BUILD_MENU_UNAFFORDABLE_ALPHA = 0.3;
