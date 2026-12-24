import { ENEMY_UNITS, MAX_ENEMY_RADIUS } from '../config';
import { createEnemy } from '../entity/createEnemy';
import type { Entity, Point } from '../types';
import { getGrowthScale } from './waveMath';
import type { Difficulty, QueuedEnemy, SpawnNodeGroup } from './types';

const SCAN_STEP = 0.25;
const HALF_TILE = 0.5;
const EPSILON = 1e-6;
export const MAX_QUEUE_LENGTH = 200;

export type StripBody = { center: number; radius: number };

export type SpawnStrip = {
  inward: Point;
  edge: number;
  segments: Array<{ start: number; end: number }>;
};

export function createSpawnStrip(group: SpawnNodeGroup): SpawnStrip {
  const { inwardDirection: inward, position } = group.nodes[0];
  const horizontal = inward.y !== 0;
  const segments: SpawnStrip['segments'] = [];
  for (const tile of group.nodes.map((node) => (horizontal ? node.position.x : node.position.y)).sort((a, b) => a - b)) {
    const last = segments[segments.length - 1];
    if (last !== undefined && last.end === tile) {
      last.end = tile + 1;
    } else {
      segments.push({ start: tile, end: tile + 1 });
    }
  }
  const outside = horizontal ? position.y : position.x;
  return { inward, edge: outside < 0 ? 0 : outside, segments };
}

export function findFreeSpot(strip: SpawnStrip, radius: number, bodies: StripBody[]): number | null {
  const margin = Math.max(radius, HALF_TILE);
  for (const { start, end } of strip.segments) {
    const middle = (start + end) / 2;
    const first = Math.min(start + margin, middle);
    const last = Math.max(end - margin, middle);
    for (let center = first; center <= last + EPSILON; center += SCAN_STEP) {
      if (bodies.every((body) => Math.abs(body.center - center) >= body.radius + radius - EPSILON)) {
        return center;
      }
    }
  }
  return null;
}

function getStripBodies(strip: SpawnStrip, enemies: Entity[]): StripBody[] {
  const horizontal = strip.inward.y !== 0;
  const bodies: StripBody[] = [];
  for (const enemy of enemies) {
    const inStrip =
      (enemy.enemyState === 'spawning' || enemy.enemyState === 'entering') &&
      enemy.enemySpawnDirection?.x === strip.inward.x &&
      enemy.enemySpawnDirection.y === strip.inward.y;
    if (inStrip) {
      bodies.push({ center: (horizontal ? enemy.x : enemy.y) + HALF_TILE, radius: enemy.enemyRadius ?? HALF_TILE });
    }
  }
  return bodies;
}

function spawnQueuedEnemy(
  entities: Entity[],
  strip: SpawnStrip,
  center: number,
  queued: QueuedEnemy,
  spawnNodeId: number,
  difficulty: Difficulty,
): Entity {
  const { type, radius } = ENEMY_UNITS[queued.unit];
  const depth = Math.max(HALF_TILE, radius + MAX_ENEMY_RADIUS - HALF_TILE);
  const outside = strip.edge - (strip.inward.x + strip.inward.y) * depth - HALF_TILE;
  const along = center - HALF_TILE;
  const [x, y] = strip.inward.y !== 0 ? [along, outside] : [outside, along];
  const enemy = createEnemy(entities, x, y, spawnNodeId, type);
  const rules = difficulty[queued.unit];
  enemy.maxHp = Math.round(enemy.maxHp * getGrowthScale(rules?.hp, queued.level));
  enemy.hp = enemy.maxHp;
  enemy.enemyDamageScale = getGrowthScale(rules?.damage, queued.level);
  enemy.enemyRadius = radius;
  enemy.enemySpawnDirection = { ...strip.inward };
  enemy.enemyFacingAngle = Math.atan2(strip.inward.y, strip.inward.x);
  entities.push(enemy);
  return enemy;
}

export function drainSpawnQueue(
  queue: QueuedEnemy[],
  strip: SpawnStrip,
  spawnNodeId: number,
  entities: Entity[],
  difficulty: Difficulty,
): void {
  if (queue.length === 0) {
    return;
  }
  const bodies = getStripBodies(strip, entities);
  while (queue.length > 0) {
    const { radius } = ENEMY_UNITS[queue[0].unit];
    const center = findFreeSpot(strip, radius, bodies);
    if (center === null) {
      return;
    }
    spawnQueuedEnemy(entities, strip, center, queue[0], spawnNodeId, difficulty);
    bodies.push({ center, radius });
    queue.shift();
  }
}
