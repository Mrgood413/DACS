import { Container, Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';
import { getFootOffset, SpiderRig } from './spiderRig';

describe('SpiderRig', () => {
  it('chân chạm đất lùi đều 12 px trong 55% nhịp, rồi nhấc lên và về lại phía trước', () => {
    const step = getFootOffset(0.1).y - getFootOffset(0).y;
    expect(getFootOffset(0)).toEqual({ y: -6, lift: 0 });
    expect(getFootOffset(0.4).y - getFootOffset(0.3).y).toBeCloseTo(step);
    expect(step).toBeCloseTo(0.1 * 0.545 * 40, 1);
    expect(getFootOffset(0.775).lift).toBeCloseTo(1);
    expect(getFootOffset(0.9999).y).toBeCloseTo(-6);
  });

  it('đi đủ một nhịp thì chân về dáng cũ, đứng yên thì chân không động', () => {
    const rig = new SpiderRig(Texture.EMPTY, Texture.EMPTY, 1.25, 0.545);
    const turns = () => (rig.children[0] as Container).children.slice(0, 6).map((leg) => leg.rotation);
    rig.walk(0.1);
    const before = turns();
    rig.walk(0);
    expect(turns()).toEqual(before);
    rig.walk(0.3);
    expect(turns()).not.toEqual(before);
    rig.walk(1.25 * 0.545 - 0.3);
    turns().forEach((turn, i) => expect(turn).toBeCloseTo(before[i]));
  });
});
