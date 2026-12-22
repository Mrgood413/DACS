import { TILE_SIZE } from '../config';
import type { BuildPlan, Bullet, ConveyorItem, Entity, Rect } from '../types';
import type { Wave, WaveRuntime } from '../spawn/types';
import type { GameState, SimEvents } from './gameState';

export type WireEntity = Record<string, unknown> & { id: number };

export type WireWave = {
  number: number;
  templateCount: number;
  template: Wave | null;
  runtime: WaveRuntime | null;
};

export type WireWaveUpdate = Omit<WireWave, 'template'> & { template?: Wave | null };

export type Snapshot = {
  t: 'snap';
  full: boolean;
  tick: number;
  outcome: GameState['outcome'];
  elapsed: number;
  defeated: number;
  resources: Array<[number, number]>;
  entities: WireEntity[];
  removed: number[];
  items: Array<[number, Array<[number, number, number?]>]>;
  bullets: Array<[number, number, number, number, number, number, number]>;
  queues?: Array<[number, BuildPlan[]]>;
  wave?: WireWaveUpdate;
  events: SimEvents;
};

const SERVER_ONLY_FIELDS = new Set([
  'aimSettle',
  'ammoCharge',
  'routerExtra',
  'routerArrivals',
  'enemyPath',
  'enemyPathIndex',
  'enemyTargetId',
  'enemyDamageScale',
  'enemySpawnNodeId',
  'enemySpawnDirection',
  'steered',
  'cooldown',
  'mineProgress',
  'returning',
]);

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function roundItem(item: ConveyorItem): [number, number, number?] {
  return item.from === undefined ? [item.type, round(item.progress)] : [item.type, round(item.progress), item.from];
}

export function toWireEntity(entity: Entity): WireEntity {
  const wire: WireEntity = { id: entity.id };
  for (const [key, value] of Object.entries(entity)) {
    if (SERVER_ONLY_FIELDS.has(key) || value === undefined) {
      continue;
    }
    if (typeof value === 'number') {
      wire[key] = round(value);
    } else if (value instanceof Map) {
      wire[key] = [...value.entries()].map(([k, v]) =>
        Array.isArray(v) ? [k, (v as ConveyorItem[]).map(roundItem)] : [k, v],
      );
    } else {
      wire[key] = value;
    }
  }
  return wire;
}

export function fromWireEntity(wire: WireEntity): Entity {
  const entity: Record<string, unknown> = { ...wire };
  if (Array.isArray(wire.junctionBuffers)) {
    entity.junctionBuffers = new Map(
      (wire.junctionBuffers as Array<[number, Array<[number, number, number?]>]>).map(([direction, lane]) => [
        direction,
        lane.map(([type, progress, from]) => (from === undefined ? { type, progress } : { type, progress, from })),
      ]),
    );
  }
  if (Array.isArray(wire.routerInventory)) {
    entity.routerInventory = new Map(wire.routerInventory as Array<[number, number]>);
  }
  return entity as unknown as Entity;
}

export type SnapshotEncoder = {
  encode(state: GameState, options?: { full?: boolean; view?: Rect | null }): Snapshot;
};

function inView(view: Rect | null | undefined, x: number, y: number): boolean {
  if (view === null || view === undefined) {
    return true;
  }
  return x >= view.x && x <= view.x + view.width && y >= view.y && y <= view.y + view.height;
}

export function createSnapshotEncoder(): SnapshotEncoder {
  const sentEntities = new Map<number, string>();
  const sentItems = new Map<number, string>();
  let sentQueues = '';
  let sentWave = '';
  let sentTemplateNumber = -1;

  return {
    encode(state, options = {}) {
      const full = options.full === true;
      if (full) {
        sentEntities.clear();
        sentItems.clear();
        sentQueues = '';
        sentWave = '';
        sentTemplateNumber = -1;
      }
      const view = options.view ?? null;

      const entities: WireEntity[] = [];
      const alive = new Set<number>();
      for (const entity of state.entities) {
        alive.add(entity.id);
        const wire = toWireEntity(entity);
        const key = JSON.stringify(wire);
        if (sentEntities.get(entity.id) !== key) {
          sentEntities.set(entity.id, key);
          entities.push(wire);
        }
      }
      const removed: number[] = [];
      for (const id of sentEntities.keys()) {
        if (!alive.has(id)) {
          sentEntities.delete(id);
          sentItems.delete(id);
          removed.push(id);
        }
      }

      const entityById = new Map(state.entities.map((entity) => [entity.id, entity] as const));
      const items: Snapshot['items'] = [];
      for (const [id, list] of state.conveyorItems) {
        const owner = entityById.get(id);
        if (owner === undefined || !inView(view, owner.x, owner.y)) {
          continue;
        }
        if (list.length === 0 && !sentItems.has(id)) {
          continue;
        }
        const wireItems = list.map(roundItem);
        const key = JSON.stringify(wireItems);
        if (sentItems.get(id) !== key) {
          sentItems.set(id, key);
          items.push([id, wireItems]);
        }
      }
      for (const id of [...sentItems.keys()]) {
        if (!state.conveyorItems.has(id)) {
          sentItems.delete(id);
          items.push([id, []]);
        }
      }

      const bullets: Snapshot['bullets'] = [];
      for (const bullet of state.bullets) {
        if (inView(view, bullet.x / TILE_SIZE, bullet.y / TILE_SIZE)) {
          bullets.push([
            bullet.id,
            round(bullet.x),
            round(bullet.y),
            round(bullet.vx),
            round(bullet.vy),
            bullet.color,
            round(bullet.remainingDistance),
          ]);
        }
      }

      const snapshot: Snapshot = {
        t: 'snap',
        full,
        tick: state.tick,
        outcome: state.outcome,
        elapsed: round(state.elapsedSeconds),
        defeated: state.enemiesDefeated,
        resources: [...state.coreResources.entries()],
        entities,
        removed,
        items,
        bullets,
        events: state.events,
      };

      const queues = [...state.buildQueues.entries()];
      const queuesKey = JSON.stringify(queues);
      if (queuesKey !== sentQueues) {
        sentQueues = queuesKey;
        snapshot.queues = queues;
      }
      const wave: WireWaveUpdate = {
        number: state.waveNumber,
        templateCount: state.waveTemplates.length,
        runtime: state.waveRuntime,
      };
      if (sentTemplateNumber !== state.waveNumber) {
        wave.template = state.waveTemplate;
      }
      const waveKey = JSON.stringify(wave);
      if (waveKey !== sentWave) {
        sentWave = waveKey;
        sentTemplateNumber = state.waveNumber;
        snapshot.wave = wave;
      }
      return snapshot;
    },
  };
}

export function bulletFromWire(row: Snapshot['bullets'][number], previous?: Bullet): Bullet {
  const [id, x, y, vx, vy, color, remainingDistance] = row;
  return {
    id,
    x,
    y,
    prevX: previous?.x ?? x,
    prevY: previous?.y ?? y,
    vx,
    vy,
    targetId: 0,
    damage: 0,
    remainingDistance,
    color,
  };
}
