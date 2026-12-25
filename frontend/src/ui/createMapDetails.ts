import { ENEMY_UNITS } from '../config';
import { ENEMY_FRAME, ENEMY_PARTS } from '../entity/enemyArt';
import { LEG_PAIRS, SPIDER_ART } from '../entity/spiderRig';
import { getEnvironmentWallAppearance } from '../map/getEnvironmentWallAppearance';
import { getTerrainColor } from '../map/getTerrainColor';
import type { ScriptMap } from '../spawn/types';
import type { EnvironmentMap } from '../types';
import { getArtUrl } from '../render/buildingArt';
import { getMapSummary, type EnemySummary } from './getMapSummary';

const ICON_PIXELS = 40;
const ICON_TILES = Math.max(...Object.values(ENEMY_UNITS).map((unit) => unit.stat.size));
const SPIDER_PIXELS = 40;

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

async function drawSpider(context: CanvasRenderingContext2D): Promise<void> {
  const [body, leg] = await Promise.all([
    loadImage('./assets/enemies/spider/parts/body.svg'),
    loadImage('./assets/enemies/spider/parts/leg.svg'),
  ]);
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
}

function createEnemyIcon(id: EnemySummary['id']): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = ICON_PIXELS;
  canvas.height = ICON_PIXELS;
  const context = canvas.getContext('2d');
  if (!context) {
    return canvas;
  }
  const parts = ENEMY_PARTS[id];
  const size = (ICON_PIXELS * ENEMY_UNITS[id].stat.size) / ICON_TILES;
  context.imageSmoothingEnabled = false;
  context.translate(ICON_PIXELS / 2, ICON_PIXELS / 2);
  if (parts === undefined) {
    context.scale(size / SPIDER_PIXELS, size / SPIDER_PIXELS);
    drawSpider(context).catch((error: unknown) => console.error(error));
    return canvas;
  }
  context.scale(size / ENEMY_FRAME, size / ENEMY_FRAME);
  Promise.all(parts.map((part) => loadImage(getArtUrl(part.key))))
    .then((images) => {
      parts.forEach((part, index) => {
        context.save();
        context.scale(part.mirrored ? -1 : 1, 1);
        context.drawImage(
          images[index],
          part.x - ENEMY_FRAME / 2,
          part.y - ENEMY_FRAME / 2,
          part.width,
          part.height,
        );
        context.restore();
      });
    })
    .catch((error: unknown) => console.error(error));
  return canvas;
}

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

export function createMapDetails(map: EnvironmentMap, script: ScriptMap): HTMLElement[] {
  const summary = getMapSummary(map, script);
  const ores = summary.ores.map((ore) => {
    const icon = document.createElement('img');
    icon.src = `./assets/objects/${ore.id}/item.png`;
    icon.alt = ore.name;
    return { element: icon, name: ore.name };
  });
  const enemies = summary.enemies.map((enemy) => ({ element: createEnemyIcon(enemy.id), name: enemy.name }));
  return [createMapPreview(map), createSection('TÀI NGUYÊN', ores), createSection('KẺ THÙ', enemies)];
}
