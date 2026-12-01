import { describe, expect, it } from 'vitest';
import {
  GRID_LINE_WIDTH,
  TERRAIN_COPPER_ORE,
  TERRAIN_GRASS,
  TERRAIN_IRON_ORE,
  TERRAIN_SAND,
  TERRAIN_WATER,
  TILE_SIZE,
} from '../config';
import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { createEnvironmentMap } from '../map/createEnvironmentMap';
import { buildTerrainSprites, TERRAIN_TEXTURE_URLS } from './drawTerrainSprites';

describe('TERRAIN_TEXTURE_URLS', () => {
  it('đủ đường dẫn sprite cho cả 5 loại địa hình, đều nằm trong thư mục asset terrain', () => {
    const ids = [TERRAIN_GRASS, TERRAIN_IRON_ORE, TERRAIN_COPPER_ORE, TERRAIN_SAND, TERRAIN_WATER];
    for (const id of ids) {
      // Mẫu: ./assets/terrain/<tên>/<tên>.(png|svg) (mỗi loại một thư mục).
      expect(TERRAIN_TEXTURE_URLS[id]).toMatch(/^\.\/assets\/terrain\/([a-z_]+)\/\1\.(png|svg)$/);
    }
    expect(TERRAIN_TEXTURE_URLS[TERRAIN_COPPER_ORE]).toBe('./assets/terrain/copper_ore/copper_ore.svg');
    expect(TERRAIN_TEXTURE_URLS[TERRAIN_IRON_ORE]).toBe('./assets/terrain/iron_ore/iron_ore.svg');
    expect(Object.keys(TERRAIN_TEXTURE_URLS).length).toBe(5);
  });
});

describe('buildTerrainSprites', () => {
  it('không có texture nào (tải lỗi) → fallback màu phẳng, kích thước đúng bằng ô × TILE_SIZE (+ lưới lấn 0.5px mỗi mép)', () => {
    const map = createEnvironmentMap(2, 3);
    const container = buildTerrainSprites(map, () => undefined);
    // Bounds xác định bởi fallback Graphics + lưới (sprite thiếu toàn bộ).
    expect(container.getLocalBounds().width).toBeCloseTo(2 * TILE_SIZE + GRID_LINE_WIDTH);
    expect(container.getLocalBounds().height).toBeCloseTo(3 * TILE_SIZE + GRID_LINE_WIDTH);
    expect(container.getLocalBounds().x).toBeCloseTo(-GRID_LINE_WIDTH / 2);
  });

  it('có texture cho từng loại → mỗi ô một sprite đặt đúng toạ độ ô, co về TILE_SIZE, kèm 1 Graphics lưới trên cùng', () => {
    const map = createEnvironmentMap(3, 2);
    map.terrain[0] = TERRAIN_GRASS;
    map.terrain[1] = TERRAIN_IRON_ORE;
    map.terrain[2] = TERRAIN_COPPER_ORE;
    map.terrain[3] = TERRAIN_SAND;
    map.terrain[4] = TERRAIN_WATER;
    map.terrain[5] = TERRAIN_GRASS;
    // Texture giả cho mọi loại (không vẽ thật, chỉ kiểm tra số lượng và vị trí sprite).
    const fakeTexture = {} as Texture;
    const container = buildTerrainSprites(map, () => fakeTexture);

    const baseLayer = container.children[0] as Container;
    const oreLayer = container.children[1] as Container;
    const baseSprites = baseLayer.children.filter((child) => child instanceof Sprite);
    const oreSprites = oreLayer.children.filter((child) => child instanceof Sprite);
    expect(baseSprites).toHaveLength(6);
    expect(oreSprites).toHaveLength(2);
    expect(baseSprites[0].x).toBe(0);
    expect(baseSprites[0].y).toBe(0);
    expect(baseSprites[1].x).toBe(TILE_SIZE);
    expect(baseSprites[1].y).toBe(0);
    expect(oreSprites[0].x).toBe(TILE_SIZE);
    expect(oreSprites[0].y).toBe(0);
    expect(oreSprites[1].x).toBe(TILE_SIZE * 2);
    expect(container.children[2]).toBeDefined();
  });

  it('vẽ nền cỏ bên dưới cả quặng sắt và đồng rồi phủ texture quặng lên trên', () => {
    const map = createEnvironmentMap(2, 1);
    map.terrain[0] = TERRAIN_IRON_ORE;
    map.terrain[1] = TERRAIN_COPPER_ORE;
    const grassTexture = new Texture({ frame: new Rectangle(0, 0, 8, 8) });
    const ironTexture = new Texture({ frame: new Rectangle(0, 0, 8, 8) });
    const copperTexture = new Texture({ frame: new Rectangle(0, 0, 8, 8) });
    const textures = new Map([
      [TERRAIN_GRASS, grassTexture],
      [TERRAIN_IRON_ORE, ironTexture],
      [TERRAIN_COPPER_ORE, copperTexture],
    ]);

    const container = buildTerrainSprites(map, (terrainId) => textures.get(terrainId));
    const baseLayer = container.children[0] as Container;
    const oreLayer = container.children[1] as Container;
    const baseSprites = baseLayer.children.filter((child) => child instanceof Sprite) as Sprite[];
    const oreSprites = oreLayer.children.filter((child) => child instanceof Sprite) as Sprite[];

    expect(baseSprites.map((sprite) => sprite.texture)).toEqual([grassTexture, grassTexture]);
    expect(oreSprites.map((sprite) => sprite.texture)).toEqual([ironTexture, copperTexture]);
    expect(oreSprites.map((sprite) => sprite.x)).toEqual([0, TILE_SIZE]);
  });

  it('ô nào thiếu texture (loại không có sprite) → ô đó rơi vào fallback màu phẳng, các ô còn lại vẫn là sprite', () => {
    const map = createEnvironmentMap(2, 1);
    map.terrain[0] = TERRAIN_GRASS;
    map.terrain[1] = TERRAIN_WATER;
    // Chỉ cỏ có sprite, nước không có.
    const fakeTexture = {} as Texture;
    const container = buildTerrainSprites(map, (id) => (id === TERRAIN_GRASS ? fakeTexture : undefined));
    const baseLayer = container.children[0] as Container;
    const sprites = baseLayer.children.filter((child) => child instanceof Sprite);
    expect(sprites).toHaveLength(1);
    expect(sprites[0].x).toBe(0);
    expect(sprites[0].y).toBe(0);
  });

  it('đường lưới bật pixelLine để không bị mất nét khi zoom out', () => {
    const map = createEnvironmentMap(2, 2);
    const container = buildTerrainSprites(map, () => undefined);
    const grid = container.children.at(-1) as import('pixi.js').Graphics;
    const strokeInstruction = grid.context.instructions.find((ins) => ins.action === 'stroke');
    expect(strokeInstruction).toBeDefined();
    if (strokeInstruction?.action === 'stroke') {
      expect(strokeInstruction.data.style.pixelLine).toBe(true);
    }
  });
});
