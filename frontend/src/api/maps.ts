import type { Modes } from '../match/matchRules';
import { getErrorMessage, readJsonObject } from './http';

export type MapSummary = {
  id: string;
  name: string;
  width: number;
  height: number;
  waves: number;
};

export type MapList = { maps: MapSummary[]; modes: Modes };

export async function getMaps(): Promise<MapList> {
  const response = await fetch('/api/maps');
  const body = await readJsonObject(response);
  if (!response.ok || !Array.isArray(body.maps)) {
    throw new Error(getErrorMessage(body, 'Không thể tải danh sách map.'));
  }
  return body as MapList;
}
