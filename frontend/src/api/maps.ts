import { getErrorMessage, readJsonObject } from './http';

export type MapSummary = {
  id: string;
  name: string;
  width: number;
  height: number;
  waves: number;
};

/** Lấy danh sách map có trong thư mục maps của backend. */
export async function getMaps(): Promise<MapSummary[]> {
  const response = await fetch('/api/maps');
  const body = await readJsonObject(response);
  if (!response.ok || !Array.isArray(body.maps)) {
    throw new Error(getErrorMessage(body, 'Không thể tải danh sách map.'));
  }
  return body.maps as MapSummary[];
}
