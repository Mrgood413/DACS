/**
 * Danh mục ảnh PNG của công trình, đơn vị và kẻ địch. Mọi ảnh được tra theo "khoá" = đường dẫn dưới
 * public/assets, bỏ đuôi .png (ví dụ 'buildings/router/body'). Các ảnh công trình do scripts/buildAssets.mjs tạo ra
 * từ thiết kế trong DACS/svg_asset; số khung hình ở đây phải khớp với script đó.
 */
import {
  BUILDING_BANNER,
  BUILDING_COPPER_WALL,
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_IRON_WALL,
  BUILDING_JUNCTION,
  BUILDING_POWER_NODE,
  BUILDING_ROUTER,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  UNIT_DRONE,
} from '../config';

/** Số khung hình vạch trên băng chuyền / junction (như Mindustry); một vòng lặp = một chu kỳ vạch (8 px thiết kế). */
export const CONVEYOR_FRAME_COUNT = 4;

/**
 * Kiểu nối của băng chuyền, tính theo hướng chạy (ảnh gốc quay mặt sang phải):
 * - straight: chỉ nhận từ phía sau (hoặc không nối gì)
 * - curve_left / curve_right: rẽ, chỉ nhận từ bên trái / bên phải
 * - tee_left / tee_right: chữ T, nhận từ phía sau và từ một bên
 * - tee_sides: chữ T, nhận từ cả hai bên (không có phía sau)
 * - cross: chữ thập, nhận từ cả ba phía
 */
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

/** Tên file ảnh thật của các kiểu nối: kiểu "phải" dùng lại ảnh "trái" lật dọc nên chỉ có 5 ảnh. */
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

/** Ảnh dùng cho một kiểu nối và có cần lật dọc (đối xứng qua trục chạy) hay không. */
export function getConveyorArt(shape: ConveyorShape): { name: ConveyorArtName; mirrored: boolean } {
  return ART_BY_SHAPE[shape];
}

const frameFolder = (frame: number): string => String(frame).padStart(2, '0');

/** Khoá ảnh băng chuyền theo kiểu nối và khung hình. */
export function getConveyorArtKey(shape: ConveyorShape, frame: number): string {
  return `buildings/conveyor/frames/${frameFolder(frame)}/${ART_BY_SHAPE[shape].name}`;
}

/** Khoá ảnh junction theo khung hình. */
export function getJunctionArtKey(frame: number): string {
  return `buildings/junction/frames/${frameFolder(frame)}/body`;
}

/** Khoá các ảnh một mảnh / nhiều phần của công trình và đơn vị. */
export const ART_KEYS = {
  coreBase: 'buildings/main_base/parts/base',
  coreDoor: 'buildings/main_base/parts/door',
  router: 'buildings/router/body',
  copperWall: 'buildings/copper_wall/body',
  ironWall: 'buildings/iron_wall/body',
  powerNode: 'buildings/power_node/body',
  turretBase: 'buildings/turret_base/body',
  turretBarrel: 'buildings/gun_turret/parts/barrel',
  turretHead: 'buildings/gun_turret/parts/head',
  arcTurretHead: 'buildings/electric_turret/body',
  drillBase: 'buildings/drill/parts/base',
  drillRotor: 'buildings/drill/parts/rotor',
  windmillBase: 'buildings/windmill/parts/base',
  windmillRotor: 'buildings/windmill/parts/rotor',
  drone: 'units/drone/drone',
  spiderBody: 'enemies/spider/parts/body',
  spiderLeg: 'enemies/spider/parts/leg',
} as const;

/** Ảnh duy nhất đại diện cho từng loại thực thể không có phần tách riêng (dùng cho thực thể một mảnh). */
export const SINGLE_ART_KEY_BY_TYPE: Readonly<Record<number, string>> = {
  [BUILDING_ROUTER]: ART_KEYS.router,
  [BUILDING_COPPER_WALL]: ART_KEYS.copperWall,
  [BUILDING_IRON_WALL]: ART_KEYS.ironWall,
  [BUILDING_POWER_NODE]: ART_KEYS.powerNode,
  [UNIT_DRONE]: ART_KEYS.drone,
};

/** Mọi loại công trình cần có ảnh (dùng để kiểm tra đủ asset). */
export const BUILDING_TYPES_WITH_ART: readonly number[] = [
  BUILDING_CORE,
  BUILDING_BANNER,
  BUILDING_ROUTER,
  BUILDING_JUNCTION,
  BUILDING_DRILL,
  BUILDING_WINDMILL,
  BUILDING_POWER_NODE,
  BUILDING_COPPER_WALL,
  BUILDING_IRON_WALL,
  BUILDING_TURRET,
  BUILDING_ELECTRIC_TURRET,
];

/** Toàn bộ khoá ảnh cần tải khi vào game. */
export function getAllArtKeys(): string[] {
  const keys: string[] = Object.values(ART_KEYS);
  for (let frame = 0; frame < CONVEYOR_FRAME_COUNT; frame++) {
    for (const name of CONVEYOR_ART_NAMES) {
      keys.push(`buildings/conveyor/frames/${frameFolder(frame)}/${name}`);
    }
    keys.push(getJunctionArtKey(frame));
  }
  return keys;
}

/** Đường dẫn PNG của một khoá ảnh. */
export function getArtUrl(key: string): string {
  return `./assets/${key}.png`;
}
