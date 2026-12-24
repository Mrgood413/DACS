import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerTypeScriptResolver } from './registerTs.js';

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

export async function loadMapBundle(bundleDir) {
  registerTypeScriptResolver();
  const [{ parseTiledMap }, { parseDifficulty, parseScriptMap }] = await Promise.all([
    import(new URL('../../frontend/src/map/parseTiledMap.ts', import.meta.url).href),
    import(new URL('../../frontend/src/spawn/parseScriptMap.ts', import.meta.url).href),
  ]);
  const dirPath = bundleDir instanceof URL ? fileURLToPath(bundleDir) : bundleDir;
  const mapData = await readJson(join(dirPath, 'map.json'));
  const scriptData = await readJson(join(dirPath, 'scriptmap.json'));
  const difficultyData = await readJson(join(dirPath, '..', 'difficulty.json'));

  const map = parseTiledMap(mapData);
  if (map.mapId === undefined || map.mapId.trim() === '') {
    throw new Error('Map thiếu thuộc tính "mapId".');
  }
  if (map.spawnNodeGroups.length === 0) {
    throw new Error(`Map "${map.mapId}" thiếu layer "spawnnode" hoặc chưa có khung spawn.`);
  }
  return {
    mapData,
    scriptData,
    map,
    script: parseScriptMap(scriptData, map.spawnNodeGroups.length),
    difficulty: parseDifficulty(difficultyData),
  };
}
