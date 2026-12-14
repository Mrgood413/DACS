import type { Graphics } from 'pixi.js';
import { CAMERA_ZOOM_DEFAULT, CORE_LANDING_SECONDS, INTRO_CAMERA_ZOOM } from '../config';
import { clamp01, smoothstep } from './fxMath';

// Mở màn: chờ (chưa có nhà) → nhà chính rơi xuống → mở cửa → drone bay ra → đóng cửa, camera lùi về.
// Thông số rơi / va chạm lấy theo preview/core-landing.html.
export const INTRO_HOLD_SECONDS = 0.6;
export const INTRO_DROP_SECONDS = 0.75;
export const INTRO_IMPACT_AT = INTRO_HOLD_SECONDS + INTRO_DROP_SECONDS;
export const INTRO_DOOR_OPEN_AT = INTRO_IMPACT_AT + 0.2;
export const INTRO_DRONE_AT = INTRO_DOOR_OPEN_AT + CORE_LANDING_SECONDS;
export const INTRO_DRONE_SECONDS = 0.9;
export const INTRO_DOOR_CLOSE_AT = INTRO_DRONE_AT + INTRO_DRONE_SECONDS + 0.15;
export const INTRO_DOOR_CLOSE_SECONDS = 0.9;
export const INTRO_TOTAL_SECONDS = INTRO_DOOR_CLOSE_AT + INTRO_DOOR_CLOSE_SECONDS;
/** Độ cao bắt đầu rơi (pixel thế giới): đủ để nhà chính xuất phát từ ngoài màn hình. */
const DROP_HEIGHT = 430;
/** Lúc ở cao nhất nhà chính to hơn bình thường bấy nhiêu (nhìn từ trên xuống: càng gần đất càng nhỏ lại). */
const DROP_EXTRA_SCALE = 1.4;
/** Biên độ rung camera lúc chạm đất (pixel thế giới). */
export const INTRO_SHAKE_STRENGTH = 24;
/** Bóng đổ bắt đầu hiện từ lúc này, trước cả khi thấy nhà chính. */
const SHADOW_START_SECONDS = 0.15;

/** Trạng thái của màn mở đầu tại một thời điểm. */
export type CoreIntroPose = {
  coreVisible: boolean;
  /** Độ lệch dọc so với vị trí đáp (âm = đang ở trên cao), pixel thế giới. */
  offsetY: number;
  scaleX: number;
  scaleY: number;
  /** Độ mở cửa 0..1. */
  doorOpen: number;
  droneVisible: boolean;
  /** 0 = drone còn trong khoang nhà chính, 1 = đã tới vị trí xuất phát. */
  droneProgress: number;
  zoom: number;
  shakeX: number;
  shakeY: number;
};

/** Hàm thuần: cùng thời điểm t (giây từ lúc bắt đầu) thì cùng tư thế. */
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

/** Ba vòng sóng xung kích: trễ (giây), thời gian sống, bán kính cuối, độ dày, màu. */
const RINGS = [
  { delay: 0, life: 0.75, to: 270, width: 12, color: 0xfff6dd },
  { delay: 0.07, life: 0.65, to: 180, width: 7, color: 0xece2c8 },
  { delay: 0.16, life: 0.9, to: 340, width: 4, color: 0xffffff },
];
const RING_START_RADIUS = 30;

/**
 * Vẽ hiệu ứng đáp quanh tâm nhà chính (cx, cy): bóng đổ lúc đang rơi, sóng xung kích lúc chạm đất.
 * @param back Lớp nằm dưới nhà chính.
 */
export function drawCoreIntroEffects(back: Graphics, cx: number, cy: number, t: number): void {
  back.clear();
  if (t < SHADOW_START_SECONDS || t >= INTRO_TOTAL_SECONDS) {
    return;
  }

  const k = t - INTRO_IMPACT_AT;
  if (k < 0) {
    // Bóng hiện trước ở điểm đáp, lớn và đậm dần: báo là có vật đang lao xuống.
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
