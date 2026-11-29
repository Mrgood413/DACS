import { describe, expect, it } from 'vitest';
import { BUILDING_CORE, UNIT_BUG } from '../config';
import { createEntity } from '../entity/createEntity';
import { shouldTriggerVictory } from './createVictoryModal';

describe('shouldTriggerVictory', () => {
  it('chưa tới wave cuối hoặc wave cuối chưa spawn xong → chưa thắng', () => {
    const core = createEntity(BUILDING_CORE, 48, 75);

    expect(shouldTriggerVictory(0, 3, { completed: true }, [core])).toBe(false);
    expect(shouldTriggerVictory(1, 3, { completed: true }, [core])).toBe(false);
    expect(shouldTriggerVictory(2, 3, { completed: false }, [core])).toBe(false);
  });

  it('đã hết wave nhưng vẫn còn kẻ địch sống trên bản đồ → chưa thắng', () => {
    const core = createEntity(BUILDING_CORE, 48, 75);
    const bug = { ...createEntity(UNIT_BUG, 50, 20), id: 2, hp: 10 };

    expect(shouldTriggerVictory(2, 3, { completed: true }, [core, bug])).toBe(false);
  });

  it('hết wave cuối và không còn kẻ địch sống → chiến thắng', () => {
    const core = createEntity(BUILDING_CORE, 48, 75);
    const deadBug = { ...createEntity(UNIT_BUG, 50, 20), id: 2, hp: 0 };

    expect(shouldTriggerVictory(2, 3, { completed: true }, [core])).toBe(true);
    expect(shouldTriggerVictory(2, 3, { completed: true }, [core, deadBug])).toBe(true);
  });

  it('nhà chính hết máu hoặc biến mất cùng lúc hết địch → ưu tiên thua, không thắng', () => {
    const core = createEntity(BUILDING_CORE, 48, 75);
    core.hp = 0;

    expect(shouldTriggerVictory(2, 3, { completed: true }, [core])).toBe(false);
    expect(shouldTriggerVictory(2, 3, { completed: true }, [])).toBe(false);
  });

  it('không có wave nào hoặc runtime null → không kích hoạt thắng', () => {
    const core = createEntity(BUILDING_CORE, 48, 75);

    expect(shouldTriggerVictory(0, 0, { completed: true }, [core])).toBe(false);
    expect(shouldTriggerVictory(2, 3, null, [core])).toBe(false);
  });
});
