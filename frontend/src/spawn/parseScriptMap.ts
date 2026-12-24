import { ENEMY_UNITS, type EnemyKind } from '../config';
import { isActiveWave } from './waveMath';
import { readArray, readNumber, readObject, readPositive, readPositiveInt } from './readJson';
import type { Difficulty, GrowthRule, ScriptMap, SpawnGroupRule, SpawnNodeRule } from './types';

const CHECKED_WAVES = 1000;

function readUnit(value: unknown, label: string): EnemyKind {
  if (typeof value !== 'string' || !Object.hasOwn(ENEMY_UNITS, value)) {
    throw new Error(`${label}: không có đơn vị "${String(value)}".`);
  }
  return value as EnemyKind;
}

export function parseScriptMap(raw: unknown, spawnFrameCount: number): ScriptMap {
  const data = readObject(raw, 'scriptmap', ['wavespawn', 'startlevel', 'wavetime', 'score']);
  const waveSpawn = readObject(data.wavespawn, 'wavespawn', ['spawngroup', 'spawnnode', 'waveend']);
  const waveEnd = readObject(waveSpawn.waveend, 'waveend', ['number']);
  const waveTime = readObject(data.wavetime, 'wavetime', ['first', 'space']);
  const score = readObject(data.score, 'score', ['base', 'par', 'lose', 'floor']);

  const groups = readArray(waveSpawn.spawngroup, 'spawngroup').map((rawGroup, index): SpawnGroupRule => {
    const label = `spawngroup #${index + 1}`;
    const group = readObject(rawGroup, label, ['typeunit', 'begin', 'space', 'amount', 'scaling', 'max']);
    return {
      unit: readUnit(group.typeunit, label),
      begin: readPositiveInt(group.begin ?? 1, `${label} begin`),
      space: readPositiveInt(group.space ?? 1, `${label} space`),
      amount: readPositiveInt(group.amount ?? 1, `${label} amount`),
      scaling: group.scaling === undefined ? null : readPositive(group.scaling, `${label} scaling`),
      max: group.max === undefined ? null : readPositiveInt(group.max, `${label} max`),
    };
  });

  const nodes = readArray(waveSpawn.spawnnode, 'spawnnode').map((rawNode, index): SpawnNodeRule => {
    const label = `spawnnode #${index + 1}`;
    const node = readObject(rawNode, label, ['node', 'begin', 'space', 'take']);
    const nodeNumber = readPositiveInt(node.node, `${label} node`);
    if (nodeNumber > spawnFrameCount) {
      throw new Error(`${label}: node ${nodeNumber} không có, map chỉ có ${spawnFrameCount} khung spawnnode.`);
    }
    return {
      nodeNumber,
      begin: readPositiveInt(node.begin ?? 1, `${label} begin`),
      space: readPositiveInt(node.space ?? 1, `${label} space`),
      take: node.take === undefined ? null : readPositive(node.take, `${label} take`),
    };
  });
  if (new Set(nodes.map((node) => node.nodeNumber)).size !== nodes.length) {
    throw new Error('spawnnode có node bị trùng.');
  }
  nodes.sort((a, b) => a.nodeNumber - b.nodeNumber);
  for (let wave = 1; wave <= CHECKED_WAVES; wave++) {
    if (!nodes.some((node) => isActiveWave(node, wave))) {
      throw new Error(`Wave ${wave} không có spawnnode nào hoạt động.`);
    }
  }

  return {
    groups,
    nodes,
    waveEnd: readPositiveInt(waveEnd.number, 'waveend number'),
    startLevel: readNumber(data.startlevel ?? 0, 'startlevel'),
    firstWaveSeconds: readNumber(waveTime.first, 'wavetime first'),
    waveSpaceSeconds: readPositive(waveTime.space, 'wavetime space'),
    score: {
      base: readNumber(score.base ?? 1000, 'score base'),
      par: readNumber(score.par, 'score par'),
      lose: readNumber(score.lose ?? 2, 'score lose'),
      floor: readNumber(score.floor ?? 50, 'score floor'),
    },
  };
}

function readGrowth(raw: unknown, label: string): GrowthRule | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const rule = readObject(raw, label, ['begin', 'space', 'add', 'cap']);
  return {
    begin: readPositiveInt(rule.begin ?? 1, `${label} begin`),
    space: readPositiveInt(rule.space ?? 1, `${label} space`),
    add: readNumber(rule.add, `${label} add`),
    cap: rule.cap === undefined ? null : readNumber(rule.cap, `${label} cap`),
  };
}

export function parseDifficulty(raw: unknown): Difficulty {
  const difficulty: Difficulty = {};
  for (const [name, rawUnit] of Object.entries(readObject(raw, 'difficulty'))) {
    const unit = readObject(rawUnit, `difficulty ${name}`, ['hp', 'damage', 'max']);
    difficulty[readUnit(name, 'difficulty')] = {
      hp: readGrowth(unit.hp, `difficulty ${name} hp`),
      damage: readGrowth(unit.damage, `difficulty ${name} damage`),
      max: readGrowth(unit.max, `difficulty ${name} max`),
    };
  }
  return difficulty;
}
