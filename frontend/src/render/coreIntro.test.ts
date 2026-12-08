import { describe, expect, it } from 'vitest';
import { CAMERA_ZOOM_DEFAULT, INTRO_CAMERA_ZOOM } from '../config';
import { getCoreIntroPose, INTRO_DRONE_AT, INTRO_IMPACT_AT, INTRO_TOTAL_SECONDS } from './coreIntro';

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
