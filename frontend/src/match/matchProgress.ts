import { ITEM_NAMES } from '../config';
import type { ParsedTiledMap } from '../map/parseTiledMap';
import { createGameState, type GameMode, type GameState } from '../sim/gameState';
import type { Difficulty, ScriptMap } from '../spawn/types';
import { getEndlessScore, getResourceScore, getSurvivalMapScore, getTimeFactor, type Scoring } from './matchRules';

export type MapBundle = { map: ParsedTiledMap; script: ScriptMap; difficulty: Difficulty };

export type MapScore = {
  mapName: string;
  resourceScore: number;
  timeFactor: number;
  score: number;
  durationSeconds: number;
};

export type Match = {
  mode: GameMode;
  mapIds: string[];
  mapIndex: number;
  bundles: Map<string, MapBundle>;
  scoring: Scoring;
  cheat: boolean;
  state: GameState;
  mapScores: MapScore[];
  finishedSeconds: number;
  finishedDefeated: number;
};

export type MatchSummary = {
  mode: GameMode;
  mapsCompleted: number;
  mapCount: number;
  mapReached: string;
  waveReached: number;
  totalWaves: number;
  enemiesDefeated: number;
  durationSeconds: number;
  score: number;
  mapScores: MapScore[];
};

function getBundle(bundles: Map<string, MapBundle>, mapId: string): MapBundle {
  const bundle = bundles.get(mapId);
  if (bundle === undefined) {
    throw new Error(`Map "${mapId}" không tồn tại.`);
  }
  return bundle;
}

function createMapState(bundle: MapBundle, mode: GameMode, cheat: boolean): GameState {
  const { map, script, difficulty } = bundle;
  return createGameState({
    mode,
    map: map.environment,
    corePosition: map.corePosition,
    spawnNodeGroups: map.spawnNodeGroups,
    script,
    difficulty,
    cheat,
  });
}

export function createMatch(
  options: Pick<Match, 'mode' | 'mapIds' | 'bundles' | 'scoring' | 'cheat'>,
): Match {
  return {
    ...options,
    mapIndex: 0,
    state: createMapState(getBundle(options.bundles, options.mapIds[0]), options.mode, options.cheat),
    mapScores: [],
    finishedSeconds: 0,
    finishedDefeated: 0,
  };
}

function getStateResourceScore(match: Match): number {
  const delivered = [...match.state.delivered].map(([item, amount]) => [ITEM_NAMES[item], amount] as const);
  return getResourceScore(Object.fromEntries(delivered), match.scoring);
}

export function getLiveScore(match: Match): number {
  if (match.mode === 'endless') {
    return getMatchSummary(match).score;
  }
  const { script, elapsedSeconds } = match.state;
  return getMatchSummary(match).score + Math.round(getStateResourceScore(match) * getTimeFactor(script.score, elapsedSeconds));
}

export function completeMap(match: Match): MapScore {
  const { state } = match;
  const rule = state.script.score;
  const resourceScore = getStateResourceScore(match);
  const mapScore: MapScore = {
    mapName: match.mapIds[match.mapIndex],
    resourceScore,
    timeFactor: getTimeFactor(rule, state.elapsedSeconds),
    score: getSurvivalMapScore(rule, resourceScore, state.elapsedSeconds),
    durationSeconds: Math.floor(state.elapsedSeconds),
  };
  match.mapScores.push(mapScore);
  return mapScore;
}

export function goToNextMap(match: Match): boolean {
  const nextId = match.mapIds[match.mapIndex + 1];
  if (nextId === undefined) {
    return false;
  }
  match.finishedSeconds += match.state.elapsedSeconds;
  match.finishedDefeated += match.state.enemiesDefeated;
  match.mapIndex += 1;
  match.state = createMapState(getBundle(match.bundles, nextId), match.mode, match.cheat);
  return true;
}

export function getMatchSummary(match: Match): MatchSummary {
  const { state, mode, mapScores } = match;
  return {
    mode,
    mapsCompleted: mapScores.length,
    mapCount: match.mapIds.length,
    mapReached: match.mapIds[match.mapIndex],
    waveReached: state.waveNumber,
    totalWaves: state.script.waveEnd,
    enemiesDefeated: match.finishedDefeated + state.enemiesDefeated,
    durationSeconds: Math.floor(match.finishedSeconds + state.elapsedSeconds),
    score:
      mode === 'survival'
        ? mapScores.reduce((sum, map) => sum + map.score, 0)
        : getEndlessScore(match.scoring, Math.max(0, state.waveNumber - 1), getStateResourceScore(match)),
    mapScores,
  };
}
