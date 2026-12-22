import type { Graphics } from 'pixi.js';
import { CAMERA_ZOOM_DEFAULT, CORE_LANDING_SECONDS, INTRO_CAMERA_ZOOM } from '../config';
import { clamp01, smoothstep } from './fxMath';

export const INTRO_HOLD_SECONDS = 0.6;
export const INTRO_DROP_SECONDS = 0.75;
export const INTRO_IMPACT_AT = INTRO_HOLD_SECONDS + INTRO_DROP_SECONDS;
export const INTRO_DOOR_OPEN_AT = INTRO_IMPACT_AT + 0.2;
export const INTRO_DRONE_AT = INTRO_DOOR_OPEN_AT + CORE_LANDING_SECONDS;
export const INTRO_DRONE_SECONDS = 0.9;
export const INTRO_DOOR_CLOSE_AT = INTRO_DRONE_AT + INTRO_DRONE_SECONDS + 0.15;
export const INTRO_DOOR_CLOSE_SECONDS = 0.9;
export const INTRO_TOTAL_SECONDS = INTRO_DOOR_CLOSE_AT + INTRO_DOOR_CLOSE_SECONDS;
const DROP_HEIGHT = 430;
const DROP_EXTRA_SCALE = 1.4;
export const INTRO_SHAKE_STRENGTH = 24;
const SHADOW_START_SECONDS = 0.15;

export type CoreIntroPose = {
  coreVisible: boolean;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  doorOpen: number;
  droneVisible: boolean;
  droneProgress: number;
  zoom: number;
  shakeX: number;
  shakeY: number;
};

export function getCoreIntroPose(t: number): CoreIntroPose {
  let offsetY = 0;
  let scaleX = 1;
  let scaleY = 1;
  let shakeX = 0;
  let shakeY = 0;
  if (t < INTRO_IMPACT_AT) {
    const p = clamp01((t - INTRO_HOLD_SECONDS) / INTRO_DROP_SECONDS);
    offsetY = -DROP_HEIGHT * (1 - p * p);
    scaleX = 1 + DROP_EXTRA_SCALE * (1 - p * p);
    scaleY = scaleX;
  } else if (t < INTRO_TOTAL_SECONDS) {
    const k = t - INTRO_IMPACT_AT;
    const amp = 0.22 * Math.exp(-k / 0.11);
    const osc = Math.cos((Math.PI * 2 * k) / 0.3);
    scaleY = 1 - amp * osc;
    scaleX = 1 + amp * osc * 0.7;
    const shake = INTRO_SHAKE_STRENGTH * Math.exp(-k / 0.22);
    shakeX = shake * Math.sin(k * 95);
    shakeY = shake * Math.cos(k * 71);
  }

  const opening = clamp01((t - INTRO_DOOR_OPEN_AT) / CORE_LANDING_SECONDS);
  const closing = clamp01((t - INTRO_DOOR_CLOSE_AT) / INTRO_DOOR_CLOSE_SECONDS);
  return {
    coreVisible: t >= INTRO_HOLD_SECONDS,
    offsetY,
    scaleX,
    scaleY,
    doorOpen: opening * (1 - closing),
    droneVisible: t >= INTRO_DRONE_AT,
    droneProgress: smoothstep((t - INTRO_DRONE_AT) / INTRO_DRONE_SECONDS),
    zoom: INTRO_CAMERA_ZOOM + (CAMERA_ZOOM_DEFAULT - INTRO_CAMERA_ZOOM) * smoothstep(closing),
    shakeX,
    shakeY,
  };
}

/** Giữ camera nhìn cả map trước khi zoom (giây). */
export const INTRO_MAP_VIEW_SECONDS = 0.5;
/** Thời gian zoom từ cả map vào chỗ đáp (giây). */
export const INTRO_ZOOM_SECONDS = 3.5;
/** Bóng nhà chính bắt đầu hiện khi camera còn cách nơi đáp 0.35 giây. */
const LANDING_LEAD_SECONDS = 0.35;
/** Mốc (giây kể từ khi vào trận) bắt đầu đoạn nhà chính rơi. */
export const INTRO_LANDING_AT = INTRO_MAP_VIEW_SECONDS + INTRO_ZOOM_SECONDS - LANDING_LEAD_SECONDS;
/** Thời lượng cả màn mở đầu: xem map, zoom, nhà chính đáp. */
export const INTRO_SEQUENCE_SECONDS = INTRO_LANDING_AT + INTRO_TOTAL_SECONDS;
/** Zoom lúc nhìn cả map = vừa khít màn hình nhân hệ số này (chừa lề). */
const MAP_VIEW_FIT = 0.94;

export type IntroCamera = { x: number; y: number; zoom: number };

const easeInOutCubic = (p: number): number => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);

/**
 * Camera của màn mở đầu tại giây t (kể từ khi vào trận): nhìn cả map, rồi zoom thẳng vào chỗ đáp
 * (chỗ đáp trượt dần từ vị trí trên ảnh cả map vào giữa màn hình, đúng tỉ lệ zoom), rồi theo zoom của đoạn đáp.
 */
export function getIntroCamera(
  t: number,
  landing: { x: number; y: number },
  mapPixelWidth: number,
  mapPixelHeight: number,
  screenWidth: number,
  screenHeight: number,
): IntroCamera {
  const landingZoom = INTRO_CAMERA_ZOOM;
  const far = Math.min(screenWidth / mapPixelWidth, screenHeight / mapPixelHeight) * MAP_VIEW_FIT;
  const u = easeInOutCubic(clamp01((t - INTRO_MAP_VIEW_SECONDS) / INTRO_ZOOM_SECONDS));
  if (u >= 1 || far >= landingZoom) {
    return { x: landing.x, y: landing.y, zoom: getCoreIntroPose(t - INTRO_LANDING_AT).zoom };
  }
  const zoom = far * (landingZoom / far) ** u;
  const f = (1 - far / zoom) / (1 - far / landingZoom);
  // Vị trí chỗ đáp trên màn hình so với tâm màn hình: lúc đầu như trên ảnh cả map, cuối cùng ở giữa.
  const screenOffsetX = (landing.x - mapPixelWidth / 2) * far * (1 - f);
  const screenOffsetY = (landing.y - mapPixelHeight / 2) * far * (1 - f);
  return { x: landing.x - screenOffsetX / zoom, y: landing.y - screenOffsetY / zoom, zoom };
}

const RINGS = [
  { delay: 0, life: 0.75, to: 270, width: 12, color: 0xfff6dd },
  { delay: 0.07, life: 0.65, to: 180, width: 7, color: 0xece2c8 },
  { delay: 0.16, life: 0.9, to: 340, width: 4, color: 0xffffff },
];
const RING_START_RADIUS = 30;

export function drawCoreIntroEffects(back: Graphics, cx: number, cy: number, t: number): void {
  back.clear();
  if (t < SHADOW_START_SECONDS || t >= INTRO_TOTAL_SECONDS) {
    return;
  }

  const k = t - INTRO_IMPACT_AT;
  if (k < 0) {
    const near = clamp01((t - SHADOW_START_SECONDS) / (INTRO_IMPACT_AT - SHADOW_START_SECONDS)) ** 2;
    const size = 96 * (0.2 + 0.8 * near);
    const alpha = 0.12 + 0.43 * near;
    for (const grow of [10, 0, -8]) {
      const side = size + grow;
      back.rect(cx - side / 2, cy - side / 2, side, side).fill({ color: 0x000000, alpha: alpha / 3 });
    }
    return;
  }

  for (const ring of RINGS) {
    const u = (k - ring.delay) / ring.life;
    if (u < 0 || u > 1) {
      continue;
    }
    const radius = RING_START_RADIUS + (ring.to - RING_START_RADIUS) * (1 - (1 - u) ** 3);
    back
      .circle(cx, cy, radius)
      .stroke({ width: ring.width * (1 - u) + 1, color: ring.color, alpha: (1 - u) ** 1.3 });
  }
}
