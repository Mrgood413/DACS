import { describe, expect, it } from 'vitest';
import {
  BUILDING_BANNER,
  BUILDING_CORE,
  BUILDING_COPPER_WALL,
  BUILDING_DRILL,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_IRON_WALL,
  BUILDING_JUNCTION,
  BUILDING_POWER_NODE,
  BUILDING_ROUTER,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  ENV_WALL_BUSH,
  ENV_WALL_GRASS,
  ENV_WALL_STONE,
  UNIT_BUG,
  UNIT_DRONE,
  UNIT_SMALL_SPIDER,
} from '../config';
import {
  ENTITY_BASE_TEXTURE_URLS,
  ENTITY_TEXTURE_URLS,
  ENV_WALL_TEXTURE_URLS,
  SHARED_TURRET_BASE_URL,
} from './loadGameTextures';

const ASSET_PATH = /^\.\/assets\/(buildings|units|enemies)\/[A-Za-z0-9_ /-]+\.png$/;

describe('ENTITY_TEXTURE_URLS', () => {
  it('uses preview assets for every building and unit type', () => {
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
      BUILDING_WINDMILL,
      BUILDING_POWER_NODE,
      UNIT_DRONE,
      UNIT_BUG,
      UNIT_SMALL_SPIDER,
    ];

    for (const id of ids) {
      expect(ENTITY_TEXTURE_URLS[id]).toMatch(ASSET_PATH);
    }
    expect(Object.keys(ENTITY_TEXTURE_URLS)).toHaveLength(ids.length);
    expect(ENTITY_TEXTURE_URLS[BUILDING_CORE]).toBe('./assets/buildings/core/body.png');
    expect(ENTITY_TEXTURE_URLS[BUILDING_WINDMILL]).toBe('./assets/buildings/windmill/body.png');
    expect(ENTITY_TEXTURE_URLS[UNIT_BUG]).toBe('./assets/enemies/Spider/Spider.png');
    expect(ENTITY_TEXTURE_URLS[UNIT_SMALL_SPIDER]).toBe('./assets/enemies/Smaller spider/Smaller Spider.png');
  });
});

describe('ENTITY_BASE_TEXTURE_URLS', () => {
  it('uses the preview turret base for both turret variants', () => {
    expect(SHARED_TURRET_BASE_URL).toBe('./assets/buildings/turret_base/base.png');
    expect(ENTITY_BASE_TEXTURE_URLS[BUILDING_TURRET]).toBe(SHARED_TURRET_BASE_URL);
    expect(ENTITY_BASE_TEXTURE_URLS[BUILDING_ELECTRIC_TURRET]).toBe(SHARED_TURRET_BASE_URL);
    expect(Object.keys(ENTITY_BASE_TEXTURE_URLS)).toHaveLength(2);
  });
});

describe('ENV_WALL_TEXTURE_URLS', () => {
  it('uses the preview stone wall and retains separate assets for other wall types', () => {
    expect(ENV_WALL_TEXTURE_URLS[ENV_WALL_STONE]).toBe('./assets/walls/stone/stone.png');
    expect(ENV_WALL_TEXTURE_URLS[ENV_WALL_GRASS]).toBe('./assets/walls/grass/grass.png');
    expect(ENV_WALL_TEXTURE_URLS[ENV_WALL_BUSH]).toBe('./assets/walls/bush/bush.png');
    expect(Object.keys(ENV_WALL_TEXTURE_URLS)).toHaveLength(3);
  });
});
