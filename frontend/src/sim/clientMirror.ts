import { CONVEYOR_SPEED_TILES_PER_SECOND, isEnemyType, UNIT_DRONE } from '../config';
import type { SinkingItem } from '../logistics/sinkingItems';
import type { BuildQueues, Bullet, ConveyorItems, CoreResources, Entity, Point } from '../types';
import type { Snapshot, WireWave } from './snapshot';
import { bulletFromWire, fromWireEntity } from './snapshot';

export type ClientMirror = {
  entities: Entity[];
  conveyorItems: ConveyorItems;
  coreResources: CoreResources;
  bullets: Bullet[];
  buildQueues: BuildQueues;
  sinkingItems: SinkingItem[];
  wave: WireWave | null;
  elapsed: number;
  defeated: number;
  tick: number;
  targets: Map<number, Point>;
};

export type SnapshotChanges = {
  added: Entity[];
  removedIds: number[];
  cleared: boolean;
};

export function createClientMirror(): ClientMirror {
  return {
    entities: [],
    conveyorItems: new Map(),
    coreResources: new Map(),
    bullets: [],
    buildQueues: new Map(),
    sinkingItems: [],
    wave: null,
    elapsed: 0,
    defeated: 0,
    tick: 0,
    targets: new Map(),
  };
}

export function resetClientMirror(mirror: ClientMirror, entities: Entity[]): void {
  mirror.entities.length = 0;
  mirror.entities.push(...entities);
  mirror.conveyorItems.clear();
  mirror.coreResources.clear();
  mirror.bullets.length = 0;
  mirror.buildQueues.clear();
  mirror.sinkingItems.length = 0;
  mirror.targets.clear();
  mirror.wave = null;
  mirror.elapsed = 0;
  mirror.defeated = 0;
  mirror.tick = 0;
}

function isSmoothed(entity: Entity): boolean {
  return entity.type === UNIT_DRONE || isEnemyType(entity.type);
}

export function applySnapshot(mirror: ClientMirror, snapshot: Snapshot): SnapshotChanges {
  const changes: SnapshotChanges = { added: [], removedIds: [], cleared: false };
  if (snapshot.full) {
    changes.cleared = true;
    mirror.entities.length = 0;
    mirror.conveyorItems.clear();
    mirror.targets.clear();
  }
  const byId = new Map(mirror.entities.map((entity) => [entity.id, entity] as const));

  for (const id of snapshot.removed) {
    if (byId.delete(id)) {
      changes.removedIds.push(id);
    }
    mirror.conveyorItems.delete(id);
    mirror.targets.delete(id);
  }

  for (const wire of snapshot.entities) {
    const next = fromWireEntity(wire);
    const existing = byId.get(next.id);
    if (existing === undefined) {
      byId.set(next.id, next);
      changes.added.push(next);
      continue;
    }
    const smoothed = isSmoothed(next);
    const keepX = existing.x;
    const keepY = existing.y;
    for (const key of Object.keys(existing)) {
      delete (existing as Record<string, unknown>)[key];
    }
    Object.assign(existing, next);
    if (smoothed) {
      mirror.targets.set(existing.id, { x: next.x, y: next.y });
      existing.x = keepX;
      existing.y = keepY;
    }
  }
  mirror.entities.length = 0;
  mirror.entities.push(...byId.values());

  for (const [id, wireItems] of snapshot.items) {
    if (wireItems.length === 0) {
      mirror.conveyorItems.delete(id);
    } else {
      mirror.conveyorItems.set(
        id,
        wireItems.map(([type, progress, from]) => (from === undefined ? { type, progress } : { type, progress, from })),
      );
    }
  }

  const previousBullets = new Map(mirror.bullets.map((bullet) => [bullet.id, bullet] as const));
  mirror.bullets.length = 0;
  for (const row of snapshot.bullets) {
    mirror.bullets.push(bulletFromWire(row, previousBullets.get(row[0])));
  }

  mirror.coreResources.clear();
  for (const [item, amount] of snapshot.resources) {
    mirror.coreResources.set(item, amount);
  }

  if (snapshot.queues !== undefined) {
    mirror.buildQueues.clear();
    for (const [droneId, plans] of snapshot.queues) {
      mirror.buildQueues.set(droneId, plans);
    }
  }
  if (snapshot.wave !== undefined) {
    const { template, ...rest } = snapshot.wave;
    mirror.wave = { ...rest, template: template !== undefined ? template : (mirror.wave?.template ?? null) };
  }
  mirror.elapsed = snapshot.elapsed;
  mirror.defeated = snapshot.defeated;
  mirror.tick = snapshot.tick;

  for (const sunk of snapshot.events.sunk) {
    mirror.sinkingItems.push({
      block: { x: sunk.x, y: sunk.y },
      direction: sunk.direction,
      item: { type: sunk.type, progress: 0 },
    });
  }
  return changes;
}

const SMOOTHING_RATE = 22;
const SNAP_DISTANCE_TILES = 4;

export function smoothMovers(mirror: ClientMirror, deltaSeconds: number): void {
  const blend = 1 - Math.exp(-SMOOTHING_RATE * deltaSeconds);
  for (const entity of mirror.entities) {
    const target = mirror.targets.get(entity.id);
    if (target === undefined) {
      continue;
    }
    const dx = target.x - entity.x;
    const dy = target.y - entity.y;
    if (Math.hypot(dx, dy) > SNAP_DISTANCE_TILES) {
      entity.x = target.x;
      entity.y = target.y;
    } else {
      entity.x += dx * blend;
      entity.y += dy * blend;
    }
  }
  for (const bullet of mirror.bullets) {
    bullet.prevX = bullet.x;
    bullet.prevY = bullet.y;
    bullet.x += bullet.vx * deltaSeconds;
    bullet.y += bullet.vy * deltaSeconds;
  }
  for (let i = mirror.sinkingItems.length - 1; i >= 0; i--) {
    mirror.sinkingItems[i].item.progress += CONVEYOR_SPEED_TILES_PER_SECOND * deltaSeconds;
    if (mirror.sinkingItems[i].item.progress >= 1.5) {
      mirror.sinkingItems.splice(i, 1);
    }
  }
}

