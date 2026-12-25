import { getHudLayout } from '../hud/getHudLayout';
import type { BuildMenuLayout, Rect } from '../types';

export const BUILD_GRID_COLUMNS = 6;
const BUILD_GRID_ROWS = 2;
export const BUILD_PAGE_SIZE = BUILD_GRID_COLUMNS * BUILD_GRID_ROWS;

export function getBuildPage(index: number): number {
  return Math.max(0, Math.floor(index / BUILD_PAGE_SIZE));
}

export function getBuildMenuLayout(
  itemCount: number,
  screenWidth: number,
  screenHeight: number,
  page = 0,
): BuildMenuLayout {
  const { selectedRect: panel, scale } = getHudLayout(screenWidth, screenHeight);

  if (itemCount <= 0) {
    return { panel, slots: [], pageBars: [], page: 0 };
  }

  const pad = Math.max(6, Math.round(12 * scale));
  const gap = Math.max(4, Math.round(8 * scale));
  const barWidth = Math.max(5, Math.round(10 * scale));

  const maxSlotW = Math.floor(
    (panel.width - pad * 2 - barWidth - gap - gap * (BUILD_GRID_COLUMNS - 1)) / BUILD_GRID_COLUMNS,
  );
  const maxSlotH = Math.floor((panel.height - pad * 2 - gap * (BUILD_GRID_ROWS - 1)) / BUILD_GRID_ROWS);
  const slotSize = Math.min(maxSlotW, maxSlotH);

  const gridWidth = BUILD_GRID_COLUMNS * slotSize + (BUILD_GRID_COLUMNS - 1) * gap;
  const gridHeight = BUILD_GRID_ROWS * slotSize + (BUILD_GRID_ROWS - 1) * gap;
  const left = panel.x + Math.round((panel.width - barWidth - gap - gridWidth) / 2);
  const top = panel.y + Math.round((panel.height - gridHeight) / 2);

  const pageCount = getBuildPage(itemCount - 1) + 1;
  const barHeight = (gridHeight - gap * (pageCount - 1)) / pageCount;
  const pageBars: Rect[] = Array.from({ length: pageCount }, (_, i) => ({
    x: left,
    y: top + i * (barHeight + gap),
    width: barWidth,
    height: barHeight,
  }));

  const slotCount = Math.min(BUILD_PAGE_SIZE, itemCount - page * BUILD_PAGE_SIZE);
  const slots: Rect[] = Array.from({ length: Math.max(0, slotCount) }, (_, i) => ({
    x: left + barWidth + gap + (i % BUILD_GRID_COLUMNS) * (slotSize + gap),
    y: top + Math.floor(i / BUILD_GRID_COLUMNS) * (slotSize + gap),
    width: slotSize,
    height: slotSize,
  }));

  return { panel, slots, pageBars, page };
}
