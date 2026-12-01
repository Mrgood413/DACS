import type { Rect } from '../types';

export const FIGMA_REF_WIDTH = 1855;
export const FIGMA_REF_HEIGHT = 1146;

export type HudLayout = {
  scale: number;
  margin: number;
  mapRect: Rect;
  waveRect: Rect;
  resourcesRect: Rect;
  settingsBtnRect: Rect;
  commandsRect: Rect;
  selectedRect: Rect;
};

/**
 * Tính tỉ lệ và tọa độ toàn bộ HUD trong trận dựa trên khung thiết kế Figma (1855×1146),
 * co giãn đều để vừa mọi độ phân giải mà không chồng lấn hoặc tràn màn hình.
 */
export function getHudLayout(screenWidth: number, screenHeight: number): HudLayout {
  const rawScale = Math.min(screenWidth / FIGMA_REF_WIDTH, screenHeight / FIGMA_REF_HEIGHT);
  const scale = Math.max(0.5, Math.min(1.15, rawScale));
  const margin = Math.round(24 * scale);

  const mapWidth = Math.round(381 * scale);
  const mapHeight = Math.round(345 * scale);
  const mapRect: Rect = {
    x: margin,
    y: margin,
    width: mapWidth,
    height: mapHeight,
  };

  const waveGap = Math.round(12 * scale);
  const waveRect: Rect = {
    x: margin,
    y: mapRect.y + mapRect.height + waveGap,
    width: mapWidth,
    height: Math.round(77 * scale),
  };

  const resWidth = Math.round(214 * scale);
  const resHeight = Math.round(349 * scale);
  const resourcesRect: Rect = {
    x: margin,
    y: screenHeight - margin - resHeight,
    width: resWidth,
    height: resHeight,
  };

  const settingsWidth = Math.max(40, Math.round(56 * scale));
  const settingsHeight = Math.max(42, Math.round(60 * scale));
  const settingsBtnRect: Rect = {
    x: screenWidth - margin - settingsWidth,
    y: margin,
    width: settingsWidth,
    height: settingsHeight,
  };

  const rightWidth = Math.round(553 * scale);
  const selectedHeight = Math.round(196 * scale);
  const selectedRect: Rect = {
    x: screenWidth - margin - rightWidth,
    y: screenHeight - margin - selectedHeight,
    width: rightWidth,
    height: selectedHeight,
  };

  const commandsGap = Math.round(10 * scale);
  const commandsHeight = Math.round(93 * scale);
  const commandsRect: Rect = {
    x: rightWidth > 0 ? screenWidth - margin - rightWidth : 0,
    y: selectedRect.y - commandsGap - commandsHeight,
    width: rightWidth,
    height: commandsHeight,
  };

  return {
    scale,
    margin,
    mapRect,
    waveRect,
    resourcesRect,
    settingsBtnRect,
    commandsRect,
    selectedRect,
  };
}
