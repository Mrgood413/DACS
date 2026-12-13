import { SMALL_SPIDER_SIZE_TILES, SPIDER_SIZE_TILES } from '../config';
import { LEG_PAIRS, SPIDER_ART } from '../entity/spiderRig';
import { getEnvironmentWallAppearance } from '../map/getEnvironmentWallAppearance';
import { getTerrainColor } from '../map/getTerrainColor';
import type { Wave } from '../spawn/types';
import type { EnvironmentMap } from '../types';
import { getMapSummary, type EnemySummary } from './getMapSummary';

const ICON_PIXELS = 40;

/** Ảnh mini map: mỗi ô của map là một điểm ảnh, màu giống minimap trong trận. */
function createMapPreview(map: EnvironmentMap): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.className = 'map-preview';
  canvas.width = map.width;
  canvas.height = map.height;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Xem trước bản đồ');
  const context = canvas.getContext('2d');
  if (context) {
    for (let index = 0; index < map.width * map.height; index++) {
      const wall = getEnvironmentWallAppearance(map.wall[index] ?? 0);
      const color = wall !== null ? wall.color : getTerrainColor(map.terrain[index] ?? 0);
      context.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
      context.fillRect(index % map.width, Math.floor(index / map.width), 1, 1);
    }
  }
  return canvas;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Không tải được ảnh ${url}`));
    image.src = url;
  });
}

/** Ghép thân và chân giống con nhện trong trận (xem SpiderRig). */
function createSpiderIcon(id: EnemySummary['id']): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = ICON_PIXELS;
  canvas.height = ICON_PIXELS;
  const size = id === 'small_spider' ? SMALL_SPIDER_SIZE_TILES / SPIDER_SIZE_TILES : 1;
  void Promise.all([
    loadImage('./assets/enemies/spider/parts/body.png'),
    loadImage('./assets/enemies/spider/parts/leg.png'),
  ])
    .then(([body, leg]) => {
      const context = canvas.getContext('2d');
      if (!context) {
        return;
      }
      context.translate(ICON_PIXELS / 2, ICON_PIXELS / 2);
      context.scale(size, size);
      for (const pair of LEG_PAIRS) {
        for (const side of [1, -1]) {
          context.save();
          context.translate(SPIDER_ART.hipX * side, pair.y);
          context.rotate(pair.angle * side);
          context.scale(side, 1);
          context.drawImage(leg, -SPIDER_ART.legAnchorX, -leg.height * SPIDER_ART.legAnchorY);
          context.restore();
        }
      }
      context.drawImage(body, -body.width / 2, -body.height / 2);
    })
    .catch((error: unknown) => console.error(error));
  return canvas;
}

/** Một dòng "Nhãn: icon icon"; tên từng loại chỉ hiện khi trỏ chuột vào icon. */
function createSection(title: string, icons: { element: HTMLElement; name: string }[]): HTMLElement {
  const section = document.createElement('div');
  section.className = 'map-info-row';
  const heading = document.createElement('h3');
  heading.textContent = `${title}:`;
  section.append(heading);
  for (const { element, name } of icons) {
    element.classList.add('map-icon');
    element.title = name;
    element.setAttribute('aria-label', name);
    section.append(element);
  }
  return section;
}

/**
 * Tạo khung thông tin map: mini map xem trước, icon tài nguyên và icon loại kẻ thù.
 */
export function createMapDetails(map: EnvironmentMap, waves: Wave[]): HTMLElement[] {
  const summary = getMapSummary(map, waves);
  const ores = summary.ores.map((ore) => {
    const icon = document.createElement('img');
    icon.src = `./assets/objects/${ore.id}/item.png`;
    icon.alt = ore.name;
    return { element: icon, name: ore.name };
  });
  const enemies = summary.enemies.map((enemy) => ({ element: createSpiderIcon(enemy.id), name: enemy.name }));
  return [createMapPreview(map), createSection('TÀI NGUYÊN', ores), createSection('KẺ THÙ', enemies)];
}
