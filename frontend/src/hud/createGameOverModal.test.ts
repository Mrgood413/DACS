import { describe, expect, it } from 'vitest';
import { BUILDING_CORE, UNIT_BUG } from '../config';
import { createEntity } from '../entity/createEntity';
import { shouldTriggerGameOver } from './createGameOverModal';

describe('shouldTriggerGameOver', () => {
  it('nhà chính còn máu (> 0) → chưa thua trận', () => {
    const core = createEntity(BUILDING_CORE, 48, 75);
    expect(shouldTriggerGameOver([core])).toBe(false);
    core.hp = 1;
    expect(shouldTriggerGameOver([core])).toBe(false);
  });

  it('nhà chính hết máu (hp <= 0) → thua trận', () => {
    const core = createEntity(BUILDING_CORE, 48, 75);
    core.hp = 0;
    expect(shouldTriggerGameOver([core])).toBe(true);
  });

  it('không còn nhà chính trong entities → thua trận', () => {
    const bug = createEntity(UNIT_BUG, 10, 10);
    expect(shouldTriggerGameOver([bug])).toBe(true);
  });
});
