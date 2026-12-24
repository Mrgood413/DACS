import type { EnemyKind } from '../config';
import type { Point } from '../types';

export type SpawnNode = {
  id: number;
  position: Point;
  inwardDirection: Point;
};

export type SpawnNodeGroup = {
  id: number;
  nodes: SpawnNode[];
};

export type SpawnGroupRule = {
  unit: EnemyKind;
  begin: number;
  space: number;
  amount: number;
  scaling: number | null;
  max: number | null;
};

export type SpawnNodeRule = {
  nodeNumber: number;
  begin: number;
  space: number;
  take: number | null;
};

export type ScoreRule = {
  base: number;
  par: number;
  lose: number;
  floor: number;
};

export type ScriptMap = {
  groups: SpawnGroupRule[];
  nodes: SpawnNodeRule[];
  waveEnd: number;
  startLevel: number;
  firstWaveSeconds: number;
  waveSpaceSeconds: number;
  score: ScoreRule;
};

export type GrowthRule = {
  begin: number;
  space: number;
  add: number;
  cap: number | null;
};

export type UnitDifficulty = {
  hp?: GrowthRule;
  damage?: GrowthRule;
  max?: GrowthRule;
};

export type Difficulty = Partial<Record<EnemyKind, UnitDifficulty>>;

export type QueuedEnemy = { unit: EnemyKind; level: number };
