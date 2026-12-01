import { describe, expect, it } from 'vitest';
import { UNIT_BUG, UNIT_DRONE } from '../config';
import { createEntity } from '../entity/createEntity';
import { getVisibilitySourceKey } from './getVisibilitySourceKey';

describe('getVisibilitySourceKey', () => {
  it('bỏ qua kẻ địch, chỉ đổi khi nguồn nhìn chuyển sang ô khác', () => {
    const drone = createEntity(UNIT_DRONE, 2, 3);
    const bug = createEntity(UNIT_BUG, 10, 3);
    const initialKey = getVisibilitySourceKey([drone, bug]);

    bug.x = 11;
    expect(getVisibilitySourceKey([drone, bug])).toBe(initialKey);

    drone.x = 2.4;
    expect(getVisibilitySourceKey([drone, bug])).toBe(initialKey);

    drone.x = 3;
    expect(getVisibilitySourceKey([drone, bug])).not.toBe(initialKey);
  });
});
