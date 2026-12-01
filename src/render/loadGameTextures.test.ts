import { describe, expect, it } from 'vitest';
import {
  BUILDING_CORE,
  BUILDING_COPPER_WALL,
  BUILDING_DRILL,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_IRON_WALL,
  BUILDING_JUNCTION,
  BUILDING_BANNER,
  BUILDING_ROUTER,
  BUILDING_TURRET,
  ENV_WALL_BUSH,
  ENV_WALL_GRASS,
  ENV_WALL_STONE,
  UNIT_DRONE,
} from '../config';
import {
  CONVEYOR_MOVE_TEXTURE_URLS,
  ENTITY_BASE_TEXTURE_URLS,
  ENTITY_TEXTURE_URLS,
  ENV_WALL_TEXTURE_URLS,
  SHARED_TURRET_BASE_URL,
} from './loadGameTextures';
import { ENEMY_PART_URLS } from '../entity/enemyParts';

/** Mẫu đường dẫn chuẩn theo bộ phận: ./assets/<nhóm>/<đối tượng>/<bộ_phận>.(svg|png) */
const ASSET_PATH = /^\.\/assets\/(buildings|units|enemies|effects|objects|walls|terrain)\/[A-Za-z_]+\/[A-Za-z0-9_]+\.(svg|png)$/;

describe('ENTITY_TEXTURE_URLS', () => {
  it('đủ sprite cho cả 10 loại thực thể và phân nhóm đúng (buildings / units)', () => {
    const ids = [
      BUILDING_CORE,
      BUILDING_TURRET,
      BUILDING_ELECTRIC_TURRET,
      BUILDING_DRILL,
      BUILDING_IRON_WALL,
      BUILDING_COPPER_WALL,
      BUILDING_BANNER,
      BUILDING_ROUTER,
      BUILDING_JUNCTION,
      UNIT_DRONE,
    ];
    for (const id of ids) {
      expect(ENTITY_TEXTURE_URLS[id]).toMatch(ASSET_PATH);
    }
    expect(Object.keys(ENTITY_TEXTURE_URLS).length).toBe(10);
  });

  it('dùng SVG mới cho công trình, drone vẫn giữ PNG hiện tại', () => {
    expect(ENTITY_TEXTURE_URLS[BUILDING_CORE]).toBe('./assets/buildings/core/body.svg');
    expect(ENTITY_TEXTURE_URLS[BUILDING_TURRET]).toBe('./assets/buildings/turret/head.svg');
    expect(ENTITY_TEXTURE_URLS[BUILDING_ELECTRIC_TURRET]).toBe('./assets/buildings/arc_turret/head.svg');
    expect(ENTITY_TEXTURE_URLS[BUILDING_DRILL]).toBe('./assets/buildings/drill/drill.svg');
    expect(ENTITY_TEXTURE_URLS[BUILDING_BANNER]).toBe('./assets/buildings/conveyor/belt.svg');
    expect(ENTITY_TEXTURE_URLS[BUILDING_ROUTER]).toBe('./assets/buildings/router/body.svg');
    expect(ENTITY_TEXTURE_URLS[BUILDING_JUNCTION]).toBe('./assets/buildings/junction/body.svg');
    expect(ENTITY_TEXTURE_URLS[UNIT_DRONE]).toBe('./assets/units/drone/body.png');
  });
});

describe('ENEMY_PART_URLS', () => {
  it('có 8 bộ phận nhện: thân, mắt và 6 chân rời', () => {
    expect(ENEMY_PART_URLS).toHaveLength(8);
    expect(ENEMY_PART_URLS).toContain('./assets/enemies/Spider/parts/body.svg');
    expect(ENEMY_PART_URLS).toContain('./assets/enemies/Spider/parts/eye.svg');
    const legs = ENEMY_PART_URLS.filter((url: string) => url.includes('leg_'));
    expect(legs).toHaveLength(6);
    for (const url of ENEMY_PART_URLS) {
      expect(url).toMatch(/^\.\/assets\/enemies\/Spider\/parts\/[a-z_]+\.svg$/);
    }
  });
});

describe('ENTITY_BASE_TEXTURE_URLS', () => {
  it('tất cả dạng trụ súng dùng chung 1 bệ súng duy nhất', () => {
    expect(SHARED_TURRET_BASE_URL).toBe('./assets/buildings/turret_base/base.svg');
    expect(ENTITY_BASE_TEXTURE_URLS[BUILDING_TURRET]).toBe(SHARED_TURRET_BASE_URL);
    expect(ENTITY_BASE_TEXTURE_URLS[BUILDING_ELECTRIC_TURRET]).toBe(SHARED_TURRET_BASE_URL);
    expect(ENTITY_BASE_TEXTURE_URLS[BUILDING_BANNER]).toBe('./assets/buildings/conveyor/frame.svg');
    expect(Object.keys(ENTITY_BASE_TEXTURE_URLS)).toHaveLength(3);
  });
});

describe('ENV_WALL_TEXTURE_URLS', () => {
  it('đủ sprite cho cả 3 loại tường: đá, cỏ và bụi cây, đúng mẫu thư mục', () => {
    expect(ENV_WALL_TEXTURE_URLS[ENV_WALL_STONE]).toBe('./assets/walls/stone/stone.png');
    expect(ENV_WALL_TEXTURE_URLS[ENV_WALL_GRASS]).toBe('./assets/walls/grass/grass.png');
    expect(ENV_WALL_TEXTURE_URLS[ENV_WALL_BUSH]).toBe('./assets/walls/bush/bush.png');
    expect(Object.keys(ENV_WALL_TEXTURE_URLS)).toHaveLength(3);
  });
});

describe('CONVEYOR_MOVE_TEXTURE_URLS', () => {
  it('dùng cuộn texture của SVG belt, không cần asset khung hình rời', () => {
    expect(Object.keys(CONVEYOR_MOVE_TEXTURE_URLS)).toHaveLength(0);
  });
});
