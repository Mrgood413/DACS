import { readArray, readNumber, readObject } from '../spawn/readJson';
import type { ScoreRule } from '../spawn/types';

export type Modes = { survival: string[]; endless: string[] };
export type Scoring = { items: Record<string, number>; wave: number };

function readMapIds(raw: unknown, label: string, knownMapIds: string[]): string[] {
  return readArray(raw, label).map((id) => {
    if (typeof id !== 'string' || !knownMapIds.includes(id)) {
      throw new Error(`${label}: không có map "${String(id)}".`);
    }
    return id;
  });
}

export function parseModes(raw: unknown, knownMapIds: string[]): Modes {
  const data = readObject(raw, 'modes', ['survival', 'endless']);
  return {
    survival: readMapIds(data.survival, 'modes survival', knownMapIds),
    endless: readMapIds(data.endless, 'modes endless', knownMapIds),
  };
}

export function parseScoring(raw: unknown): Scoring {
  const data = readObject(raw, 'scoring', ['items', 'wave']);
  const items = readObject(data.items, 'scoring items');
  return {
    items: Object.fromEntries(
      Object.entries(items).map(([name, points]) => [name, readNumber(points, `scoring items ${name}`)]),
    ),
    wave: readNumber(data.wave, 'scoring wave'),
  };
}

export function getResourceScore(delivered: Record<string, number>, scoring: Scoring): number {
  return Object.entries(delivered).reduce((sum, [name, amount]) => sum + amount * (scoring.items[name] ?? 0), 0);
}

export function getTimeFactor(rule: ScoreRule, seconds: number): number {
  const minutesOver = Math.max(0, seconds - rule.par) / 60;
  return Math.max(rule.floor / 100, 1 - (rule.lose / 100) * minutesOver);
}

export function getSurvivalMapScore(rule: ScoreRule, resourceScore: number, seconds: number): number {
  return Math.round((rule.base + resourceScore) * getTimeFactor(rule, seconds));
}

export function getEndlessScore(scoring: Scoring, wavesPassed: number, resourceScore: number): number {
  return Math.round(wavesPassed * scoring.wave + resourceScore);
}
