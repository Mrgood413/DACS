import { BUILDING_CORE, ENEMY_BULLET, ENEMY_CORNER_RADIUS, ENV_WALL_NONE, getEnemyStat, TERRAIN_WATER, TILE_SIZE } from '../config';
import { getEntityCenter } from '../entity/getEntityCenter';
import { hasClearShot } from '../logistics/hasClearShot';
import { getBlockingBuildingAt } from '../pathfinding/findPath';
import { findRoute } from '../pathfinding/findRoute';
import type { Bullet, Entity, EnvironmentMap, Point } from '../types';

function roundCorner(enemy: Entity, entities: Entity[], map: EnvironmentMap): void {
  const path = enemy.enemyPath ?? [];
  const index = enemy.enemyPathIndex ?? 0;
  const previous = path[index - 1];
  const corner = path[index];
  const after = path[index + 1];
  if (previous === undefined || corner === undefined || after === undefined) {
    return;
  }
  if (Math.hypot(corner.x - enemy.x, corner.y - enemy.y) > ENEMY_CORNER_RADIUS) {
    return;
  }
  const inner = { x: previous.x + after.x - corner.x, y: previous.y + after.y - corner.y };
  const tile = inner.y * map.width + inner.x;
  if (
    map.terrain[tile] === TERRAIN_WATER ||
    map.wall[tile] !== ENV_WALL_NONE ||
    getBlockingBuildingAt(entities, inner.x, inner.y, enemy.id) !== undefined
  ) {
    return;
  }
  enemy.enemyPathIndex = index + 1;
}

export function getEnemySpeed(enemy: Entity): number {
  return getEnemyStat(enemy.type).speed;
}

export function getDistanceToEntityBounds(enemy: Entity, target: Entity): number {
  const enemyCenterX = enemy.x + enemy.width / 2;
  const enemyCenterY = enemy.y + enemy.height / 2;
  const nearestX = Math.max(target.x, Math.min(enemyCenterX, target.x + target.width));
  const nearestY = Math.max(target.y, Math.min(enemyCenterY, target.y + target.height));
  return Math.hypot(enemyCenterX - nearestX, enemyCenterY - nearestY);
}

export function canReach(enemy: Entity, target: Entity, map: EnvironmentMap): boolean {
  const { attackrange, bulletspeed } = getEnemyStat(enemy.type);
  return (
    getDistanceToEntityBounds(enemy, target) <= attackrange &&
    (bulletspeed === undefined || hasClearShot(map, getEntityCenter(enemy), getEntityCenter(target)))
  );
}

function shootBullet(
  enemy: Entity,
  target: Entity,
  damage: number,
  speed: number,
  bullets: Bullet[],
  nextBulletId: { current: number },
): void {
  const from = getEntityCenter(enemy);
  const to = getEntityCenter(target);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  bullets.push({
    id: nextBulletId.current++,
    x: from.x,
    y: from.y,
    prevX: from.x,
    prevY: from.y,
    vx: Math.cos(angle) * speed * TILE_SIZE,
    vy: Math.sin(angle) * speed * TILE_SIZE,
    targetId: target.id,
    damage,
    remainingDistance: Math.hypot(to.x - from.x, to.y - from.y) + TILE_SIZE,
    style: ENEMY_BULLET,
  });
}

/** Thứ quái đánh được ngay lúc này: nhà chính, hoặc công trình đầu tiên chắn trên đường đi. */
function findTarget(enemy: Entity, core: Entity, entities: Entity[], map: EnvironmentMap): Entity | undefined {
  if (canReach(enemy, core, map)) {
    return core;
  }
  const index = enemy.enemyPathIndex ?? 0;
  const lookAhead = Math.ceil(getEnemyStat(enemy.type).attackrange) + 1;
  for (const tile of (enemy.enemyPath ?? []).slice(index, index + lookAhead)) {
    const blocker = getBlockingBuildingAt(entities, tile.x, tile.y, enemy.id);
    if (blocker !== undefined) {
      return canReach(enemy, blocker, map) ? blocker : undefined;
    }
  }
  return undefined;
}

function startAttack(enemy: Entity, target: Entity): void {
  enemy.enemyTargetId = target.id;
  enemy.enemyState = 'attacking';
  enemy.enemyLastAttackTime = 0;
}

/** Công trình chắn đường mà còn lối khác gần đó thì đổi sang lối đó. */
function goAround(enemy: Entity, blocker: Entity, core: Entity, entities: Entity[], map: EnvironmentMap): boolean {
  const path = findRoute({ x: Math.round(enemy.x), y: Math.round(enemy.y) }, core, entities, map);
  const isBlocked = ({ x, y }: Point): boolean =>
    x >= blocker.x && x < blocker.x + blocker.width && y >= blocker.y && y < blocker.y + blocker.height;
  if (path === null || path.some(isBlocked)) {
    return false;
  }
  enemy.enemyPath = path;
  enemy.enemyPathIndex = 0;
  return true;
}

function seekPathToCore(enemy: Entity, core: Entity, entities: Entity[], map: EnvironmentMap): void {
  enemy.enemyTargetId = core.id;
  enemy.enemyState = 'seeking';
  const path = findRoute({ x: Math.round(enemy.x), y: Math.round(enemy.y) }, core, entities, map);
  if (path !== null) {
    enemy.enemyPath = path;
    enemy.enemyPathIndex = 0;
    enemy.enemyState = 'moving';
  }
  const target = findTarget(enemy, core, entities, map);
  if (target !== undefined) {
    startAttack(enemy, target);
  }
}

export function updateEnemyAI(
  enemy: Entity,
  entities: Entity[],
  map: EnvironmentMap,
  deltaSeconds: number,
  bullets: Bullet[] = [],
  nextBulletId: { current: number } = { current: 1 },
): number | null {
  const core = entities.find((e) => e.type === BUILDING_CORE);
  if (!core) {
    return null;
  }

  switch (enemy.enemyState) {
    case 'spawning': {
      const dir = enemy.enemySpawnDirection ?? { x: 0, y: 1 };
      enemy.enemyFacingAngle = Math.atan2(dir.y, dir.x);
      enemy.enemyState = 'entering';
      break;
    }

    case 'entering': {
      const dir = enemy.enemySpawnDirection ?? { x: 0, y: 1 };
      const step = getEnemySpeed(enemy) * deltaSeconds;
      enemy.enemyFacingAngle = Math.atan2(dir.y, dir.x);

      enemy.x += dir.x * step;
      enemy.y += dir.y * step;

      const lastX = map.width - 1;
      const lastY = map.height - 1;
      if (enemy.x >= 0 && enemy.x <= lastX && enemy.y >= 0 && enemy.y <= lastY) {
        enemy.x = dir.x < 0 ? lastX : enemy.x;
        enemy.y = dir.y < 0 ? lastY : enemy.y;
        seekPathToCore(enemy, core, entities, map);
      }
      break;
    }

    case 'seeking': {
      seekPathToCore(enemy, core, entities, map);
      break;
    }

    case 'moving': {
      const target = findTarget(enemy, core, entities, map);
      if (target !== undefined && (target === core || !goAround(enemy, target, core, entities, map))) {
        startAttack(enemy, target);
        break;
      }
      roundCorner(enemy, entities, map);
      const waypoint = enemy.enemyPathIndex ?? 0;
      const nextTile = enemy.enemyPath?.[waypoint];
      if (nextTile === undefined) {
        seekPathToCore(enemy, core, entities, map);
        break;
      }

      const dx = nextTile.x - enemy.x;
      const dy = nextTile.y - enemy.y;
      const distance = Math.hypot(dx, dy);
      const step = getEnemySpeed(enemy) * deltaSeconds;
      if (distance > 1e-4) {
        enemy.enemyFacingAngle = Math.atan2(dy, dx);
      }
      if (distance <= step) {
        enemy.x = nextTile.x;
        enemy.y = nextTile.y;
        enemy.enemyPathIndex = waypoint + 1;
      } else {
        enemy.x += (dx / distance) * step;
        enemy.y += (dy / distance) * step;
      }
      break;
    }

    case 'attacking': {
      const targetId = enemy.enemyTargetId ?? core.id;
      const target = entities.find((e) => e.id === targetId);
      if (!target || (target.hp <= 0 && !target.constructing)) {
        seekPathToCore(enemy, core, entities, map);
        enemy.enemyLastAttackTime = 0;
        break;
      }

      if (canReach(enemy, target, map)) {
        enemy.enemyFacingAngle = Math.atan2(
          target.y + target.height / 2 - (enemy.y + enemy.height / 2),
          target.x + target.width / 2 - (enemy.x + enemy.width / 2),
        );
        if (target.type === BUILDING_CORE && target.hp <= 0) {
          break;
        }
        enemy.enemyLastAttackTime = (enemy.enemyLastAttackTime ?? 0) + deltaSeconds;
        const stat = getEnemyStat(enemy.type);
        while (enemy.enemyLastAttackTime >= stat.delayattack) {
          enemy.enemyLastAttackTime -= stat.delayattack;
          const damage = Math.round(stat.damage * (enemy.enemyDamageScale ?? 1));
          if (stat.bulletspeed !== undefined) {
            shootBullet(enemy, target, damage, stat.bulletspeed, bullets, nextBulletId);
            continue;
          }
          target.hp = Math.max(0, target.hp - damage);
          if (target.type !== BUILDING_CORE && target.hp <= 0) {
            const idx = entities.indexOf(target);
            if (idx !== -1) {
              entities.splice(idx, 1);
            }
            seekPathToCore(enemy, core, entities, map);
            enemy.enemyLastAttackTime = 0;
            return target.id;
          }
          if (target.type === BUILDING_CORE && target.hp <= 0) {
            break;
          }
        }
      } else {
        seekPathToCore(enemy, core, entities, map);
      }
      break;
    }
  }

  return null;
}
