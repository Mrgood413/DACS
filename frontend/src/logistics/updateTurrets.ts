import {
  BUILDING_ELECTRIC_TURRET,
  BUILDING_TURRET,
  ELECTRIC_CHAIN_RANGE,
  ELECTRIC_CHAIN_TARGETS,
  ELECTRIC_TURRET_DAMAGE,
  ELECTRIC_TURRET_FIRE_INTERVAL,
  ELECTRIC_TURRET_RANGE,
  isEnemyType,
  TILE_SIZE,
  TURRET_BULLET_COLOR,
  TURRET_BULLET_SPEED,
  TURRET_DAMAGE,
  TURRET_FIRE_INTERVAL,
  TURRET_RANGE,
  TURRET_RETARGET_ANGLE,
  TURRET_TURN_SECONDS,
} from '../config';
import { getEntityCenter } from '../entity/getEntityCenter';
import type { Bullet, Entity, EntityType, EnvironmentMap, Point } from '../types';
import { hasClearShot } from './hasClearShot';

/** Một phát đạn vừa rời nòng: tâm trụ và góc bắn (dùng cho chớp đầu nòng). */
export type MuzzleShot = { x: number; y: number; angle: number };

/** Một phát sét: điểm đầu là tâm trụ, các điểm sau là kẻ địch bị lan tới theo thứ tự. */
export type ChainStrike = { points: Point[]; enemyIds: number[] };

export type TurretUpdate = {
  muzzles: MuzzleShot[];
  chains: ChainStrike[];
  /** Kẻ địch chết vì sét (đã được xoá khỏi entities). */
  deadIds: number[];
};

/** Thông tin một phát bắn của trụ súng (dùng cho hiệu ứng đạn bay). */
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

/**
 * Tìm enemy còn sống gần trụ súng nhất trong tầm của loại trụ đó.
 * @param turret Thực thể trụ súng.
 * @param bugs Danh sách các enemy hiện có.
 * @returns Enemy gần nhất trong tầm, hoặc undefined nếu không có mục tiêu hợp lệ.
 */
export function findNearestTargetInRange(turret: Entity, bugs: Entity[]): Entity | undefined {
  const center = getEntityCenter(turret);
  const range = turret.type === BUILDING_ELECTRIC_TURRET ? ELECTRIC_TURRET_RANGE : TURRET_RANGE;
  const maxDistancePx = range * TILE_SIZE;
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

/** Chọn chuỗi mục tiêu của sét: bắt đầu từ first rồi lần lượt nhảy sang kẻ gần nhất chưa bị đánh. */
function findChainTargets(first: Entity, bugs: Entity[]): Entity[] {
  const chain = [first];
  while (chain.length < ELECTRIC_CHAIN_TARGETS) {
    const from = getEntityCenter(chain[chain.length - 1]);
    let next: Entity | undefined;
    let nextDist = ELECTRIC_CHAIN_RANGE * TILE_SIZE;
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

/**
 * Cập nhật trụ súng: hạ hồi chiêu, xoay về kẻ địch gần nhất trong tầm rồi bắn khi sẵn sàng.
 * - Trụ súng đạn: tốn 1 đạn, bắn viên đạn gây TURRET_DAMAGE.
 * - Trụ điện: không dùng đạn, cần điện (hồi chiêu chạy theo powerEfficiency); sét gây ELECTRIC_TURRET_DAMAGE
 *   lên tối đa ELECTRIC_CHAIN_TARGETS kẻ địch.
 * @param entities Danh sách thực thể (sửa ammo/cooldown/turretAimAngle của trụ tại chỗ).
 * @param deltaSeconds Thời gian khung hình (giây).
 * @param bullets Danh sách đạn đang bay (tuỳ chọn; trụ bắn sẽ đẩy đạn mới vào mảng này).
 * @param nextBulletId Bộ đếm id đạn (tuỳ chọn).
 * @param map Truyền map thì trụ súng đạn chỉ chọn kẻ địch không bị tường địa hình chắn.
 */
export function updateTurrets(
  entities: Entity[],
  deltaSeconds: number,
  bullets: Bullet[] = [],
  nextBulletId: { current: number } = { current: 1 },
  map?: EnvironmentMap,
): TurretUpdate {
  const result: TurretUpdate = { muzzles: [], chains: [], deadIds: [] };
  const turrets = entities.filter(
    (entity) =>
      (entity.type === BUILDING_TURRET || entity.type === BUILDING_ELECTRIC_TURRET) && !entity.constructing,
  );
  const bugs = entities.filter((entity) => isEnemyType(entity.type) && entity.hp > 0);
  const bulletSpeedPx = TURRET_BULLET_SPEED * TILE_SIZE;
  const maxRangePx = (TURRET_RANGE + 1) * TILE_SIZE;

  for (const turret of turrets) {
    const electric = turret.type === BUILDING_ELECTRIC_TURRET;
    const power = electric ? (turret.powerEfficiency ?? 0) : 1;
    turret.cooldown = Math.max(0, (turret.cooldown ?? 0) - deltaSeconds * power);
    // Đạn bị tường chắn nên trụ súng chọn kẻ gần nhất có đường bắn thông; sét thì không bị chắn.
    const visible =
      map === undefined || electric
        ? bugs
        : bugs.filter((bug) => hasClearShot(map, getEntityCenter(turret), getEntityCenter(bug)));
    const target = findNearestTargetInRange(turret, visible);
    if (target === undefined) {
      continue;
    }

    const center = getEntityCenter(turret);
    const targetCenter = getEntityCenter(target);
    const angle = Math.atan2(targetCenter.y - center.y, targetCenter.x - center.x);
    turret.aimSettle = Math.max(0, (turret.aimSettle ?? 0) - deltaSeconds);
    // Đổi sang mục tiêu lệch hẳn hướng thì đầu súng cần thời gian xoay tới rồi mới bắn.
    if (turret.type === BUILDING_TURRET && turret.turretAimAngle !== undefined) {
      const turn = angle - turret.turretAimAngle;
      if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > TURRET_RETARGET_ANGLE) {
        turret.aimSettle = TURRET_TURN_SECONDS;
      }
    }
    turret.turretAimAngle = angle;

    const ready = electric ? power > 0 : (turret.ammo ?? 0) > 0;
    if (turret.aimSettle > 0 || turret.cooldown > 0 || !ready) {
      continue;
    }

    if (!electric) {
      turret.ammo = (turret.ammo ?? 0) - 1;
    }
    turret.cooldown = electric ? ELECTRIC_TURRET_FIRE_INTERVAL : TURRET_FIRE_INTERVAL;
    turret.shotCount = (turret.shotCount ?? 0) + 1;

    if (turret.type === BUILDING_ELECTRIC_TURRET) {
      const hit = findChainTargets(target, bugs);
      result.chains.push({
        points: [center, ...hit.map((bug) => getEntityCenter(bug))],
        enemyIds: hit.map((bug) => bug.id),
      });
      for (const bug of hit) {
        bug.hp = Math.max(0, bug.hp - ELECTRIC_TURRET_DAMAGE);
        if (bug.hp <= 0) {
          result.deadIds.push(bug.id);
        }
      }
      continue;
    }

    result.muzzles.push({ x: center.x, y: center.y, angle });
    const muzzleOffset = TILE_SIZE * 0.45;
    const spawnX = center.x + Math.cos(angle) * muzzleOffset;
    const spawnY = center.y + Math.sin(angle) * muzzleOffset;
    bullets.push({
      id: nextBulletId.current++,
      x: spawnX,
      y: spawnY,
      prevX: spawnX,
      prevY: spawnY,
      vx: Math.cos(angle) * bulletSpeedPx,
      vy: Math.sin(angle) * bulletSpeedPx,
      targetId: target.id,
      damage: TURRET_DAMAGE,
      remainingDistance: maxRangePx,
      color: TURRET_BULLET_COLOR,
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
