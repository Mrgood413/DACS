import { Container } from 'pixi.js';
import {
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_DUCT,
  BUILDING_GLASS_FURNACE,
  BUILDING_JUNCTION,
  BUILDING_POWER_PLANT,
  BUILDING_ROUTER,
  BUILDING_SORTER,
  BUILDING_STEEL_FURNACE,
  BUILDING_WALL_DRILL,
  BUILDING_WINDMILL,
  CONVEYOR_BELT_CYCLE_SECONDS,
  isBelt,
  isEnemyType,
  TILE_SIZE,
  TURRET_STATS,
  UNIT_DRONE,
} from '../config';
import { CONVEYOR_FRAME_COUNT, getConveyorArt, getDuctArtKey } from '../render/buildingArt';
import type { ConveyorShape } from '../render/buildingArt';
import type { CoreIntroPose } from '../render/coreIntro';
import type { Entity, EnvironmentMap } from '../types';
import { createDuctGlass, drawEntity, EntityView } from './drawEntity';
import type { ArtLookup } from './drawEntity';
import { getConveyorShape } from './getConveyorShape';
import { getJunctionFlow } from './getJunctionFlow';
import { getEntityDefinition } from './getEntityDefinition';
import { isEntityVisibleInMap } from './isEntityVisibleInMap';

type DuctGlass = { view: Container; setShape(shape: ConveyorShape): void };

export class EntityLayer extends Container {
  /** Lớp kính ống dẫn: phải nằm trên lớp item nên được thêm vào thế giới riêng. */
  readonly glassLayer = new Container();
  private readonly ductGlass = new Map<number, DuctGlass>();
  private getArt: ArtLookup | undefined;
  private readonly entityViews: EntityView[] = [];
  private readonly viewsById = new Map<number, EntityView>();
  private buildingCount = 0;
  private mapWidth = 0;
  private mapHeight = 0;
  private beltSeconds = 0;
  private beltFrame = 0;
  private coreOpen = 0;

  setMapBounds(width: number, height: number): void {
    this.mapWidth = width;
    this.mapHeight = height;
  }

  addEntity(entity: Entity, getArt?: ArtLookup): void {
    this.getArt = getArt;
    const view = drawEntity(entity, getArt);
    view.setBeltState('straight', this.beltFrame);
    view.setCoreOpen(this.coreOpen);
    view.position.set(entity.x * TILE_SIZE, entity.y * TILE_SIZE);
    const bounds = this.mapWidth > 0 && this.mapHeight > 0 ? { width: this.mapWidth, height: this.mapHeight } : undefined;
    if (bounds !== undefined) {
      view.visible = isEntityVisibleInMap(entity, bounds);
      view.alpha = getMapOverlapRatio(entity, bounds);
    } else {
      view.visible = true;
      if (isEnemyType(entity.type) && (entity.x + entity.width <= 0 || entity.y + entity.height <= 0)) {
        view.visible = false;
      }
    }
    if (getEntityDefinition(entity.type).group === 'Unit') {
      this.addChild(view);
    } else {
      this.addChildAt(view, this.buildingCount);
      this.buildingCount++;
    }
    view.syncBuildReveal(entity);
    this.entityViews.push(view);
    this.viewsById.set(entity.id, view);
  }

  removeEntity(id: number): void {
    const view = this.viewsById.get(id);
    if (view === undefined) {
      return;
    }
    if (this.getChildIndex(view) < this.buildingCount) {
      this.buildingCount--;
    }
    this.viewsById.delete(id);
    this.removeGlass(id);
    this.entityViews.splice(this.entityViews.indexOf(view), 1);
    this.removeChild(view);
    view.destroy({ children: true });
  }

  clear(): void {
    for (const view of this.entityViews) {
      this.removeChild(view);
      view.destroy({ children: true });
    }
    this.entityViews.length = 0;
    this.viewsById.clear();
    for (const id of [...this.ductGlass.keys()]) {
      this.removeGlass(id);
    }
    this.buildingCount = 0;
  }

  private addGlass(entity: Entity): void {
    const texture = this.getArt?.(getDuctArtKey('straight', 'glass'));
    if (this.ductGlass.has(entity.id) || texture === undefined) {
      return;
    }
    const { view, sprite } = createDuctGlass(entity, texture);
    view.position.set((entity.x + 0.5) * TILE_SIZE, (entity.y + 0.5) * TILE_SIZE);
    this.glassLayer.addChild(view);
    this.viewsById.get(entity.id)?.hideGlass();
    this.ductGlass.set(entity.id, {
      view,
      setShape: (shape) => {
        sprite.texture = this.getArt?.(getDuctArtKey(shape, 'glass')) ?? texture;
        sprite.scale.y = getConveyorArt(shape).mirrored ? -1 : 1;
      },
    });
  }

  private removeGlass(id: number): void {
    this.ductGlass.get(id)?.view.destroy({ children: true });
    this.ductGlass.delete(id);
  }

  applyCoreIntro(entities: Entity[], pose: CoreIntroPose): void {
    const core = entities.find((entity) => entity.type === BUILDING_CORE);
    if (core === undefined) {
      return;
    }
    this.coreOpen = pose.doorOpen;
    const coreView = this.viewsById.get(core.id);
    const halfWidth = (core.width * TILE_SIZE) / 2;
    const height = core.height * TILE_SIZE;
    if (coreView !== undefined) {
      coreView.pivot.set(halfWidth, height / 2);
      coreView.position.set(core.x * TILE_SIZE + halfWidth, core.y * TILE_SIZE + height / 2 + pose.offsetY);
      coreView.scale.set(pose.scaleX, pose.scaleY);
      coreView.visible = pose.coreVisible;
      coreView.setCoreOpen(pose.doorOpen);
    }
    for (const entity of entities) {
      const view = entity.type === UNIT_DRONE ? this.viewsById.get(entity.id) : undefined;
      if (view === undefined) {
        continue;
      }
      const p = pose.droneProgress;
      const startX = core.x * TILE_SIZE + halfWidth;
      const startY = core.y * TILE_SIZE + height / 2;
      const endX = (entity.x + entity.width / 2) * TILE_SIZE;
      const endY = (entity.y + entity.height / 2) * TILE_SIZE;
      view.pivot.set((entity.width * TILE_SIZE) / 2, (entity.height * TILE_SIZE) / 2);
      view.position.set(startX + (endX - startX) * p, startY + (endY - startY) * p);
      view.scale.set(0.45 + 0.55 * p);
      view.visible = pose.droneVisible;
    }
  }

  endCoreIntro(entities: Entity[]): void {
    this.coreOpen = 0;
    for (const entity of entities) {
      const view = this.viewsById.get(entity.id);
      if (view !== undefined && (entity.type === BUILDING_CORE || entity.type === UNIT_DRONE)) {
        view.pivot.set(0, 0);
        view.scale.set(1, 1);
        view.position.set(entity.x * TILE_SIZE, entity.y * TILE_SIZE);
        view.visible = true;
        view.setCoreOpen(0);
      }
    }
  }

  flashEnemy(id: number, seconds: number): void {
    this.viewsById.get(id)?.flashHit(seconds);
  }

  updateViews(entities: Entity[], map?: Pick<EnvironmentMap, 'width' | 'height'>): void {
    const bounds = map ?? (this.mapWidth > 0 && this.mapHeight > 0 ? { width: this.mapWidth, height: this.mapHeight } : undefined);
    const removing = new Set(
      entities.flatMap((entity) => (entity.work?.action === 'deconstruct' ? [entity.work.targetId] : [])),
    );
    for (const entity of entities) {
      const view = this.viewsById.get(entity.id);
      if (view !== undefined) {
        if (!removing.has(entity.id)) {
          view.syncBuildReveal(entity);
        }
        if (entity.type === BUILDING_DUCT && !entity.constructing) {
          this.addGlass(entity);
        }
        const nextX = entity.x * TILE_SIZE;
        const nextY = entity.y * TILE_SIZE;
        view.position.set(nextX, nextY);
        view.updateTurretAim(entity.turretAimAngle);
        view.updateEnemyFacing(entity.enemyFacingAngle);
        view.setFilterItem(entity.filterItem);
        if (bounds !== undefined) {
          view.visible = isEntityVisibleInMap(entity, bounds);
          view.alpha = getMapOverlapRatio(entity, bounds);
        } else {
          view.visible = true;
          view.alpha = 1;
        }
      }
    }
  }

  updateAnimations(entities: Entity[], deltaSeconds: number): void {
    this.beltSeconds = (this.beltSeconds + deltaSeconds) % CONVEYOR_BELT_CYCLE_SECONDS;
    this.beltFrame = Math.floor((this.beltSeconds / CONVEYOR_BELT_CYCLE_SECONDS) * CONVEYOR_FRAME_COUNT) % CONVEYOR_FRAME_COUNT;
    const conveyorTiles = new Map<number, Entity>();
    for (const entity of entities) {
      if (
        isBelt(entity.type) ||
        entity.type === BUILDING_ROUTER ||
        entity.type === BUILDING_JUNCTION ||
        entity.type === BUILDING_SORTER
      ) {
        conveyorTiles.set(getTileKey(entity.x, entity.y), entity);
      }
    }
    const findConveyorAt = (x: number, y: number): Entity | undefined => conveyorTiles.get(getTileKey(x, y));

    for (const entity of entities) {
      const view = this.viewsById.get(entity.id);
      if (view === undefined) {
        continue;
      }
      if (isBelt(entity.type)) {
        const shape = getConveyorShape(entity, findConveyorAt);
        view.setBeltState(shape, this.beltFrame);
        this.ductGlass.get(entity.id)?.setShape(shape);
        continue;
      }
      if (TURRET_STATS[entity.type] !== undefined) {
        view.stepAim(deltaSeconds);
        view.syncShotCount(entity.shotCount ?? 0);
        view.stepRecoil(deltaSeconds);
        continue;
      }
      const working = entity.working === true && !entity.constructing;
      switch (entity.type) {
        case BUILDING_JUNCTION:
          view.setJunctionFlow(getJunctionFlow(entity, findConveyorAt), this.beltFrame);
          break;
        case BUILDING_WINDMILL:
          if (!entity.constructing) {
            view.spinRotor(deltaSeconds);
          }
          break;
        case BUILDING_DRILL:
        case BUILDING_WALL_DRILL:
          view.stepDrill(working, deltaSeconds);
          break;
        case BUILDING_STEEL_FURNACE:
        case BUILDING_GLASS_FURNACE:
          view.stepWork(working, deltaSeconds * (entity.powerEfficiency ?? 0));
          break;
        case BUILDING_POWER_PLANT:
          view.stepWork(working, deltaSeconds);
          break;
        default:
          view.animateDrone(entity, deltaSeconds);
          view.animateEnemy(entity);
          view.stepEnemyFacing(deltaSeconds);
          view.stepHitFlash(deltaSeconds);
          break;
      }
    }
  }

}

function getTileKey(x: number, y: number): number {
  return (y + 1024) * 4096 + (x + 1024);
}

function getMapOverlapRatio(
  entity: Pick<Entity, 'x' | 'y' | 'width' | 'height'>,
  map: Pick<EnvironmentMap, 'width' | 'height'>,
): number {
  const overlapX = Math.max(0, Math.min(entity.x + entity.width, map.width) - Math.max(entity.x, 0));
  const overlapY = Math.max(0, Math.min(entity.y + entity.height, map.height) - Math.max(entity.y, 0));
  const area = entity.width * entity.height;
  if (area <= 0) {
    return 1;
  }
  return Math.max(0, Math.min(1, (overlapX * overlapY) / area));
}

export function drawEntities(entities: Entity[], getArt?: ArtLookup): EntityLayer {
  const container = new EntityLayer();
  for (const entity of entities) {
    container.addEntity(entity, getArt);
  }
  return container;
}
