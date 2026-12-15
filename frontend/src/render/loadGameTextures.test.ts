import { describe, expect, it } from 'vitest';
import { ENV_WALL_BUSH, ENV_WALL_GRASS, ENV_WALL_STONE } from '../config';
import { ENV_WALL_TEXTURE_URLS } from './loadGameTextures';

describe('ENV_WALL_TEXTURE_URLS', () => {
  it('uses the preview stone wall and retains separate assets for other wall types', () => {
    expect(ENV_WALL_TEXTURE_URLS[ENV_WALL_STONE]).toBe('./assets/terrain/stone_wall/stone_wall.png');
    expect(ENV_WALL_TEXTURE_URLS[ENV_WALL_GRASS]).toBe('./assets/terrain/grass_wall/grass_wall.png');
    expect(ENV_WALL_TEXTURE_URLS[ENV_WALL_BUSH]).toBe('./assets/terrain/bush_wall/bush_wall.png');
    expect(Object.keys(ENV_WALL_TEXTURE_URLS)).toHaveLength(3);
  });
});
