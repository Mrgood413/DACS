import { Container, Sprite } from 'pixi.js';
import type { Texture } from 'pixi.js';
import { TILE_SIZE } from '../config';
import { smoothstep } from '../render/fxMath';

const ART_SIZE = 40;
const LEG_ART_WIDTH = 18;
export const LEG_PAIRS = [
  { y: -3.5, angle: -0.785 },
  { y: 0.5, angle: 0 },
  { y: 5, angle: 0.785 },
];
const HIP_X = 4;
export const SPIDER_ART = { hipX: HIP_X, legAnchorX: 1.5, legAnchorY: 0.55 };
/** Phần nhịp chân đặt trên đất, phần còn lại là nhấc chân đưa ra trước. */
const STANCE = 0.55;
/** Độ dài một bước, tính trên hình 40 px. */
const STEP = 12;
const LEG_LENGTH = 15;
const LEG_STRETCH = 0.18;
/** Chân sau bước trước, rồi tới chân trước; chân giữa lệch nửa nhịp. */
const LEG_DELAY = [0.12, 0.56, 0];
const LUNGE_PIXELS = 4;
const LUNGE_SECONDS = 0.25;

/** Chạm đất thì bàn chân lùi đều theo mặt đất, sau đó nhấc nhanh ra trước. */
export function getFootOffset(cycle: number): { y: number; lift: number } {
  if (cycle < STANCE) {
    return { y: STEP * (cycle / STANCE - 0.5), lift: 0 };
  }
  const swing = (cycle - STANCE) / (1 - STANCE);
  return { y: STEP * (0.5 - smoothstep(swing)), lift: Math.sin(swing * Math.PI) };
}

export class SpiderRig extends Container {
  private readonly inner = new Container();
  private readonly legs: { sprite: Sprite; angle: number; side: number; delay: number }[] = [];
  private readonly flash: Sprite;
  private phase = 0;

  constructor(
    body: Texture,
    leg: Texture,
    private readonly sizeTiles: number,
    /** Quãng đường đi hết một nhịp chân, tính theo cỡ thân. */
    private readonly stride: number,
  ) {
    super();
    for (const [index, pair] of LEG_PAIRS.entries()) {
      for (const side of [1, -1]) {
        const sprite = new Sprite(leg);
        sprite.anchor.set(1.5 / LEG_ART_WIDTH, 0.55);
        sprite.position.set(HIP_X * side, pair.y);
        sprite.scale.x = side;
        sprite.rotation = pair.angle * side;
        this.legs.push({ sprite, angle: pair.angle, side, delay: LEG_DELAY[index] + (side === 1 ? 0 : 0.5) });
        this.inner.addChild(sprite);
      }
    }
    const bodySprite = new Sprite(body);
    bodySprite.anchor.set(0.5);
    this.flash = new Sprite(body);
    this.flash.anchor.set(0.5);
    this.flash.blendMode = 'add';
    this.flash.alpha = 0.7;
    this.flash.visible = false;
    this.inner.addChild(bodySprite, this.flash);
    this.addChild(this.inner);
    this.scale.set((sizeTiles * TILE_SIZE) / ART_SIZE);
  }

  walk(distanceTiles: number): void {
    if (distanceTiles > 0) {
      this.phase = (this.phase + distanceTiles / this.sizeTiles / this.stride) % 1;
      this.pose();
    }
  }

  attack(attackSeconds: number | undefined): void {
    const strength = attackSeconds === undefined ? 0 : Math.max(0, 1 - attackSeconds / LUNGE_SECONDS);
    this.inner.y = -LUNGE_PIXELS * Math.sin(strength * Math.PI);
  }

  setFlash(visible: boolean): void {
    this.flash.visible = visible;
  }

  private pose(): void {
    for (const leg of this.legs) {
      const foot = getFootOffset((this.phase + 2 - leg.delay) % 1);
      const x = Math.cos(leg.angle) * LEG_LENGTH * (1 - LEG_STRETCH * foot.lift);
      const y = Math.sin(leg.angle) * LEG_LENGTH + foot.y;
      const stretch = Math.max(1 - LEG_STRETCH, Math.min(1 + LEG_STRETCH, Math.hypot(x, y) / LEG_LENGTH));
      leg.sprite.rotation = Math.atan2(y, x) * leg.side;
      leg.sprite.scale.x = stretch * leg.side;
    }
  }
}
