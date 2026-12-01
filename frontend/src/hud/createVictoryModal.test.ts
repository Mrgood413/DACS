import { describe, expect, it } from 'vitest';
import { BUILDING_CORE, UNIT_BUG } from '../config';
import { createEntity } from '../entity/createEntity';
import { shouldTriggerVictory } from './createVictoryModal';

describe('shouldTriggerVictory', () => {
  it('chưa hết giờ thì chưa thắng', () => {
    const core = createEntity(BUILDING_CORE, 48, 75);

    expect(shouldTriggerVictory(899, 900, [core])).toBe(false);
  });

  it('hết giờ và nhà chính còn sống thì thắng dù vẫn còn địch', () => {
    const core = createEntity(BUILDING_CORE, 48, 75);
    const bug = { ...createEntity(UNIT_BUG, 50, 20), id: 2, hp: 10 };

    expect(shouldTriggerVictory(900, 900, [core, bug])).toBe(true);
  });

  it('nhà chính hết máu hoặc biến mất khi hết giờ thì không thắng', () => {
    const core = createEntity(BUILDING_CORE, 48, 75);
    core.hp = 0;

    expect(shouldTriggerVictory(900, 900, [core])).toBe(false);
    expect(shouldTriggerVictory(900, 900, [])).toBe(false);
  });
});
