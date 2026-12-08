import { describe, expect, it } from 'vitest';
import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import {
  BUILDING_BANNER,
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_JUNCTION,
  BUILDING_ROUTER,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  DRILL_ROTOR_SPEED,
  CORE_DOOR_SLIDE,
  TILE_SIZE,
  SMALL_SPIDER_SIZE_TILES,
  SPIDER_SIZE_TILES,
  TURRET_RECOIL_DISTANCE,
  TURRET_RECOIL_SECONDS,
  UNIT_BUG,
  UNIT_SMALL_SPIDER,
  WINDMILL_BLADE_SPEED,
} from '../config';
import { ART_KEYS, getConveyorArtKey, getJunctionArtKey } from '../render/buildingArt';
import { createEntity } from './createEntity';
import { drawEntity } from './drawEntity';

/** Ảnh giả đúng cỡ trong game: 1×1 là 32 px, 2×2 là 64 px, 3×3 là 96 px. */
const sized = (width: number, height = width): Texture => new Texture({ frame: new Rectangle(0, 0, width, height) });

/** Tra ảnh giả: khoá → texture theo bảng; khoá không có trong bảng → undefined. */
const artOf = (table: Record<string, Texture>) => (key: string) => table[key];

describe('drawEntity', () => {
  it('nhà chính: thân (gồm khung viền) + 2 cánh cửa từ MỘT ảnh cửa (cánh phải lật ngang), cắt theo khoang; cửa trượt ra khi mở', () => {
    const core = drawEntity(
      createEntity(BUILDING_CORE, 0, 0),
      artOf({ [ART_KEYS.coreBase]: sized(96), [ART_KEYS.coreDoor]: sized(96) }),
    );
    expect(core.getLocalBounds().width).toBeCloseTo(3 * TILE_SIZE);
    expect(core.getLocalBounds().height).toBeCloseTo(3 * TILE_SIZE);
    // children: thân, lớp cửa, mặt nạ khoang.
    expect(core.children).toHaveLength(3);
    const doors = core.children[1] as Container;
    const [left, right] = doors.children as Sprite[];
    expect(doors.mask).toBe(core.children[2]);
    expect(left.texture).toBe(right.texture);
    expect(left.scale.x).toBeGreaterThan(0);
    expect(right.scale.x).toBeLessThan(0);
    expect(left.x).toBe(right.x);

    core.setCoreOpen(1);
    expect(left.x).toBeCloseTo(1.5 * TILE_SIZE - CORE_DOOR_SLIDE);
    expect(right.x).toBeCloseTo(1.5 * TILE_SIZE + CORE_DOOR_SLIDE);
    core.setCoreOpen(0);
    expect(left.x).toBe(right.x);
  });

  it('máy đào: ghép nền và cánh, chỉ cánh quay quanh tâm', () => {
    const drill = drawEntity(
      createEntity(BUILDING_DRILL, 0, 0),
      artOf({ [ART_KEYS.drillBase]: sized(64), [ART_KEYS.drillRotor]: sized(64) }),
    );
    expect(drill.children).toHaveLength(2);
    const [base, rotor] = drill.children as Sprite[];
    expect(base.width).toBe(2 * TILE_SIZE);
    expect(rotor.width).toBe(2 * TILE_SIZE);
    expect(rotor.position.x).toBe(TILE_SIZE);
    expect(rotor.position.y).toBe(TILE_SIZE);
    expect(drill.hasRotor()).toBe(true);

    drill.spinRotor(0.5);
    expect(rotor.rotation).toBeCloseTo(DRILL_ROTOR_SPEED * 0.5);
    expect(base.rotation).toBe(0);
  });

  it('cối xay gió: nền 1×1 ô, cánh quạt nằm gọn trong ô và quay ở giữa', () => {
    const windmill = drawEntity(
      createEntity(BUILDING_WINDMILL, 0, 0),
      artOf({ [ART_KEYS.windmillBase]: sized(32), [ART_KEYS.windmillRotor]: sized(32) }),
    );
    const [base, rotor] = windmill.children as Sprite[];
    expect(base.width).toBe(TILE_SIZE);
    expect(rotor.width).toBe(TILE_SIZE);
    expect(rotor.position.x).toBe(TILE_SIZE / 2);
    expect(rotor.position.y).toBe(TILE_SIZE / 2);

    windmill.spinRotor(0.25);
    expect(rotor.rotation).toBeCloseTo(WINDMILL_BLADE_SPEED * 0.25);
    expect(base.rotation).toBe(0);
  });

  it('spinRotor không làm gì với hình không có cánh, và quay vòng sau một vòng đầy', () => {
    expect(() => drawEntity(createEntity(BUILDING_CORE, 0, 0)).spinRotor(1)).not.toThrow();

    const drill = drawEntity(
      createEntity(BUILDING_DRILL, 0, 0),
      artOf({ [ART_KEYS.drillBase]: sized(64), [ART_KEYS.drillRotor]: sized(64) }),
    );
    drill.spinRotor((Math.PI * 2) / DRILL_ROTOR_SPEED + 0.1);
    expect((drill.children[1] as Sprite).rotation).toBeCloseTo(DRILL_ROTOR_SPEED * 0.1);
  });

  it('thiếu asset thì không vẽ hình thay thế bằng code', () => {
    expect(drawEntity(createEntity(BUILDING_CORE, 0, 0)).children).toHaveLength(0);
    expect(drawEntity(createEntity(BUILDING_CORE, 0, 0), artOf({ [ART_KEYS.coreBase]: sized(96) })).children).toHaveLength(0);
    expect(drawEntity(createEntity(BUILDING_TURRET, 0, 0), () => undefined).children).toHaveLength(0);
    expect(drawEntity(createEntity(BUILDING_DRILL, 0, 0), artOf({ [ART_KEYS.drillBase]: sized(64) })).children).toHaveLength(0);
  });

  it('trụ súng đạn: bệ + đầu súng gồm nòng riêng nằm dưới thân đầu; xoay theo hướng ngắm', () => {
    const turret = drawEntity(
      createEntity(BUILDING_TURRET, 0, 0),
      artOf({
        [ART_KEYS.turretBase]: sized(32),
        [ART_KEYS.turretBarrel]: sized(32),
        [ART_KEYS.turretHead]: sized(32),
      }),
    );
    expect(turret.children).toHaveLength(2);
    const [base, head] = turret.children as [Sprite, Container];
    expect(base.width).toBe(TILE_SIZE);
    expect(head.children).toHaveLength(2);
    expect(head.position.x).toBe(TILE_SIZE / 2);
    expect(head.position.y).toBe(TILE_SIZE / 2);

    turret.updateTurretAim(0);
    expect(head.rotation).toBeCloseTo(Math.PI / 2);
  });

  it('nòng súng giật lùi mỗi lần bắn rồi trở về chỗ cũ', () => {
    const entity = createEntity(BUILDING_TURRET, 0, 0);
    const turret = drawEntity(
      entity,
      artOf({
        [ART_KEYS.turretBase]: sized(32),
        [ART_KEYS.turretBarrel]: sized(32),
        [ART_KEYS.turretHead]: sized(32),
      }),
    );
    const barrel = (turret.children[1] as Container).children[0] as Sprite;
    expect(barrel.y).toBe(0);

    turret.syncShotCount(0);
    turret.stepRecoil(0.1);
    expect(barrel.y).toBe(0);

    turret.syncShotCount(1);
    turret.stepRecoil(0);
    expect(barrel.y).toBeCloseTo(TURRET_RECOIL_DISTANCE);
    turret.stepRecoil(TURRET_RECOIL_SECONDS / 2);
    expect(barrel.y).toBeGreaterThan(0);
    expect(barrel.y).toBeLessThan(TURRET_RECOIL_DISTANCE);
    turret.stepRecoil(TURRET_RECOIL_SECONDS);
    expect(barrel.y).toBe(0);

    // Phát bắn thứ hai lại giật; cùng số phát thì không giật thêm.
    turret.syncShotCount(1);
    turret.stepRecoil(0);
    expect(barrel.y).toBe(0);
    turret.syncShotCount(2);
    turret.stepRecoil(0);
    expect(barrel.y).toBeCloseTo(TURRET_RECOIL_DISTANCE);
  });

  it('trụ súng được vẽ lại khi đã bắn nhiều phát thì không giật ngay', () => {
    const entity = { ...createEntity(BUILDING_TURRET, 0, 0), shotCount: 7 };
    const turret = drawEntity(
      entity,
      artOf({
        [ART_KEYS.turretBase]: sized(32),
        [ART_KEYS.turretBarrel]: sized(32),
        [ART_KEYS.turretHead]: sized(32),
      }),
    );
    turret.syncShotCount(7);
    turret.stepRecoil(0);
    expect(((turret.children[1] as Container).children[0] as Sprite).y).toBe(0);
  });

  it('trụ súng điện: đầu súng một mảnh (không có nòng) nên không giật', () => {
    const turret = drawEntity(
      createEntity(BUILDING_ELECTRIC_TURRET, 0, 0),
      artOf({ [ART_KEYS.turretBase]: sized(32), [ART_KEYS.arcTurretHead]: sized(32) }),
    );
    expect((turret.children[1] as Container).children).toHaveLength(1);
    expect(() => {
      turret.syncShotCount(3);
      turret.stepRecoil(0.1);
    }).not.toThrow();
  });

  it('băng chuyền: ảnh gốc hướng phải, xoay theo rotation; đổi ảnh theo kiểu nối và khung hình', () => {
    const straight0 = sized(32);
    const curve5 = sized(32);
    const art = artOf({ [getConveyorArtKey('straight', 0)]: straight0, [getConveyorArtKey('curve_left', 3)]: curve5 });

    const up = drawEntity(createEntity(BUILDING_BANNER, 0, 0, 0), art);
    const rotator = up.children[0] as Container;
    expect(rotator.rotation).toBeCloseTo(-Math.PI / 2);
    const sprite = rotator.children[0] as Sprite;
    expect(sprite).toBeInstanceOf(Sprite);
    expect(sprite.texture).toBe(straight0);
    expect(sprite.width).toBe(TILE_SIZE);

    up.setBeltState('curve_left', 3);
    expect(sprite.scale.y).toBeGreaterThan(0);
    expect(sprite.texture).toBe(curve5);
    expect(up.getConveyorShape()).toBe('curve_left');
    // Ảnh của khung/kiểu chưa có thì giữ ảnh cũ thay vì biến mất.
    up.setBeltState('cross', 2);
    expect(sprite.texture).toBe(curve5);

    // Kiểu "phải" dùng ảnh "trái" lật dọc.
    up.setBeltState('curve_right', 3);
    expect(sprite.texture).toBe(curve5);
    expect(sprite.scale.y).toBeLessThan(0);
    up.setBeltState('curve_left', 3);
    expect(sprite.scale.y).toBeGreaterThan(0);

    expect((drawEntity(createEntity(BUILDING_BANNER, 0, 0, 1), art).children[0] as Container).rotation).toBe(0);
  });

  it('junction: đứng yên khi không có băng chuyền đổ vào; có thì đổi ảnh theo khung và xoay theo hướng dòng chảy', () => {
    const f0 = sized(32);
    const f3 = sized(32);
    const junction = drawEntity(
      createEntity(BUILDING_JUNCTION, 0, 0),
      artOf({ [getJunctionArtKey(0)]: f0, [getJunctionArtKey(2)]: f3 }),
    );
    const rotator = junction.children[0] as Container;
    const sprite = rotator.children[0] as Sprite;
    expect(sprite.texture).toBe(f0);

    junction.setJunctionFlow(null, 2);
    expect(sprite.texture).toBe(f0);

    // Ảnh gốc chạy xuống; mỗi hướng khác xoay thêm 90° theo chiều kim đồng hồ.
    junction.setJunctionFlow(2, 2);
    expect(sprite.texture).toBe(f3);
    expect(rotator.rotation).toBeCloseTo(0);
    junction.setJunctionFlow(3, 2);
    expect(rotator.rotation).toBeCloseTo(Math.PI / 2);
    junction.setJunctionFlow(1, 2);
    expect(rotator.rotation).toBeCloseTo(-Math.PI / 2);

    // Hết băng đổ vào → về khung 0 (đứng yên).
    junction.setJunctionFlow(null, 3);
    expect(sprite.texture).toBe(f0);
  });

  it('router: chỉ có thân, không còn mũi tên nên không xoay theo rotation', () => {
    const router = drawEntity(createEntity(BUILDING_ROUTER, 0, 0, 3), artOf({ [ART_KEYS.router]: sized(32) }));
    expect(router.children).toHaveLength(1);
    expect(router.children[0]).toBeInstanceOf(Sprite);
    expect(router.children[0].rotation).toBe(0);
  });

  it('nhện ghép từ thân + 8 chân, đặt giữa ô và quay theo hướng đi; nhện nhỏ là bản thu nhỏ', () => {
    const art = artOf({ [ART_KEYS.spiderBody]: sized(40), [ART_KEYS.spiderLeg]: sized(18, 10) });
    const bug = createEntity(UNIT_BUG, 0, 0);
    bug.enemyFacingAngle = Math.PI / 2;
    const spider = drawEntity(bug, art).children[0] as Container;
    expect(spider.position.x).toBe(TILE_SIZE / 2);
    expect(spider.rotation).toBeCloseTo(Math.PI);
    expect(spider.scale.x).toBeCloseTo((SPIDER_SIZE_TILES * TILE_SIZE) / 40);
    expect((spider.children[0] as Container).children).toHaveLength(10); // 8 chân + thân + lớp loé sáng

    const small = drawEntity(createEntity(UNIT_SMALL_SPIDER, 0, 0), art).children[0] as Container;
    expect(small.scale.x).toBeCloseTo((SMALL_SPIDER_SIZE_TILES * TILE_SIZE) / 40);
  });

  it('chân nhện chỉ cử động khi nhện di chuyển', () => {
    const art = artOf({ [ART_KEYS.spiderBody]: sized(40), [ART_KEYS.spiderLeg]: sized(18, 10) });
    const bug = createEntity(UNIT_BUG, 5, 5);
    const view = drawEntity(bug, art);
    const leg = ((view.children[0] as Container).children[0] as Container).children[0];
    const rest = leg.rotation;
    view.animateEnemy(bug);
    view.animateEnemy(bug);
    expect(leg.rotation).toBe(rest);
    view.animateEnemy({ ...bug, x: 5.3 });
    expect(leg.rotation).not.toBe(rest);
  });
});
