import { describe, expect, it } from 'vitest';
import { Rectangle, Sprite, Texture } from 'pixi.js';
import type { Container } from 'pixi.js';
import {
  BUILD_GHOST_ALPHA,
  BUILDING_BANNER,
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_JUNCTION,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  CONVEYOR_BELT_CYCLE_SECONDS,
  CORE_DOOR_SLIDE,
  DRILL_ROTOR_SPEED,
  TILE_SIZE,
  TURRET_RECOIL_DISTANCE,
  WINDMILL_BLADE_SPEED,
  UNIT_BUG,
  UNIT_DRONE,
  UNIT_SMALL_SPIDER,
} from '../config';
import {
  ART_KEYS,
  CONVEYOR_FRAME_COUNT,
  getAllArtKeys,
  getConveyorArtKey,
  getJunctionArtKey,
} from '../render/buildingArt';
import { createConstructionSite } from './createConstructionSite';
import { createEntity } from './createEntity';
import { getCoreIntroPose, INTRO_DRONE_AT } from '../render/coreIntro';
import { drawEntities } from './drawEntities';

/** Bộ ảnh giả đủ mọi khoá; mỗi khoá một texture riêng để so sánh được ảnh nào đang hiện. */
function fullArt(): (key: string) => Texture | undefined {
  const textures = new Map<string, Texture>();
  for (const key of getAllArtKeys()) {
    textures.set(key, new Texture({ frame: new Rectangle(0, 0, 32, 32) }));
  }
  return (key) => textures.get(key);
}

describe('drawEntities', () => {
  it('số đối tượng con bằng số dữ liệu đầu vào', () => {
    const entities = [
      createEntity(BUILDING_CORE, 1, 2),
      createEntity(UNIT_DRONE, 3, 4),
      createEntity(BUILDING_BANNER, 5, 6, 1),
    ];
    expect(drawEntities(entities).children.length).toBe(3);
  });

  it('danh sách rỗng → Container trống', () => {
    expect(drawEntities([]).children.length).toBe(0);
  });

  it('đặt đúng toạ độ thế giới (ô × TILE_SIZE)', () => {
    const entities = [createEntity(BUILDING_CORE, 2, 3), createEntity(UNIT_DRONE, 7, 11)];
    const container = drawEntities(entities);
    expect(container.children[0].position.x).toBe(2 * TILE_SIZE);
    expect(container.children[0].position.y).toBe(3 * TILE_SIZE);
    expect(container.children[1].position.x).toBe(7 * TILE_SIZE);
    expect(container.children[1].position.y).toBe(11 * TILE_SIZE);
  });

  it('updateViews: drone đổi toạ độ (kể cả số lẻ) → hình đi theo', () => {
    const drone = { ...createEntity(UNIT_DRONE, 1, 1), id: 7 };
    const layer = drawEntities([drone]);
    drone.x = 2.5;
    drone.y = 4;
    layer.updateViews([drone]);
    expect(layer.children[0].position.x).toBe(2.5 * TILE_SIZE);
    expect(layer.children[0].position.y).toBe(4 * TILE_SIZE);
  });

  it('công trình đang xây: đắp dần từng ô, không mờ; đang bị xoá thì giữ nguyên phần đã đắp; xong thì bỏ bóng', () => {
    const site = createConstructionSite(3, BUILDING_TURRET, 0, 0);
    const layer = drawEntities([site], fullArt());
    const view = layer.children[0] as Container;
    const [ghost, content, mask] = view.children as Container[];
    // Giữ đúng thứ tự lớp ảnh như hình thường: đế ở dưới, đầu súng (gồm nòng và thân) ở trên.
    expect(content.children.map((child) => child.children.length)).toEqual([0, 2]);
    expect(view.alpha).toBe(1);
    expect(ghost.alpha).toBeCloseTo(BUILD_GHOST_ALPHA);
    expect(content.visible).toBe(false);

    site.hp = site.maxHp / 2;
    layer.updateViews([site]);
    expect(content.visible).toBe(true);
    // Nửa máu = nửa dưới của ô 32×32.
    expect(mask.getLocalBounds().minY).toBeCloseTo(TILE_SIZE / 2);

    const drone = { ...createEntity(UNIT_DRONE, 1, 1), id: 9 };
    drone.work = { action: 'deconstruct', targetId: 3, x: 0.5, y: 0.5 };
    site.hp = 1;
    layer.updateViews([drone, site]);
    expect(mask.getLocalBounds().minY).toBeCloseTo(TILE_SIZE / 2);

    site.hp = site.maxHp;
    site.constructing = false;
    layer.updateViews([site]);
    expect(view.children).toEqual([content]);
    expect(content.mask).toBeFalsy();
  });

  it('removeEntity: xoá hình công trình; công trình thêm sau vẫn nằm dưới đơn vị', () => {
    const drone = { ...createEntity(UNIT_DRONE, 1, 1), id: 1 };
    const core = { ...createEntity(BUILDING_CORE, 5, 5), id: 2 };
    const layer = drawEntities([core, drone]);
    layer.removeEntity(2);
    expect(layer.children).toHaveLength(1);
    layer.addEntity(createConstructionSite(3, BUILDING_CORE, 9, 9));
    expect(layer.children[0].x).toBe(9 * TILE_SIZE);
    expect(layer.children[1].x).toBe(1 * TILE_SIZE);
  });

  it('updateAnimations: máy đào và cối xay gió đã xây quay cánh, công trình đang xây và id lạ thì đứng yên', () => {
    const art = fullArt();
    const drill = { ...createEntity(BUILDING_DRILL, 0, 0), id: 1 };
    const windmill = { ...createEntity(BUILDING_WINDMILL, 4, 0), id: 2 };
    const building = { ...createConstructionSite(3, BUILDING_DRILL, 8, 0) };
    const layer = drawEntities([drill, windmill, building], art);
    const rotorOf = (index: number): number => (layer.children[index] as Container).children[1].rotation;

    layer.updateAnimations([drill, windmill, building, { ...drill, id: 99 }], 0.5);
    expect(rotorOf(0)).toBeCloseTo(DRILL_ROTOR_SPEED * 0.5);
    expect(rotorOf(1)).toBeCloseTo(WINDMILL_BLADE_SPEED * 0.5);
    expect(rotorOf(2)).toBe(0);

    layer.updateAnimations([], 0.5);
    expect(rotorOf(0)).toBeCloseTo(DRILL_ROTOR_SPEED * 0.5);
  });

  it('băng chuyền: mọi băng dùng chung một khung hình (đồng bộ), kể cả băng mới xây thêm giữa chừng', () => {
    const art = fullArt();
    const first = { ...createEntity(BUILDING_BANNER, 0, 0, 1), id: 1 };
    const second = { ...createEntity(BUILDING_BANNER, 5, 3, 0), id: 2 };
    const layer = drawEntities([first, second], art);
    const textureOf = (index: number): Texture => (((layer.children[index] as Container).children[0] as Container).children[0] as Sprite).texture;

    const quarter = CONVEYOR_BELT_CYCLE_SECONDS / 4;
    layer.updateAnimations([first, second], quarter);
    const expectedFrame = CONVEYOR_FRAME_COUNT / 4; // 1
    expect(textureOf(0)).toBe(art(getConveyorArtKey('straight', expectedFrame)));
    expect(textureOf(1)).toBe(art(getConveyorArtKey('straight', expectedFrame)));

    const late = { ...createEntity(BUILDING_BANNER, 9, 9, 2), id: 3 };
    layer.addEntity(late, art);
    layer.updateAnimations([first, second, late], 0);
    expect(textureOf(2)).toBe(art(getConveyorArtKey('straight', expectedFrame)));

    // Hết một chu kỳ thì vạch quay lại khung đầu tiên.
    layer.updateAnimations([first, second, late], CONVEYOR_BELT_CYCLE_SECONDS * 0.75);
    expect(textureOf(0)).toBe(art(getConveyorArtKey('straight', 0)));
  });

  it('băng chuyền tự đổi hình khi nối với băng chuyền khác (rẽ, chữ T)', () => {
    const art = fullArt();
    // Băng giữa hướng phải (1), băng bên trên chạy xuống đổ vào nó từ bên trái hướng chạy.
    const middle = { ...createEntity(BUILDING_BANNER, 5, 5, 1), id: 1 };
    const above = { ...createEntity(BUILDING_BANNER, 5, 4, 2), id: 2 };
    const layer = drawEntities([middle, above], art);
    const textureOf = (index: number): Texture => (((layer.children[index] as Container).children[0] as Container).children[0] as Sprite).texture;

    layer.updateAnimations([middle, above], 0);
    expect(textureOf(0)).toBe(art(getConveyorArtKey('curve_left', 0)));
    expect(textureOf(1)).toBe(art(getConveyorArtKey('straight', 0)));

    const behind = { ...createEntity(BUILDING_BANNER, 4, 5, 1), id: 3 };
    layer.addEntity(behind, art);
    layer.updateAnimations([middle, above, behind], 0);
    expect(textureOf(0)).toBe(art(getConveyorArtKey('tee_left', 0)));
  });

  it('junction đứng yên khi không có băng chuyền nối; có băng đổ vào thì vạch chạy theo hướng đó', () => {
    const art = fullArt();
    const junction = { ...createEntity(BUILDING_JUNCTION, 5, 5), id: 1 };
    const layer = drawEntities([junction], art);
    const rotator = (): Container => (layer.children[0] as Container).children[0] as Container;
    const texture = (): Texture => (rotator().children[0] as Sprite).texture;

    layer.updateAnimations([junction], CONVEYOR_BELT_CYCLE_SECONDS / 2);
    expect(texture()).toBe(art(getJunctionArtKey(0)));

    // Băng chuyền bên trái (4, 5) hướng phải đổ vào → dòng chảy sang phải.
    const feeder = { ...createEntity(BUILDING_BANNER, 4, 5, 1), id: 2 };
    layer.addEntity(feeder, art);
    layer.updateAnimations([junction, feeder], 0);
    expect(texture()).toBe(art(getJunctionArtKey(CONVEYOR_FRAME_COUNT / 2)));
    expect(rotator().rotation).toBeCloseTo(-Math.PI / 2);

    // Băng chuyền đang xây thì chưa tính; bỏ băng đó đi thì junction lại đứng yên.
    layer.updateAnimations([junction], 0);
    expect(texture()).toBe(art(getJunctionArtKey(0)));
  });

  it('nhà chính: màn mở đầu điều khiển cửa và vị trí rơi, xong thì đóng cửa và trả về chỗ cũ', () => {
    const art = fullArt();
    const core = { ...createEntity(BUILDING_CORE, 0, 0), id: 1 };
    const layer = drawEntities([core], art);
    const view = layer.children[0] as Container;
    const doors = view.children[1] as Container;
    const [left, right] = doors.children as Sprite[];
    const gap = (): number => right.x - left.x;

    layer.applyCoreIntro([core], getCoreIntroPose(0));
    expect(view.visible).toBe(false);
    layer.applyCoreIntro([core], getCoreIntroPose(INTRO_DRONE_AT));
    expect(view.visible).toBe(true);
    expect(gap()).toBeCloseTo(2 * CORE_DOOR_SLIDE);
    layer.endCoreIntro([core]);
    expect(gap()).toBeCloseTo(0);
    expect(view.position.x).toBe(0);
    expect(view.pivot.y).toBe(0);
  });

  it('trụ súng: nòng giật khi shotCount tăng', () => {
    const art = fullArt();
    const turret = { ...createEntity(BUILDING_TURRET, 0, 0), id: 1 };
    const layer = drawEntities([turret], art);
    const barrel = (): Sprite => (((layer.children[0] as Container).children[1] as Container).children[0] as Sprite);

    layer.updateAnimations([turret], 0.1);
    expect(barrel().y).toBe(0);
    turret.shotCount = 1;
    layer.updateAnimations([turret], 0);
    expect(barrel().y).toBeCloseTo(TURRET_RECOIL_DISTANCE);
    layer.updateAnimations([turret], 10);
    expect(barrel().y).toBe(0);
  });

  it('removeEntity với id không tồn tại → không làm gì', () => {
    const layer = drawEntities([{ ...createEntity(UNIT_DRONE, 1, 1), id: 1 }]);
    layer.removeEntity(99);
    expect(layer.children).toHaveLength(1);
  });

  it('công trình thêm sau được chèn dưới đơn vị (drone không bị che)', () => {
    const drone = { ...createEntity(UNIT_DRONE, 1, 1), id: 1 };
    const core = { ...createEntity(BUILDING_CORE, 5, 5), id: 2 };
    const layer = drawEntities([core, drone]);
    const site = createConstructionSite(3, BUILDING_CORE, 9, 9);
    layer.addEntity(site);
    // Thứ tự con: core, công trình mới, drone (trên cùng).
    expect(layer.children[1].x).toBe(9 * TILE_SIZE);
    expect(layer.children[2].x).toBe(1 * TILE_SIZE);
  });

  it('băng chuyền: ảnh gốc hướng phải, rotation 0 (lên) xoay -90°, rotation 1 (phải) không xoay', () => {
    const getArt = fullArt();
    const up = drawEntities([createEntity(BUILDING_BANNER, 0, 0, 0)], getArt);
    expect(up.children[0].children[0].rotation).toBeCloseTo(-Math.PI / 2);

    const right = drawEntities([createEntity(BUILDING_BANNER, 0, 0, 1)], getArt);
    expect(right.children[0].children[0].rotation).toBeCloseTo(0);
  });

  it('setMapBounds: ẩn enemy khi còn ở vùng tối ngoài ranh giới và hiện dần khi bước vào map', () => {
    const bug = { ...createEntity(UNIT_BUG, 0, 0), id: 10, x: 5, y: -5 };
    const layer = drawEntities([]);
    layer.setMapBounds(20, 20);
    layer.addEntity(bug);

    // Ở vùng tối ngoài map (y = -5) → ẩn hoàn toàn.
    expect(layer.children[0].visible).toBe(false);

    // Bắt đầu bước qua ranh giới (y = -0.6 → 0.4 phần thân nằm trong map).
    bug.y = -0.6;
    layer.updateViews([bug]);
    expect(layer.children[0].visible).toBe(true);
    expect(layer.children[0].alpha).toBeCloseTo(0.4);

    // Đã bước hẳn vào trong map (y = 0) → hiện rõ hoàn toàn.
    bug.y = 0;
    layer.updateViews([bug]);
    expect(layer.children[0].visible).toBe(true);
    expect(layer.children[0].alpha).toBe(1);
  });

  it('ẩn enemy ngoài tầm nhìn và hiện lại khi vùng nhìn được cập nhật', () => {
    const bug = { ...createEntity(UNIT_BUG, 5, 5), id: 42 };
    const layer = drawEntities([]);
    layer.setMapBounds(20, 20);
    layer.setVisibleEnemyIds(new Set());
    layer.addEntity(bug);
    expect(layer.children[0].visible).toBe(false);

    layer.setVisibleEnemyIds(new Set([bug.id]));
    layer.updateViews([bug]);
    expect(layer.children[0].visible).toBe(true);

    layer.setVisibleEnemyIds(new Set());
    layer.updateViews([bug]);
    expect(layer.children[0].visible).toBe(false);
  });

  it('small spider cũng bị ẩn khi ngoài edge và chỉ hiện khi bước qua mép vào tầm nhìn', () => {
    const small = { ...createEntity(UNIT_SMALL_SPIDER, 0, 5), id: 55, x: -1 };
    const layer = drawEntities([]);
    layer.setMapBounds(20, 20);
    layer.setVisibleEnemyIds(new Set([small.id]));
    layer.addEntity(small);

    expect(layer.children[0].visible).toBe(false);

    small.x = -0.5;
    layer.updateViews([small]);
    expect(layer.children[0].visible).toBe(true);
    expect(layer.children[0].alpha).toBeCloseTo(0.5);
  });
});
