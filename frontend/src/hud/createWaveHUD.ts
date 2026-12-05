import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import { BORDER_COLOR, MINIMAP_MARGIN } from '../config';
import type { Wave, WaveRuntime } from '../spawn/types';
import type { Rect } from '../types';

const WAVE_HUD_BG_COLOR = 0x1b1c21;
const WAVE_HUD_BG_ALPHA = 0.94;
const WAVE_HUD_TEXT_COLOR = 0xffd37f;
const WAVE_HUD_BORDER_COLOR = BORDER_COLOR;

export const WAVE_HUD_HEIGHT = 54;
export const WAVE_HUD_GAP = 8;
const WAVE_HUD_PADDING_X = 10;
const WAVE_HUD_PADDING_Y = 8;
const WAVE_HUD_LINE_GAP = 20;

/**
 * Tính vị trí và kích thước hộp HUD Wave: nằm ngay dưới minimap,
 * canh thẳng mép trái và có chiều rộng bằng chiều rộng minimap.
 */
export function getWaveHUDRect(minimapWidth: number, minimapHeight: number): Rect {
  return {
    x: MINIMAP_MARGIN,
    y: MINIMAP_MARGIN + minimapHeight + WAVE_HUD_GAP,
    width: minimapWidth,
    height: WAVE_HUD_HEIGHT,
  };
}

export function createWaveHUD(minimapWidth: number, minimapHeight: number, customRect?: Rect, scale = 1): Container {
  const rect = customRect ?? getWaveHUDRect(minimapWidth, minimapHeight);
  const container = new Container();

  const bg = new Graphics();
  container.addChild(bg);

  const fontFamily = "'Inter', system-ui, -apple-system, sans-serif";
  const waveText = new Text({
    text: '',
    style: new TextStyle({
      fontFamily,
      fontSize: 18,
      fontWeight: '700',
      fill: WAVE_HUD_TEXT_COLOR,
    }),
  });
  container.addChild(waveText);

  const timerText = new Text({
    text: '',
    style: new TextStyle({
      fontFamily,
      fontSize: 18,
      fontWeight: '700',
      fill: WAVE_HUD_TEXT_COLOR,
    }),
  });
  container.addChild(timerText);

  const ref = container as Container & {
    _bg: Graphics;
    _waveText: Text;
    _timerText: Text;
  };
  ref._bg = bg;
  ref._waveText = waveText;
  ref._timerText = timerText;

  layoutWaveHUD(container, rect, scale);
  return container;
}

/** Cập nhật vị trí, kích thước và cỡ chữ của Wave HUD theo bố cục responsive. */
export function layoutWaveHUD(hud: Container, rect: Rect, scale = 1): void {
  const ref = hud as Container & {
    _bg: Graphics;
    _waveText: Text;
    _timerText: Text;
  };
  hud.position.set(rect.x, rect.y);

  ref._bg.clear();
  ref._bg
    .rect(0, 0, rect.width, rect.height)
    .fill({ color: WAVE_HUD_BG_COLOR, alpha: WAVE_HUD_BG_ALPHA })
    .stroke({ width: 2, color: WAVE_HUD_BORDER_COLOR });

  const fontSize = Math.max(11, Math.round(18 * scale));
  const padX = Math.max(8, Math.round(16 * scale));
  const lineH = Math.round(fontSize * 1.25);
  const topY = Math.max(4, Math.round((rect.height - lineH * 2) / 2));

  ref._waveText.style.fontSize = fontSize;
  ref._waveText.position.set(padX, topY);
  ref._timerText.style.fontSize = fontSize;
  ref._timerText.position.set(padX, topY + lineH);
}

export function updateWaveHUD(
  hud: Container,
  waveTemplate: Wave | null,
  waveRuntime: WaveRuntime | null,
  currentWaveIndex: number,
  totalWaves: number,
): void {
  const ref = hud as Container & {
    _waveText: Text;
    _timerText: Text;
  };

  if (!waveTemplate || !waveRuntime) {
    ref._waveText.text = 'Wave: --';
    ref._timerText.text = 'Time: --:--';
    return;
  }

  ref._waveText.text = `Wave: ${currentWaveIndex + 1}/${totalWaves}`;

  let timerText = 'Time: --:--';

  if (waveRuntime.waitingBeforeFirstWave) {
    const remaining = Math.ceil(waveTemplate.preWaveDelaySeconds - waveRuntime.preWaveAccumulator);
    const displaySeconds = Math.max(0, remaining);
    const minutes = Math.floor(displaySeconds / 60);
    const secs = displaySeconds % 60;
    timerText = `Bắt đầu sau: ${minutes}:${secs.toString().padStart(2, '0')}`;
  } else if (waveRuntime.waitingBetweenGroups) {
    const interGroupDelay = waveTemplate.interGroupIntervalSeconds ?? 2;
    const remaining = Math.ceil(interGroupDelay - waveRuntime.interGroupAccumulator);
    const displaySeconds = Math.max(0, remaining);
    timerText = `Đợt tiếp: ${displaySeconds}s`;
  } else if (!waveRuntime.completed) {
    const totalSeconds = waveTemplate.interWaveIntervalSeconds - waveRuntime.interWaveAccumulator;
    const displaySeconds = Math.max(0, Math.ceil(totalSeconds));
    const minutes = Math.floor(displaySeconds / 60);
    const secs = displaySeconds % 60;
    timerText = `Thời gian wave: ${minutes}:${secs.toString().padStart(2, '0')}`;
  } else if (currentWaveIndex < totalWaves - 1) {
    const remaining = Math.ceil(waveTemplate.interWaveIntervalSeconds - waveRuntime.interWaveAccumulator);
    const displaySeconds = Math.max(0, remaining);
    const minutes = Math.floor(displaySeconds / 60);
    const secs = displaySeconds % 60;
    timerText = `Wave tiếp: ${minutes}:${secs.toString().padStart(2, '0')}`;
  } else {
    timerText = 'Wave hoàn thành';
  }

  ref._timerText.text = timerText;
}
