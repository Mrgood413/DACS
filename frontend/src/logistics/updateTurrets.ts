import {
  BUILDING_TURRET_2,
  ENV_WALL_NONE,
  isEnemyType,
  LASER_CHARGE_SECONDS,
  LASER_HALF_WIDTH,
  TILE_SIZE,
  TURRET_AIM_TOLERANCE,
  TURRET_STATS,
} from '../config';
import { getEntityCenter } from '../entity/getEntityCenter';
import type { Bullet, BulletStyle, Entity, EntityType, EnvironmentMap, Point } from '../types';
import { hasClearShot } from './hasClearShot';

export type MuzzleShot = { x: number; y: number; angle: number; scale: number };

export type ChainStrike = { points: Point[]; enemyIds: number[] };

/** Tia laser bắn từ tâm trụ, dài `length` px, trúng mọi kẻ thù trên đường thẳng. */
export type LaserBeam = { x: number; y: number; angle: number; length: number; hits: Point[]; enemyIds: number[] };

export type TurretUpdate = {
  /** ID các trụ laser vừa bắt đầu nạp. */
  charges: number[];
  beams: LaserBeam[];
  muzzles: MuzzleShot[];
  chains: ChainStrike[];
  deadIds: number[];
};

export type TurretShot = {
  turretId: number;
  turretType: EntityType;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  targetId: number;
  damage: number;
  killed: boolean;
};

export function findNearestTargetInRange(turret: Entity, bugs: Entity[]): Entity | undefined {
  const center = getEntityCenter(turret);
  const maxDistancePx = TURRET_STATS[turret.type].range * TILE_SIZE;
  let nearest: Entity | undefined;
  let nearestDist = Infinity;

  for (const bug of bugs) {
    if (bug.hp <= 0) {
      continue;
    }
    const target = getEntityCenter(bug);
    const dist = Math.hypot(target.x - center.x, target.y - center.y);
    if (dist <= maxDistancePx && dist < nearestDist) {
      nearest = bug;
      nearestDist = dist;
    }
  }

  return nearest;
}

function findChainTargets(first: Entity, bugs: Entity[], targets: number, range: number): Entity[] {
  const chain = [first];
  while (chain.length < targets) {
    const from = getEntityCenter(chain[chain.length - 1]);
    let next: Entity | undefined;
    let nextDist = range * TILE_SIZE;
    for (const bug of bugs) {
      if (bug.hp <= 0 || chain.includes(bug)) {
        continue;
      }
      const center = getEntityCenter(bug);
      const dist = Math.hypot(center.x - from.x, center.y - from.y);
      if (dist <= nextDist) {
        next = bug;
        nextDist = dist;
      }
    }
    if (next === undefined) {
      break;
    }
    chain.push(next);
  }
  return chain;
}

const BARREL_OFFSET = 6;
const RAY_STEP = TILE_SIZE / 8;

function shortestTurn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function turnTowards(turret: Entity, angle: number, limit: number): boolean {
  const current = turret.turretAimAngle ?? -Math.PI / 2;
  const turn = shortestTurn(current, angle);
  turret.turretAimAngle = shortestTurn(0, current + Math.max(-limit, Math.min(limit, turn)));
  return Math.abs(shortestTurn(turret.turretAimAngle, angle)) <= TURRET_AIM_TOLERANCE;
}

function getRayLength(from: Point, angle: number, maxLength: number, map: EnvironmentMap | undefined): number {
  if (map === undefined) {
    return maxLength;
  }
  for (let length = 0; length < maxLength; length += RAY_STEP) {
    const x = Math.floor((from.x + Math.cos(angle) * length) / TILE_SIZE);
    const y = Math.floor((from.y + Math.sin(angle) * length) / TILE_SIZE);
    if (x >= 0 && y >= 0 && x < map.width && y < map.height && map.wall[y * map.width + x] !== ENV_WALL_NONE) {
      return length;
    }
  }
  return maxLength;
}

function shootLaser(turret: Entity, bugs: Entity[], map: EnvironmentMap | undefined, result: TurretUpdate): void {
  const { range, damage } = TURRET_STATS[turret.type];
  const { x, y } = getEntityCenter(turret);
  const angle = turret.turretAimAngle ?? -Math.PI / 2;
  const beam: LaserBeam = { x, y, angle, length: getRayLength({ x, y }, angle, range * TILE_SIZE, map), hits: [], enemyIds: [] };
  for (const bug of bugs) {
    const center = getEntityCenter(bug);
    const along = (center.x - x) * Math.cos(angle) + (center.y - y) * Math.sin(angle);
    const aside = Math.abs((center.y - y) * Math.cos(angle) - (center.x - x) * Math.sin(angle));
    const reach = ((bug.enemyRadius ?? bug.width / 2) + LASER_HALF_WIDTH) * TILE_SIZE;
    if (bug.hp <= 0 || along < 0 || along > beam.length || aside > reach) {
      continue;
    }
    beam.hits.push(center);
    beam.enemyIds.push(bug.id);
    damageBug(bug, damage, result);
  }
  result.beams.push(beam);
}

function damageBug(bug: Entity, damage: number, result: TurretUpdate): void {
  bug.hp = Math.max(0, bug.hp - damage);
  if (bug.hp <= 0) {
    result.deadIds.push(bug.id);
  }
}

export function updateTurrets(
  entities: Entity[],
  deltaSeconds: number,
  bullets: Bullet[] = [],
  nextBulletId: { current: number } = { current: 1 },
  map?: EnvironmentMap,
): TurretUpdate {
  const result: TurretUpdate = { charges: [], beams: [], muzzles: [], chains: [], deadIds: [] };
  const turrets = entities.filter((entity) => TURRET_STATS[entity.type] !== undefined && !entity.constructing);
  const bugs = entities.filter((entity) => isEnemyType(entity.type) && entity.hp > 0);

  for (const turret of turrets) {
    const stat = TURRET_STATS[turret.type];
    const power = stat.kind === 'bullet' ? 1 : (turret.powerEfficiency ?? 0);
    turret.cooldown = Math.max(0, (turret.cooldown ?? 0) - deltaSeconds * power);
    const center = getEntityCenter(turret);
    const visible =
      map === undefined || stat.kind === 'electric'
        ? bugs
        : bugs.filter((bug) => hasClearShot(map, center, getEntityCenter(bug)));
    const target = findNearestTargetInRange(turret, visible);
    let aligned = false;
    if (target !== undefined) {
      const targetCenter = getEntityCenter(target);
      const angle = Math.atan2(targetCenter.y - center.y, targetCenter.x - center.x);
      aligned = turnTowards(turret, angle, stat.kind === 'electric' ? Infinity : stat.turnSpeed * deltaSeconds);
    }

    if (turret.laserCharge !== undefined) {
      turret.laserCharge -= deltaSeconds;
      if (turret.laserCharge <= 1e-9) {
        turret.laserCharge = undefined;
        shootLaser(turret, bugs, map, result);
      }
      continue;
    }

    const ammoCost = stat.kind === 'bullet' ? [...stat.ammo.values()].reduce((sum, amount) => sum + amount, 0) : 0;
    const ready = stat.kind === 'bullet' ? (turret.ammo ?? 0) >= ammoCost : power > 0;
    if (target === undefined || !aligned || turret.cooldown > 1e-9 || !ready) {
      continue;
    }
    turret.cooldown = stat.interval;
    turret.shotCount = (turret.shotCount ?? 0) + 1;

    if (stat.kind === 'laser') {
      turret.laserCharge = LASER_CHARGE_SECONDS;
      result.charges.push(turret.id);
      continue;
    }

    if (stat.kind === 'electric') {
      const hit = findChainTargets(target, bugs, stat.targets, stat.chainRange);
      result.chains.push({
        points: [center, ...hit.map((bug) => getEntityCenter(bug))],
        enemyIds: hit.map((bug) => bug.id),
      });
      for (const bug of hit) {
        damageBug(bug, stat.damage, result);
      }
      continue;
    }

    turret.ammo = (turret.ammo ?? 0) - ammoCost;
    const angle = turret.turretAimAngle ?? 0;
    const double = turret.type === BUILDING_TURRET_2;
    const style: BulletStyle = double ? 1 : 0;
    const scale = turret.width;
    const side = double ? (turret.shotCount % 2 === 1 ? -BARREL_OFFSET : BARREL_OFFSET) : 0;
    const barrelX = center.x - Math.sin(angle) * side;
    const barrelY = center.y + Math.cos(angle) * side;
    result.muzzles.push({ x: barrelX, y: barrelY, angle, scale });
    const muzzleOffset = TILE_SIZE * 0.45 * scale;
    const spawnX = barrelX + Math.cos(angle) * muzzleOffset;
    const spawnY = barrelY + Math.sin(angle) * muzzleOffset;
    bullets.push({
      id: nextBulletId.current++,
      x: spawnX,
      y: spawnY,
      prevX: spawnX,
      prevY: spawnY,
      vx: Math.cos(angle) * stat.bulletSpeed * TILE_SIZE,
      vy: Math.sin(angle) * stat.bulletSpeed * TILE_SIZE,
      targetId: target.id,
      damage: stat.damage,
      remainingDistance: (stat.range + 1) * TILE_SIZE,
      style,
    });
  }

  if (result.deadIds.length > 0) {
    const dead = new Set(result.deadIds);
    for (let i = entities.length - 1; i >= 0; i--) {
      if (dead.has(entities[i].id)) {
        entities.splice(i, 1);
      }
    }
  }
  return result;
}
