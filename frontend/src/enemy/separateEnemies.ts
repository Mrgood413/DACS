import { BUILDING_CORE, ENV_WALL_NONE, isEnemyType, TERRAIN_WATER } from '../config';
import { getEntityDefinition } from '../entity/getEntityDefinition';
import { findRoute } from '../pathfinding/findRoute';
import type { Entity, EnvironmentMap, Point } from '../types';
import { canReach } from './enemyAI';

/** Hai quái được sát nhau tới mức này (tỉ lệ của tổng bán kính) rồi mới đẩy nhau. */
const CONTACT_RATIO = 0.8;
/** Mỗi giây đẩy ra bao nhiêu lần phần đang đè nhau. */
const PUSH_RATE = 10;
const MAX_PUSH_SPEED = 3;
const GOLDEN_ANGLE = 2.4;

const getRadius = (enemy: Entity): number => enemy.enemyRadius ?? enemy.width / 2;
const getTile = (enemy: Entity): Point => ({
  x: Math.floor(enemy.x + enemy.width / 2),
  y: Math.floor(enemy.y + enemy.height / 2),
});

function getBuildingTiles(entities: Entity[], map: EnvironmentMap): Set<number> {
  const tiles = new Set<number>();
  for (const entity of entities) {
    if (entity.type !== BUILDING_CORE && getEntityDefinition(entity.type).group !== 'Architecture') {
      continue;
    }
    for (let y = entity.y; y < entity.y + entity.height; y++) {
      for (let x = entity.x; x < entity.x + entity.width; x++) {
        tiles.add(y * map.width + x);
      }
    }
  }
  return tiles;
}

/** Con đang đi mà bị con đang đánh chắn trước mặt thì trượt sang bên để vòng qua. */
function getSidestep(enemy: Entity, blocker: Entity, dx: number, dy: number): Point {
  const facing = enemy.enemyFacingAngle ?? 0;
  const heading = { x: Math.cos(facing), y: Math.sin(facing) };
  if (enemy.enemyState !== 'moving' || blocker.enemyState !== 'attacking' || heading.x * dx + heading.y * dy <= 0) {
    return { x: 0, y: 0 };
  }
  const cross = heading.x * dy - heading.y * dx;
  const side = Math.abs(cross) < 0.05 ? (enemy.id % 2 === 0 ? 1 : -1) : Math.sign(cross);
  const length = Math.hypot(dx, dy) || 1;
  return { x: (dy / length) * side, y: (-dx / length) * side };
}

/** Lực đẩy của từng cặp đang đè nhau; con to nặng hơn nên bị đẩy ít hơn. */
function getPushes(enemies: Entity[]): Map<Entity, Point> {
  const pushes = new Map<Entity, Point>();
  const add = (enemy: Entity, x: number, y: number): void => {
    const push = pushes.get(enemy) ?? { x: 0, y: 0 };
    pushes.set(enemy, { x: push.x + x, y: push.y + y });
  };
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      const dx = b.x + b.width / 2 - a.x - a.width / 2;
      const dy = b.y + b.height / 2 - a.y - a.height / 2;
      const reach = (getRadius(a) + getRadius(b)) * CONTACT_RATIO;
      const distance = Math.hypot(dx, dy);
      if (distance >= reach) {
        continue;
      }
      const angle = distance < 1e-3 ? a.id * GOLDEN_ANGLE : Math.atan2(dy, dx);
      const overlap = reach - distance;
      const weightA = getRadius(a) ** 2;
      const weightB = getRadius(b) ** 2;
      const shareA = (overlap * weightB) / (weightA + weightB);
      const shareB = overlap - shareA;
      const sideA = getSidestep(a, b, dx, dy);
      const sideB = getSidestep(b, a, -dx, -dy);
      add(a, (sideA.x - Math.cos(angle)) * shareA, (sideA.y - Math.sin(angle)) * shareA);
      add(b, (sideB.x + Math.cos(angle)) * shareB, (sideB.y + Math.sin(angle)) * shareB);
    }
  }
  return pushes;
}

/** Đang ở ô nào thì đi tiếp từ ô đó: không chen vào giữa ô, không cắt xuyên tường khi bị đẩy lệch đường. */
function continueFromTile(enemy: Entity, core: Entity, entities: Entity[], map: EnvironmentMap): void {
  const tile = getTile(enemy);
  const steps = enemy.enemyPath ?? [];
  const next = steps[enemy.enemyPathIndex ?? 0];
  if (next !== undefined && Math.abs(next.x - tile.x) + Math.abs(next.y - tile.y) === 1) {
    return;
  }
  const index = steps.findIndex((step) => step.x === tile.x && step.y === tile.y);
  if (index !== -1) {
    enemy.enemyPathIndex = index + 1;
    return;
  }
  const path = findRoute(tile, core, entities, map);
  if (path !== null) {
    enemy.enemyPath = path;
    enemy.enemyPathIndex = 0;
  }
}

/** Đẩy các quái đang đè lên nhau ra xa, không đẩy vào tường, nước hay công trình. */
export function separateEnemies(entities: Entity[], map: EnvironmentMap, deltaSeconds: number): void {
  const core = entities.find((entity) => entity.type === BUILDING_CORE);
  if (core === undefined) {
    return;
  }
  const pushes = getPushes(
    entities.filter(
      ({ type, enemyState }) => isEnemyType(type) && enemyState !== 'spawning' && enemyState !== 'entering',
    ),
  );
  if (pushes.size === 0) {
    return;
  }
  const buildings = getBuildingTiles(entities, map);

  for (const [enemy, push] of pushes) {
    const { x, y } = enemy;
    const length = Math.hypot(push.x, push.y);
    if (length === 0) {
      continue;
    }
    const scale = Math.min(length * Math.min(1, PUSH_RATE * deltaSeconds), MAX_PUSH_SPEED * deltaSeconds) / length;
    const target =
      enemy.enemyState === 'attacking' ? entities.find((entity) => entity.id === enemy.enemyTargetId) : undefined;

    const tryMove = (moveX: number, moveY: number): boolean => {
      enemy.x = x + moveX;
      enemy.y = y + moveY;
      const tile = getTile(enemy);
      const index = tile.y * map.width + tile.x;
      const isOpen =
        enemy.x >= 0 && enemy.x <= map.width - 1 && enemy.y >= 0 && enemy.y <= map.height - 1 &&
        map.terrain[index] !== TERRAIN_WATER &&
        map.wall[index] === ENV_WALL_NONE &&
        !buildings.has(index);
      if (isOpen && (target === undefined || canReach(enemy, target, map))) {
        return true;
      }
      enemy.x = x;
      enemy.y = y;
      return false;
    };
    const moveX = push.x * scale;
    const moveY = push.y * scale;
    if (!tryMove(moveX, moveY) && !tryMove(moveX, 0)) {
      tryMove(0, moveY);
    }
    if (enemy.enemyState === 'moving') {
      continueFromTile(enemy, core, entities, map);
    }
  }
}
