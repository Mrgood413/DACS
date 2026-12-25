import { Container, Graphics, Sprite } from 'pixi.js';
import type { Texture } from 'pixi.js';
import {
  BUILD_CELL_SIZE,
  BUILD_GHOST_ALPHA,
  BUILD_HOT_CELLS,
  BUILDING_CONVEYOR,
  BUILDING_CORE,
  BUILDING_DUCT,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_JUNCTION,
  BUILDING_SORTER,
  BUILDING_LASER_TURRET,
  BUILDING_TURRET,
  BUILDING_TURRET_2,
  BUILDING_WINDMILL,
  CORE_DOOR_SLIDE,
  ENEMY_TURN_SPEED,
  getEnemyStat,
  isEnemyType,
  TILE_SIZE,
  TURRET_RECOIL_DISTANCE,
  TURRET_RECOIL_SECONDS,
  TURRET_STATS,
  UNIT_ANT,
  UNIT_DRONE,
  UNIT_SMALL_SPIDER,
  UNIT_SNAIL,
  WINDMILL_BLADE_SPEED,
} from '../config';
import {
  ART_KEYS,
  getConveyorArt,
  getConveyorArtKey,
  getDuctArtKey,
  getItemArtKey,
  getJunctionArtKey,
  SINGLE_ART_KEY_BY_TYPE,
} from '../render/buildingArt';
import type { ConveyorShape } from '../render/buildingArt';
import { getBuildCells } from '../render/getBuildCells';
import type { Entity } from '../types';
import { clamp01 } from '../render/fxMath';
import { MOTIONS } from './buildingMotions';
import type { Motion } from './buildingMotions';
import { DroneRig } from './droneRig';
import { AntRig, SnailRig } from './enemyRigs';
import type { EnemyRig } from './enemyRigs';
import { SpiderRig } from './spiderRig';

export type ArtLookup = (key: string) => Texture | undefined;

export const ART_SCALE = 1;

const TURRET_HEAD_ANCHOR_Y = 23 / 34;
const DEFAULT_TURN_SPEED = Math.PI * 2;
const IDLE_DELAY_SECONDS = 0.5;

/** Trụ laser tính theo tick của lancer: 60 tick = 1 giây, nạp 40 tick rồi bắn. */
const LASER_TICKS = 60;
const LASER_SHOT_TICK = 40;
const LASER_BEAM_TICKS = 16;
const LASER_COOL_TICKS = 75;
const LASER_KICK_PIXELS = 8;
const LASER_KICK_TICKS = 80;
const LASER_TIP = { x: -6, y: -25.5, width: 12, height: 11 };

type LaserHead = { body: Container; hotTip: Sprite; hotMask: Graphics };

const FILTER_ICON_SIZE = 12;

type BeltKind = 'conveyor' | 'duct' | 'junction';

export class EntityView extends Container {
  private art: ArtLookup | undefined;
  private turretHead: Container | undefined;
  private turretBarrels: { sprite: Sprite; restY: number; secondsLeft: number }[] = [];
  private turnSpeed = DEFAULT_TURN_SPEED;
  private laser: LaserHead | undefined;
  private laserTick = Infinity;
  private lastShotCount = 0;
  private aimTarget: number | undefined;
  private hitFlashSecondsLeft = 0;
  private enemy: EnemyRig | undefined;
  private drone: DroneRig | undefined;
  private lastX: number | undefined;
  private lastY = 0;
  private rotor: Sprite | undefined;
  private rotorSpeed = 0;
  private beltSprite: Sprite | undefined;
  private beltKind: BeltKind | undefined;
  private glassSprite: Sprite | undefined;
  private motion: Motion | undefined;
  private workSeconds: number | null = null;
  private idleSeconds = 0;
  private junctionRotator: Container | undefined;
  private filterIcon: Sprite | undefined;
  private filterItem: number | undefined;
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

  setRotor(rotor: Sprite, speed: number): void {
    this.rotor = rotor;
    this.rotorSpeed = speed;
  }

  spinRotor(deltaSeconds: number): void {
    if (this.rotor === undefined) {
      return;
    }
    this.rotor.rotation = (this.rotor.rotation + this.rotorSpeed * deltaSeconds) % (Math.PI * 2);
  }

  setMotion(motion: Motion): void {
    this.motion = motion;
  }

  /** Khối chỉ cử động khi `working`; `idleDelay` giữ cử động thêm một lúc để không bị giật khi nghỉ rất ngắn. */
  stepWork(working: boolean, deltaSeconds: number, idleDelay = 0): void {
    if (this.motion === undefined) {
      return;
    }
    this.idleSeconds = working ? 0 : this.idleSeconds + deltaSeconds;
    if (working || (this.workSeconds !== null && this.idleSeconds < idleDelay)) {
      this.workSeconds = (this.workSeconds ?? 0) + deltaSeconds;
    } else if (this.workSeconds === null) {
      return;
    } else {
      this.workSeconds = null;
    }
    this.motion(this.workSeconds);
  }

  stepDrill(working: boolean, deltaSeconds: number): void {
    this.stepWork(working, deltaSeconds, IDLE_DELAY_SECONDS);
  }

  setBelt(sprite: Sprite, kind: BeltKind, glass?: Sprite): void {
    this.glassSprite = glass;
    this.beltSprite = sprite;
    this.beltKind = kind;
  }

  hideGlass(): void {
    if (this.glassSprite !== undefined) {
      this.glassSprite.visible = false;
    }
  }

  setBeltState(shape: ConveyorShape, frame: number): void {
    this.reveal?.ghost.setBeltState(shape, frame);
    if (this.beltSprite === undefined || (shape === this.conveyorShape && frame === this.beltFrame)) {
      return;
    }
    this.conveyorShape = shape;
    this.beltFrame = frame;
    const texture = this.art?.(getBeltArtKey(this.beltKind, shape, frame));
    if (texture !== undefined) {
      this.beltSprite.texture = texture;
    }
    const mirrored = this.beltKind !== 'junction' && getConveyorArt(shape).mirrored;
    this.beltSprite.scale.y = mirrored ? -ART_SCALE : ART_SCALE;
    const glass = this.glassSprite === undefined ? undefined : this.art?.(getDuctArtKey(shape, 'glass'));
    if (this.glassSprite !== undefined && glass !== undefined) {
      this.glassSprite.texture = glass;
      this.glassSprite.scale.y = this.beltSprite.scale.y;
    }
  }

  setFilterIcon(icon: Sprite): void {
    this.filterIcon = icon;
  }

  setFilterItem(item: number | undefined): void {
    if (this.filterIcon === undefined || item === this.filterItem) {
      return;
    }
    this.filterItem = item;
    const texture = item === undefined ? undefined : this.art?.(getItemArtKey(item));
    this.filterIcon.visible = texture !== undefined;
    if (texture !== undefined) {
      this.filterIcon.texture = texture;
      this.filterIcon.setSize(FILTER_ICON_SIZE);
    }
  }

  setJunctionRotator(rotator: Container): void {
    this.junctionRotator = rotator;
  }

  setJunctionFlow(flow: number | null, frame: number): void {
    if (this.junctionRotator !== undefined && flow !== null) {
      this.junctionRotator.rotation = (flow - 2) * (Math.PI / 2);
    }
    this.setBeltState('straight', flow === null ? 0 : frame);
  }

  getConveyorShape(): ConveyorShape {
    return this.conveyorShape;
  }

  setCoreDoors(left: Sprite, right: Sprite): void {
    this.doorLeft = left;
    this.doorRight = right;
    this.doorRestX = left.x;
  }

  setCoreOpen(progress: number): void {
    if (this.doorLeft === undefined || this.doorRight === undefined || progress === this.doorOpen) {
      return;
    }
    this.doorOpen = progress;
    const eased = progress * progress * (3 - 2 * progress);
    this.doorLeft.x = this.doorRestX - CORE_DOOR_SLIDE * eased;
    this.doorRight.x = this.doorRestX + CORE_DOOR_SLIDE * eased;
  }

  setTurretHead(head: Container, barrels: Sprite[], shotCount: number, turnSpeed: number, laser?: LaserHead): void {
    this.turretHead = head;
    this.turretBarrels = barrels.map((sprite) => ({ sprite, restY: sprite.y, secondsLeft: 0 }));
    this.lastShotCount = shotCount;
    this.turnSpeed = turnSpeed;
    this.laser = laser;
  }

  syncShotCount(shotCount: number): void {
    if (shotCount > this.lastShotCount) {
      const barrel = this.turretBarrels[(shotCount - 1) % this.turretBarrels.length];
      if (barrel !== undefined) {
        barrel.secondsLeft = TURRET_RECOIL_SECONDS;
      }
      this.laserTick = 0;
    }
    this.lastShotCount = shotCount;
  }

  stepRecoil(deltaSeconds: number): void {
    for (const barrel of this.turretBarrels) {
      if (barrel.secondsLeft > 0) {
        barrel.secondsLeft = Math.max(0, barrel.secondsLeft - deltaSeconds);
        const remaining = barrel.secondsLeft / TURRET_RECOIL_SECONDS;
        barrel.sprite.y = barrel.restY + TURRET_RECOIL_DISTANCE * remaining * remaining;
      }
    }
    this.stepLaser(deltaSeconds);
  }

  /** Mũi trụ laser nóng dần lúc nạp, giật lùi khi bắn, rồi nguội từ dưới lên trên. */
  private stepLaser(deltaSeconds: number): void {
    if (this.laser === undefined || this.laserTick === Infinity) {
      return;
    }
    this.laserTick += deltaSeconds * LASER_TICKS;
    const { body, hotTip, hotMask } = this.laser;
    const shot = this.laserTick - LASER_SHOT_TICK;
    const cool = clamp01((shot - LASER_BEAM_TICKS) / LASER_COOL_TICKS);
    body.y = shot < 0 ? 0 : LASER_KICK_PIXELS * clamp01(1 - shot / LASER_KICK_TICKS) ** 1.8;
    hotTip.visible = cool < 1;
    hotTip.alpha = clamp01(this.laserTick / LASER_SHOT_TICK);
    hotMask.scale.y = 1 - cool;
    if (cool >= 1) {
      this.laserTick = Infinity;
    }
  }

  setEnemy(enemy: EnemyRig): void {
    this.enemy = enemy;
  }

  setDrone(drone: DroneRig): void {
    this.drone = drone;
  }

  animateDrone(entity: Entity, deltaSeconds: number): void {
    const target =
      entity.miningTile !== undefined ? { x: entity.miningTile.x + 0.5, y: entity.miningTile.y + 0.5 } : entity.work;
    const aim =
      target === undefined
        ? undefined
        : { x: target.x - entity.x - entity.width / 2, y: target.y - entity.y - entity.height / 2 };
    this.drone?.animate(deltaSeconds, entity.vx ?? 0, entity.vy ?? 0, aim);
  }

  animateEnemy(entity: Entity): void {
    if (this.enemy === undefined) {
      return;
    }
    if (this.lastX !== undefined) {
      this.enemy.walk(Math.hypot(entity.x - this.lastX, entity.y - this.lastY));
    }
    this.lastX = entity.x;
    this.lastY = entity.y;
    this.enemy.attack(entity.enemyState === 'attacking' ? entity.enemyLastAttackTime : undefined);
  }

  updateTurretAim(angle: number | undefined): void {
    if (this.turretHead === undefined || angle === undefined) {
      return;
    }
    const next = angle + Math.PI / 2;
    if (this.aimTarget === undefined) {
      this.turretHead.rotation = next;
    }
    this.aimTarget = next;
  }

  stepAim(deltaSeconds: number): void {
    if (this.turretHead === undefined || this.aimTarget === undefined) {
      return;
    }
    const turn = shortestTurn(this.turretHead.rotation, this.aimTarget);
    const limit = this.turnSpeed * deltaSeconds;
    this.turretHead.rotation += Math.max(-limit, Math.min(limit, turn));
  }

  flashHit(seconds: number): void {
    this.hitFlashSecondsLeft = seconds;
    this.enemy?.setFlash(true);
  }

  stepHitFlash(deltaSeconds: number): void {
    if (this.hitFlashSecondsLeft <= 0) {
      return;
    }
    this.hitFlashSecondsLeft = Math.max(0, this.hitFlashSecondsLeft - deltaSeconds);
    this.enemy?.setFlash(this.hitFlashSecondsLeft > 0);
  }

  updateEnemyFacing(angle: number | undefined): void {
    if (this.enemy !== undefined && angle !== undefined) {
      const next = angle + Math.PI / 2;
      if (this.facingTarget === undefined) {
        this.enemy.rotation = next;
      }
      this.facingTarget = next;
    }
  }

  stepEnemyFacing(deltaSeconds: number): void {
    if (this.enemy === undefined || this.facingTarget === undefined) {
      return;
    }
    const turn = shortestTurn(this.enemy.rotation, this.facingTarget);
    const limit = ENEMY_TURN_SPEED * deltaSeconds;
    this.enemy.rotation += Math.max(-limit, Math.min(limit, turn));
  }
}

function shortestTurn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function getBeltArtKey(kind: BeltKind | undefined, shape: ConveyorShape, frame: number): string {
  if (kind === 'junction') {
    return getJunctionArtKey(frame);
  }
  return kind === 'duct' ? getDuctArtKey(shape, 'frame') : getConveyorArtKey(shape, frame);
}

function createEnemyRig(entity: Entity, getArt: ArtLookup): EnemyRig | undefined {
  if (entity.type === UNIT_ANT) {
    return new AntRig(getArt);
  }
  if (entity.type === UNIT_SNAIL) {
    return new SnailRig(getArt);
  }
  const body = getArt(ART_KEYS.spiderBody);
  const leg = getArt(ART_KEYS.spiderLeg);
  if (body === undefined || leg === undefined) {
    return undefined;
  }
  // Nhện nhỏ bước dài hơn so với thân, không thì chân đổi quá nhanh nhìn rối mắt.
  const stride = entity.type === UNIT_SMALL_SPIDER ? 1.2 : 0.545;
  return new SpiderRig(body, leg, getEnemyStat(entity.type).size, stride);
}

/** Lớp kính của ống dẫn, đặt trên item đang chạy trong ống. */
export function createDuctGlass(entity: Pick<Entity, 'rotation'>, texture: Texture): { view: Container; sprite: Sprite } {
  const view = new Container();
  const sprite = createPart(texture, 0, 0);
  view.rotation = (entity.rotation - 1) * (Math.PI / 2);
  view.addChild(sprite);
  return { view, sprite };
}

function createPart(texture: Texture, x: number, y: number, anchorY = 0.5): Sprite {
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5, anchorY);
  sprite.scale.set(ART_SCALE);
  sprite.position.set(x, y);
  return sprite;
}

function createCorner(texture: Texture, x: number, y: number): Sprite {
  const sprite = new Sprite(texture);
  sprite.position.set(x, y);
  return sprite;
}

const TURRET_2_BARREL_X = [-13.5, -1.5];

/** Nhanh hơn trên server một chút để đầu trụ không bị trễ so với góc nhận được. */
function getTurnSpeed(type: number): number {
  const stat = TURRET_STATS[type];
  return 'turnSpeed' in stat ? stat.turnSpeed * 1.5 : DEFAULT_TURN_SPEED;
}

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
    const enemy = createEnemyRig(entity, getArt);
    if (enemy !== undefined) {
      enemy.position.set(centerX, centerY);
      container.addChild(enemy);
      container.setEnemy(enemy);
      container.updateEnemyFacing(entity.enemyFacingAngle);
    }
    return container;
  }

  const createMotion = MOTIONS[entity.type];
  if (createMotion !== undefined) {
    const body = new Container();
    body.pivot.set(centerX, centerY);
    body.position.set(centerX, centerY);
    body.rotation = entity.rotation * (Math.PI / 2);
    let complete = true;
    const motion = createMotion(body, (key) => {
      const texture = getArt(key);
      complete &&= texture !== undefined;
      return texture;
    });
    if (complete) {
      container.addChild(body);
      container.setMotion(motion);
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
      const left = createPart(door, centerX, centerY);
      const right = createPart(door, centerX, centerY);
      right.scale.x = -ART_SCALE;
      const doors = new Container();
      doors.addChild(left, right);
      const bay = new Graphics().rect(centerX - 23, centerY - 23, 46, 46).fill(0xffffff);
      doors.mask = bay;
      container.addChild(createPart(base, centerX, centerY), doors, bay);
      container.setCoreDoors(left, right);
      return container;
    }

    case BUILDING_DUCT:
    case BUILDING_CONVEYOR: {
      const kind = entity.type === BUILDING_DUCT ? 'duct' : 'conveyor';
      const texture = getArt(getBeltArtKey(kind, 'straight', 0));
      const glassTexture = kind === 'duct' ? getArt(getDuctArtKey('straight', 'glass')) : undefined;
      if (texture !== undefined) {
        const rotator = new Container();
        rotator.pivot.set(centerX, centerY);
        rotator.position.set(centerX, centerY);
        rotator.rotation = (entity.rotation - 1) * (Math.PI / 2);
        const sprite = createPart(texture, centerX, centerY);
        rotator.addChild(sprite);
        const glass = glassTexture === undefined ? undefined : createPart(glassTexture, centerX, centerY);
        if (glass !== undefined) {
          rotator.addChild(glass);
        }
        container.addChild(rotator);
        container.setBelt(sprite, kind, glass);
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

    case BUILDING_SORTER: {
      const texture = getArt(ART_KEYS.sorter);
      if (texture !== undefined) {
        const body = createPart(texture, centerX, centerY);
        body.rotation = (entity.rotation - 1) * (Math.PI / 2);
        const icon = createPart(texture, centerX, centerY);
        icon.visible = false;
        container.addChild(body, icon);
        container.setFilterIcon(icon);
        container.setFilterItem(entity.filterItem);
      }
      return container;
    }

    case BUILDING_WINDMILL: {
      const baseTexture = getArt(ART_KEYS.windmillBase);
      const rotorTexture = getArt(ART_KEYS.windmillRotor);
      if (baseTexture !== undefined && rotorTexture !== undefined) {
        const rotor = createPart(rotorTexture, centerX, centerY);
        container.addChild(createPart(baseTexture, centerX, centerY), rotor);
        container.setRotor(rotor, WINDMILL_BLADE_SPEED);
      }
      return container;
    }

    case BUILDING_TURRET_2: {
      const base = getArt(ART_KEYS.turret2Base);
      const barrel = getArt(ART_KEYS.turret2Barrel);
      const headTexture = getArt(ART_KEYS.turret2Head);
      if (base === undefined || barrel === undefined || headTexture === undefined) {
        return container;
      }
      const head = new Container();
      head.position.set(centerX, centerY);
      const barrels = TURRET_2_BARREL_X.map((x) => createCorner(barrel, x, -44));
      head.addChild(...barrels, createCorner(headTexture, -22, -22));
      container.addChild(createPart(base, centerX, centerY), head);
      container.setTurretHead(head, barrels, entity.shotCount ?? 0, getTurnSpeed(entity.type));
      container.updateTurretAim(entity.turretAimAngle);
      return container;
    }

    case BUILDING_LASER_TURRET: {
      const base = getArt(ART_KEYS.laserBase);
      const headTexture = getArt(ART_KEYS.laserHead);
      const hotTexture = getArt(ART_KEYS.laserHotTip);
      if (base === undefined || headTexture === undefined || hotTexture === undefined) {
        return container;
      }
      const head = new Container();
      head.position.set(centerX, centerY);
      const body = new Container();
      const hotTip = createCorner(hotTexture, -26, -28);
      hotTip.visible = false;
      const hotMask = new Graphics().rect(0, 0, LASER_TIP.width, LASER_TIP.height).fill(0xffffff);
      hotMask.position.set(LASER_TIP.x, LASER_TIP.y);
      hotTip.mask = hotMask;
      body.addChild(createCorner(headTexture, -26, -28), hotTip, hotMask);
      head.addChild(body);
      container.addChild(createPart(base, centerX, centerY), head);
      container.setTurretHead(head, [], entity.shotCount ?? 0, getTurnSpeed(entity.type), { body, hotTip, hotMask });
      container.updateTurretAim(entity.turretAimAngle);
      return container;
    }

    case BUILDING_TURRET:
    case BUILDING_ELECTRIC_TURRET: {
      const isGun = entity.type === BUILDING_TURRET;
      const baseTexture = getArt(ART_KEYS.turretBase);
      const headTexture = getArt(isGun ? ART_KEYS.turretHead : ART_KEYS.electricTurretHead);
      const barrelTexture = isGun ? getArt(ART_KEYS.turretBarrel) : undefined;
      if (baseTexture === undefined || headTexture === undefined || (isGun && barrelTexture === undefined)) {
        return container;
      }
      const head = new Container();
      head.position.set(centerX, centerY);
      const barrel =
        barrelTexture === undefined ? undefined : createPart(barrelTexture, 0, 0, TURRET_HEAD_ANCHOR_Y);
      if (barrel !== undefined) {
        head.addChild(barrel);
      }
      head.addChild(createPart(headTexture, 0, 0, isGun ? TURRET_HEAD_ANCHOR_Y : 0.5));
      container.addChild(createPart(baseTexture, centerX, centerY), head);
      container.setTurretHead(head, barrel === undefined ? [] : [barrel], entity.shotCount ?? 0, getTurnSpeed(entity.type));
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
