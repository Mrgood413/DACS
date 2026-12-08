import { describe, expect, it } from 'vitest';
import { BUILDING_BANNER, BUILDING_CORE, BUILDING_JUNCTION, BUILDING_ROUTER } from '../config';
import { createEntity } from './createEntity';
import { getConveyorShape } from './getConveyorShape';
import type { Entity } from '../types';

/** Dựng bảng tra băng chuyền theo ô từ một danh sách thực thể. */
function lookup(entities: Entity[]): (x: number, y: number) => Entity | undefined {
  return (x, y) => entities.find((entity) => entity.x === x && entity.y === y);
}

const belt = (x: number, y: number, rotation: number): Entity => createEntity(BUILDING_BANNER, x, y, rotation);

describe('getConveyorShape', () => {
  // Băng chuyền ở giữa (5, 5). Hướng 0 = lên, 1 = phải, 2 = xuống, 3 = trái.
  it('không ai đổ vào, hoặc chỉ nhận từ phía sau → thẳng', () => {
    const alone = belt(5, 5, 1);
    expect(getConveyorShape(alone, lookup([alone]))).toBe('straight');
    const entities = [alone, belt(4, 5, 1)];
    expect(getConveyorShape(alone, lookup(entities))).toBe('straight');
  });

  it('chỉ nhận từ một bên → rẽ; bên trái/phải tính theo hướng chạy', () => {
    // Băng hướng phải: bên trái là phía trên (y nhỏ hơn), bên phải là phía dưới.
    const right = belt(5, 5, 1);
    expect(getConveyorShape(right, lookup([right, belt(5, 4, 2)]))).toBe('curve_left');
    expect(getConveyorShape(right, lookup([right, belt(5, 6, 0)]))).toBe('curve_right');

    // Băng hướng lên: bên trái là phía tây, bên phải là phía đông.
    const up = belt(5, 5, 0);
    expect(getConveyorShape(up, lookup([up, belt(4, 5, 1)]))).toBe('curve_left');
    expect(getConveyorShape(up, lookup([up, belt(6, 5, 3)]))).toBe('curve_right');
  });

  it('phía sau + một bên → chữ T; hai bên (không có phía sau) → chữ T ngang; cả ba → chữ thập', () => {
    const right = belt(5, 5, 1);
    const behind = belt(4, 5, 1);
    const above = belt(5, 4, 2);
    const below = belt(5, 6, 0);
    expect(getConveyorShape(right, lookup([right, behind, above]))).toBe('tee_left');
    expect(getConveyorShape(right, lookup([right, behind, below]))).toBe('tee_right');
    expect(getConveyorShape(right, lookup([right, above, below]))).toBe('tee_sides');
    expect(getConveyorShape(right, lookup([right, behind, above, below]))).toBe('cross');
  });

  it('băng chuyền hàng xóm không hướng về ô này, đang xây, hoặc không phải băng chuyền thì không tính', () => {
    const right = belt(5, 5, 1);
    expect(getConveyorShape(right, lookup([right, belt(5, 4, 0)]))).toBe('straight'); // đi ngược ra xa
    expect(getConveyorShape(right, lookup([right, { ...belt(5, 4, 2), constructing: true }]))).toBe('straight');
    expect(getConveyorShape(right, lookup([right, createEntity(BUILDING_CORE, 5, 4)]))).toBe('straight');
  });

  it('router và junction cũng nối vào băng chuyền', () => {
    const right = belt(5, 5, 1);
    const router = createEntity(BUILDING_ROUTER, 5, 4);
    const junction = createEntity(BUILDING_JUNCTION, 5, 4);
    expect(getConveyorShape(right, lookup([right, router]))).toBe('curve_left');
    // Junction bên hông chỉ nối khi phía bên kia của nó có băng đổ vào.
    expect(getConveyorShape(right, lookup([right, junction]))).toBe('straight');
    expect(getConveyorShape(right, lookup([right, junction, belt(5, 3, 2)]))).toBe('curve_left');
  });
});
