import { describe, expect, it } from 'vitest';
import { UNIT_BUG } from '../config';
import { createEntity } from '../entity/createEntity';
import { getVisibleEnemyIds } from './getVisibleEnemyIds';

describe('getVisibleEnemyIds', () => {
  it('chỉ trả về ID kẻ địch có ô trung tâm đang được nhìn thấy', () => {
    const visibleEnemy = { ...createEntity(UNIT_BUG, 2, 3), id: 21 };
    const hiddenEnemy = { ...createEntity(UNIT_BUG, 8, 3), id: 22 };
    const visibility = new Uint8Array(10 * 10);
    visibility[3 * 10 + 2] = 1;

    expect(getVisibleEnemyIds([visibleEnemy, hiddenEnemy], visibility, 10)).toEqual(
      new Set([21]),
    );
  });
});
