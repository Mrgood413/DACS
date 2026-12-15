import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadMapBundle } from './loadMapBundle.js';

export async function listMaps(mapsDir) {
  const root = mapsDir instanceof URL ? fileURLToPath(mapsDir) : mapsDir;
  const entries = await readdir(root, { withFileTypes: true });
  const maps = [];
  for (const entry of entries.filter((item) => item.isDirectory())) {
    try {
      const { mapData, waveData } = await loadMapBundle(join(root, entry.name));
      maps.push({
        id: entry.name,
        name: entry.name,
        width: mapData.width,
        height: mapData.height,
        waves: waveData.waves.length,
      });
    } catch (error) {
      console.warn(`Bỏ qua map "${entry.name}": ${error.message}`);
    }
  }
  return maps.sort((a, b) => a.id.localeCompare(b.id));
}
