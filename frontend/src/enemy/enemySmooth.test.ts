import { describe, expect, it } from 'vitest';
import { BUILDING_CORE, ENV_WALL_NONE, UNIT_BUG } from '../config';
import { createEntity } from '../entity/createEntity';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import type { Entity } from '../types';
import { updateEnemyAI } from './enemyAI';

const makeBug = (): Entity => ({
  ...createEntity(UNIT_BUG, 2, 1),
  id: 2,
  x: 1.7,
  enemyState: 'moving',
  enemyTargetId: 1,
  // Đi sang phải rồi rẽ xuống tại ô (2, 1).
  enemyPath: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 }],
  enemyPathIndex: 1,
});
const core = { ...createEntity(BUILDING_CORE, 10, 10), id: 1 };

describe('kẻ địch bo cua', () => {
  it('gần điểm rẽ và góc trong trống → rẽ sớm theo đường chéo', () => {
    const map = createEnvironmentMap(20, 20);
    const bug = makeBug();
    updateEnemyAI(bug, [core, bug], map, 0.05);
    expect(bug.enemyPathIndex).toBe(2);
    expect(bug.y).toBeGreaterThan(1);
  });

  it('góc trong là tường → đi đúng tới điểm rẽ, không cắt xuyên tường', () => {
    const map = createEnvironmentMap(20, 20);
    map.wall[2 * 20 + 1] = ENV_WALL_NONE + 1;
    const bug = makeBug();
    updateEnemyAI(bug, [core, bug], map, 0.05);
    expect(bug.enemyPathIndex).toBe(1);
    expect(bug.y).toBe(1);
  });
});
