import { parseTiledMap, type ParsedTiledMap } from '../map/parseTiledMap';

/**
 * Tải map Tiled duy nhất từ backend và chuyển thành dữ liệu môi trường của game.
 */
export async function loadGameMap(): Promise<ParsedTiledMap> {
  const response = await fetch('/api/map');
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error(`Backend trả về dữ liệu map không hợp lệ (HTTP ${response.status}).`);
  }

  if (!response.ok) {
    const errorMessage =
      body !== null &&
      typeof body === 'object' &&
      !Array.isArray(body) &&
      'error' in body &&
      typeof body.error === 'string'
        ? body.error
        : `Không thể tải map từ backend (HTTP ${response.status}).`;
    throw new Error(errorMessage);
  }

  return parseTiledMap(body);
}
