import { describe, expect, it } from 'vitest';
import { BUILDING_BANNER, BUILDING_JUNCTION, BUILDING_CORE, BUILDING_ROUTER } from '../config';
import { createEntity } from './createEntity';
import { getJunctionFlow } from './getJunctionFlow';
import type { Entity } from '../types';

const lookup = (entities: Entity[]) => (x: number, y: number) =>
  entities.find((entity) => entity.x === x && entity.y === y);
const belt = (x: number, y: number, rotation: number): Entity => createEntity(BUILDING_BANNER, x, y, rotation);
const junction = createEntity(BUILDING_JUNCTION, 5, 5);

describe('getJunctionFlow', () => {
  it('không có băng chuyền nào kề → null (đứng yên)', () => {
    expect(getJunctionFlow(junction, lookup([]))).toBeNull();
  });

  it('băng chuyền ở phía nào đổ vào thì dòng chảy đi theo chiều chạy của nó', () => {
    expect(getJunctionFlow(junction, lookup([belt(5, 4, 2)]))).toBe(2); // từ trên xuống
    expect(getJunctionFlow(junction, lookup([belt(5, 6, 0)]))).toBe(0); // từ dưới lên
    expect(getJunctionFlow(junction, lookup([belt(4, 5, 1)]))).toBe(1); // từ trái sang phải
    expect(getJunctionFlow(junction, lookup([belt(6, 5, 3)]))).toBe(3); // từ phải sang trái
  });

  it('router kề bên đổ hàng vào junction: dòng chảy đi ra xa router', () => {
    expect(getJunctionFlow(junction, lookup([createEntity(BUILDING_ROUTER, 5, 4)]))).toBe(2);
    expect(getJunctionFlow(junction, lookup([createEntity(BUILDING_ROUTER, 4, 5)]))).toBe(1);
  });

  it('băng chuyền chạy ra khỏi junction, đang xây, hoặc không phải băng chuyền thì không tính', () => {
    expect(getJunctionFlow(junction, lookup([belt(5, 4, 0)]))).toBeNull(); // chạy ngược ra xa
    expect(getJunctionFlow(junction, lookup([{ ...belt(5, 4, 2), constructing: true }]))).toBeNull();
    expect(getJunctionFlow(junction, lookup([createEntity(BUILDING_CORE, 5, 4)]))).toBeNull();
    expect(getJunctionFlow(junction, lookup([belt(3, 5, 1)]))).toBeNull(); // không kề
  });

  it('giao cắt: dòng dọc được ưu tiên hơn dòng ngang', () => {
    expect(getJunctionFlow(junction, lookup([belt(4, 5, 1), belt(5, 4, 2)]))).toBe(2);
  });
});
