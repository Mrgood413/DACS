import { describe, expect, it } from 'vitest';
import { ENV_WALL_NONE, ENV_WALL_STONE } from '../config';
import { getEnvironmentWallAppearance } from './getEnvironmentWallAppearance';

describe('getEnvironmentWallAppearance', () => {
  it('tường đá → shape stone, #9198A2', () => {
    expect(getEnvironmentWallAppearance(ENV_WALL_STONE)).toEqual({ shape: 'stone', color: 0x9198a2 });
  });

  it('NONE → null', () => {
    expect(getEnvironmentWallAppearance(ENV_WALL_NONE)).toBe(null);
  });

  it('ID không hợp lệ → null', () => {
    expect(getEnvironmentWallAppearance(2)).toBe(null);
    expect(getEnvironmentWallAppearance(3)).toBe(null);
    expect(getEnvironmentWallAppearance(4)).toBe(null);
    expect(getEnvironmentWallAppearance(99)).toBe(null);
    expect(getEnvironmentWallAppearance(-1)).toBe(null);
  });
});
