import { BUILDING_ROUTER } from '../config';
import type { Entity } from '../types';

/**
 * Tiến độ ban đầu của vật phẩm khi sang ô mới. Băng chuyền / junction đưa hàng tới đúng mép ô (0);
 * router giữ hàng ở giữa nó nên ô nhận phải tính cả nửa ô còn lại (−0.5), nếu không hàng sẽ nhảy cóc.
 */
export function getEntryProgress(source: Pick<Entity, 'type'>): number {
  return source.type === BUILDING_ROUTER ? -0.5 : 0;
}
