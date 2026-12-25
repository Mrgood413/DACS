import type { Entity, ItemType } from '../types';

/** Các hướng item được ra, thử theo thứ tự: đúng item hoặc chưa chọn thì đi thẳng, item khác luân phiên hai bên. */
export function getSorterOutputs(sorter: Pick<Entity, 'rotation' | 'filterItem' | 'sorterSide'>, item: ItemType): number[] {
  if (sorter.filterItem === undefined || sorter.filterItem === item) {
    return [sorter.rotation];
  }
  const side = sorter.sorterSide ?? 1;
  return [(sorter.rotation + side) % 4, (sorter.rotation + 4 - side) % 4];
}
