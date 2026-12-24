import { describe, expect, it } from 'vitest';
import { ITEM_COPPER, ITEM_IRON } from '../config';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import type { ScriptMap } from '../spawn/types';
import { completeMap, createMatch, getLiveScore, getMatchSummary, goToNextMap, type MapBundle } from './matchProgress';

const script: ScriptMap = {
  groups: [{ unit: 'spider', begin: 1, space: 1, amount: 1, scaling: null, max: null }],
  nodes: [{ nodeNumber: 1, begin: 1, space: 1, take: null }],
  waveEnd: 3,
  startLevel: 0,
  firstWaveSeconds: 5,
  waveSpaceSeconds: 5,
  score: { base: 1000, par: 100, lose: 2, floor: 50 },
};
const bundle: MapBundle = {
  map: {
    environment: createEnvironmentMap(20, 20),
    corePosition: { x: 10, y: 10 },
    spawnNodeGroups: [{ id: 1, nodes: [{ id: 1, position: { x: -1, y: 5 }, inwardDirection: { x: 1, y: 0 } }] }],
  },
  script,
  difficulty: {},
};
const bundles = new Map([['a', bundle], ['b', bundle]]);
const scoring = { items: { copper: 1, iron: 2 }, wave: 100 };

describe('tiến trình trận', () => {
  it('sinh tồn: qua map mới sạch, giữ tổng điểm và thời gian, map thua 0 điểm', () => {
    const match = createMatch({ mode: 'survival', mapIds: ['a', 'b'], bundles, scoring, cheat: false });
    Object.assign(match.state, { elapsedSeconds: 700, waveNumber: 3, enemiesDefeated: 4 });
    match.state.delivered.set(ITEM_COPPER, 600).set(ITEM_IRON, 200);
    match.state.coreResources.set(ITEM_COPPER, 600);

    expect(getLiveScore(match)).toBe(800);
    expect(completeMap(match)).toEqual({ mapName: 'a', resourceScore: 1000, timeFactor: 0.8, score: 1600, durationSeconds: 700 });
    expect(goToNextMap(match)).toBe(true);
    expect(match.state.coreResources.size).toBe(0);
    Object.assign(match.state, { elapsedSeconds: 50, waveNumber: 2, enemiesDefeated: 1 });
    match.state.delivered.set(ITEM_COPPER, 9999);

    expect(getMatchSummary(match)).toMatchObject({
      mapsCompleted: 1,
      mapCount: 2,
      mapReached: 'b',
      waveReached: 2,
      enemiesDefeated: 5,
      durationSeconds: 750,
      score: 1600,
    });
    completeMap(match);
    expect(goToNextMap(match)).toBe(false);
  });

  it('vô tận: điểm = wave đã qua x điểm wave + tài nguyên cả trận', () => {
    const match = createMatch({ mode: 'endless', mapIds: ['b'], bundles, scoring, cheat: false });
    expect(getMatchSummary(match).score).toBe(0);
    match.state.waveNumber = 6;
    match.state.delivered.set(ITEM_IRON, 30);
    expect(getMatchSummary(match)).toMatchObject({ mapReached: 'b', mapsCompleted: 0, score: 560, mapScores: [] });
    expect(getLiveScore(match)).toBe(560);
  });
});
