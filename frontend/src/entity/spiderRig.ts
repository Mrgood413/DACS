import { Container, Sprite } from 'pixi.js';
import type { Texture } from 'pixi.js';
import { TILE_SIZE } from '../config';

/** Cạnh ảnh thân nhện (px); cả con nhện (gồm chân) nằm gọn trong ô vuông này. */
const ART_SIZE = 40;
const LEG_ART_WIDTH = 18;
/** Ba đôi chân: độ cao khớp háng so với tâm và góc xoè (radian, 0 = ngang, âm = về phía đầu). */
export const LEG_PAIRS = [
  { y: -6, angle: -0.65 },
  { y: -2, angle: 0.05 },
  { y: 2, angle: 0.7 },
];
const HIP_X = 4;
/** Số đo để vẽ lại con nhện ngoài PixiJS (icon ở lobby). */
export const SPIDER_ART = { hipX: HIP_X, legAnchorX: 1.5, legAnchorY: 0.55 };
const SWING = 0.3;
const LUNGE_PIXELS = 4;
const LUNGE_SECONDS = 0.25;

/**
 * Con nhện ghép từ 2 ảnh. Gốc toạ độ ở tâm thân, đầu hướng lên (−y).
 * Chân bước theo quãng đường đi được; khi tấn công thân chồm tới.
 */
export class SpiderRig extends Container {
  private readonly inner = new Container();
  private readonly legs: { sprite: Sprite; angle: number; side: number; offset: number }[] = [];
  private readonly flash: Sprite;
  private phase = 0;

  constructor(
    body: Texture,
    leg: Texture,
    private readonly sizeTiles: number,
  ) {
    super();
    for (const [index, pair] of LEG_PAIRS.entries()) {
      for (const side of [1, -1]) {
        const sprite = new Sprite(leg);
        sprite.anchor.set(1.5 / LEG_ART_WIDTH, 0.55);
        sprite.position.set(HIP_X * side, pair.y);
        sprite.scale.x = side;
        // Hai chân kề nhau (và hai bên) bước lệch pha để trông như đang bò.
        const offset = (index % 2 === 0 ? 0 : Math.PI) + (side === 1 ? 0 : Math.PI);
        this.legs.push({ sprite, angle: pair.angle, side, offset });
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
    this.pose(0);
  }

  /** Bước chân theo quãng đường vừa đi (ô). */
  walk(distanceTiles: number): void {
    if (distanceTiles > 0) {
      this.phase = (this.phase + (distanceTiles / this.sizeTiles) * Math.PI * 2) % (Math.PI * 2);
      this.pose(this.phase);
    }
  }

  /** Chồm tới khi vừa ra đòn. attackSeconds = thời gian từ đòn trước; undefined = không tấn công. */
  lunge(attackSeconds: number | undefined): void {
    const strength = attackSeconds === undefined ? 0 : Math.max(0, 1 - attackSeconds / LUNGE_SECONDS);
    this.inner.y = -LUNGE_PIXELS * Math.sin(strength * Math.PI);
  }

  setFlash(visible: boolean): void {
    this.flash.visible = visible;
  }

  private pose(phase: number): void {
    for (const leg of this.legs) {
      leg.sprite.rotation = (leg.angle + Math.sin(phase + leg.offset) * SWING) * leg.side;
    }
  }
}
