import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadMapBundle } from './loadMapBundle.js';

export async function loadCatalog(mapsDir) {
  const root = mapsDir instanceof URL ? fileURLToPath(mapsDir) : mapsDir;
  const bundles = new Map();
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }
    try {
      bundles.set(entry.name, await loadMapBundle(join(root, entry.name)));
    } catch (error) {
      console.warn(`Bỏ qua map "${entry.name}": ${error.message}`);
    }
  }
  const { parseModes, parseScoring } = await import(
    new URL('../../frontend/src/match/matchRules.ts', import.meta.url).href
  );
  const readJson = async (name) => JSON.parse(await readFile(join(root, name), 'utf8'));
  return {
    bundles,
    modes: parseModes(await readJson('modes.json'), [...bundles.keys()]),
    scoring: parseScoring(await readJson('scoring.json')),
  };
}

export function listMaps(bundles) {
  return [...bundles]
    .map(([id, { map, script }]) => ({
      id,
      name: id,
      width: map.environment.width,
      height: map.environment.height,
      waves: script.waveEnd,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}
