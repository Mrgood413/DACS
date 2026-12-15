import type { EnemyKind } from '../config';
import type { Entity, Point } from '../types';

export type WaveId = number;
export type SpawnGroupId = number;
export type SpawnNodeGroupId = number;
export type SpawnNodeId = number;

export type SpawnNodeSelectionRule =
  | { kind: 'roundRobin' }
  | { kind: 'random' }
  | { kind: 'fixedOrder'; nodeOrder: SpawnNodeId[] };

export interface DarkZone {
  center: Point;
  radius: number;
  visual: { color: number; alpha: number };
}

export interface SpawnNode {
  id: SpawnNodeId;
  position: Point;
  inwardDirection: Point;
  darkZone: DarkZone;
}

export interface SpawnNodeGroup {
  id: SpawnNodeGroupId;
  nodes: SpawnNode[];
  selectionRule: SpawnNodeSelectionRule;
}

export interface EnemyBatchEntry {
  enemyType: EnemyKind;
  count: number;
}

export interface SpawnGroup {
  id: SpawnGroupId;
  enemyType: EnemyKind;
  totalCount: number;
  batchSize: number;
  intervalSeconds: number;
  spawnNodeGroupId: SpawnNodeGroupId;
  entries?: EnemyBatchEntry[];
}

export interface Wave {
  id: WaveId;
  spawnGroups: SpawnGroup[];
  interWaveIntervalSeconds: number;
  preWaveDelaySeconds: number;
  interGroupIntervalSeconds?: number;
}

export interface SpawnNodeGroupRuntime {
  id: SpawnNodeGroupId;
  nextNodeIndex: number;
}

export interface SpawnGroupRuntime {
  id: SpawnGroupId;
  spawnedCount: number;
  accumulator: number;
  completed: boolean;
}

export interface WaveRuntime {
  id: WaveId;
  currentGroupIndex: number;
  completed: boolean;
  interWaveAccumulator: number;
  preWaveAccumulator: number;
  waitingBeforeFirstWave: boolean;
  waitingBetweenGroups: boolean;
  interGroupAccumulator: number;
}

export type EnemySpawnState =
  | 'spawning'
  | 'entering'
  | 'seeking'
  | 'moving'
  | 'attacking';

export interface EnemySpawnInfo {
  spawnNodeId: SpawnNodeId;
  spawnState: EnemySpawnState;
  enteringStartTime?: number;
}
