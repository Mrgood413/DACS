import { describe, expect, it } from 'vitest';
import { Container, Rectangle, Sprite, Texture, TilingSprite } from 'pixi.js';
import { BUILDING_BANNER, BUILDING_CORE, BUILDING_DRILL, BUILDING_ROUTER, BUILDING_TURRET, SOURCE_PIXELS_PER_TILE, TILE_SIZE, UNIT_BUG } from '../config';
import { createEntity } from './createEntity';
import { drawEntity } from './drawEntity';

describe('drawEntity', () => {
  it('nhà chính 3×3 → kích thước hiển thị 3 × TILE_SIZE', () => {
    const container = drawEntity(createEntity(BUILDING_CORE, 0, 0));
    const bounds = container.getLocalBounds();
    expect(bounds.width).toBeCloseTo(3 * TILE_SIZE);
    expect(bounds.height).toBeCloseTo(3 * TILE_SIZE);
  });

  it('dàn khoan 2×2 → kích thước hiển thị 2 × TILE_SIZE', () => {
    const container = drawEntity(createEntity(BUILDING_DRILL, 0, 0));
    const bounds = container.getLocalBounds();
    expect(bounds.width).toBeCloseTo(2 * TILE_SIZE);
    expect(bounds.height).toBeCloseTo(2 * TILE_SIZE);
  });

  it('bọ 1×1 → kích thước hiển thị trong phạm vi 1 × TILE_SIZE', () => {
    const container = drawEntity(createEntity(UNIT_BUG, 0, 0));
    const bounds = container.getLocalBounds();
    expect(bounds.width).toBeLessThanOrEqual(TILE_SIZE);
    expect(bounds.height).toBeLessThanOrEqual(TILE_SIZE);
  });

  it('nhện SVG hiển thị ở kích thước 96×64 và được canh giữa trong ô', () => {
    const spiderTexture = new Texture({ frame: new Rectangle(0, 0, 104, 68) });
    const container = drawEntity(createEntity(UNIT_BUG, 0, 0), () => spiderTexture);
    const spider = (container.children[0] as Container).children[0] as Sprite;

    expect(spider.width).toBe(96);
    expect(spider.height).toBe(64);
    expect(spider.x).toBe(TILE_SIZE / 2);
    expect(spider.y).toBe(TILE_SIZE / 2);
  });

  it('băng rôn: ảnh gốc hướng phải nên rotation 0 (lên) xoay -90°, mỗi bước 90°', () => {
    // Container ngoài giữ rotation = 0 (gốc ở góc trên-trái); xoay nằm ở container con bên trong.
    const rotationOf = (r: number) => {
      const container = drawEntity(createEntity(BUILDING_BANNER, 0, 0, r));
      return container.children[0].rotation;
    };
    expect(drawEntity(createEntity(BUILDING_BANNER, 0, 0, 0)).rotation).toBe(0);
    expect(rotationOf(0)).toBeCloseTo(-Math.PI / 2);
    expect(rotationOf(1)).toBeCloseTo(0);
    expect(rotationOf(2)).toBeCloseTo(Math.PI / 2);
    expect(rotationOf(3)).toBeCloseTo(Math.PI);
  });

  it('thực thể không xoay được → container không xoay dù rotation dữ liệu là 0', () => {
    expect(drawEntity(createEntity(BUILDING_CORE, 0, 0)).rotation).toBe(0);
  });

  it('trụ súng có ảnh bệ → 2 sprite: bệ phủ kín ô ở dưới, đầu súng giữ tỉ lệ gốc ở giữa', () => {
    // Ảnh giả: bệ 8×8 px, đầu súng 10×10 px (giống Mindustry, 1 ô = 8 px).
    const baseTexture = new Texture({ frame: new Rectangle(0, 0, 8, 8) });
    const headTexture = new Texture({ frame: new Rectangle(0, 0, 10, 10) });
    const container = drawEntity(
      createEntity(BUILDING_TURRET, 0, 0),
      () => headTexture,
      undefined,
      () => baseTexture,
    );
    const visual = container.children[0];
    expect(visual.children).toHaveLength(2);
    const [base, head] = visual.children;
    expect(base.width).toBe(TILE_SIZE);
    expect(head.width).toBe((10 * TILE_SIZE) / SOURCE_PIXELS_PER_TILE);
    expect(head.x).toBe((TILE_SIZE - head.width) / 2);
  });

  it('đầu trụ súng SVG 32×32 giữ đúng kích thước 1 ô, không bị phóng như ảnh pixel cũ', () => {
    const baseTexture = new Texture({ frame: new Rectangle(0, 0, 32, 32) });
    const headTexture = new Texture({ frame: new Rectangle(0, 0, 32, 32) });
    const container = drawEntity(
      createEntity(BUILDING_TURRET, 0, 0),
      () => headTexture,
      undefined,
      () => baseTexture,
    );
    const visual = container.children[0] as Container;
    const head = visual.children[1] as Sprite;
    expect(head.width).toBe(TILE_SIZE);
    expect(head.height).toBe(TILE_SIZE);
  });

  it('conveyor ghép frame phía dưới và belt SVG dạng cuộn phía trên', () => {
    const frameTexture = new Texture({ frame: new Rectangle(0, 0, 32, 32) });
    const beltTexture = new Texture({ frame: new Rectangle(0, 0, 32, 32) });
    const container = drawEntity(
      createEntity(BUILDING_BANNER, 0, 0),
      () => beltTexture,
      undefined,
      () => frameTexture,
    );
    const rotator = container.children[0] as Container;
    const visual = rotator.children[0] as Container;

    expect(rotator.children).toHaveLength(1);
    expect(visual.children).toHaveLength(2);
    expect(visual.children[0]).toBeInstanceOf(Sprite);
    expect((visual.children[0] as Sprite).texture).toBe(frameTexture);
    expect(visual.children[1]).toBeInstanceOf(TilingSprite);
    expect((visual.children[1] as TilingSprite).texture).toBe(beltTexture);
  });

  it('router không có mũi tên Graphics phủ lên sprite', () => {
    const routerTexture = new Texture({ frame: new Rectangle(0, 0, 32, 32) });
    const container = drawEntity(createEntity(BUILDING_ROUTER, 0, 0), () => routerTexture);
    const rotator = container.children[0] as Container;

    expect(rotator.children).toHaveLength(1);
    expect((rotator.children[0] as Container).children[0]).toBeInstanceOf(Sprite);
  });

  it('drill dùng SVG hoàn chỉnh đúng kích thước 2×2 ô', () => {
    const drillTexture = new Texture({ frame: new Rectangle(0, 0, 64, 64) });
    const container = drawEntity(createEntity(BUILDING_DRILL, 0, 0), () => drillTexture);
    const visual = container.children[0] as Container;

    expect(visual.children).toHaveLength(1);
    expect((visual.children[0] as Sprite).texture).toBe(drillTexture);
    expect(visual.children[0].width).toBe(2 * TILE_SIZE);
    expect(visual.children[0].height).toBe(2 * TILE_SIZE);
  });

  it('trụ súng không có ảnh (hình dự phòng) → vẫn phủ kín ô nhờ bệ vuông', () => {
    const bounds = drawEntity(createEntity(BUILDING_TURRET, 0, 0)).getLocalBounds();
    expect(bounds.width).toBeCloseTo(TILE_SIZE);
    expect(bounds.height).toBeCloseTo(TILE_SIZE);
  });

  it('bọ có enemyFacingAngle đi xuống (PI/2) → xoay 180° quanh tâm ô để đầu hướng xuống', () => {
    const bug = createEntity(UNIT_BUG, 0, 0);
    bug.enemyFacingAngle = Math.PI / 2;
    const container = drawEntity(bug);
    const visual = container.children[0];
    const bugChild = visual.children[0];
    expect(bugChild.rotation).toBeCloseTo(Math.PI);
  });

  it('nhện ghép từ 8 bộ phận: 6 chân dưới, thân giữa, mắt trên, xoay quanh khớp háng', () => {
    const partTexture = new Texture({ frame: new Rectangle(0, 0, 96, 64) });
    const container = drawEntity(
      createEntity(UNIT_BUG, 0, 0),
      undefined,
      undefined,
      undefined,
      () => partTexture,
    );
    const visual = container.children[0] as Container;
    const root = visual.children[0] as Container;

    expect(root.children).toHaveLength(8);
    // Thứ tự vẽ: 6 chân → thân → mắt.
    for (let index = 0; index < 6; index++) {
      const leg = root.children[index] as Sprite;
      expect(leg.width).toBe(96);
      expect(leg.height).toBe(64);
    }
    const firstLeg = root.children[0] as Sprite;
    // Chân trước-trái xoay quanh khớp (23.74, 21.95) đúng như file leg.svg gốc.
    expect(firstLeg.pivot.x).toBeCloseTo(23.74);
    expect(firstLeg.pivot.y).toBeCloseTo(21.95);
    expect(firstLeg.x).toBeCloseTo(23.74);
    expect(firstLeg.y).toBeCloseTo(21.95);
    // Cụm được canh giữa tâm ô 1×1.
    expect(root.pivot.x).toBe(48);
    expect(root.pivot.y).toBe(32);
    expect(root.x).toBe(TILE_SIZE / 2);
    expect(root.y).toBe(TILE_SIZE / 2);
  });

  it('nhện nhiều lớp xoay đầu (4 mắt) về phía di chuyển, không bị ngược', () => {
    const partTexture = new Texture({ frame: new Rectangle(0, 0, 96, 64) });
    const bug = createEntity(UNIT_BUG, 0, 0);
    bug.enemyFacingAngle = 0;
    const view = drawEntity(bug, undefined, undefined, undefined, () => partTexture);
    const root = (view.children[0] as Container).children[0] as Container;
    // Art Figma có 4 mắt ở đáy thân (hướng xuống) nên phải bù -90° để đầu chỉ sang phải.
    expect(root.rotation).toBeCloseTo(-Math.PI / 2);
    // Có hướng di chuyển vẫn phải canh tâm cụm vào giữa ô 1×1.
    expect(root.x).toBe(TILE_SIZE / 2);
    expect(root.y).toBe(TILE_SIZE / 2);
  });

  it('chân nhện chỉ bước khi thực thể di chuyển', () => {
    const partTexture = new Texture({ frame: new Rectangle(0, 0, 96, 64) });
    const view = drawEntity(
      createEntity(UNIT_BUG, 0, 0),
      undefined,
      undefined,
      undefined,
      () => partTexture,
    );
    const root = (view.children[0] as Container).children[0] as Container;
    const leg = root.children[0] as Sprite;

    view.updateAnimation(0.1);
    expect(leg.rotation).toBe(0);

    view.setEnemyMoving(true);
    view.updateAnimation(0.1);
    expect(leg.rotation).not.toBe(0);
  });
});
