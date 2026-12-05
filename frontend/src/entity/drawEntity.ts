import { Container, Sprite } from 'pixi.js';
import type { Texture } from 'pixi.js';
import {
  BUILDING_BANNER,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_ROUTER,
  BUILDING_TURRET,
  isEnemyType,
  TILE_SIZE,
  UNIT_BUG,
} from '../config';
import type { Entity, EntityType } from '../types';

export class EntityView extends Container {
  private turretHead: Sprite | undefined;
  private turretWidth = 0;
  private turretHeight = 0;
  private enemySprite: Sprite | undefined;
  private enemyCenterX = 0;
  private enemyCenterY = 0;
  private enemyFacingOffset = Math.PI / 2;

  setTurretHead(head: Sprite, width: number, height: number): void {
    this.turretHead = head;
    this.turretWidth = width;
    this.turretHeight = height;
  }

  setEnemySprite(sprite: Sprite, width: number, height: number): void {
    this.enemySprite = sprite;
    this.enemyCenterX = width / 2;
    this.enemyCenterY = height / 2;
  }

  updateTurretAim(angle: number | undefined): void {
    if (this.turretHead === undefined || angle === undefined) {
      return;
    }
    this.turretHead.pivot.set(this.turretHead.texture.width / 2, this.turretHead.texture.height / 2);
    this.turretHead.position.set(this.turretWidth / 2, this.turretHeight / 2);
    this.turretHead.rotation = angle + Math.PI / 2;
  }

  updateEnemyFacing(angle: number | undefined): void {
    if (this.enemySprite === undefined || angle === undefined) {
      return;
    }
    this.enemySprite.pivot.set(this.enemySprite.texture.width / 2, this.enemySprite.texture.height / 2);
    this.enemySprite.position.set(this.enemyCenterX, this.enemyCenterY);
    this.enemySprite.rotation = angle + this.enemyFacingOffset;
  }
}

/**
 * Vẽ một thực thể bằng asset; các lớp nhiều phần (trụ súng) ghép từ các sprite riêng.
 * @param entity Dữ liệu thực thể từ createEntity.
 * @param getTexture Hàm tra ảnh chính theo loại thực thể.
 * @param getBaseTexture Hàm tra ảnh bệ của trụ súng.
 * @returns Container chứa sprite, (0, 0) là góc trên-trái của thực thể.
 */
export function drawEntity(
  entity: Entity,
  getTexture?: (type: EntityType) => Texture | undefined,
  getBaseTexture?: (type: EntityType) => Texture | undefined,
): EntityView {
  const container = new EntityView();
  const width = entity.width * TILE_SIZE;
  const height = entity.height * TILE_SIZE;
  const texture = getTexture?.(entity.type);

  if (
    texture !== undefined &&
    getBaseTexture !== undefined &&
    (entity.type === BUILDING_TURRET || entity.type === BUILDING_ELECTRIC_TURRET)
  ) {
    const baseTexture = getBaseTexture(entity.type);
    if (baseTexture !== undefined) {
      const base = new Sprite(baseTexture);
      base.width = width;
      base.height = height;

      const head = new Sprite(texture);
      const scale = Math.min(width / texture.width, height / texture.height);
      head.width = texture.width * scale;
      head.height = texture.height * scale;
      head.position.set((width - head.width) / 2, (height - head.height) / 2);

      container.addChild(base, head);
      container.setTurretHead(head, width, height);
      container.updateTurretAim(entity.turretAimAngle);
      return container;
    }
  }

  if (texture === undefined) {
    return container;
  }

  const sprite = new Sprite(texture);
  if (isEnemyType(entity.type)) {
    const maxW = entity.type === UNIT_BUG ? TILE_SIZE * 3 : TILE_SIZE;
    const maxH = entity.type === UNIT_BUG ? TILE_SIZE * 2 : TILE_SIZE;
    const scale = Math.min(maxW / texture.width, maxH / texture.height);
    sprite.width = texture.width * scale;
    sprite.height = texture.height * scale;
    sprite.position.set((width - sprite.width) / 2, (height - sprite.height) / 2);
    container.addChild(sprite);
    container.setEnemySprite(sprite, width, height);
    container.updateEnemyFacing(entity.enemyFacingAngle);
    return container;
  }

  sprite.width = width;
  sprite.height = height;
  if (entity.type === BUILDING_BANNER || entity.type === BUILDING_ROUTER) {
    const rotator = new Container();
    rotator.pivot.set(width / 2, height / 2);
    rotator.position.set(width / 2, height / 2);
    rotator.rotation = (entity.rotation - 1) * (Math.PI / 2);
    rotator.addChild(sprite);
    container.addChild(rotator);
  } else {
    container.addChild(sprite);
  }
  return container;
}
