import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import { BORDER_COLOR, MINIMAP_MARGIN } from '../config';
import type { WireWave } from '../sim/snapshot';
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

export function getWaveHUDTexts(wave: WireWave | null): { wave: string; timer: string } {
  if (wave === null) {
    return { wave: 'Wave: --', timer: 'Time: --:--' };
  }
  const minutes = Math.floor(wave.countdown / 60);
  const time = `${minutes}:${(wave.countdown % 60).toString().padStart(2, '0')}`;
  return wave.number === 0
    ? { wave: 'Wave: 1', timer: `Bắt đầu sau: ${time}` }
    : { wave: `Wave: ${wave.number}`, timer: `Wave tiếp: ${time}` };
}

export function updateWaveHUD(hud: Container, wave: WireWave | null): void {
  const ref = hud as Container & {
    _waveText: Text;
    _timerText: Text;
  };
  const texts = getWaveHUDTexts(wave);
  ref._waveText.text = texts.wave;
  ref._timerText.text = texts.timer;
}
