import { describe, expect, it } from 'vitest';
import { CAMERA_ZOOM_MAX, CAMERA_ZOOM_MIN, CAMERA_ZOOM_STEP } from '../config';
import { zoomCameraAtPoint } from './zoomCamera';

const map = { width: 100, height: 100 };

describe('zoomCameraAtPoint', () => {
  it('lăn lên (delta < 0) → zoom in tăng mức thu phóng theo CAMERA_ZOOM_STEP', () => {
    const res = zoomCameraAtPoint({ x: 1600, y: 1600 }, 1, -1, { x: 400, y: 300 }, 800, 600, map);
    expect(res.zoom).toBeCloseTo(CAMERA_ZOOM_STEP, 6);
    expect(res.camera).toEqual({ x: 1600, y: 1600 });
  });

  it('lăn xuống (delta > 0) → zoom out giảm mức thu phóng theo CAMERA_ZOOM_STEP', () => {
    const res = zoomCameraAtPoint({ x: 1600, y: 1600 }, 1, 1, { x: 400, y: 300 }, 800, 600, map);
    expect(res.zoom).toBeCloseTo(1 / CAMERA_ZOOM_STEP, 6);
    expect(res.camera).toEqual({ x: 1600, y: 1600 });
  });

  it('giữ nguyên điểm thế giới dưới con trỏ khi zoom lệch tâm màn hình', () => {
    const camera = { x: 1600, y: 1600 };
    const anchor = { x: 600, y: 400 };
    const res = zoomCameraAtPoint(camera, 1, -1, anchor, 800, 600, map);

    const worldBeforeX = camera.x + (anchor.x - 400) / 1;
    const worldBeforeY = camera.y + (anchor.y - 300) / 1;
    const worldAfterX = res.camera.x + (anchor.x - 400) / res.zoom;
    const worldAfterY = res.camera.y + (anchor.y - 300) / res.zoom;

    expect(worldAfterX).toBeCloseTo(worldBeforeX, 6);
    expect(worldAfterY).toBeCloseTo(worldBeforeY, 6);
  });

  it('giới hạn mức thu phóng trong [CAMERA_ZOOM_MIN, CAMERA_ZOOM_MAX] và camera trong map', () => {
    const zoomedOut = zoomCameraAtPoint({ x: 0, y: 0 }, CAMERA_ZOOM_MIN, 5, { x: 0, y: 0 }, 800, 600, map);
    expect(zoomedOut.zoom).toBe(CAMERA_ZOOM_MIN);
    expect(zoomedOut.camera.x).toBeGreaterThanOrEqual(0);
    expect(zoomedOut.camera.y).toBeGreaterThanOrEqual(0);

    const zoomedIn = zoomCameraAtPoint({ x: 3200, y: 3200 }, CAMERA_ZOOM_MAX, -5, { x: 800, y: 600 }, 800, 600, map);
    expect(zoomedIn.zoom).toBe(CAMERA_ZOOM_MAX);
    expect(zoomedIn.camera.x).toBeLessThanOrEqual(3200);
    expect(zoomedIn.camera.y).toBeLessThanOrEqual(3200);
  });

  it('wheelDelta = 0 → giữ nguyên camera và zoom', () => {
    const res = zoomCameraAtPoint({ x: 1000, y: 1200 }, 1.25, 0, { x: 200, y: 200 }, 800, 600, map);
    expect(res).toEqual({ camera: { x: 1000, y: 1200 }, zoom: 1.25 });
  });
});
