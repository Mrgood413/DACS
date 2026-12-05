import { describe, expect, it } from 'vitest';
import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import {
  BUILDING_BANNER,
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_TURRET,
  TILE_SIZE,
  UNIT_BUG,
  UNIT_SMALL_SPIDER,
} from '../config';
import { createEntity } from './createEntity';
import { drawEntity } from './drawEntity';

describe('drawEntity', () => {
  it('uses the supplied core and drill assets at the entity dimensions', () => {
    const coreTexture = new Texture({ frame: new Rectangle(0, 0, 96, 96) });
    const core = drawEntity(createEntity(BUILDING_CORE, 0, 0), () => coreTexture);
    expect(core.getLocalBounds().width).toBeCloseTo(3 * TILE_SIZE);
    expect(core.getLocalBounds().height).toBeCloseTo(3 * TILE_SIZE);

    const drillTexture = new Texture({ frame: new Rectangle(0, 0, 64, 64) });
    const drill = drawEntity(createEntity(BUILDING_DRILL, 0, 0), () => drillTexture);
    expect(drill.children[0]).toBeInstanceOf(Sprite);
    expect(drill.children[0].width).toBe(2 * TILE_SIZE);
    expect(drill.children[0].height).toBe(2 * TILE_SIZE);
  });

  it('does not draw a code-generated replacement when an asset is missing', () => {
    expect(drawEntity(createEntity(BUILDING_CORE, 0, 0)).children).toHaveLength(0);
    expect(drawEntity(createEntity(BUILDING_TURRET, 0, 0)).children).toHaveLength(0);
  });

  it('composes the turret base and head from the supplied image assets', () => {
    const baseTexture = new Texture({ frame: new Rectangle(0, 0, 32, 32) });
    const headTexture = new Texture({ frame: new Rectangle(0, 0, 32, 32) });
    const turret = drawEntity(
      createEntity(BUILDING_TURRET, 0, 0),
      () => headTexture,
      () => baseTexture,
    );

    expect(turret.children).toHaveLength(2);
    expect(turret.children[0]).toBeInstanceOf(Sprite);
    expect(turret.children[0].width).toBe(TILE_SIZE);
    expect(turret.children[1]).toBeInstanceOf(Sprite);
    expect(turret.children[1].width).toBe(TILE_SIZE);
  });

  it('rotates a conveyor asset without changing its sprite', () => {
    const conveyorTexture = new Texture({ frame: new Rectangle(0, 0, 32, 32) });
    const conveyor = drawEntity(createEntity(BUILDING_BANNER, 0, 0, 0), () => conveyorTexture);
    const rotator = conveyor.children[0] as Container;

    expect(rotator.rotation).toBeCloseTo(-Math.PI / 2);
    expect(rotator.children[0]).toBeInstanceOf(Sprite);
    expect(drawEntity(createEntity(BUILDING_BANNER, 0, 0, 1), () => conveyorTexture).children[0].rotation).toBe(0);
  });

  it('keeps the spider asset aspect ratio and faces it toward its movement angle', () => {
    const spiderTexture = new Texture({ frame: new Rectangle(0, 0, 50, 25) });
    const bug = createEntity(UNIT_BUG, 0, 0);
    bug.enemyFacingAngle = Math.PI / 2;
    const view = drawEntity(bug, () => spiderTexture);
    const spider = view.children[0] as Sprite;

    expect(spider.width).toBe(96);
    expect(spider.height).toBe(48);
    expect(spider.position.x).toBe(TILE_SIZE / 2);
    expect(spider.position.y).toBe(TILE_SIZE / 2);
    expect(spider.rotation).toBeCloseTo(Math.PI);
  });

  it('scales small spider to 1x1 tile and rotates toward its facing angle', () => {
    const smallSpiderTexture = new Texture({ frame: new Rectangle(0, 0, 16, 16) });
    const smallSpider = createEntity(UNIT_SMALL_SPIDER, 0, 0);
    smallSpider.enemyFacingAngle = 0;
    const view = drawEntity(smallSpider, () => smallSpiderTexture);
    const sprite = view.children[0] as Sprite;

    expect(sprite.width).toBe(TILE_SIZE);
    expect(sprite.height).toBe(TILE_SIZE);
    expect(sprite.rotation).toBeCloseTo(Math.PI / 2);
  });
});
