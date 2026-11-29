import type { Graphics } from 'pixi.js';
import { POWER_LINE_COLOR_ACTIVE, POWER_LINE_COLOR_IDLE } from '../config';
import { getEntityCenter } from '../entity/getEntityCenter';
import type { Entity, PowerLink } from '../types';

/**
 * Vẽ dây nối điện giữa các trụ cột nối điện, cối xay gió và trụ súng điện.
 * Dây đang có nguồn phát sáng vàng cam; dây chưa nối tới cối xay gió hiện màu xám mảnh.
 */
export function drawPowerLines(graphics: Graphics, links: PowerLink[], entities: Entity[]): void {
  graphics.clear();
  if (links.length === 0) {
    return;
  }

  const byId = new Map<number, Entity>();
  for (const entity of entities) {
    byId.set(entity.id, entity);
  }

  for (const link of links) {
    const a = byId.get(link.fromId);
    const b = byId.get(link.toId);
    if (a === undefined || b === undefined) {
      continue;
    }
    const ca = getEntityCenter(a);
    const cb = getEntityCenter(b);
    const color = link.active ? POWER_LINE_COLOR_ACTIVE : POWER_LINE_COLOR_IDLE;
    const alpha = link.active ? 0.78 : 0.45;
    const width = link.active ? 2.2 : 1.5;

    graphics.moveTo(ca.x, ca.y).lineTo(cb.x, cb.y).stroke({ width, color, alpha });
    graphics.circle(ca.x, ca.y, 2.5).fill({ color, alpha });
    graphics.circle(cb.x, cb.y, 2.5).fill({ color, alpha });
  }
}
