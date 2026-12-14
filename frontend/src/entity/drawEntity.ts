import { Container, Graphics, Sprite } from 'pixi.js';
import type { Texture } from 'pixi.js';
import {
  BUILD_CELL_SIZE,
  BUILD_GHOST_ALPHA,
  BUILD_HOT_CELLS,
  BUILDING_BANNER,
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_JUNCTION,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  CORE_DOOR_SLIDE,
  DRILL_ROTOR_SPEED,
  isEnemyType,
  TILE_SIZE,
  TURRET_RECOIL_DISTANCE,
  TURRET_RECOIL_SECONDS,
  TURRET_RETARGET_ANGLE,
  ENEMY_TURN_SPEED,
  TURRET_TURN_SECONDS,
  SMALL_SPIDER_SIZE_TILES,
  SPIDER_SIZE_TILES,
  UNIT_SMALL_SPIDER,
  UNIT_DRONE,
  WINDMILL_BLADE_SPEED,
} from '../config';
import {
  ART_KEYS,
  getConveyorArt,
  getConveyorArtKey,
  getJunctionArtKey,
  SINGLE_ART_KEY_BY_TYPE,
} from '../render/buildingArt';
import type { ConveyorShape } from '../render/buildingArt';
import { getBuildCells } from '../render/getBuildCells';
import type { Entity } from '../types';
import { DroneRig } from './droneRig';
import { SpiderRig } from './spiderRig';

/** Tra ảnh theo khoá (xem render/buildingArt.ts); trả về undefined nếu chưa có ảnh đó. */
export type ArtLookup = (key: string) => Texture | undefined;

/** Tỉ lệ từ pixel PNG sang pixel thế giới. PNG đúng cỡ trong game (ô 1×1 = 32×32) nên tỉ lệ là 1. */
export const ART_SCALE = 1;

/** Vị trí tâm xoay của đầu súng trong ảnh nòng/thân (xem khung nhìn 34×34 trong scripts/buildAssets.mjs). */
const TURRET_HEAD_ANCHOR_Y = 23 / 34;

export class EntityView extends Container {
  private art: ArtLookup | undefined;
  private turretHead: Container | undefined;
  private turretBarrel: Sprite | undefined;
  private recoilSecondsLeft = 0;
  private lastShotCount = 0;
  private aimTarget: number | undefined;
  private aimFrom = 0;
  private aimElapsed = TURRET_TURN_SECONDS;
  private hitFlashSecondsLeft = 0;
  private spider: SpiderRig | undefined;
  private drone: DroneRig | undefined;
  private lastX: number | undefined;
  private lastY = 0;
  private rotor: Sprite | undefined;
  private rotorSpeed = 0;
  private beltSprite: Sprite | undefined;
  private beltKind: 'conveyor' | 'junction' | undefined;
  private junctionRotator: Container | undefined;
  private conveyorShape: ConveyorShape = 'straight';
  private beltFrame = 0;
  private doorLeft: Sprite | undefined;
  private doorRight: Sprite | undefined;
  private doorOpen = 0;
  private doorRestX = 0;
  private facingTarget: number | undefined;
  private reveal:
    | { content: Container; ghost: EntityView; mask: Graphics; hot: Graphics; cells: number }
    | undefined;

  /**
   * Công trình đang xây: bóng mờ cả khối, phần đã đắp hiện rõ dần từng ô nhỏ. Chỉ quét trong ô của công trình,
   * phần nhô lên trên (nòng súng) hiện ra khi xây xong.
   * @param entity Công trình; xây xong (hoặc không đang xây) thì hình trở lại bình thường.
   */
  syncBuildReveal(entity: Entity): void {
    if (!entity.constructing || entity.maxHp <= 0) {
      this.endBuildReveal();
      return;
    }
    if (this.reveal === undefined) {
      if (this.art === undefined || this.children.length === 0) {
        return;
      }
      const content = new Container();
      // Chép danh sách trước khi chuyển: removeChildren() của Pixi trả về thứ tự ngược, làm đế đè lên đầu súng.
      content.addChild(...[...this.children]);
      const ghost = drawEntity(entity, this.art);
      ghost.alpha = BUILD_GHOST_ALPHA;
      const mask = new Graphics();
      const hot = new Graphics();
      this.addChild(ghost, content, mask, hot);
      content.mask = mask;
      this.reveal = { content, ghost, mask, hot, cells: -1 };
    }

    const columns = (entity.width * TILE_SIZE) / BUILD_CELL_SIZE;
    const rows = (entity.height * TILE_SIZE) / BUILD_CELL_SIZE;
    const progress = Math.max(0, Math.min(1, entity.hp / entity.maxHp));
    const count = Math.floor(progress * columns * rows);
    if (count === this.reveal.cells) {
      return;
    }
    const { content, mask, hot } = this.reveal;
    this.reveal.cells = count;
    content.visible = count > 0;
    mask.clear();
    hot.clear();
    getBuildCells(count, columns, rows).forEach((cell, index) => {
      const x = cell.x * BUILD_CELL_SIZE;
      const y = cell.y * BUILD_CELL_SIZE;
      mask.rect(x, y, BUILD_CELL_SIZE, BUILD_CELL_SIZE).fill(0xffffff);
      // Ô vừa đắp còn nóng sáng.
      const age = (count - index) / BUILD_HOT_CELLS;
      if (age < 1) {
        hot.rect(x, y, BUILD_CELL_SIZE, BUILD_CELL_SIZE).fill({ color: 0xfff1cc, alpha: 1 - age });
      }
    });
  }

  private endBuildReveal(): void {
    if (this.reveal === undefined) {
      return;
    }
    const { content, ghost, mask, hot } = this.reveal;
    this.reveal = undefined;
    content.mask = null;
    content.visible = true;
    for (const child of [ghost, mask, hot]) {
      this.removeChild(child);
      child.destroy({ children: true });
    }
  }

  setArt(art: ArtLookup | undefined): void {
    this.art = art;
  }

  /** Khai báo cánh quạt (máy đào, cối xay gió) và tốc độ quay (radian/giây). */
  setRotor(rotor: Sprite, speed: number): void {
    this.rotor = rotor;
    this.rotorSpeed = speed;
  }

  /** Có cánh quạt đang quay không. */
  hasRotor(): boolean {
    return this.rotor !== undefined;
  }

  /**
   * Quay cánh quạt thêm một bước (sửa tại chỗ). Không làm gì nếu hình này không có cánh quạt.
   * @param deltaSeconds Thời gian từ khung hình trước (giây).
   */
  spinRotor(deltaSeconds: number): void {
    if (this.rotor === undefined) {
      return;
    }
    this.rotor.rotation = (this.rotor.rotation + this.rotorSpeed * deltaSeconds) % (Math.PI * 2);
  }

  /** Khai báo sprite mặt băng (băng chuyền hoặc junction) sẽ đổi ảnh theo khung hình. */
  setBelt(sprite: Sprite, kind: 'conveyor' | 'junction'): void {
    this.beltSprite = sprite;
    this.beltKind = kind;
  }

  /** Cập nhật kiểu nối và khung hình vạch của băng chuyền/junction; chỉ đổi ảnh khi có thay đổi. */
  setBeltState(shape: ConveyorShape, frame: number): void {
    this.reveal?.ghost.setBeltState(shape, frame);
    if (this.beltSprite === undefined || (shape === this.conveyorShape && frame === this.beltFrame)) {
      return;
    }
    this.conveyorShape = shape;
    this.beltFrame = frame;
    const key = this.beltKind === 'junction' ? getJunctionArtKey(frame) : getConveyorArtKey(shape, frame);
    const texture = this.art?.(key);
    if (texture !== undefined) {
      this.beltSprite.texture = texture;
    }
    // Kiểu "phải" là ảnh "trái" lật dọc quanh trục chạy.
    const mirrored = this.beltKind === 'conveyor' && getConveyorArt(shape).mirrored;
    this.beltSprite.scale.y = mirrored ? -ART_SCALE : ART_SCALE;
  }

  /** Khai báo container xoay của junction (ảnh gốc có vạch chạy xuống; xoay để vạch chạy theo hướng khác). */
  setJunctionRotator(rotator: Container): void {
    this.junctionRotator = rotator;
  }

  /**
   * Junction: không có băng chuyền nào đổ vào thì đứng yên (khung 0); có thì vạch chạy theo hướng đó.
   * @param flow Hướng dòng chảy (0 = lên, 1 = phải, 2 = xuống, 3 = trái) hoặc null nếu đứng yên.
   * @param frame Khung hình vạch hiện tại (đồng hồ chung của băng chuyền).
   */
  setJunctionFlow(flow: number | null, frame: number): void {
    if (this.junctionRotator !== undefined && flow !== null) {
      // Ảnh gốc chạy xuống (flow 2) = không xoay; mỗi bước hướng xoay thêm 90° theo chiều kim đồng hồ.
      this.junctionRotator.rotation = (flow - 2) * (Math.PI / 2);
    }
    this.setBeltState('straight', flow === null ? 0 : frame);
  }

  /** Kiểu nối hiện tại của băng chuyền (straight nếu chưa đặt). */
  getConveyorShape(): ConveyorShape {
    return this.conveyorShape;
  }

  setCoreDoors(left: Sprite, right: Sprite): void {
    this.doorLeft = left;
    this.doorRight = right;
    this.doorRestX = left.x;
  }

  /**
   * Trượt hai cánh cửa nhà chính ra hai bên (cửa chui xuống dưới khung viền, bị cắt theo khoang).
   * @param progress 0 = đóng kín, 1 = mở hoàn toàn.
   */
  setCoreOpen(progress: number): void {
    if (this.doorLeft === undefined || this.doorRight === undefined || progress === this.doorOpen) {
      return;
    }
    this.doorOpen = progress;
    const eased = progress * progress * (3 - 2 * progress);
    this.doorLeft.x = this.doorRestX - CORE_DOOR_SLIDE * eased;
    this.doorRight.x = this.doorRestX + CORE_DOOR_SLIDE * eased;
  }

  setTurretHead(head: Container, barrel: Sprite | undefined, shotCount: number): void {
    this.turretHead = head;
    this.turretBarrel = barrel;
    this.lastShotCount = shotCount;
  }

  /**
   * Nhận số phát đã bắn của trụ súng; tăng lên so với lần trước thì cho nòng giật lại.
   * @param shotCount Entity.shotCount mới nhất.
   */
  syncShotCount(shotCount: number): void {
    if (shotCount > this.lastShotCount && this.turretBarrel !== undefined) {
      this.recoilSecondsLeft = TURRET_RECOIL_SECONDS;
    }
    this.lastShotCount = shotCount;
  }

  /** Đưa nòng súng về dần vị trí cũ sau khi giật. Gọi mỗi khung hình. */
  stepRecoil(deltaSeconds: number): void {
    if (this.turretBarrel === undefined || this.recoilSecondsLeft <= 0) {
      return;
    }
    this.recoilSecondsLeft = Math.max(0, this.recoilSecondsLeft - deltaSeconds);
    const remaining = this.recoilSecondsLeft / TURRET_RECOIL_SECONDS;
    // Trục nòng hướng lên trong ảnh nên giật lại = dịch xuống (+y trong hệ toạ độ của đầu súng).
    this.turretBarrel.y = TURRET_RECOIL_DISTANCE * remaining * remaining;
  }

  setSpider(spider: SpiderRig): void {
    this.spider = spider;
  }

  setDrone(drone: DroneRig): void {
    this.drone = drone;
  }

  /** Cho drone nhấp nhô và quay đầu theo vận tốc. Gọi mỗi khung hình. */
  animateDrone(entity: Entity, deltaSeconds: number): void {
    // Đang đào / xây / sửa / xoá thì quay mũi về mục tiêu.
    const target =
      entity.miningTile !== undefined ? { x: entity.miningTile.x + 0.5, y: entity.miningTile.y + 0.5 } : entity.work;
    const aim =
      target === undefined
        ? undefined
        : { x: target.x - entity.x - entity.width / 2, y: target.y - entity.y - entity.height / 2 };
    this.drone?.animate(deltaSeconds, entity.vx ?? 0, entity.vy ?? 0, aim);
  }

  /** Cho nhện cử động theo dữ liệu mới nhất: bước chân khi di chuyển, chồm tới khi tấn công. */
  animateEnemy(entity: Entity): void {
    if (this.spider === undefined) {
      return;
    }
    if (this.lastX !== undefined) {
      this.spider.walk(Math.hypot(entity.x - this.lastX, entity.y - this.lastY));
    }
    this.lastX = entity.x;
    this.lastY = entity.y;
    this.spider.lunge(entity.enemyState === 'attacking' ? entity.enemyLastAttackTime : undefined);
  }

  updateTurretAim(angle: number | undefined): void {
    if (this.turretHead === undefined || angle === undefined) {
      return;
    }
    // Ảnh đầu súng hướng lên (−y); góc 0 của game hướng phải nên cộng thêm 90°.
    const next = angle + Math.PI / 2;
    if (this.aimTarget !== undefined && Math.abs(shortestTurn(this.aimTarget, next)) > TURRET_RETARGET_ANGLE) {
      // Đổi mục tiêu: xoay mượt từ góc đang hiển thị (stepAim), không giật sang ngay.
      this.aimFrom = this.turretHead.rotation;
      this.aimElapsed = 0;
    }
    this.aimTarget = next;
    this.applyAim();
  }

  /** Tiến hoạt ảnh xoay đầu súng sang mục tiêu mới. Gọi mỗi khung hình. */
  stepAim(deltaSeconds: number): void {
    if (this.aimElapsed >= TURRET_TURN_SECONDS) {
      return;
    }
    this.aimElapsed = Math.min(TURRET_TURN_SECONDS, this.aimElapsed + deltaSeconds);
    this.applyAim();
  }

  private applyAim(): void {
    if (this.turretHead === undefined || this.aimTarget === undefined) {
      return;
    }
    const p = this.aimElapsed / TURRET_TURN_SECONDS;
    this.turretHead.rotation =
      p >= 1 ? this.aimTarget : this.aimFrom + shortestTurn(this.aimFrom, this.aimTarget) * p * p * (3 - 2 * p);
  }

  /** Cho kẻ địch loé sáng khi trúng đòn. */
  flashHit(seconds: number): void {
    this.hitFlashSecondsLeft = seconds;
    this.spider?.setFlash(true);
  }

  stepHitFlash(deltaSeconds: number): void {
    if (this.hitFlashSecondsLeft <= 0) {
      return;
    }
    this.hitFlashSecondsLeft = Math.max(0, this.hitFlashSecondsLeft - deltaSeconds);
    this.spider?.setFlash(this.hitFlashSecondsLeft > 0);
  }

  updateEnemyFacing(angle: number | undefined): void {
    if (this.spider !== undefined && angle !== undefined) {
      // Ảnh nhện hướng đầu lên (−y); góc 0 của game hướng phải nên cộng thêm 90°.
      const next = angle + Math.PI / 2;
      // Lần đầu đặt thẳng hướng, sau đó stepEnemyFacing quay dần tới.
      if (this.facingTarget === undefined) {
        this.spider.rotation = next;
      }
      this.facingTarget = next;
    }
  }

  /** Quay đầu nhện dần về hướng đang đi, theo đường ngắn nhất. */
  stepEnemyFacing(deltaSeconds: number): void {
    if (this.spider === undefined || this.facingTarget === undefined) {
      return;
    }
    const turn = shortestTurn(this.spider.rotation, this.facingTarget);
    const limit = ENEMY_TURN_SPEED * deltaSeconds;
    this.spider.rotation += Math.max(-limit, Math.min(limit, turn));
  }
}

/** Góc quay ngắn nhất (−π..π) để đi từ from tới to. */
function shortestTurn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

/** Sprite một mảnh, đặt tâm ảnh tại (x, y) và dùng tỉ lệ chung ART_SCALE. */
function createPart(texture: Texture, x: number, y: number, anchorY = 0.5): Sprite {
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5, anchorY);
  sprite.scale.set(ART_SCALE);
  sprite.position.set(x, y);
  return sprite;
}

/**
 * Vẽ một thực thể bằng asset PNG; công trình nhiều phần (trụ súng, máy đào, cối xay gió) ghép từ các sprite riêng
 * để từng phần chuyển động độc lập (quay cánh, giật nòng...). Thiếu ảnh thì không vẽ gì (không có hình thay thế).
 * @param entity Dữ liệu thực thể từ createEntity.
 * @param getArt Hàm tra ảnh theo khoá (render/buildingArt.ts).
 * @returns Container chứa sprite, (0, 0) là góc trên-trái của thực thể.
 */
export function drawEntity(entity: Entity, getArt?: ArtLookup): EntityView {
  const container = new EntityView();
  container.setArt(getArt);
  if (getArt === undefined) {
    return container;
  }

  const width = entity.width * TILE_SIZE;
  const height = entity.height * TILE_SIZE;
  const centerX = width / 2;
  const centerY = height / 2;

  if (isEnemyType(entity.type)) {
    const body = getArt(ART_KEYS.spiderBody);
    const leg = getArt(ART_KEYS.spiderLeg);
    if (body !== undefined && leg !== undefined) {
      const size = entity.type === UNIT_SMALL_SPIDER ? SMALL_SPIDER_SIZE_TILES : SPIDER_SIZE_TILES;
      const spider = new SpiderRig(body, leg, size);
      spider.position.set(centerX, centerY);
      container.addChild(spider);
      container.setSpider(spider);
      container.updateEnemyFacing(entity.enemyFacingAngle);
    }
    return container;
  }

  switch (entity.type) {
    case BUILDING_CORE: {
      const base = getArt(ART_KEYS.coreBase);
      const door = getArt(ART_KEYS.coreDoor);
      if (base === undefined || door === undefined) {
        return container;
      }
      // Thân (đã gồm khung viền) → hai cánh cửa cắt theo khoang 40×40. Chỉ có một ảnh cửa: cánh phải là bản lật ngang.
      const left = createPart(door, centerX, centerY);
      const right = createPart(door, centerX, centerY);
      right.scale.x = -ART_SCALE;
      const doors = new Container();
      doors.addChild(left, right);
      const bay = new Graphics().rect(centerX - 20, centerY - 20, 40, 40).fill(0xffffff);
      doors.mask = bay;
      container.addChild(createPart(base, centerX, centerY), doors, bay);
      container.setCoreDoors(left, right);
      return container;
    }

    case BUILDING_BANNER: {
      const texture = getArt(getConveyorArtKey('straight', 0));
      if (texture !== undefined) {
        // Ảnh băng chuyền quay mặt sang phải; rotation 0 (lên) = −90°, 1 (phải) = 0°, ...
        const rotator = new Container();
        rotator.pivot.set(centerX, centerY);
        rotator.position.set(centerX, centerY);
        rotator.rotation = (entity.rotation - 1) * (Math.PI / 2);
        const sprite = createPart(texture, centerX, centerY);
        rotator.addChild(sprite);
        container.addChild(rotator);
        container.setBelt(sprite, 'conveyor');
      }
      return container;
    }

    case BUILDING_JUNCTION: {
      const texture = getArt(getJunctionArtKey(0));
      if (texture !== undefined) {
        const rotator = new Container();
        rotator.pivot.set(centerX, centerY);
        rotator.position.set(centerX, centerY);
        const sprite = createPart(texture, centerX, centerY);
        rotator.addChild(sprite);
        container.addChild(rotator);
        container.setBelt(sprite, 'junction');
        container.setJunctionRotator(rotator);
      }
      return container;
    }

    case BUILDING_DRILL:
    case BUILDING_WINDMILL: {
      const isDrill = entity.type === BUILDING_DRILL;
      const baseTexture = getArt(isDrill ? ART_KEYS.drillBase : ART_KEYS.windmillBase);
      const rotorTexture = getArt(isDrill ? ART_KEYS.drillRotor : ART_KEYS.windmillRotor);
      if (baseTexture !== undefined && rotorTexture !== undefined) {
        const rotor = createPart(rotorTexture, centerX, centerY);
        container.addChild(createPart(baseTexture, centerX, centerY), rotor);
        container.setRotor(rotor, isDrill ? DRILL_ROTOR_SPEED : WINDMILL_BLADE_SPEED);
      }
      return container;
    }

    case BUILDING_TURRET:
    case BUILDING_ELECTRIC_TURRET: {
      const isGun = entity.type === BUILDING_TURRET;
      const baseTexture = getArt(ART_KEYS.turretBase);
      const headTexture = getArt(isGun ? ART_KEYS.turretHead : ART_KEYS.arcTurretHead);
      const barrelTexture = isGun ? getArt(ART_KEYS.turretBarrel) : undefined;
      if (baseTexture === undefined || headTexture === undefined || (isGun && barrelTexture === undefined)) {
        return container;
      }
      const head = new Container();
      head.position.set(centerX, centerY);
      // Nòng nằm dưới thân đầu súng để khi giật lại thì chui vào trong thân.
      const barrel =
        barrelTexture === undefined ? undefined : createPart(barrelTexture, 0, 0, TURRET_HEAD_ANCHOR_Y);
      if (barrel !== undefined) {
        head.addChild(barrel);
      }
      // Đầu súng điện (một mảnh, đối xứng) có tâm ở giữa ảnh; đầu súng đạn có tâm xoay thấp hơn để chừa chỗ cho nòng.
      head.addChild(createPart(headTexture, 0, 0, isGun ? TURRET_HEAD_ANCHOR_Y : 0.5));
      container.addChild(createPart(baseTexture, centerX, centerY), head);
      container.setTurretHead(head, barrel, entity.shotCount ?? 0);
      container.updateTurretAim(entity.turretAimAngle);
      return container;
    }

    default:
      break;
  }

  const key = SINGLE_ART_KEY_BY_TYPE[entity.type];
  const texture = key === undefined ? undefined : getArt(key);
  if (texture === undefined) {
    return container;
  }

  if (entity.type === UNIT_DRONE) {
    const drone = new DroneRig(texture, entity.width);
    drone.position.set(centerX, centerY);
    container.addChild(drone);
    container.setDrone(drone);
    return container;
  }

  const sprite = new Sprite(texture);
  sprite.width = width;
  sprite.height = height;
  container.addChild(sprite);
  return container;
}
