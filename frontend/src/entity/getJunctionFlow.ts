import { BUILDING_BANNER, BUILDING_ROUTER } from '../config';
import { getConveyorDirection } from '../logistics/getConveyorDirection';
import type { Entity } from '../types';

/** Bốn ô kề: [dx, dy] theo thứ tự ưu tiên trên → dưới → trái → phải (dòng dọc được ưu tiên hơn dòng ngang). */
const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

/**
 * Hướng dòng chảy của junction theo các băng chuyền đang đổ vào nó.
 * Junction cho vật phẩm đi thẳng qua, nên băng chuyền ở phía nào đổ vào thì dòng chảy đi sang phía đối diện.
 * Chỉ tính băng chuyền đã xây xong và đang hướng về junction; không có thì xét router kề bên (đẩy hàng ra mọi phía).
 * Không có gì đổ vào → null (đứng yên).
 * Nhiều băng đổ vào cùng lúc (giao cắt) thì lấy theo thứ tự ưu tiên trên, dưới, trái, phải.
 * @param junction Junction cần xét.
 * @param findConveyorAt Tra băng chuyền ở ô (x, y).
 * @returns 0 = lên, 1 = phải, 2 = xuống, 3 = trái, hoặc null.
 */
export function getJunctionFlow(
  junction: Pick<Entity, 'x' | 'y'>,
  findConveyorAt: (x: number, y: number) => Entity | undefined,
): number | null {
  for (const [dx, dy] of NEIGHBOURS) {
    const source = findConveyorAt(junction.x + dx, junction.y + dy);
    if (source === undefined || source.type !== BUILDING_BANNER || source.constructing) {
      continue;
    }
    const dir = getConveyorDirection(source.rotation);
    if (source.x + dir.x === junction.x && source.y + dir.y === junction.y) {
      // Chiều chạy của băng chuyền đã là hướng dòng chảy qua junction.
      return dir.y === 1 ? 2 : dir.y === -1 ? 0 : dir.x === 1 ? 1 : 3;
    }
  }
  for (const [dx, dy] of NEIGHBOURS) {
    const source = findConveyorAt(junction.x + dx, junction.y + dy);
    if (source !== undefined && source.type === BUILDING_ROUTER && !source.constructing) {
      return dy === -1 ? 2 : dy === 1 ? 0 : dx === -1 ? 1 : 3;
    }
  }
  return null;
}
