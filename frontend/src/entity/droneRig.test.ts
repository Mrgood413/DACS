import { Texture } from 'pixi.js';
import type { Container } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { DRONE_HOVER_PERIOD_SECONDS, DRONE_HOVER_PIXELS } from '../config';
import { DroneRig } from './droneRig';

const bodyOf = (rig: DroneRig): Container => rig.children[0] as Container;

describe('DroneRig', () => {
  it('quay đầu dần về hướng bay và giữ hướng khi dừng', () => {
    const rig = new DroneRig(Texture.EMPTY, 1);
    rig.animate(0.05, 6, 0);
    expect(bodyOf(rig).rotation).toBeGreaterThan(0);
    expect(bodyOf(rig).rotation).toBeLessThan(Math.PI / 2);

    rig.animate(1, 6, 0);
    rig.animate(1, 0, 0);
    expect(bodyOf(rig).rotation).toBeCloseTo(Math.PI / 2);
  });

  it('thân nhấp nhô lên xuống khi đứng yên', () => {
    const rig = new DroneRig(Texture.EMPTY, 1);
    rig.animate(DRONE_HOVER_PERIOD_SECONDS / 4, 0, 0);
    expect(bodyOf(rig).y).toBeCloseTo(-DRONE_HOVER_PIXELS);
    rig.animate(DRONE_HOVER_PERIOD_SECONDS / 2, 0, 0);
    expect(bodyOf(rig).y).toBeCloseTo(DRONE_HOVER_PIXELS);
  });
});
