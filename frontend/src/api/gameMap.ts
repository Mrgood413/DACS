import { parseTiledMap, type ParsedTiledMap } from '../map/parseTiledMap';
import { bindWavesToMap, type GreenMapWaveBundle } from '../spawn/waveConfig';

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

/**
 * Tải map Tiled duy nhất từ backend và chuyển thành dữ liệu môi trường + spawnnode của game.
 */
export async function loadGameMap(): Promise<ParsedTiledMap> {
  const body = await fetchJson('/api/map', 'Không thể tải map từ backend');
  return parseTiledMap(body);
}

/**
 * Tải cấu hình wave từ backend và ràng buộc với danh sách spawnnode của map đã nạp.
 */
export async function loadGameWaves(parsedMap: ParsedTiledMap): Promise<GreenMapWaveBundle> {
  const body = await fetchJson('/api/waves', 'Không thể tải cấu hình wave từ backend');
  return bindWavesToMap(body, parsedMap.spawnNodeGroups, parsedMap.mapId);
}
