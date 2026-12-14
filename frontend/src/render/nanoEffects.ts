import type { Graphics } from 'pixi.js';
import {
  ITEM_COPPER,
  ITEM_IRON,
  NANO_PARTICLE_RATE,
  NANO_PARTICLE_SPEED,
  TILE_SIZE,
} from '../config';
import { getOreItem } from '../building/mining';
import type { Entity, EnvironmentMap, Point } from '../types';
import { drawGlow } from './fxMath';
import { getDashSegments } from './getDashSegments';

// Tia nano của drone: đào và xoá thì hút hạt về mũi drone, xây thì đẩy hạt vào giữa ô, sửa chỉ có viền nét đứt
// (máu tăng đã thấy trên thanh máu). Thông số theo preview/nano-beam.html.
const PARTICLE_COLOR = 0xffffff;
const OUTLINE_COLOR = 0xffd37f;
const BUILD_COLOR = 0xffd37f;
const FLASH_COLOR = 0xfff1cc;
/** Màu khi đào: quầng ở quặng, quầng ở mũi drone. */
const ORE_COLORS: Record<number, [number, number]> = {
  [ITEM_COPPER]: [0xffb070, 0xffd9b0],
  [ITEM_IRON]: [0xcfe0ee, 0xffffff],
};
/** Mũi drone cách tâm drone bấy nhiêu pixel. */
const NOSE_DISTANCE = 12;
const DONE_FLASH_SECONDS = 0.4;

type Particle = {
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  size: number;
  /** true = bị hút (chậm rồi lao nhanh, nhỏ dần); false = bị đẩy (phóng nhanh rồi chậm lại). */
  suck: boolean;
  life: number;
  t: number;
};

type Emitter = { particles: Particle[]; spawn: number; flash: number };

/** Ô vuông/chữ nhật (pixel thế giới) đang được thao tác. */
type Area = { left: number; top: number; width: number; height: number };

export class NanoEffects {
  private readonly emitters = new Map<number, Emitter>();
  /** Công trình đang xây ở khung trước, để loé viền khi vừa xây xong. */
  private readonly building = new Map<number, Area>();
  private flashes: { area: Area; age: number }[] = [];
  private seconds = 0;

  clear(): void {
    this.emitters.clear();
    this.building.clear();
    this.flashes = [];
  }

  /** Tiến hiệu ứng một khung hình rồi vẽ lại toàn bộ. */
  draw(graphics: Graphics, entities: Entity[], map: EnvironmentMap, deltaSeconds: number): void {
    graphics.clear();
    this.seconds += deltaSeconds;
    const byId = new Map(entities.map((entity) => [entity.id, entity]));
    const busy = new Set<number>();

    for (const drone of entities) {
      if (drone.miningTile === undefined && drone.work === undefined) {
        continue;
      }
      let emitter = this.emitters.get(drone.id);
      if (emitter === undefined) {
        emitter = { particles: [], spawn: 0, flash: 0 };
        this.emitters.set(drone.id, emitter);
      }
      busy.add(drone.id);
      if (drone.miningTile !== undefined) {
        this.drawMining(graphics, drone, drone.miningTile, getOreItem(map, entities, drone.miningTile), emitter, deltaSeconds);
      } else if (drone.work !== undefined) {
        const site = byId.get(drone.work.targetId);
        if (site !== undefined) {
          this.drawWork(graphics, drone, site, drone.work.action, emitter, deltaSeconds);
        }
      }
    }

    for (const [id, emitter] of this.emitters) {
      this.drawParticles(graphics, emitter, deltaSeconds);
      const drone = byId.get(id);
      if (drone !== undefined && busy.has(id) && drone.miningTile !== undefined) {
        const nose = getNose(drone, getTileCenter(drone.miningTile));
        const color = ORE_COLORS[getOreItem(map, entities, drone.miningTile) ?? ITEM_COPPER][1];
        drawGlow(graphics, nose.x, nose.y, 6 + 4 * emitter.flash, color, 0.5 + 0.4 * emitter.flash);
      }
      // Drone ngừng làm: hạt đang bay vẫn bay nốt rồi mới bỏ.
      if (!busy.has(id) && emitter.particles.length === 0) {
        this.emitters.delete(id);
      }
    }

    this.drawFinished(graphics, byId, deltaSeconds);
  }

  private drawMining(
    graphics: Graphics,
    drone: Entity,
    tile: Point,
    item: number | null,
    emitter: Emitter,
    deltaSeconds: number,
  ): void {
    const target = getTileCenter(tile);
    const nose = getNose(drone, target);
    const [light] = ORE_COLORS[item ?? ITEM_COPPER];
    drawGlow(graphics, target.x, target.y, 17 + 2 * Math.sin(this.seconds * 12.5), light, 0.55);
    this.drawOutline(graphics, { left: tile.x * TILE_SIZE, top: tile.y * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE });
    emit(emitter, deltaSeconds, target, nose, 26, 4.2, true);
  }

  private drawWork(
    graphics: Graphics,
    drone: Entity,
    site: Entity,
    action: 'build' | 'deconstruct' | 'repair',
    emitter: Emitter,
    deltaSeconds: number,
  ): void {
    const area = getArea(site);
    const target = { x: area.left + area.width / 2, y: area.top + area.height / 2 };
    const nose = getNose(drone, target);
    if (action === 'build') {
      this.building.set(site.id, area);
      drawGlow(graphics, nose.x, nose.y, 8 + 2 * Math.sin(this.seconds * 16.7), BUILD_COLOR, 0.8);
      emit(emitter, deltaSeconds, nose, target, 18, 3.6, false);
    } else if (action === 'deconstruct') {
      drawGlow(graphics, target.x, target.y, 17 + 2 * Math.sin(this.seconds * 12.5), 0xffffff, 0.45);
      drawGlow(graphics, nose.x, nose.y, 7, 0xffffff, 0.7);
      emit(emitter, deltaSeconds, target, nose, 26, 4.2, true);
    }
    this.drawOutline(graphics, area);
  }

  /** Viền nét đứt chạy quanh ô đang được thao tác. */
  private drawOutline(graphics: Graphics, area: Area): void {
    const left = area.left - 1;
    const top = area.top - 1;
    for (const [x0, y0, x1, y1] of getDashSegments(area.width + 2, area.height + 2, this.seconds * 16.7)) {
      graphics.moveTo(left + x0, top + y0).lineTo(left + x1, top + y1);
    }
    graphics.stroke({ width: 1, color: OUTLINE_COLOR });
  }

  private drawParticles(graphics: Graphics, emitter: Emitter, deltaSeconds: number): void {
    emitter.flash = Math.max(0, emitter.flash - deltaSeconds * 6);
    emitter.particles = emitter.particles.filter((particle) => {
      particle.t += deltaSeconds / particle.life;
      if (particle.t >= 1) {
        if (particle.suck) {
          emitter.flash = 1;
        } else {
          drawGlow(graphics, particle.x1, particle.y1, 4, 0xffffff, 0.8);
        }
        return false;
      }
      const t = particle.t;
      const ease = particle.suck ? t * t : 1 - (1 - t) * (1 - t);
      const u = 1 - ease;
      const x = u * u * particle.x0 + 2 * u * ease * particle.cx + ease * ease * particle.x1;
      const y = u * u * particle.y0 + 2 * u * ease * particle.cy + ease * ease * particle.y1;
      // Hạt là ô vuông xoay: bốn đỉnh cách tâm nửa đường chéo.
      const radius = (particle.size * (particle.suck ? 1 - 0.55 * t : 0.6 + 0.4 * t)) / Math.SQRT2;
      const angle = t * 6 + Math.PI / 4;
      const dx = Math.cos(angle) * radius;
      const dy = Math.sin(angle) * radius;
      graphics.poly([x + dx, y + dy, x - dy, y + dx, x - dx, y - dy, x + dy, y - dx]).fill(PARTICLE_COLOR);
      return true;
    });
  }

  /** Công trình vừa xây xong: khung sáng nở ra rồi tắt. */
  private drawFinished(graphics: Graphics, byId: Map<number, Entity>, deltaSeconds: number): void {
    for (const [id, area] of this.building) {
      const site = byId.get(id);
      if (site !== undefined && site.constructing) {
        continue;
      }
      if (site !== undefined) {
        this.flashes.push({ area, age: 0 });
      }
      this.building.delete(id);
    }
    this.flashes = this.flashes.filter((flash) => flash.age < DONE_FLASH_SECONDS);
    for (const flash of this.flashes) {
      const t = flash.age / DONE_FLASH_SECONDS;
      const grow = 10 * t;
      const { left, top, width, height } = flash.area;
      graphics
        .rect(left - grow, top - grow, width + grow * 2, height + grow * 2)
        .stroke({ width: 2, color: FLASH_COLOR, alpha: 1 - t });
      flash.age += deltaSeconds;
    }
  }
}

function getTileCenter(tile: Point): Point {
  return { x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE };
}

function getArea(entity: Entity): Area {
  return {
    left: entity.x * TILE_SIZE,
    top: entity.y * TILE_SIZE,
    width: entity.width * TILE_SIZE,
    height: entity.height * TILE_SIZE,
  };
}

/** Vị trí mũi drone khi quay về phía target. */
function getNose(drone: Entity, target: Point): Point {
  const x = (drone.x + drone.width / 2) * TILE_SIZE;
  const y = (drone.y + drone.height / 2) * TILE_SIZE;
  const length = Math.hypot(target.x - x, target.y - y) || 1;
  return { x: x + ((target.x - x) / length) * NOSE_DISTANCE, y: y + ((target.y - y) / length) * NOSE_DISTANCE };
}

/** Sinh thêm hạt theo mật độ; mỗi hạt đi một đường cong lệch ngẫu nhiên sang hai bên. */
function emit(
  emitter: Emitter,
  deltaSeconds: number,
  from: Point,
  to: Point,
  spread: number,
  maxSize: number,
  suck: boolean,
): void {
  emitter.spawn += deltaSeconds * NANO_PARTICLE_RATE;
  while (emitter.spawn >= 1) {
    emitter.spawn--;
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const side = (Math.random() * 2 - 1) * spread;
    emitter.particles.push({
      x0: from.x,
      y0: from.y,
      x1: to.x,
      y1: to.y,
      cx: (from.x + to.x) / 2 - ((to.y - from.y) / length) * side,
      cy: (from.y + to.y) / 2 + ((to.x - from.x) / length) * side,
      size: 2 + Math.random() * (maxSize - 2),
      suck,
      life: (length / NANO_PARTICLE_SPEED) * (0.85 + Math.random() * 0.4),
      t: 0,
    });
  }
}
