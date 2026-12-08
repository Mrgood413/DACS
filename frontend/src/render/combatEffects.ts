import type { Graphics } from 'pixi.js';
import type { BulletHit } from '../logistics/updateBullets';
import type { ChainStrike, MuzzleShot } from '../logistics/updateTurrets';
import type { Point } from '../types';
import { drawGlow, mulberry32 } from './fxMath';

// Thông số theo preview/gun-preview.html và preview/power-preview.html.
const BARREL_TIP = 22;
const MUZZLE_SECONDS = 0.06;
const IMPACT_SECONDS = 0.26;
export const CHAIN_STEP_SECONDS = 0.05;
export const BOLT_SECONDS = 0.28;

type Timed<T> = T & { age: number; seed: number };

/** Hiệu ứng ngắn khi giao chiến: chớp đầu nòng, tia lửa chỗ trúng đạn, sét dây chuyền. */
export class CombatEffects {
  private muzzles: Timed<MuzzleShot>[] = [];
  private impacts: Timed<BulletHit>[] = [];
  private chains: Timed<ChainStrike>[] = [];
  private nextSeed = 1;

  addMuzzle(shot: MuzzleShot): void {
    this.muzzles.push({ ...shot, age: 0, seed: this.nextSeed++ });
  }

  addImpact(hit: BulletHit): void {
    this.impacts.push({ ...hit, age: 0, seed: this.nextSeed++ });
  }

  addChain(chain: ChainStrike): void {
    this.chains.push({ ...chain, age: 0, seed: this.nextSeed++ });
  }

  clear(): void {
    this.muzzles = [];
    this.impacts = [];
    this.chains = [];
  }

  /** Số hiệu ứng đang chạy. */
  get size(): number {
    return this.muzzles.length + this.impacts.length + this.chains.length;
  }

  update(deltaSeconds: number): void {
    for (const effect of [...this.muzzles, ...this.impacts, ...this.chains]) {
      effect.age += deltaSeconds;
    }
    this.muzzles = this.muzzles.filter((e) => e.age < MUZZLE_SECONDS);
    this.impacts = this.impacts.filter((e) => e.age < IMPACT_SECONDS);
    this.chains = this.chains.filter((e) => e.age < BOLT_SECONDS + CHAIN_STEP_SECONDS * (e.points.length - 1));
  }

  /** Vẽ lại mọi hiệu ứng. Graphics nên đặt blendMode 'add' để cộng sáng. */
  draw(graphics: Graphics): void {
    graphics.clear();
    for (const muzzle of this.muzzles) {
      drawMuzzleFlash(graphics, muzzle, muzzle.age / MUZZLE_SECONDS);
    }
    for (const impact of this.impacts) {
      drawImpact(graphics, impact);
    }
    for (const chain of this.chains) {
      drawChain(graphics, chain);
    }
  }
}

function drawMuzzleFlash(graphics: Graphics, shot: MuzzleShot, u: number): void {
  const dirX = Math.cos(shot.angle);
  const dirY = Math.sin(shot.angle);
  const x = shot.x + dirX * BARREL_TIP;
  const y = shot.y + dirY * BARREL_TIP;
  const alpha = 0.8 * (1 - u);
  drawGlow(graphics, x, y, 5 + 3 * u, 0xffd9a0, alpha);
  // Nón lửa: vài tam giác ngắn dần chồng lên nhau để nhạt về phía đầu.
  const length = 8 * (1 - 0.4 * u);
  for (const part of [1, 0.65, 0.35]) {
    graphics
      .poly([x - dirY * 1.8, y + dirX * 1.8, x + dirX * length * part, y + dirY * length * part, x + dirY * 1.8, y - dirX * 1.8])
      .fill({ color: 0xfff6d6, alpha: alpha * 0.4 });
  }
}

function drawImpact(graphics: Graphics, hit: Timed<BulletHit>): void {
  const u = hit.age / IMPACT_SECONDS;
  const alpha = (1 - u) ** 1.1;
  drawGlow(graphics, hit.x, hit.y, 9 + 5 * u, 0xffe9c0, 0.6 * alpha);
  const random = mulberry32(hit.seed);
  for (let i = 0; i < 2; i++) {
    const angle = hit.angle + Math.PI + (i === 0 ? -1 : 1) * 0.6 * (0.4 + 0.6 * random());
    const distance = (70 + 70 * random()) * hit.age;
    const length = 7 * (1 - u);
    const x = hit.x + Math.cos(angle) * distance;
    const y = hit.y + Math.sin(angle) * distance;
    graphics
      .moveTo(x, y)
      .lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length)
      .stroke({ width: 1.3, color: 0xffe8b4, alpha: 0.9 * alpha, cap: 'round' });
  }
}

/**
 * Đường sét kiểu chia đôi trung điểm: mỗi cấp đẩy lệch điểm giữa, biên độ giảm dần.
 * Hai cấp đầu dùng hạt giống của phát bắn (dáng ổn định), các cấp sau theo khung hình (rung).
 */
export function boltPath(
  from: Point,
  to: Point,
  shapeRandom: () => number,
  jitterRandom: () => number,
  sway: number,
  levels = 4,
): Point[] {
  let points: Point[] = [from, to];
  let amplitude = sway;
  for (let level = 0; level < levels; level++) {
    const random = level < 2 ? shapeRandom : jitterRandom;
    const next: Point[] = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const offset = (random() * 2 - 1) * amplitude;
      const along = (random() - 0.5) * length * 0.25;
      const ux = (b.x - a.x) / length;
      const uy = (b.y - a.y) / length;
      next.push({ x: (a.x + b.x) / 2 + ux * along - uy * offset, y: (a.y + b.y) / 2 + uy * along + ux * offset }, b);
    }
    points = next;
    amplitude *= 0.52;
  }
  return points;
}

/** Ba lớp: quầng rộng mờ → viền cyan → lõi trắng mảnh. */
function strokeBolt(graphics: Graphics, points: Point[], alpha: number, scale: number): void {
  for (const [width, color, strength] of [
    [7, 0x35bee0, 0.12],
    [3, 0x53deec, 0.45],
    [1.1, 0xf0fdff, 0.98],
  ]) {
    graphics.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      graphics.lineTo(points[i].x, points[i].y);
    }
    graphics.stroke({ width: width * scale, color, alpha: strength * alpha, cap: 'round', join: 'round' });
  }
}

function drawChain(graphics: Graphics, chain: Timed<ChainStrike>): void {
  if (chain.age < 0.1) {
    const u = chain.age / 0.1;
    drawGlow(graphics, chain.points[0].x, chain.points[0].y, 4 + 3 * (1 - u), 0xdffbff, 0.6 * (1 - u));
  }
  for (let i = 0; i + 1 < chain.points.length; i++) {
    const age = chain.age - i * CHAIN_STEP_SECONDS;
    if (age < 0 || age >= BOLT_SECONDS) {
      continue;
    }
    const u = age / BOLT_SECONDS;
    const frame = Math.floor(age * 30);
    const seed = chain.seed * 1009 + i * 7919;
    const flicker = 0.7 + 0.3 * mulberry32(seed + frame * 17 + 5)();
    const restrike = u > 0.4 && u < 0.52 ? 0.35 : 0;
    const alpha = Math.min(1, (1 - u) ** 1.3 * flicker + restrike);

    const from = chain.points[i];
    const to = chain.points[i + 1];
    const jitter = mulberry32(seed + 77 + frame * 97);
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const points = boltPath(from, to, mulberry32(seed), jitter, Math.min(14, length * 0.17));
    strokeBolt(graphics, points, alpha, 1);

    // Hai nhánh cụt mảnh và mờ hơn.
    const heading = Math.atan2(to.y - from.y, to.x - from.x);
    for (let fork = 0; fork < 2; fork++) {
      const start = points[3 + Math.floor(jitter() * (points.length - 7))];
      const angle = heading + (jitter() < 0.5 ? -1 : 1) * (0.5 + jitter() * 0.6);
      const reach = 8 + jitter() * 12;
      const end = { x: start.x + Math.cos(angle) * reach, y: start.y + Math.sin(angle) * reach };
      strokeBolt(graphics, boltPath(start, end, jitter, jitter, reach * 0.18, 3), alpha * 0.55, 0.6);
    }

    // Chớp tại điểm trúng và ba tia lửa nhỏ.
    drawGlow(graphics, to.x, to.y, 5 + 4 * (1 - u), 0xdffbff, 0.5 * alpha);
    const spark = mulberry32(seed + 501 + frame * 13);
    for (let s = 0; s < 3; s++) {
      const angle = spark() * Math.PI * 2;
      const inner = 3 + spark() * 4;
      const outer = inner + 3 + spark() * 5;
      graphics
        .moveTo(to.x + Math.cos(angle) * inner, to.y + Math.sin(angle) * inner)
        .lineTo(to.x + Math.cos(angle) * outer, to.y + Math.sin(angle) * outer)
        .stroke({ width: 0.9, color: 0xbef5ff, alpha: 0.85 * alpha });
    }
  }
}
