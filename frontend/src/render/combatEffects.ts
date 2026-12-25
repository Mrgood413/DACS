import type { Graphics } from 'pixi.js';
import { getEntityCenter } from '../entity/getEntityCenter';
import type { BulletHit } from '../logistics/updateBullets';
import type { ChainStrike, LaserBeam, MuzzleShot } from '../logistics/updateTurrets';
import type { Entity, Point } from '../types';
import { clamp01, drawGlow, mulberry32 } from './fxMath';

const TAU = Math.PI * 2;
const BARREL_TIP = 22;
const MUZZLE_SECONDS = 0.06;
const IMPACT_SECONDS = 0.26;
export const CHAIN_STEP_SECONDS = 0.05;
export const BOLT_SECONDS = 0.28;

/** Laser và vụ nổ theo Mindustry, tính bằng tick: 60 tick = 1 giây. */
const TICKS = 60;
const LASER_TIP = 26;
const LASER_CHARGE_TICKS = 38;
const LASER_ORB_TICKS = 60;
const LASER_BEAM_TICKS = 16;
const LASER_STREAK_TICKS = 26;
const LASER_HIT_TICKS = 12;
const LASER_COLOR = 0xa9d8ff;
const WHITE = 0xffffff;

type Timed<T> = T & { age: number; seed: number };
type Hit = Point & { angle: number; scale: number };
type Explosion = Point & { tiles: number };
type Charge = { turretId: number };

export class CombatEffects {
  private muzzles: Timed<MuzzleShot>[] = [];
  private impacts: Timed<Hit>[] = [];
  private chains: Timed<ChainStrike>[] = [];
  private charges: Timed<Charge>[] = [];
  private beams: Timed<LaserBeam>[] = [];
  private explosions: Timed<Explosion>[] = [];
  private nextSeed = 1;

  private start<T>(list: Timed<T>[], effect: T): void {
    list.push({ ...effect, age: 0, seed: this.nextSeed++ });
  }

  addMuzzle(shot: MuzzleShot): void {
    this.start(this.muzzles, shot);
  }

  addImpact({ x, y, angle, scale }: BulletHit): void {
    this.start(this.impacts, { x, y, angle, scale });
  }

  addChain(chain: ChainStrike): void {
    this.start(this.chains, chain);
  }

  addCharge(turretId: number): void {
    this.start(this.charges, { turretId });
  }

  addBeam(beam: LaserBeam): void {
    this.start(this.beams, beam);
  }

  addExplosion(explosion: Explosion): void {
    this.start(this.explosions, explosion);
  }

  clear(): void {
    this.muzzles = [];
    this.impacts = [];
    this.chains = [];
    this.charges = [];
    this.beams = [];
    this.explosions = [];
  }

  get size(): number {
    return (
      this.muzzles.length +
      this.impacts.length +
      this.chains.length +
      this.charges.length +
      this.beams.length +
      this.explosions.length
    );
  }

  update(deltaSeconds: number): void {
    const keep = <T>(list: Timed<T>[], getSeconds: (effect: T) => number): Timed<T>[] =>
      list.filter((effect) => {
        effect.age += deltaSeconds;
        return effect.age < getSeconds(effect);
      });
    this.muzzles = keep(this.muzzles, () => MUZZLE_SECONDS);
    this.impacts = keep(this.impacts, () => IMPACT_SECONDS);
    this.chains = keep(this.chains, (chain) => BOLT_SECONDS + CHAIN_STEP_SECONDS * (chain.points.length - 1));
    this.charges = keep(this.charges, () => LASER_ORB_TICKS / TICKS);
    this.beams = keep(this.beams, () => LASER_STREAK_TICKS / TICKS);
    this.explosions = keep(this.explosions, ({ tiles }) => getExplosionTicks(tiles) / TICKS);
  }

  draw(graphics: Graphics, entities: readonly Entity[] = []): void {
    graphics.clear();
    for (const explosion of this.explosions) {
      drawExplosion(graphics, explosion);
    }
    for (const muzzle of this.muzzles) {
      drawMuzzleFlash(graphics, muzzle, muzzle.age / MUZZLE_SECONDS);
    }
    for (const impact of this.impacts) {
      drawImpact(graphics, impact);
    }
    for (const chain of this.chains) {
      drawChain(graphics, chain);
    }
    for (const charge of this.charges) {
      const turret = entities.find((entity) => entity.id === charge.turretId);
      if (turret !== undefined) {
        drawLaserCharge(graphics, getEntityCenter(turret), turret.turretAimAngle ?? -Math.PI / 2, charge);
      }
    }
    for (const beam of this.beams) {
      drawLaserBeam(graphics, beam);
    }
  }
}

function polar(from: Point, angle: number, distance: number): Point {
  return { x: from.x + Math.cos(angle) * distance, y: from.y + Math.sin(angle) * distance };
}

function strokeLine(graphics: Graphics, a: Point, b: Point, width: number, color: number, alpha = 1): void {
  graphics.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width, color, alpha });
}

/** Tam giác có đáy `width` đặt tại `from`, đỉnh cách `length` theo hướng `angle`. */
function fillSpike(
  graphics: Graphics,
  from: Point,
  angle: number,
  width: number,
  length: number,
  color: number,
  alpha = 1,
): void {
  if (width <= 0 || length <= 0) {
    return;
  }
  const left = polar(from, angle - Math.PI / 2, width / 2);
  const right = polar(from, angle + Math.PI / 2, width / 2);
  const tip = polar(from, angle, length);
  graphics.poly([left.x, left.y, tip.x, tip.y, right.x, right.y]).fill({ color, alpha });
}

function drawMuzzleFlash(graphics: Graphics, shot: MuzzleShot, u: number): void {
  const { scale, angle } = shot;
  const tip = polar(shot, angle, BARREL_TIP * scale);
  const alpha = 0.8 * (1 - u);
  drawGlow(graphics, tip.x, tip.y, (5 + 3 * u) * scale, 0xffd9a0, alpha);
  const length = 8 * (1 - 0.4 * u) * scale;
  for (const part of [1, 0.65, 0.35]) {
    fillSpike(graphics, tip, angle, 3.6 * scale, length * part, 0xfff6d6, alpha * 0.4);
  }
}

function drawImpact(graphics: Graphics, hit: Timed<Hit>): void {
  const u = hit.age / IMPACT_SECONDS;
  const alpha = (1 - u) ** 1.1;
  const { scale } = hit;
  drawGlow(graphics, hit.x, hit.y, (9 + 5 * u) * scale, 0xffe9c0, 0.6 * alpha);
  const random = mulberry32(hit.seed);
  for (const side of [-1, 1]) {
    const angle = hit.angle + Math.PI + side * 0.6 * (0.4 + 0.6 * random());
    const from = (70 + 70 * random()) * hit.age * scale;
    const to = from + 7 * (1 - u) * scale;
    strokeLine(graphics, polar(hit, angle, from), polar(hit, angle, to), 1.3 * scale, 0xffe8b4, alpha);
  }
}

/** Tia điện: 4 đoạn gấp khúc, giữ nguyên hình trong suốt một phát bắn. */
export function boltPath(from: Point, to: Point, random: () => number): Point[] {
  let points: Point[] = [from, to];
  let sway = Math.min(14, Math.hypot(to.x - from.x, to.y - from.y) * 0.17);
  for (let level = 0; level < 2; level++) {
    const next: Point[] = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const offset = (random() * 2 - 1) * sway;
      next.push(
        {
          x: (a.x + b.x) / 2 - ((b.y - a.y) / length) * offset,
          y: (a.y + b.y) / 2 + ((b.x - a.x) / length) * offset,
        },
        b,
      );
    }
    points = next;
    sway *= 0.52;
  }
  return points;
}

function drawChain(graphics: Graphics, chain: Timed<ChainStrike>): void {
  for (let i = 0; i + 1 < chain.points.length; i++) {
    const age = chain.age - i * CHAIN_STEP_SECONDS;
    if (age < 0 || age >= BOLT_SECONDS) {
      continue;
    }
    const points = boltPath(chain.points[i], chain.points[i + 1], mulberry32(chain.seed * 1009 + i * 7919));
    for (const [width, color] of [
      [3, 0x35d2e0],
      [1, 0xf0fdff],
    ]) {
      graphics.moveTo(points[0].x, points[0].y);
      for (const point of points.slice(1)) {
        graphics.lineTo(point.x, point.y);
      }
      graphics.stroke({ width, color, alpha: 1 - age / BOLT_SECONDS, cap: 'round', join: 'round' });
    }
  }
}

function drawRays(
  graphics: Graphics,
  tip: Point,
  angle: number,
  random: () => number,
  rays: { count: number; reach: number; spread: number; length: number; color: number },
): void {
  for (let i = 0; i < rays.count; i++) {
    const direction = angle + (random() * 2 - 1) * rays.spread;
    const from = random() * rays.reach;
    strokeLine(graphics, polar(tip, direction, from), polar(tip, direction, from + rays.length), 4, rays.color);
  }
}

function drawLaserCharge(graphics: Graphics, center: Point, angle: number, charge: Timed<Charge>): void {
  const tick = charge.age * TICKS;
  const tip = polar(center, angle, LASER_TIP);
  if (tick < LASER_CHARGE_TICKS) {
    const u = tick / LASER_CHARGE_TICKS;
    drawRays(graphics, tip, angle, mulberry32(charge.seed), {
      count: 14,
      reach: 4 * (1 + 20 * (1 - u)),
      spread: TAU / 3,
      length: 4 * ((1 - Math.abs(u - 0.5) * 2) * 3 + 1),
      color: LASER_COLOR,
    });
  }
  const u = Math.min(1, tick / LASER_ORB_TICKS);
  const size = Math.min(u, 1 - clamp01((u - 0.9) / 0.1));
  if (size > 0) {
    graphics.circle(tip.x, tip.y, size * 12).fill(LASER_COLOR);
    graphics.circle(tip.x, tip.y, size * 8).fill(WHITE);
  }
}

function drawLaserBeam(graphics: Graphics, beam: Timed<LaserBeam>): void {
  const shot = beam.age * TICKS;
  const { angle } = beam;
  const tip = polar(beam, angle, LASER_TIP);
  const fullLength = Math.max(0, beam.length - LASER_TIP);
  const sides = [angle - Math.PI / 2, angle + Math.PI / 2];
  if (shot < 21) {
    for (const side of sides) {
      fillSpike(graphics, tip, side, 16 * (1 - shot / 21), 116, LASER_COLOR);
    }
  }
  if (shot < LASER_BEAM_TICKS) {
    const fade = 1 - shot / LASER_BEAM_TICKS;
    const length = fullLength * clamp01(shot / LASER_BEAM_TICKS / 0.2);
    const end = polar(tip, angle, length);
    let width = 60;
    let compound = 1;
    for (const [color, alpha] of [
      [LASER_COLOR, 0.4],
      [LASER_COLOR, 1],
      [WHITE, 1],
    ]) {
      width *= 0.5;
      const beamWidth = width * fade;
      strokeLine(graphics, tip, end, beamWidth, color, alpha);
      fillSpike(graphics, end, angle, beamWidth, width * 2 + 30, color, alpha);
      graphics.circle(tip.x, tip.y, beamWidth).fill({ color, alpha });
      for (const side of sides) {
        fillSpike(graphics, tip, side, 0.7 * beamWidth, 116 * compound, color, alpha);
      }
      compound *= 0.5;
    }
  }
  drawRays(graphics, tip, angle, mulberry32(beam.seed), {
    count: 7,
    reach: fullLength * 0.75,
    spread: 0,
    length: Math.min(fullLength * 0.25, 36 * (1 - shot / LASER_STREAK_TICKS)),
    color: WHITE,
  });
  beam.hits.forEach((hit, index) => drawLaserHit(graphics, hit, shot - 2, beam.seed * 31 + index));
}

function drawLaserHit(graphics: Graphics, hit: Point, tick: number, seed: number): void {
  if (tick < 0 || tick >= LASER_HIT_TICKS) {
    return;
  }
  const u = tick / LASER_HIT_TICKS;
  const random = mulberry32(seed);
  for (let i = 0; i < 8; i++) {
    const angle = random() * TAU;
    const from = random() * 68 * (1 - (1 - u) ** 3);
    strokeLine(graphics, polar(hit, angle, from), polar(hit, angle, from + 4 * ((1 - u) * 4 + 1)), 6 * (1 - u), WHITE);
  }
}

function getExplosionTicks(tiles: number): number {
  return 43 + (tiles / 2) * 35;
}

function mixColor(a: readonly number[], b: readonly number[], u: number): number {
  return a.reduce((color, value, i) => color * 256 + Math.round(value + (b[i] - value) * u), 0);
}

const SMOKE_COLOR = 0x7f7f7f;
const SPARK_COLORS = [
  [246, 224, 150],
  [246, 128, 33],
  [127, 127, 127],
];

/** Công trình bị phá: khói, vòng lan và tia lửa, to theo cỡ công trình. */
function drawExplosion(graphics: Graphics, explosion: Timed<Explosion>): void {
  const tick = explosion.age * TICKS;
  const power = explosion.tiles / 2;
  const life = getExplosionTicks(explosion.tiles);
  const flash = 26 + power * 15;
  const ring = 5 + power * 2.5;
  const seed = explosion.seed * 1000;
  for (let group = 0; group < 4; group++) {
    const random = mulberry32(seed + group * 40);
    const u = tick / (life * (0.4 + 0.6 * random()));
    if (u >= 1) {
      continue;
    }
    for (let n = 0; n < Math.floor(3 * power); n++) {
      const at = polar(explosion, random() * TAU, random() * 56 * power * (1 - (1 - u) ** 10));
      const radius = (1 - u ** 5) * (0.5 + 0.5 * random()) * (2 + power) * 7.2;
      graphics.circle(at.x, at.y, radius).fill({ color: SMOKE_COLOR, alpha: 0.9 });
    }
  }
  if (tick < ring) {
    const u = tick / ring;
    graphics
      .circle(explosion.x, explosion.y, 4 * (3 + u * 14) * power)
      .stroke({ width: 4 * (3.1 + power / 5) * (1 - u), color: SMOKE_COLOR });
  }
  if (tick < flash) {
    const u = tick / flash;
    const spread = 1 - (1 - u) ** 3;
    const random = mulberry32(seed + 200);
    const [light, orange, gray] = SPARK_COLORS;
    const color = u < 0.5 ? mixColor(light, orange, u * 2) : mixColor(orange, gray, u * 2 - 1);
    const width = 6.8 * (1 - u) * (1 + (power - 1) / 2);
    for (let n = 0; n < Math.floor(9 * power); n++) {
      const angle = random() * TAU;
      const share = random();
      const from = share * 160 * power * spread;
      const to = from + 4 * (1 + (1 - spread) * share * 4 * (3 + power));
      strokeLine(graphics, polar(explosion, angle, from), polar(explosion, angle, to), width, color);
    }
  }
}
