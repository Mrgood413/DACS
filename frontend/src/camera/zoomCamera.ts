import { CAMERA_ZOOM_MAX, CAMERA_ZOOM_MIN, CAMERA_ZOOM_STEP, TILE_SIZE } from '../config';
import type { Camera, Point } from '../types';

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function zoomCameraAtPoint(
  camera: Camera,
  currentZoom: number,
  wheelDelta: number,
  anchorScreen: Point,
  screenWidth: number,
  screenHeight: number,
  map: { width: number; height: number },
): { camera: Camera; zoom: number } {
  const safeZoom = clamp(currentZoom, CAMERA_ZOOM_MIN, CAMERA_ZOOM_MAX);
  if (wheelDelta === 0) {
    return { camera, zoom: safeZoom };
  }

  const factor = Math.pow(CAMERA_ZOOM_STEP, -wheelDelta);
  const nextZoom = clamp(safeZoom * factor, CAMERA_ZOOM_MIN, CAMERA_ZOOM_MAX);
  if (nextZoom === safeZoom) {
    return { camera, zoom: safeZoom };
  }

  const worldAnchorX = camera.x + (anchorScreen.x - screenWidth / 2) / safeZoom;
  const worldAnchorY = camera.y + (anchorScreen.y - screenHeight / 2) / safeZoom;

  const nextCameraX = worldAnchorX - (anchorScreen.x - screenWidth / 2) / nextZoom;
  const nextCameraY = worldAnchorY - (anchorScreen.y - screenHeight / 2) / nextZoom;

  return {
    zoom: nextZoom,
    camera: {
      x: clamp(nextCameraX, 0, map.width * TILE_SIZE),
      y: clamp(nextCameraY, 0, map.height * TILE_SIZE),
    },
  };
}
