import { describe, expect, it } from 'vitest';
import { CAMERA_ZOOM_DEFAULT, INTRO_CAMERA_ZOOM } from '../config';
import {
  getCoreIntroPose,
  getIntroCamera,
  INTRO_DRONE_AT,
  INTRO_IMPACT_AT,
  INTRO_LANDING_AT,
  INTRO_MAP_VIEW_SECONDS,
  INTRO_SEQUENCE_SECONDS,
  INTRO_TOTAL_SECONDS,
  INTRO_ZOOM_SECONDS,
} from './coreIntro';

describe('getIntroCamera', () => {
  const landing = { x: 700, y: 2480 };
  const camAt = (t: number) => getIntroCamera(t, landing, 3200, 3200, 1280, 720);
  const far = (720 / 3200) * 0.94;

  it('0.5 giây đầu nhìn cả map, chưa zoom', () => {
    for (const t of [0, 0.25, INTRO_MAP_VIEW_SECONDS]) {
      const cam = camAt(t);
      expect(cam.zoom).toBeCloseTo(far);
      expect(cam.x).toBeCloseTo(1600);
      expect(cam.y).toBeCloseTo(1600);
    }
  });

  it('zoom trong 3.5 giây, chỗ đáp đứng yên trên màn hình theo đường thẳng vào giữa', () => {
    expect(INTRO_ZOOM_SECONDS).toBe(3.5);
    const mid = camAt(INTRO_MAP_VIEW_SECONDS + INTRO_ZOOM_SECONDS / 2);
    expect(mid.zoom).toBeGreaterThan(far);
    expect(mid.zoom).toBeLessThan(INTRO_CAMERA_ZOOM);
    const end = camAt(INTRO_MAP_VIEW_SECONDS + INTRO_ZOOM_SECONDS);
    expect(end.zoom).toBeCloseTo(INTRO_CAMERA_ZOOM);
    expect(end.x).toBeCloseTo(landing.x);
    expect(end.y).toBeCloseTo(landing.y);
  });

  it('nhà chính bắt đầu đáp ngay trước khi camera tới, cả màn kết thúc ở zoom mặc định', () => {
    expect(INTRO_LANDING_AT).toBeLessThan(INTRO_MAP_VIEW_SECONDS + INTRO_ZOOM_SECONDS);
    expect(INTRO_SEQUENCE_SECONDS).toBeCloseTo(INTRO_LANDING_AT + INTRO_TOTAL_SECONDS);
    expect(camAt(INTRO_SEQUENCE_SECONDS).zoom).toBeCloseTo(CAMERA_ZOOM_DEFAULT);
  });
});

describe('getCoreIntroPose', () => {
  it('đầu màn: chưa có nhà và drone, camera giữ gần', () => {
    const pose = getCoreIntroPose(0);
    expect(pose.coreVisible).toBe(false);
    expect(pose.droneVisible).toBe(false);
    expect(pose.zoom).toBe(INTRO_CAMERA_ZOOM);
  });

  it('chạm đất xong cửa mới mở; cửa mở hết thì drone mới bay ra', () => {
    expect(getCoreIntroPose(INTRO_IMPACT_AT).offsetY).toBeCloseTo(0);
    expect(getCoreIntroPose(INTRO_IMPACT_AT).doorOpen).toBe(0);
    const out = getCoreIntroPose(INTRO_DRONE_AT);
    expect(out.doorOpen).toBeCloseTo(1);
    expect(out.droneVisible).toBe(true);
    expect(out.droneProgress).toBe(0);
  });

  it('kết thúc: cửa đóng, drone tới chỗ, zoom về mặc định, hết rung', () => {
    const pose = getCoreIntroPose(INTRO_TOTAL_SECONDS);
    expect(pose.doorOpen).toBe(0);
    expect(pose.droneProgress).toBe(1);
    expect(pose.zoom).toBeCloseTo(CAMERA_ZOOM_DEFAULT);
    expect([pose.offsetY, pose.scaleX, pose.scaleY, pose.shakeX, pose.shakeY]).toEqual([0, 1, 1, 0, 0]);
  });
});
