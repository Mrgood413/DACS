import { Graphics } from 'pixi.js';
import type { Container } from 'pixi.js';
import {
  BUILDING_BANNER,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_POWER_NODE,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  DEFAULT_MAX_HP,
  ELECTRIC_TURRET_RANGE,
  POWER_LINE_COLOR_ACTIVE,
  POWER_NODE_RANGE,
  TILE_SIZE,
  TURRET_RANGE,
  UNBUILDABLE_TILE_ALPHA,
  UNBUILDABLE_TILE_COLOR,
} from '../config';
import { drawEntity } from '../entity/drawEntity';
import type { ArtLookup } from '../entity/drawEntity';
import { getEntityCenter } from '../entity/getEntityCenter';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import { getNextEntityId } from '../entity/getNextEntityId';
import { getConveyorDirection } from '../logistics/getConveyorDirection';
import { getLinkPath } from '../logistics/drawPowerLines';
import { computePowerGrid } from '../logistics/updatePowerGrid';
import type { BuildGhost, Entity, EntityType, EnvironmentMap } from '../types';

/**
 * Xoá nội dung cũ rồi vẽ các bóng công trình mờ (hàng chờ xây, hoặc xem trước dưới con trỏ).
 * Bóng không hợp lệ (ghost.valid = false) thì tô đỏ đè lên toàn bộ khối của nó.
 * Chỉ gọi khi danh sách bóng thay đổi. container phải nằm trong lớp thế giới (di chuyển theo camera).
 * @param container Container dùng riêng cho nhóm bóng này.
 * @param ghosts Danh sách bóng.
 * @param alpha Độ mờ của bóng (BUILD_PLAN_ALPHA hoặc BUILD_PREVIEW_ALPHA); ô đỏ dùng độ mờ riêng.
 * @param getArt Tra ảnh theo khoá (tuỳ chọn).
 * @param showRange Hiện vòng tròn tầm bắn 10 ô cho trụ súng khi xem trước vị trí đặt.
 */
export function drawBuildGhosts(
  container: Container,
  ghosts: BuildGhost[],
  alpha: number,
  getArt?: ArtLookup,
  showRange = false,
  powerEntities?: Entity[],
  powerMap?: EnvironmentMap,
): void {
  for (const child of container.removeChildren()) {
    child.destroy({ children: true });
  }

  const rangeRings = showRange ? new Graphics() : null;
  let hasRangeRing = false;
  const blockedMarks = new Graphics();
  const actionOverlay = new Graphics();
  // Mũi tên chỉ hướng chạy của băng chuyền khi còn ở giai đoạn lên kế hoạch/xem trước (không có trên băng đã xây).
  const directionArrows = new Graphics();
  let hasDirectionArrow = false;
  let hasActionOverlay = false;

  for (const ghost of ghosts) {
    if (ghost.action === 'deconstruct' || ghost.action === 'repair') {
      const { width, height } = getEntityDefinition(ghost.type);
      const px = ghost.x * TILE_SIZE;
      const py = ghost.y * TILE_SIZE;
      const pw = width * TILE_SIZE;
      const ph = height * TILE_SIZE;
      const color = ghost.action === 'deconstruct' ? 0xff5b5b : 0x6ee06e;

      if (ghost.valid) {
        actionOverlay.rect(px, py, pw, ph).fill({ color, alpha: alpha * 0.45 });
        actionOverlay.rect(px + 1, py + 1, pw - 2, ph - 2).stroke({ width: 2, color, alpha: 0.9 });
        const pad = Math.max(5, Math.min(pw, ph) * 0.25);
        if (ghost.action === 'deconstruct') {
          actionOverlay
            .moveTo(px + pad, py + pad)
            .lineTo(px + pw - pad, py + ph - pad)
            .moveTo(px + pw - pad, py + pad)
            .lineTo(px + pad, py + ph - pad)
            .stroke({ width: 2.5, color, alpha: 0.95 });
        } else {
          const cx = px + pw / 2;
          const cy = py + ph / 2;
          actionOverlay
            .moveTo(cx, py + pad)
            .lineTo(cx, py + ph - pad)
            .moveTo(px + pad, cy)
            .lineTo(px + pw - pad, cy)
            .stroke({ width: 2.5, color, alpha: 0.95 });
        }
      } else {
        actionOverlay.rect(px + 1, py + 1, pw - 2, ph - 2).stroke({ width: 1.5, color, alpha: 0.65 });
      }
      hasActionOverlay = true;
      continue;
    }

    const entity = toGhostEntity(ghost);
    const view = drawEntity(entity, getArt);
    view.position.set(ghost.x * TILE_SIZE, ghost.y * TILE_SIZE);
    view.alpha = alpha;
    container.addChild(view);

    if (ghost.type === BUILDING_BANNER) {
      drawDirectionArrow(directionArrows, (ghost.x + 0.5) * TILE_SIZE, (ghost.y + 0.5) * TILE_SIZE, ghost.rotation);
      hasDirectionArrow = true;
    }

    if (rangeRings !== null && (ghost.type === BUILDING_TURRET || ghost.type === BUILDING_ELECTRIC_TURRET)) {
      const cx = (ghost.x + entity.width / 2) * TILE_SIZE;
      const cy = (ghost.y + entity.height / 2) * TILE_SIZE;
      const radius = (ghost.type === BUILDING_ELECTRIC_TURRET ? ELECTRIC_TURRET_RANGE : TURRET_RANGE) * TILE_SIZE;
      const color = ghost.type === BUILDING_ELECTRIC_TURRET ? 0x35d2e0 : 0xffd37f;
      rangeRings.circle(cx, cy, radius).fill({ color, alpha: 0.06 });
      rangeRings.circle(cx, cy, radius).stroke({ width: 1.5, color, alpha: 0.55 });
      hasRangeRing = true;
    }

    if (rangeRings !== null && ghost.type === BUILDING_POWER_NODE) {
      const cx = (ghost.x + entity.width / 2) * TILE_SIZE;
      const cy = (ghost.y + entity.height / 2) * TILE_SIZE;
      const radius = POWER_NODE_RANGE * TILE_SIZE;
      rangeRings.circle(cx, cy, radius).fill({ color: POWER_LINE_COLOR_ACTIVE, alpha: 0.05 });
      rangeRings.circle(cx, cy, radius).stroke({ width: 1.5, color: POWER_LINE_COLOR_ACTIVE, alpha: 0.5 });
      hasRangeRing = true;
    }

    if (
      rangeRings !== null &&
      ghost.valid &&
      powerEntities !== undefined &&
      (ghost.type === BUILDING_POWER_NODE ||
        ghost.type === BUILDING_WINDMILL ||
        ghost.type === BUILDING_ELECTRIC_TURRET)
    ) {
      const ghostEntity: Entity = { ...entity };
      // Tính thử lưới điện như thể bóng đã xây xong (id mới nhất) rồi vẽ những dây sẽ được thêm.
      ghostEntity.id = getNextEntityId(powerEntities);
      const all = [...powerEntities, ghostEntity];
      const before = new Set(computePowerGrid(powerEntities, powerMap).state.links.map((link) => `${link.fromId}-${link.toId}`));
      for (const link of computePowerGrid(all, powerMap).state.links) {
        const from = all.find((candidate) => candidate.id === link.fromId);
        const to = all.find((candidate) => candidate.id === link.toId);
        if (from !== undefined && to !== undefined && !before.has(`${link.fromId}-${link.toId}`)) {
          const path = getLinkPath(link.route, from, to);
          const oc = getEntityCenter(to);
          rangeRings.moveTo(path[0].x, path[0].y);
          for (const point of path.slice(1)) {
            rangeRings.lineTo(point.x, point.y);
          }
          rangeRings.stroke({ width: 2, color: POWER_LINE_COLOR_ACTIVE, alpha: 0.75 });
          rangeRings.circle(oc.x, oc.y, 3).fill({ color: POWER_LINE_COLOR_ACTIVE, alpha: 0.8 });
          hasRangeRing = true;
        }
      }
    }

    // Không đặt được → tô đỏ cả khối (công trình 2×2 đỏ đủ 4 ô), dù chỉ một ô bị chặn.
    if (!ghost.valid) {
      blockedMarks
        .rect(ghost.x * TILE_SIZE, ghost.y * TILE_SIZE, entity.width * TILE_SIZE, entity.height * TILE_SIZE)
        .fill({ color: UNBUILDABLE_TILE_COLOR, alpha: UNBUILDABLE_TILE_ALPHA });
    }
  }

  if (hasActionOverlay) {
    container.addChild(actionOverlay);
  } else {
    actionOverlay.destroy();
  }

  if (hasDirectionArrow) {
    container.addChild(directionArrows);
  } else {
    directionArrows.destroy();
  }

  if (rangeRings !== null) {
    if (hasRangeRing) {
      container.addChild(rangeRings);
    } else {
      rangeRings.destroy();
    }
  }

  // Lớp đỏ nằm trên cùng để luôn nhìn thấy. Không có bóng nào không hợp lệ thì không thêm.
  if (ghosts.some((ghost) => ghost.action !== 'deconstruct' && ghost.action !== 'repair' && !ghost.valid)) {
    container.addChild(blockedMarks);
  } else {
    blockedMarks.destroy();
  }
}

/**
 * Dựng dữ liệu thực thể tạm để vẽ bóng. Không dùng createEntity vì bóng không hợp lệ có thể nằm ở toạ độ âm.
 * @param ghost Bóng cần vẽ.
 * @returns Entity chỉ dùng để vẽ, không đưa vào danh sách thực thể.
 */
function toGhostEntity(ghost: BuildGhost): Entity {
  const { width, height } = getEntityDefinition(ghost.type);
  return {
    id: 0,
    type: ghost.type,
    x: ghost.x,
    y: ghost.y,
    width,
    height,
    rotation: ghost.rotation,
    hp: DEFAULT_MAX_HP,
    maxHp: DEFAULT_MAX_HP,
    constructing: false,
  };
}

/**
 * Vẽ mũi tên chữ V (viền tối + nét vàng) ở tâm ô, chỉ về hướng chạy của băng chuyền.
 * @param graphics Nơi vẽ.
 * @param cx Toạ độ x tâm ô (px thế giới).
 * @param cy Toạ độ y tâm ô (px thế giới).
 * @param rotation Hướng băng chuyền (0 = lên, 1 = phải, 2 = xuống, 3 = trái).
 */
function drawDirectionArrow(graphics: Graphics, cx: number, cy: number, rotation: number): void {
  const dir = getConveyorDirection(rotation);
  const perp = { x: -dir.y, y: dir.x };
  const tip = { x: cx + dir.x * 7, y: cy + dir.y * 7 };
  const armA = { x: cx - dir.x * 5 + perp.x * 7, y: cy - dir.y * 5 + perp.y * 7 };
  const armB = { x: cx - dir.x * 5 - perp.x * 7, y: cy - dir.y * 5 - perp.y * 7 };
  for (const [width, color] of [[5, 0x13161c], [2.5, 0xffd37f]] as const) {
    graphics
      .moveTo(armA.x, armA.y)
      .lineTo(tip.x, tip.y)
      .lineTo(armB.x, armB.y)
      .stroke({ width, color, cap: 'round', join: 'round' });
  }
}
