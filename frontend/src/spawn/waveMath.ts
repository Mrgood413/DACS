import type { EnemyKind } from '../config';
import type { Difficulty, GrowthRule, ScriptMap, SpawnGroupRule, SpawnNodeRule } from './types';

const EPSILON = 1e-9;

export function isActiveWave(rule: { begin: number; space: number }, wave: number): boolean {
  return wave >= rule.begin && (wave - rule.begin) % rule.space === 0;
}

function getGrowth(rule: GrowthRule | undefined, wave: number): number {
  if (rule === undefined || wave < rule.begin) {
    return 0;
  }
  return (Math.floor((wave - rule.begin) / rule.space) + 1) * rule.add;
}

export function getGrowthScale(rule: GrowthRule | undefined, wave: number): number {
  return 1 + Math.min(rule?.cap ?? Infinity, getGrowth(rule, wave)) / 100;
}

export function getUnitCount(group: SpawnGroupRule, difficulty: Difficulty, wave: number): number {
  if (!isActiveWave(group, wave)) {
    return 0;
  }
  const maxRule = difficulty[group.unit]?.max;
  const limit = Math.min(maxRule?.cap ?? Infinity, (group.max ?? Infinity) + getGrowth(maxRule, wave));
  const extra = group.scaling === null ? 0 : Math.floor((wave - group.begin) / group.scaling + EPSILON);
  return Math.floor(Math.min(limit, group.amount + extra));
}

function getShares(nodes: SpawnNodeRule[]): number[] {
  const given = nodes.reduce((sum, node) => sum + (node.take ?? 0), 0);
  const blankCount = nodes.filter((node) => node.take === null).length;
  const blankTake = blankCount === 0 ? 0 : Math.max(0, 100 - given) / blankCount;
  const total = given + blankTake * blankCount;
  return nodes.map((node) => (node.take ?? blankTake) / total);
}

export type NodeAllocation = { nodeNumber: number; units: Array<{ unit: EnemyKind; count: number }> };

export function allocateWave(script: ScriptMap, difficulty: Difficulty, wave: number): NodeAllocation[] {
  const nodes = script.nodes.filter((node) => isActiveWave(node, wave));
  const shares = getShares(nodes);
  const counts = script.groups.map((group) => getUnitCount(group, difficulty, wave));
  const total = counts.reduce((sum, count) => sum + count, 0);
  const given = counts.map((count) => shares.map((share) => Math.floor(count * share + EPSILON)));
  const received = nodes.map((_, node) => given.reduce((sum, row) => sum + row[node], 0));

  counts.forEach((count, group) => {
    let left = count - given[group].reduce((sum, value) => sum + value, 0);
    for (; left > 0 && nodes.length > 0; left--) {
      let best = 0;
      for (let node = 1; node < nodes.length; node++) {
        if (total * shares[node] - received[node] > total * shares[best] - received[best] + EPSILON) {
          best = node;
        }
      }
      given[group][best]++;
      received[best]++;
    }
  });

  return nodes.map((node, index) => ({
    nodeNumber: node.nodeNumber,
    units: script.groups
      .map((group, groupIndex) => ({ unit: group.unit, count: given[groupIndex][index] }))
      .filter((entry) => entry.count > 0),
  }));
}
