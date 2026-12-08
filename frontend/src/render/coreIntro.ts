import type { Graphics } from 'pixi.js';
import { CAMERA_ZOOM_DEFAULT, CORE_LANDING_SECONDS, INTRO_CAMERA_ZOOM } from '../config';
import { clamp01, drawGlow, mulberry32, smoothstep } from './fxMath';

// Mở màn: chờ (chưa có nhà) → nhà chính rơi xuống → mở cửa → drone bay ra → đóng cửa, camera lùi về.
// Thông số rơi / va chạm lấy theo preview/core-landing.html.
export const INTRO_HOLD_SECONDS = 0.8;
export const INTRO_DROP_SECONDS = 0.55;
export const INTRO_IMPACT_AT = INTRO_HOLD_SECONDS + INTRO_DROP_SECONDS;
export const INTRO_DOOR_OPEN_AT = INTRO_IMPACT_AT + 0.2;
export const INTRO_DRONE_AT = INTRO_DOOR_OPEN_AT + CORE_LANDING_SECONDS;
export const INTRO_DRONE_SECONDS = 0.9;
export const INTRO_DOOR_CLOSE_AT = INTRO_DRONE_AT + INTRO_DRONE_SECONDS + 0.15;
export const INTRO_DOOR_CLOSE_SECONDS = 0.9;
export const INTRO_TOTAL_SECONDS = INTRO_DOOR_CLOSE_AT + INTRO_DOOR_CLOSE_SECONDS;
const DROP_HEIGHT = 170;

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
    const stretch = Math.max(0, (p - 0.8) / 0.2);
    scaleY = 1 + 0.075 * stretch;
    scaleX = 1 - 0.045 * stretch;
  } else if (t < INTRO_TOTAL_SECONDS) {
    const k = t - INTRO_IMPACT_AT;
    const amp = 0.22 * Math.exp(-k / 0.11);
    const osc = Math.cos((Math.PI * 2 * k) / 0.3);
    scaleY = 1 - amp * osc;
    scaleX = 1 + amp * osc * 0.7;
    const shake = 3.4 * Math.exp(-k / 0.11);
    shakeX = shake * Math.sin(k * 95);
    shakeY = shake * Math.sin(k * 63);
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

// Hạt bụi và tia lửa sinh một lần với hạt giống cố định (giống preview).
const rand = mulberry32(20241207);
const PUFFS = Array.from({ length: 30 }, () => ({
  angle: rand() * Math.PI * 2,
  start: 38 + rand() * 26,
  speed: 24 + rand() * 70,
  size: 6 + rand() * 10,
  life: 0.45 + rand() * 0.5,
  delay: rand() * 0.05,
  lift: 3 + rand() * 11,
}));
const SPARKS = Array.from({ length: 18 }, () => ({
  angle: rand() * Math.PI * 2,
  start: 34 + rand() * 12,
  speed: 55 + rand() * 95,
  life: 0.32 + rand() * 0.32,
  size: 0.8 + rand(),
}));
const RINGS = [
  { delay: 0, life: 0.6, from: 16, to: 104, width: 5, alpha: 0.34 },
  { delay: 0.05, life: 0.45, from: 10, to: 56, width: 3.5, alpha: 0.28 },
];

/**
 * Vẽ hiệu ứng đáp quanh tâm nhà chính (cx, cy).
 * @param back Lớp nằm dưới nhà chính: bóng đổ, sóng xung kích, bụi.
 * @param front Lớp nằm trên nhà chính: tia lửa (nên đặt blendMode 'add').
 * @param flash Lớp chớp sáng lúc chạm đất, nằm trên cùng.
 */
export function drawCoreIntroEffects(
  back: Graphics,
  front: Graphics,
  flash: Graphics,
  cx: number,
  cy: number,
  t: number,
): void {
  back.clear();
  front.clear();
  flash.clear();
  if (t < INTRO_HOLD_SECONDS || t >= INTRO_TOTAL_SECONDS) {
    return;
  }

  // Bóng vuông 3×3 phẳng: lớn và đậm dần khi rơi, tan nhanh sau khi chạm.
  const falling = t < INTRO_IMPACT_AT;
  const p = clamp01((t - INTRO_HOLD_SECONDS) / INTRO_DROP_SECONDS);
  const k = t - INTRO_IMPACT_AT;
  const shadowAlpha = falling ? 0.32 * p * p : 0.32 * Math.max(0, 1 - k / 0.28);
  if (shadowAlpha > 0.005) {
    const size = 96 * (falling ? 0.55 + 0.45 * p * p : 1);
    for (const grow of [4, 0, -4]) {
      const side = size + grow;
      back.roundRect(cx - side / 2, cy - side / 2, side, side, 3).fill({ color: 0x000000, alpha: shadowAlpha * 0.24 });
    }
  }
  if (falling) {
    return;
  }

  for (const ring of RINGS) {
    const u = (k - ring.delay) / ring.life;
    if (u < 0 || u > 1) {
      continue;
    }
    const radius = ring.from + (ring.to - ring.from) * (1 - (1 - u) ** 3);
    back
      .circle(cx, cy, radius)
      .stroke({ width: ring.width * (1 - u) + 0.6, color: 0xece2c8, alpha: ring.alpha * (1 - u) ** 1.4 });
  }

  for (const puff of PUFFS) {
    const u = (k - puff.delay) / puff.life;
    if (u < 0 || u > 1) {
      continue;
    }
    const dist = puff.start + puff.speed * u * (1 - 0.22 * u);
    drawGlow(
      back,
      cx + Math.cos(puff.angle) * dist,
      cy + Math.sin(puff.angle) * dist - puff.lift * u,
      puff.size * (0.6 + u * 1.2),
      0xded4ba,
      0.4 * (1 - u) ** 1.6,
    );
  }

  for (const spark of SPARKS) {
    const u = k / spark.life;
    if (u > 1) {
      continue;
    }
    const at = (sec: number): [number, number] => {
      const dist = spark.start + spark.speed * sec;
      return [cx + Math.cos(spark.angle) * dist, cy + Math.sin(spark.angle) * dist + 130 * sec * sec];
    };
    const [x, y] = at(k);
    const [tailX, tailY] = at(Math.max(0, k - 0.07));
    const fade = 1 - u;
    front.moveTo(tailX, tailY).lineTo(x, y).stroke({ width: spark.size, color: 0xffce78, alpha: 0.75 * fade, cap: 'round' });
    front.circle(x, y, spark.size * 0.85).fill({ color: 0xfff5cd, alpha: 0.9 * fade });
  }

  if (k < 0.24) {
    const strength = 0.5 * (1 - k / 0.24) ** 2;
    const y = cy + 34;
    drawGlow(flash, cx, y, 53, 0xffb95a, strength * 0.9);
    drawGlow(flash, cx, y, 28, 0xffd787, strength);
    drawGlow(flash, cx, y, 13, 0xfff8e1, strength);
  }
}
