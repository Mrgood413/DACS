import { parseTiledMap, type ParsedTiledMap } from '../map/parseTiledMap';
import { parseScriptMap } from '../spawn/parseScriptMap';
import type { ScriptMap } from '../spawn/types';

async function fetchJson(url: string, fallbackError: string): Promise<unknown> {
  const response = await fetch(url);
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error(`Backend trả về dữ liệu không hợp lệ từ ${url} (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const errorMessage =
      body !== null &&
      typeof body === 'object' &&
      !Array.isArray(body) &&
      'error' in body &&
      typeof body.error === 'string'
        ? body.error
        : `${fallbackError} (HTTP ${response.status}).`;
    throw new Error(errorMessage);
  }

  return body;
}

export type LoadedMap = { id: string; gameMap: ParsedTiledMap; script: ScriptMap };

const loadedMaps = new Map<string, Promise<LoadedMap>>();

async function fetchMap(id: string): Promise<LoadedMap> {
  const query = `?id=${encodeURIComponent(id)}`;
  const [mapBody, scriptBody] = await Promise.all([
    fetchJson(`/api/map${query}`, 'Không thể tải map từ backend'),
    fetchJson(`/api/scriptmap${query}`, 'Không thể tải cấu hình wave từ backend'),
  ]);
  const gameMap = parseTiledMap(mapBody);
  return { id, gameMap, script: parseScriptMap(scriptBody, gameMap.spawnNodeGroups.length) };
}

export function loadMap(id: string): Promise<LoadedMap> {
  let loading = loadedMaps.get(id);
  if (loading === undefined) {
    loading = fetchMap(id);
    loadedMaps.set(id, loading);
    loading.catch(() => loadedMaps.delete(id));
  }
  return loading;
}
