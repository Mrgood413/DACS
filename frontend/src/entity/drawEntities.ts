import { Container } from 'pixi.js';
import {
  BUILDING_BANNER,
  BUILDING_CORE,
  BUILDING_DRILL,
  BUILDING_ELECTRIC_TURRET,
  BUILDING_JUNCTION,
  BUILDING_ROUTER,
  BUILDING_TURRET,
  BUILDING_WINDMILL,
  CONSTRUCTION_MIN_ALPHA,
  CONVEYOR_BELT_CYCLE_SECONDS,
  isEnemyType,
  TILE_SIZE,
  UNIT_DRONE,
} from '../config';
import { CONVEYOR_FRAME_COUNT } from '../render/buildingArt';
import type { CoreIntroPose } from '../render/coreIntro';
import type { Entity, EnvironmentMap } from '../types';
import { drawEntity, EntityView } from './drawEntity';
import type { ArtLookup } from './drawEntity';
import { getConveyorShape } from './getConveyorShape';
import { getJunctionFlow } from './getJunctionFlow';
import { getEntityDefinition } from './getEntityDefinition';
import { isEntityVisibleInMap } from './isEntityVisibleInMap';

/**
 * Lớp chứa hình của mọi thực thể. Giữ liên kết id → hình để cập nhật vị trí và độ mờ mỗi khung hình.
 * Công trình luôn nằm dưới đơn vị: công trình thêm sau được chèn ngay trên công trình cuối cùng, dưới mọi đơn vị.
 */
export class EntityLayer extends Container {
  private readonly entityViews: EntityView[] = [];
  private readonly viewsById = new Map<number, EntityView>();
  private buildingCount = 0;
  private mapWidth = 0;
  private mapHeight = 0;
  private visibleEnemyIds: ReadonlySet<number> | null = null;
  /** Đồng hồ chung của mọi băng chuyền: dùng một pha duy nhất nên các băng luôn trôi đồng bộ. */
  private beltSeconds = 0;
  private beltFrame = 0;
  /** Độ mở cửa nhà chính (0 = đóng), do màn mở đầu điều khiển. */
  private coreOpen = 0;

  /**
   * Khai báo kích thước bản đồ (tính bằng ô) để ẩn thực thể nằm ngoài ranh giới đen
   * và làm hiện dần khi chúng bước qua mép border vào trong bản đồ.
   */
  setMapBounds(width: number, height: number): void {
    this.mapWidth = width;
    this.mapHeight = height;
  }

  /** Cập nhật các kẻ địch được phép hiện theo vùng nhìn hiện tại. */
  setVisibleEnemyIds(ids: ReadonlySet<number>): void {
    this.visibleEnemyIds = ids;
  }

  /**
   * Vẽ thêm một thực thể và đặt nó đúng toạ độ thế giới (ô × TILE_SIZE).
   * @param entity Thực thể cần vẽ.
   * @param getArt Tra ảnh theo khoá.
   */
  addEntity(entity: Entity, getArt?: ArtLookup): void {
    const view = drawEntity(entity, getArt);
    view.setBeltState('straight', this.beltFrame);
    view.setCoreOpen(this.coreOpen);
    view.position.set(entity.x * TILE_SIZE, entity.y * TILE_SIZE);
    const bounds = this.mapWidth > 0 && this.mapHeight > 0 ? { width: this.mapWidth, height: this.mapHeight } : undefined;
    if (bounds !== undefined) {
      view.visible = isEntityVisibleInMap(entity, bounds) && this.isEnemyVisible(entity);
      view.alpha = getConstructionAlpha(entity) * getMapOverlapRatio(entity, bounds);
    } else {
      view.alpha = getConstructionAlpha(entity);
      view.visible = this.isEnemyVisible(entity);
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
    this.entityViews.push(view);
    this.viewsById.set(entity.id, view);
  }

  /**
   * Xoá hình của một thực thể (ví dụ công trình đang xây bị huỷ). Id không có trong lớp thì bỏ qua.
   * @param id Id thực thể.
   */
  removeEntity(id: number): void {
    const view = this.viewsById.get(id);
    if (view === undefined) {
      return;
    }
    if (this.getChildIndex(view) < this.buildingCount) {
      this.buildingCount--;
    }
    this.viewsById.delete(id);
    this.entityViews.splice(this.entityViews.indexOf(view), 1);
    this.removeChild(view);
    view.destroy({ children: true });
  }

  /** Xoá toàn bộ hình thực thể khỏi lớp khi chơi lại từ đầu. */
  clear(): void {
    for (const view of this.entityViews) {
      this.removeChild(view);
      view.destroy({ children: true });
    }
    this.entityViews.length = 0;
    this.viewsById.clear();
    this.buildingCount = 0;
  }

  /** Đặt hình nhà chính và drone theo tư thế của màn mở đầu. Gọi SAU updateViews (vì updateViews ghi lại vị trí). */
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
      // Co giãn quanh mép dưới cho giống vật nặng đáp đất.
      coreView.pivot.set(halfWidth, height);
      coreView.position.set(core.x * TILE_SIZE + halfWidth, core.y * TILE_SIZE + height + pose.offsetY);
      coreView.scale.set(pose.scaleX, pose.scaleY);
      coreView.visible = pose.coreVisible;
      coreView.setCoreOpen(pose.doorOpen);
    }
    for (const entity of entities) {
      const view = entity.type === UNIT_DRONE ? this.viewsById.get(entity.id) : undefined;
      if (view === undefined) {
        continue;
      }
      // Drone chui lên từ giữa khoang cửa (nhỏ) rồi bay tới vị trí xuất phát (đủ cỡ).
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

  /** Trả nhà chính và drone về bình thường (cửa đóng) sau màn mở đầu. */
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

  /** Cho một kẻ địch loé sáng khi trúng đạn / sét. */
  flashEnemy(id: number, seconds: number): void {
    this.viewsById.get(id)?.flashHit(seconds);
  }

  /**
   * Cập nhật hình theo dữ liệu thực thể: vị trí (đơn vị đang di chuyển), độ mờ (công trình đang xây),
   * hướng ngắm/di chuyển và khả năng hiển thị trong ranh giới bản đồ. Gọi mỗi khung hình.
   * Thực thể chưa được vẽ (id không có trong lớp) thì bỏ qua.
   * @param entities Danh sách thực thể mới nhất (toạ độ có thể là số lẻ khi đang di chuyển).
   * @param map Map môi trường (tuỳ chọn; nếu truyền vào thì ẩn thực thể nằm hoàn toàn ngoài ranh giới).
   */
  updateViews(entities: Entity[], map?: Pick<EnvironmentMap, 'width' | 'height'>): void {
    const bounds = map ?? (this.mapWidth > 0 && this.mapHeight > 0 ? { width: this.mapWidth, height: this.mapHeight } : undefined);
    for (const entity of entities) {
      const view = this.viewsById.get(entity.id);
      if (view !== undefined) {
        const nextX = entity.x * TILE_SIZE;
        const nextY = entity.y * TILE_SIZE;
        view.position.set(nextX, nextY);
        view.updateTurretAim(entity.turretAimAngle);
        view.updateEnemyFacing(entity.enemyFacingAngle);
        if (bounds !== undefined) {
          view.visible = isEntityVisibleInMap(entity, bounds) && this.isEnemyVisible(entity);
          view.alpha = getConstructionAlpha(entity) * getMapOverlapRatio(entity, bounds);
        } else {
          view.visible = this.isEnemyVisible(entity);
          view.alpha = getConstructionAlpha(entity);
        }
      }
    }
  }

  /**
   * Chạy animation mỗi khung hình: vạch trên băng chuyền/junction (đồng hồ chung), kiểu nối của băng chuyền,
   * cánh quạt máy đào và cối xay gió đã xây xong, nòng giật của trụ súng, cửa nhà chính. Gọi đúng một lần mỗi khung hình.
   * @param entities Danh sách thực thể mới nhất.
   * @param deltaSeconds Thời gian từ khung hình trước (giây).
   */
  updateAnimations(entities: Entity[], deltaSeconds: number): void {
    this.beltSeconds = (this.beltSeconds + deltaSeconds) % CONVEYOR_BELT_CYCLE_SECONDS;
    this.beltFrame = Math.floor((this.beltSeconds / CONVEYOR_BELT_CYCLE_SECONDS) * CONVEYOR_FRAME_COUNT) % CONVEYOR_FRAME_COUNT;
    const conveyorTiles = new Map<number, Entity>();
    for (const entity of entities) {
      if (entity.type === BUILDING_BANNER || entity.type === BUILDING_ROUTER || entity.type === BUILDING_JUNCTION) {
        conveyorTiles.set(getTileKey(entity.x, entity.y), entity);
      }
    }
    const findConveyorAt = (x: number, y: number): Entity | undefined => conveyorTiles.get(getTileKey(x, y));

    for (const entity of entities) {
      const view = this.viewsById.get(entity.id);
      if (view === undefined) {
        continue;
      }
      switch (entity.type) {
        case BUILDING_BANNER:
          view.setBeltState(getConveyorShape(entity, findConveyorAt), this.beltFrame);
          break;
        case BUILDING_JUNCTION:
          view.setJunctionFlow(getJunctionFlow(entity, findConveyorAt), this.beltFrame);
          break;
        case BUILDING_DRILL:
        case BUILDING_WINDMILL:
          if (!entity.constructing) {
            view.spinRotor(deltaSeconds);
          }
          break;
        case BUILDING_TURRET:
        case BUILDING_ELECTRIC_TURRET:
          view.stepAim(deltaSeconds);
          view.syncShotCount(entity.shotCount ?? 0);
          view.stepRecoil(deltaSeconds);
          break;
        default:
          view.animateEnemy(entity);
          view.stepEnemyFacing(deltaSeconds);
          view.stepHitFlash(deltaSeconds);
          break;
      }
    }
  }

  private isEnemyVisible(entity: Entity): boolean {
    return (
      !isEnemyType(entity.type) ||
      this.visibleEnemyIds === null ||
      this.visibleEnemyIds.has(entity.id)
    );
  }
}

/** Khoá số của một ô để tra băng chuyền theo toạ độ (toạ độ ô có thể âm khi tìm hàng xóm ngoài bản đồ). */
function getTileKey(x: number, y: number): number {
  return (y + 1024) * 4096 + (x + 1024);
}

/** Tỉ lệ diện tích thực thể nằm trong ranh giới bản đồ [0, width) × [0, height) (trong [0, 1]). */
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

/**
 * Độ mờ của hình thực thể: công trình đang xây mờ dần từ CONSTRUCTION_MIN_ALPHA (0 máu) tới rõ hẳn (đầy máu).
 * @param entity Thực thể.
 * @returns 1 nếu không đang xây; ngược lại một số trong [CONSTRUCTION_MIN_ALPHA, 1].
 */
function getConstructionAlpha(entity: Entity): number {
  if (!entity.constructing || entity.maxHp <= 0) {
    return 1;
  }
  const progress = Math.max(0, Math.min(1, entity.hp / entity.maxHp));
  return CONSTRUCTION_MIN_ALPHA + (1 - CONSTRUCTION_MIN_ALPHA) * progress;
}

/**
 * Vẽ toàn bộ thực thể lên một lớp riêng, đặt đúng toạ độ thế giới (ô × TILE_SIZE).
 * Thực thể chỉ hiển thị khi có asset.
 * @param entities Danh sách thực thể.
 * @param getArt Tra ảnh theo khoá (tuỳ chọn).
 * @returns EntityLayer chứa tất cả thực thể, mỗi thực thể là một con.
 */
export function drawEntities(entities: Entity[], getArt?: ArtLookup): EntityLayer {
  const container = new EntityLayer();
  for (const entity of entities) {
    container.addEntity(entity, getArt);
  }
  return container;
}
