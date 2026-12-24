import { describe, expect, it } from 'vitest';
import { ENV_WALL_STONE } from '../config';
import { ENV_WALL_TEXTURE_URLS } from './loadGameTextures';

describe('ENV_WALL_TEXTURE_URLS', () => {
  it('uses the stone wall asset only', () => {
    expect(ENV_WALL_TEXTURE_URLS[ENV_WALL_STONE]).toBe('./assets/terrain/stone_wall/stone_wall.svg');
    expect(Object.keys(ENV_WALL_TEXTURE_URLS)).toHaveLength(1);
  });
});
