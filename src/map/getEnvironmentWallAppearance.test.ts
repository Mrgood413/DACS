import { describe, expect, it } from 'vitest';
import { ENV_WALL_BUSH, ENV_WALL_GRASS, ENV_WALL_NONE, ENV_WALL_STONE } from '../config';
import { getEnvironmentWallAppearance } from './getEnvironmentWallAppearance';

describe('getEnvironmentWallAppearance', () => {
  it('tường đá → shape stone, #9198A2', () => {
    expect(getEnvironmentWallAppearance(ENV_WALL_STONE)).toEqual({ shape: 'stone', color: 0x9198a2 });
  });

  it('tường cỏ → shape grass, #589E32', () => {
    expect(getEnvironmentWallAppearance(ENV_WALL_GRASS)).toEqual({ shape: 'grass', color: 0x589e32 });
  });

  it('tường bụi cây → shape bush, #4E8E2C', () => {
    expect(getEnvironmentWallAppearance(ENV_WALL_BUSH)).toEqual({ shape: 'bush', color: 0x4e8e2c });
  });

  it('NONE → null', () => {
    expect(getEnvironmentWallAppearance(ENV_WALL_NONE)).toBe(null);
  });

  it('ID không hợp lệ → null', () => {
    expect(getEnvironmentWallAppearance(4)).toBe(null);
    expect(getEnvironmentWallAppearance(99)).toBe(null);
    expect(getEnvironmentWallAppearance(-1)).toBe(null);
  });

  it('3 loại tường có màu riêng', () => {
    const colors = [
      getEnvironmentWallAppearance(ENV_WALL_STONE)?.color,
      getEnvironmentWallAppearance(ENV_WALL_GRASS)?.color,
      getEnvironmentWallAppearance(ENV_WALL_BUSH)?.color,
    ];
    expect(new Set(colors).size).toBe(3);
  });
});
