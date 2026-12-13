import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadMapBundle } from './loadMapBundle.js';

/**
 * Liệt kê các thư mục map hợp lệ (có đủ map.json + wave.json khớp nhau).
 * Tên map là tên thư mục; thư mục rỗng hoặc lỗi bị bỏ qua.
 * @param {string | URL} mapsDir Thư mục chứa các map.
 * @returns {Promise<Array<{ id: string, name: string, width: number, height: number, waves: number }>>}
 */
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
