import { Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import {
  BUILDING_BANNER,
  BUILDING_CORE,
  BUILDING_COPPER_WALL,
  BUILDING_DRILL,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_IRON_WALL,
  BUILDING_JUNCTION,
  BUILDING_POWER_NODE,
  BUILDING_ROUTER,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  CONVEYOR_FRAME_SECONDS,
  SOURCE_PIXELS_PER_TILE,
  TILE_SIZE,
  UNIT_BUG,
  UNIT_DRONE,
  WINDMILL_BLADE_SPEED,
} from '../config';
import type { Entity, EntityType } from '../types';

export class EntityView extends Container {
  private conveyorSprite: Sprite | TilingSprite | undefined;
  private conveyorBaseTexture: Texture | undefined;
  private conveyorMoveTexture: Texture | undefined;
  private turretHead: Sprite | undefined;
  private turretWidth = 0;
  private turretHeight = 0;
  private enemyVisual: Sprite | Graphics | undefined;
  private enemyWidth = 0;
  private enemyHeight = 0;
  private windmillRotor: Graphics | undefined;
  private windmillActive = true;
  private animationTime = 0;

  setConveyorSprite(sprite: Sprite | TilingSprite, moveTexture?: Texture): void {
    this.conveyorSprite = sprite;
    this.conveyorBaseTexture = sprite.texture;
    this.conveyorMoveTexture = moveTexture;
  }

  setTurretHead(head: Sprite, width: number, height: number): void {
    this.turretHead = head;
    this.turretWidth = width;
    this.turretHeight = height;
  }

  setEnemyVisual(enemyVisual: Sprite | Graphics, width: number, height: number): void {
    this.enemyVisual = enemyVisual;
    this.enemyWidth = width;
    this.enemyHeight = height;
  }

  updateTurretAim(angle: number | undefined): void {
    if (this.turretHead === undefined || angle === undefined) {
      return;
    }
    this.turretHead.pivot.set(this.turretHead.texture.width / 2, this.turretHead.texture.height / 2);
    this.turretHead.position.set(this.turretWidth / 2, this.turretHeight / 2);
    // Ảnh gốc nòng súng hướng lên (-PI/2), nên xoay thêm PI/2 để khớp atan2(dy, dx).
    this.turretHead.rotation = angle + Math.PI / 2;
  }

  updateEnemyFacing(angle: number | undefined): void {
    if (this.enemyVisual === undefined || angle === undefined) {
      return;
    }
    if (this.enemyVisual instanceof Sprite) {
      this.enemyVisual.pivot.set(this.enemyVisual.texture.width / 2, this.enemyVisual.texture.height / 2);
    } else {
      this.enemyVisual.pivot.set(this.enemyWidth / 2, this.enemyHeight / 2);
    }
    this.enemyVisual.position.set(this.enemyWidth / 2, this.enemyHeight / 2);
    // Ảnh gốc và hình vẽ bug hướng lên (-PI/2), nên xoay thêm PI/2 để hướng đúng chiều di chuyển.
    this.enemyVisual.rotation = angle + Math.PI / 2;
  }

  setWindmillRotor(rotor: Graphics, active: boolean): void {
    this.windmillRotor = rotor;
    this.windmillActive = active;
  }

  setWindmillActive(active: boolean): void {
    this.windmillActive = active;
  }

  updateAnimation(deltaSeconds: number): void {
    if (this.windmillRotor !== undefined && this.windmillActive) {
      this.windmillRotor.rotation = (this.windmillRotor.rotation + deltaSeconds * WINDMILL_BLADE_SPEED) % (Math.PI * 2);
    }

    if (this.conveyorSprite === undefined || this.conveyorBaseTexture === undefined) {
      return;
    }

    this.animationTime = (this.animationTime + deltaSeconds) % (CONVEYOR_FRAME_SECONDS * 2);
    const isMovingFrame = this.animationTime >= CONVEYOR_FRAME_SECONDS;
    if (this.conveyorMoveTexture !== undefined) {
      this.conveyorSprite.texture = isMovingFrame ? this.conveyorMoveTexture : this.conveyorBaseTexture;
    } else if (this.conveyorSprite instanceof TilingSprite) {
      this.conveyorSprite.tilePosition.x = isMovingFrame ? this.conveyorSprite.tileScale.x : 0;
    }
  }
}

/**
 * Vẽ một thực thể theo định nghĩa và kích thước của nó (kích thước hiển thị = số ô × TILE_SIZE).
 * Nếu có sprite asset cho loại thực thể (getTexture trả về texture) thì vẽ bằng sprite,
 * co đúng kích thước thực thể; không có thì dùng hình vẽ Graphics theo artstyle.png như bản cũ.
 * Băng chuyền (băng rôn) xoay theo rotation (mỗi bước 90°, container con quay quanh tâm ô)
 * — áp cho cả sprite lẫn Graphics.
 * @param entity Dữ liệu thực thể từ createEntity.
 * @param getTexture Hàm tra texture theo loại thực thể (tuỳ chọn; bỏ qua thì luôn vẽ Graphics).
 * @returns Container chứa hình vẽ, (0, 0) là góc trên-trái của thực thể.
 */
export function drawEntity(
  entity: Entity,
  getTexture?: (type: EntityType) => Texture | undefined,
  getAnimationTexture?: (type: EntityType) => Texture | undefined,
  getBaseTexture?: (type: EntityType) => Texture | undefined,
): EntityView {
  const container = new EntityView();
  const width = entity.width * TILE_SIZE;
  const height = entity.height * TILE_SIZE;

  // Lớp hình vẽ của thực thể: sprite asset nếu có, ngược lại Graphics theo artstyle.
  const visual = new Container();
  const texture = getTexture?.(entity.type);
  const baseTexture = getBaseTexture?.(entity.type);
  if (texture !== undefined && baseTexture !== undefined) {
    // Thực thể 2 lớp (trụ súng): bệ phủ kín ô, phần đầu vẽ đè lên ở giữa.
    // Phần đầu giữ đúng tỉ lệ ảnh gốc (1 ô = SOURCE_PIXELS_PER_TILE px) nên có thể lớn hơn ô một chút, giống Mindustry.
    const base = new Sprite(baseTexture);
    base.width = width;
    base.height = height;
    visual.addChild(base);
    const scale = TILE_SIZE / SOURCE_PIXELS_PER_TILE;
    const head = new Sprite(texture);
    head.width = texture.width * scale;
    head.height = texture.height * scale;
    head.position.set((width - head.width) / 2, (height - head.height) / 2);
    visual.addChild(head);
    container.setTurretHead(head, width, height);
    container.updateTurretAim(entity.turretAimAngle);
  } else if (texture !== undefined) {
    const animationTexture =
      entity.type === BUILDING_BANNER ? getAnimationTexture?.(entity.type) : undefined;
    if (entity.type === BUILDING_BANNER && animationTexture === undefined) {
      const sprite = new TilingSprite({ texture, width, height });
      sprite.tileScale.set(width / texture.width, height / texture.height);
      container.setConveyorSprite(sprite);
      visual.addChild(sprite);
    } else {
      const sprite = new Sprite(texture);
      sprite.width = width;
      sprite.height = height;
      if (entity.type === BUILDING_BANNER) {
        container.setConveyorSprite(sprite, animationTexture);
      }
      visual.addChild(sprite);
      if (entity.type === UNIT_BUG) {
        container.setEnemyVisual(sprite, width, height);
        container.updateEnemyFacing(entity.enemyFacingAngle);
      }
    }
  } else {
    const graphics = drawEntityGraphics(entity, width, height);
    visual.addChild(graphics);
    if (entity.type === BUILDING_WINDMILL) {
      const rotor = drawWindmillRotor(width, height);
      visual.addChild(rotor);
      container.setWindmillRotor(rotor, !entity.constructing);
    } else if (entity.type === UNIT_BUG) {
      container.setEnemyVisual(graphics, width, height);
      container.updateEnemyFacing(entity.enemyFacingAngle);
    }
  }

  // Băng chuyền và router xoay quanh tâm ô theo rotation (mỗi bước 90°).
  // Ảnh gốc hướng phải, còn rotation của game quy ước 0 = lên, nên xoay (rotation - 1) × 90°.
  if (entity.type === BUILDING_BANNER || entity.type === BUILDING_ROUTER) {
    const rotator = new Container();
    rotator.pivot.set(width / 2, height / 2);
    rotator.position.set(width / 2, height / 2);
    rotator.rotation = (entity.rotation - 1) * (Math.PI / 2);
    rotator.addChild(visual);

    // Mũi tên chỉ hướng di chuyển của conveyor (hoặc hướng dump của router).
    // Vẽ riêng để luôn rõ ràng dù conveyor có sprite hay không, và xoay theo rotator.
    const arrow = drawConveyorArrow(width, height, entity.type === BUILDING_ROUTER);
    rotator.addChild(arrow);

    container.addChild(rotator);
  } else {
    container.addChild(visual);
  }

  return container;
}

/**
 * Vẽ mũi tên chỉ hướng di chuyển của conveyor (hoặc hướng dump của router).
 * Mũi tên nằm ở giữa ô, chỉ hướng phải (hướng gốc của ảnh Mindustry).
 * Rotator của container cha sẽ xoay mũi tên theo rotation của game.
 * @param width Chiều rộng ô hiển thị (pixel).
 * @param height Chiều cao ô hiển thị (pixel).
 * @param isRouter true nếu là router (màu vàng), false nếu conveyor (màu xanh bạc).
 * @Graphics chứa mũi tên, (0,0) là góc trên-trái của ô.
 */
function drawConveyorArrow(width: number, height: number, isRouter: boolean): Graphics {
  const arrowColor = isRouter ? 0xffd37f : 0x9aa2ad;
  const graphics = new Graphics();

  // Đường thẳng ngang qua giữa ô.
  graphics.moveTo(6, height / 2).lineTo(width - 6, height / 2);
  // Mũi tên phía bên phải (hướng gốc).
  graphics.moveTo(width - 6, height / 2).lineTo(width / 2 + 3, height / 2 - 7);
  graphics.moveTo(width - 6, height / 2).lineTo(width / 2 + 3, height / 2 + 7);
  graphics.stroke({ width: 2, color: arrowColor });

  // Hình tam giác mũi tên (đầu mũi) để rõ hơn.
  const tipSize = 7;
  graphics.beginFill(arrowColor);
  graphics.moveTo(width - 6, height / 2);
  graphics.lineTo(width / 2 + 4, height / 2 - tipSize / 2);
  graphics.lineTo(width / 2 + 4, height / 2 + tipSize / 2);
  graphics.endFill();

  return graphics;
}

/**
 * Vẽ hình Graphics của một thực thể theo artstyle.png (dùng khi loại thực thể không có sprite asset).
 * @param entity Dữ liệu thực thể (chỉ dùng entity.type để chọn hình).
 * @param width Chiều rộng hiển thị (pixel).
 * @param height Chiều cao hiển thị (pixel).
 * @returns Graphics đã vẽ xong, (0, 0) là góc trên-trái của thực thể.
 */
function drawEntityGraphics(entity: Entity, width: number, height: number): Graphics {
  const graphics = new Graphics();

  switch (entity.type) {
    case BUILDING_CORE: {
      // Core Base HQ: khối kim loại xám có bevel, hõm giữa và lõi cam phát sáng (3×3).
      graphics.rect(0, 0, width, height).fill(0x737986);
      graphics.rect(5, 5, width - 10, height - 10).fill(0x9aa2ad);
      graphics.rect(10, 10, width - 20, height - 20).fill(0x5f6570);
      const coreX = width / 2;
      const coreY = height / 2;
      graphics.rect(coreX - 18, coreY - 18, 36, 36).fill(0xe8842a);
      graphics.rect(coreX - 12, coreY - 12, 24, 24).fill(0xf7c948);
      // Đinh tán 4 góc.
      graphics.circle(8, 8, 3).fill(0x565d69);
      graphics.circle(width - 8, 8, 3).fill(0x565d69);
      graphics.circle(8, height - 8, 3).fill(0x565d69);
      graphics.circle(width - 8, height - 8, 3).fill(0x565d69);
      break;
    }

    case BUILDING_TURRET: {
      // Ballistic Turret: bệ vuông, đế tròn xám với 2 nòng hướng lên-phải.
      const centerX = width / 2;
      const centerY = height / 2;
      drawTurretBase(graphics, width, height);
      graphics.circle(centerX, centerY, 11).fill(0x7d828c);
      graphics.circle(centerX, centerY, 11).stroke({ width: 2, color: 0x565d69 });
      graphics.moveTo(centerX - 1, centerY + 1).lineTo(centerX + 9, centerY - 11);
      graphics.moveTo(centerX + 3, centerY + 3).lineTo(centerX + 13, centerY - 9);
      graphics.stroke({ width: 3, color: 0x9aa2ad });
      break;
    }

    case BUILDING_ELECTRIC_TURRET: {
      // Arc Turret: bệ vuông, đế tối với chữ thập điện cyan và lõi sáng.
      const centerX = width / 2;
      const centerY = height / 2;
      drawTurretBase(graphics, width, height);
      graphics.circle(centerX, centerY, 11).fill(0x3a3f47);
      graphics.rect(centerX - 10, centerY - 2, 20, 4).fill(0x35d2e0);
      graphics.rect(centerX - 2, centerY - 10, 4, 20).fill(0x35d2e0);
      graphics.circle(centerX, centerY, 4).fill(0xbdf3fa);
      break;
    }

    case BUILDING_DRILL: {
      // Drill Rig: đĩa tối chiếm trọn 2×2 ô với chữ X kim loại sáng ở giữa.
      graphics.rect(0, 0, width, height).fill(0x2e2a26);
      graphics.moveTo(10, 10).lineTo(width - 10, height - 10);
      graphics.moveTo(width - 10, 10).lineTo(10, height - 10);
      graphics.stroke({ width: 9, color: 0xb9bec5 });
      graphics.circle(width / 2, height / 2, 6).fill(0x6b7280);
      break;
    }

    case BUILDING_IRON_WALL: {
      // Iron Wall: tấm kim loại xám sáng có viền và 4 đinh tán.
      graphics.rect(2, 2, width - 4, height - 4).fill(0xb9bec5);
      graphics.rect(2, 2, width - 4, height - 4).stroke({ width: 2, color: 0x8a8f98 });
      graphics.circle(7, 7, 1.5).fill(0x8a8f98);
      graphics.circle(width - 7, 7, 1.5).fill(0x8a8f98);
      graphics.circle(7, height - 7, 1.5).fill(0x8a8f98);
      graphics.circle(width - 7, height - 7, 1.5).fill(0x8a8f98);
      break;
    }

    case BUILDING_COPPER_WALL: {
      // Copper Wall: tấm kim loại cam có viền và 4 đinh tán.
      graphics.rect(2, 2, width - 4, height - 4).fill(0xc9722e);
      graphics.rect(2, 2, width - 4, height - 4).stroke({ width: 2, color: 0x9a5622 });
      graphics.circle(7, 7, 1.5).fill(0x9a5622);
      graphics.circle(width - 7, 7, 1.5).fill(0x9a5622);
      graphics.circle(7, height - 7, 1.5).fill(0x9a5622);
      graphics.circle(width - 7, height - 7, 1.5).fill(0x9a5622);
      break;
    }

    case BUILDING_BANNER: {
      // Băng chuyền fallback (không có sprite asset): dải băng tối với mũi tên hướng phải,
      // cùng hướng với ảnh gốc của Mindustry (rotator sẽ xoay theo rotation của game).
      graphics.rect(4, 4, width - 8, height - 8).fill(0x2e3138);
      graphics.rect(6, height / 2 - 2, width - 12, 4).fill(0x9aa2ad);
      graphics.moveTo(width - 6, height / 2).lineTo(width / 2 + 2, height / 2 - 7).lineTo(width / 2 + 2, height / 2 + 7).fill(0x9aa2ad);
      break;
    }

    case BUILDING_ROUTER: {
      // Router: hộp tối với mũi tên chỉ hướng dump (hướng phải, rotator sẽ xoay theo rotation).
      graphics.rect(2, 2, width - 4, height - 4).fill(0x3a3f47);
      graphics.rect(6, height / 2 - 2, width - 12, 4).fill(0xffd37f);
      graphics.moveTo(width - 6, height / 2).lineTo(width / 2 + 2, height / 2 - 7).lineTo(width / 2 + 2, height / 2 + 7).fill(0xffd37f);
      break;
    }

    case BUILDING_JUNCTION: {
      // Junction: khối thép với 2 rãnh băng chuyền giao nhau theo chữ thập và cầu nối trung tâm.
      const cx = width / 2;
      const cy = height / 2;
      graphics.rect(1, 1, width - 2, height - 2).fill(0x5f6570);
      graphics.rect(1, 1, width - 2, height - 2).stroke({ width: 2, color: 0x3a3f47 });
      // Hai rãnh băng chuyền cắt ngang và dọc.
      graphics.rect(2, cy - 6, width - 4, 12).fill(0x2e3138);
      graphics.rect(cx - 6, 2, 12, height - 4).fill(0x2e3138);
      // Vạch dẫn hướng ở 4 cửa vào/ra.
      graphics.rect(4, cy - 1.5, width - 8, 3).fill(0x9aa2ad);
      graphics.rect(cx - 1.5, 4, 3, height - 8).fill(0x9aa2ad);
      // Tấm cầu kim loại ở tâm che phần giao cắt.
      graphics.rect(cx - 7, cy - 7, 14, 14).fill(0x737986);
      graphics.rect(cx - 7, cy - 7, 14, 14).stroke({ width: 1.5, color: 0xb9bec5 });
      graphics.rect(cx - 2, cy - 2, 4, 4).fill(0xffd37f);
      break;
    }

    case BUILDING_WINDMILL: {
      // Cối xay gió (2×2): bệ tua-bin thép tối, cuộn đồng phát điện và vòng phát sáng vàng cam.
      const cx = width / 2;
      const cy = height / 2;
      graphics.rect(2, 2, width - 4, height - 4).fill(0x3a3f47);
      graphics.rect(2, 2, width - 4, height - 4).stroke({ width: 2, color: 0x262a30 });
      graphics.rect(7, 7, width - 14, height - 14).fill(0x525866);
      // 4 chân đế góc.
      graphics.rect(5, 5, 8, 8).fill(0x737986);
      graphics.rect(width - 13, 5, 8, 8).fill(0x737986);
      graphics.rect(5, height - 13, 8, 8).fill(0x737986);
      graphics.rect(width - 13, height - 13, 8, 8).fill(0x737986);
      // Stator vòng đồng & lõi tụ điện.
      graphics.circle(cx, cy, 16).fill(0x2e3138);
      graphics.circle(cx, cy, 16).stroke({ width: 3, color: 0xc9722e });
      graphics.circle(cx, cy, 9).fill(0x5f6570);
      break;
    }

    case BUILDING_POWER_NODE: {
      // Trụ cột nối điện (1×1): đế thép vuông có kẹp góc, vòng cách điện đồng và lõi tụ sáng vàng.
      const cx = width / 2;
      const cy = height / 2;
      graphics.rect(4, 4, width - 8, height - 8).fill(0x3a3f47);
      graphics.rect(4, 4, width - 8, height - 8).stroke({ width: 1.5, color: 0x262a30 });
      graphics.rect(2, 2, 6, 6).fill(0x737986);
      graphics.rect(width - 8, 2, 6, 6).fill(0x737986);
      graphics.rect(2, height - 8, 6, 6).fill(0x737986);
      graphics.rect(width - 8, height - 8, 6, 6).fill(0x737986);
      graphics.circle(cx, cy, 8).fill(0xc9722e);
      graphics.circle(cx, cy, 8).stroke({ width: 1.5, color: 0x9aa2ad });
      graphics.circle(cx, cy, 4.5).fill(0xffd37f);
      graphics.circle(cx, cy, 2).fill(0xfff5d6);
      break;
    }

    case UNIT_DRONE: {
      // Player Drone: phi thuyền xám hình mũi nhọn hướng lên với đèn cyan.
      const centerX = width / 2;
      graphics.moveTo(centerX, 3).lineTo(centerX + 9, height - 9).lineTo(centerX, height - 13).lineTo(centerX - 9, height - 9).fill(0x9aa2ad);
      graphics.circle(centerX, 12, 3).fill(0x35d2e0);
      graphics.circle(centerX - 5, height - 8, 2).fill(0x35d2e0);
      graphics.circle(centerX + 5, height - 8, 2).fill(0x35d2e0);
      break;
    }

    case UNIT_BUG: {
      // Enemy Crawler: nhện tối với thân elip, đầu nhỏ và 4 chân.
      const centerX = width / 2;
      const centerY = height / 2 + 2;
      graphics.moveTo(centerX - 5, centerY - 2).lineTo(centerX - 12, centerY - 10);
      graphics.moveTo(centerX - 5, centerY + 2).lineTo(centerX - 12, centerY + 10);
      graphics.moveTo(centerX + 5, centerY - 2).lineTo(centerX + 12, centerY - 10);
      graphics.moveTo(centerX + 5, centerY + 2).lineTo(centerX + 12, centerY + 10);
      graphics.stroke({ width: 2, color: 0x2e2a26 });
      graphics.ellipse(centerX, centerY, 6, 9).fill(0x3a3f47);
      graphics.circle(centerX, centerY - 9, 4).fill(0x2e2a26);
      break;
    }

    default:
      // Loại lạ: ô hồng tím để dễ nhận ra lỗi.
      graphics.rect(0, 0, width, height).fill(0xff00ff);
      break;
  }

  return graphics;
}

/**
 * Vẽ bệ vuông xám của trụ súng (giống block.png của Mindustry), dùng khi thiếu sprite asset.
 * @param graphics Graphics để vẽ vào.
 * @param width Chiều rộng hiển thị (pixel).
 * @param height Chiều cao hiển thị (pixel).
 */
function drawTurretBase(graphics: Graphics, width: number, height: number): void {
  graphics.rect(0, 0, width, height).fill(0x5f6570);
  graphics.rect(2, 2, width - 4, height - 4).fill(0x737986);
}

/** Vẽ bộ 4 cánh quạt của cối xay gió, neo tại tâm để xoay quanh trục. */
function drawWindmillRotor(width: number, height: number): Graphics {
  const rotor = new Graphics();
  const radius = Math.min(width, height) * 0.41;
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const px = -sin;
    const py = cos;
    // Cánh quạt vát thuôn từ trục ra đầu cánh.
    rotor
      .moveTo(px * 2.5, py * 2.5)
      .lineTo(cos * radius + px * 4.5, sin * radius + py * 4.5)
      .lineTo(cos * (radius + 2) - px * 1.5, sin * (radius + 2) - py * 1.5)
      .lineTo(-px * 2, -py * 2)
      .fill(0xe2e8f0)
      .stroke({ width: 1, color: 0x94a3b8 });
  }
  rotor.circle(0, 0, 5.5).fill(0xffd37f).stroke({ width: 1.5, color: 0xc9722e });
  rotor.position.set(width / 2, height / 2);
  return rotor;
}
