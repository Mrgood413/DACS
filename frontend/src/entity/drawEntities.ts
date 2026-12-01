import { Container } from 'pixi.js';
import type { Texture } from 'pixi.js';
import { CONSTRUCTION_MIN_ALPHA, TILE_SIZE, UNIT_BUG } from '../config';
import type { Entity, EntityType, EnvironmentMap } from '../types';
import { drawEntity, EntityView } from './drawEntity';
import { getEntityDefinition } from './getEntityDefinition';
import { isEntityVisibleInMap } from './isEntityVisibleInMap';

/** Hàm tra texture theo loại thực thể; trả về undefined nếu loại đó không có ảnh. */
type TextureLookup = (type: EntityType) => Texture | undefined;

/** Hàm tra texture một bộ phận rời của kẻ địch theo đường dẫn ảnh. */
type EnemyPartLookup = (url: string) => Texture | undefined;

/**
 * Lớp chứa hình của mọi thực thể. Giữ liên kết id → hình để cập nhật vị trí, độ mờ và animation mỗi khung hình.
 * Công trình luôn nằm dưới đơn vị: công trình thêm sau được chèn ngay trên công trình cuối cùng, dưới mọi đơn vị.
 */
export class EntityLayer extends Container {
  private readonly entityViews: EntityView[] = [];
  private readonly viewsById = new Map<number, EntityView>();
  private buildingCount = 0;
  private mapWidth = 0;
  private mapHeight = 0;
  private visibleEnemyIds: ReadonlySet<number> | null = null;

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
   * @param getTexture Tra ảnh chính (tuỳ chọn).
   * @param getAnimationTexture Tra khung hình 1 của animation băng chuyền (tuỳ chọn).
   * @param getBaseTexture Tra ảnh bệ của thực thể nhiều lớp như trụ súng (tuỳ chọn).
   * @param getEnemyPartTexture Tra ảnh từng bộ phận rời của kẻ địch (tuỳ chọn).
   */
  addEntity(
    entity: Entity,
    getTexture?: TextureLookup,
    getAnimationTexture?: TextureLookup,
    getBaseTexture?: TextureLookup,
    getEnemyPartTexture?: EnemyPartLookup,
  ): void {
    const view = drawEntity(entity, getTexture, getAnimationTexture, getBaseTexture, getEnemyPartTexture);
    view.position.set(entity.x * TILE_SIZE, entity.y * TILE_SIZE);
    const bounds = this.mapWidth > 0 && this.mapHeight > 0 ? { width: this.mapWidth, height: this.mapHeight } : undefined;
    if (bounds !== undefined) {
      view.visible = isEntityVisibleInMap(entity, bounds) && this.isEnemyVisible(entity);
      view.alpha = getConstructionAlpha(entity) * getMapOverlapRatio(entity, bounds);
    } else {
      view.alpha = getConstructionAlpha(entity);
      view.visible = this.isEnemyVisible(entity);
      if (entity.type === UNIT_BUG && (entity.x + entity.width <= 0 || entity.y + entity.height <= 0)) {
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

  /**
   * Chạy animation của mọi thực thể (hiện chỉ băng chuyền). Gọi mỗi khung hình.
   * @param deltaSeconds Thời gian từ khung hình trước (giây).
   */
  updateAnimations(deltaSeconds: number): void {
    for (const view of this.entityViews) {
      view.updateAnimation(deltaSeconds);
    }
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
        // Chân chỉ bước khi thực thể thực sự đổi vị trí (đứng bắn thì đứng yên).
        view.setEnemyMoving(Math.abs(nextX - view.position.x) + Math.abs(nextY - view.position.y) > 0.01);
        view.position.set(nextX, nextY);
        view.updateTurretAim(entity.turretAimAngle);
        view.updateEnemyFacing(entity.enemyFacingAngle);
        view.setWindmillActive(!entity.constructing);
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

  private isEnemyVisible(entity: Entity): boolean {
    return (
      entity.type !== UNIT_BUG ||
      this.visibleEnemyIds === null ||
      this.visibleEnemyIds.has(entity.id)
    );
  }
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
 * Có ảnh thì vẽ sprite, không có thì vẽ hình dự phòng Graphics.
 * @param entities Danh sách thực thể.
 * @param getTexture Tra ảnh chính theo loại thực thể (tuỳ chọn).
 * @param getAnimationTexture Tra khung hình 1 của animation băng chuyền (tuỳ chọn).
 * @param getBaseTexture Tra ảnh bệ của thực thể nhiều lớp như trụ súng (tuỳ chọn).
 * @param getEnemyPartTexture Tra ảnh từng bộ phận rời của kẻ địch (tuỳ chọn).
 * @returns EntityLayer chứa tất cả thực thể, mỗi thực thể là một con.
 */
export function drawEntities(
  entities: Entity[],
  getTexture?: TextureLookup,
  getAnimationTexture?: TextureLookup,
  getBaseTexture?: TextureLookup,
  getEnemyPartTexture?: EnemyPartLookup,
): EntityLayer {
  const container = new EntityLayer();
  for (const entity of entities) {
    container.addEntity(entity, getTexture, getAnimationTexture, getBaseTexture, getEnemyPartTexture);
  }
  return container;
}
