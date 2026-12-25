import {
  BUILDING_COPPER_WALL,
  BUILDING_IRON_WALL,
  BUILDING_POWER_NODE,
  BUILDING_ROUTER,
  BUILDING_STEEL_WALL,
  STAT_BY_BUILDING,
  UNIT_DRONE,
} from '../config';
import { ENEMY_PART_KEYS } from '../entity/enemyArt';

export const CONVEYOR_FRAME_COUNT = 4;

export type ConveyorShape =
  | 'straight'
  | 'curve_left'
  | 'curve_right'
  | 'tee_left'
  | 'tee_right'
  | 'tee_sides'
  | 'cross';

export const CONVEYOR_SHAPES: readonly ConveyorShape[] = [
  'straight',
  'curve_left',
  'curve_right',
  'tee_left',
  'tee_right',
  'tee_sides',
  'cross',
];

export type ConveyorArtName = 'straight' | 'curve' | 'tee' | 'tee_sides' | 'cross';

export const CONVEYOR_ART_NAMES: readonly ConveyorArtName[] = ['straight', 'curve', 'tee', 'tee_sides', 'cross'];

const ART_BY_SHAPE: Record<ConveyorShape, { name: ConveyorArtName; mirrored: boolean }> = {
  straight: { name: 'straight', mirrored: false },
  curve_left: { name: 'curve', mirrored: false },
  curve_right: { name: 'curve', mirrored: true },
  tee_left: { name: 'tee', mirrored: false },
  tee_right: { name: 'tee', mirrored: true },
  tee_sides: { name: 'tee_sides', mirrored: false },
  cross: { name: 'cross', mirrored: false },
};

const SHAPE_BY_ART: Record<ConveyorArtName, ConveyorShape> = {
  straight: 'straight',
  curve: 'curve_left',
  tee: 'tee_left',
  tee_sides: 'tee_sides',
  cross: 'cross',
};

export function getConveyorArt(shape: ConveyorShape): { name: ConveyorArtName; mirrored: boolean } {
  return ART_BY_SHAPE[shape];
}

const frameFolder = (frame: number): string => String(frame).padStart(2, '0');

export function getConveyorArtKey(shape: ConveyorShape, frame: number): string {
  return `buildings/conveyor/frames/${frameFolder(frame)}/${ART_BY_SHAPE[shape].name}`;
}

export function getDuctArtKey(shape: ConveyorShape, layer: 'frame' | 'glass'): string {
  return `buildings/duct/parts/${ART_BY_SHAPE[shape].name}_${layer}.png`;
}

export function getJunctionArtKey(frame: number): string {
  return `buildings/junction/frames/${frameFolder(frame)}/body`;
}

/** Icon item, dùng chung ảnh với item chạy trên băng chuyền. */
export function getItemArtKey(item: number): string {
  return `items/${item}`;
}

export const ART_KEYS = {
  coreBase: 'buildings/core/parts/base',
  coreDoor: 'buildings/core/parts/door',
  router: 'buildings/router/body',
  sorter: 'buildings/sorter/body',
  copperWall: 'buildings/copper_wall/body',
  ironWall: 'buildings/iron_wall/body',
  powerNode: 'buildings/power_node/body',
  turretBase: 'buildings/turret_base/body',
  turretBarrel: 'buildings/gun_turret/parts/barrel',
  turretHead: 'buildings/gun_turret/parts/head',
  electricTurretHead: 'buildings/electric_turret/body',
  drillBase: 'buildings/drill/parts/base',
  drillRotor: 'buildings/drill/parts/rotor',
  windmillBase: 'buildings/windmill/parts/base',
  windmillRotor: 'buildings/windmill/parts/rotor',
  steelWall: 'buildings/steel_wall/body',
  steelFurnaceBase: 'buildings/steel_furnace/parts/base',
  steelFurnaceGlow: 'buildings/steel_furnace/parts/glow.png',
  glassFurnaceBase: 'buildings/glass_furnace/parts/base',
  glassCoverSide: 'buildings/glass_furnace/parts/cover_side.png',
  glassCoverEnd: 'buildings/glass_furnace/parts/cover_end.png',
  powerPlantBase: 'buildings/power_plant/parts/base',
  powerPlantFire: 'buildings/power_plant/parts/fire',
  wallDrillBase: 'buildings/wall_drill/parts/base',
  wallDrillGear: 'buildings/wall_drill/parts/gear',
  wallDrillDust: 'buildings/wall_drill/parts/dust.png',
  turret2Base: 'buildings/gun_turret_2/parts/base',
  turret2Barrel: 'buildings/gun_turret_2/parts/barrel',
  turret2Head: 'buildings/gun_turret_2/parts/head',
  laserBase: 'buildings/laser_turret/parts/base',
  laserHead: 'buildings/laser_turret/parts/head',
  laserHotTip: 'buildings/laser_turret/parts/hot_tip',
  drone: 'units/drone/drone',
  spiderBody: 'enemies/spider/parts/body',
  spiderLeg: 'enemies/spider/parts/leg',
} as const;

export const SINGLE_ART_KEY_BY_TYPE: Readonly<Record<number, string>> = {
  [BUILDING_ROUTER]: ART_KEYS.router,
  [BUILDING_COPPER_WALL]: ART_KEYS.copperWall,
  [BUILDING_IRON_WALL]: ART_KEYS.ironWall,
  [BUILDING_STEEL_WALL]: ART_KEYS.steelWall,
  [BUILDING_POWER_NODE]: ART_KEYS.powerNode,
  [UNIT_DRONE]: ART_KEYS.drone,
};

export const BUILDING_TYPES_WITH_ART: readonly number[] = Object.keys(STAT_BY_BUILDING).map(Number);

export function getAllArtKeys(): string[] {
  const keys: string[] = [...Object.values(ART_KEYS), ...ENEMY_PART_KEYS];
  for (const name of CONVEYOR_ART_NAMES) {
    keys.push(getDuctArtKey(SHAPE_BY_ART[name], 'frame'), getDuctArtKey(SHAPE_BY_ART[name], 'glass'));
  }
  for (let frame = 0; frame < CONVEYOR_FRAME_COUNT; frame++) {
    for (const name of CONVEYOR_ART_NAMES) {
      keys.push(`buildings/conveyor/frames/${frameFolder(frame)}/${name}`);
    }
    keys.push(getJunctionArtKey(frame));
  }
  return keys;
}

export function getArtUrl(key: string): string {
  return key.endsWith('.png') ? `./assets/${key}` : `./assets/${key}.svg`;
}
