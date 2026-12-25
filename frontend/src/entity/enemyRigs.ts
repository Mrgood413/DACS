import { Container, Sprite } from 'pixi.js';
import type { Texture } from 'pixi.js';
import { ENEMY_UNITS, TILE_SIZE } from '../config';
import { smoothstep } from '../render/fxMath';
import {
  ANT_BODY,
  ANT_HEAD,
  ANT_JAW,
  ANT_JAW_KEYS,
  ANT_LEGS,
  ENEMY_FRAME,
  SNAIL_HEAD,
  SNAIL_SHELL,
  SNAIL_STALKS,
} from './enemyArt';
import type { EnemyPart } from './enemyArt';

type GetTexture = (key: string) => Texture | undefined;

export type EnemyRig = Container & {
  walk(distanceTiles: number): void;
  /** Số giây tính từ lần đánh gần nhất, `undefined` khi không đánh. */
  attack(seconds: number | undefined): void;
  setFlash(visible: boolean): void;
};

const TAU = Math.PI * 2;
const SHELL_CENTER = { x: 32, y: 39 };

/** Bộ phận xoay quanh `pivot`, toạ độ trong khung 64. */
function createPart(part: EnemyPart, getTexture: GetTexture, pivot = { x: 32, y: 32 }): { joint: Container; sprite: Sprite } {
  const joint = new Container();
  const sprite = new Sprite(getTexture(part.key));
  sprite.setSize(part.width, part.height);
  const x = part.mirrored ? ENEMY_FRAME - part.x : part.x;
  if (part.mirrored) {
    sprite.scale.x *= -1;
  }
  sprite.position.set(x - pivot.x, part.y - pivot.y);
  joint.position.copyFrom(pivot);
  joint.addChild(sprite);
  return { joint, sprite };
}

function createFlash(part: EnemyPart, getTexture: GetTexture, pivot?: { x: number; y: number }): Container {
  const { joint, sprite } = createPart(part, getTexture, pivot);
  sprite.blendMode = 'add';
  joint.alpha = 0.7;
  joint.visible = false;
  return joint;
}

/** Vị trí trong nhịp đánh: âm là đang lấy đà, 0 là lúc ra đòn, dương là sau khi ra đòn. */
class StrikeClock {
  private last: number | undefined;
  private struck = false;

  constructor(private readonly delay: number) {}

  read(seconds: number | undefined): number | null {
    if (seconds === undefined) {
      this.last = undefined;
      this.struck = false;
      return null;
    }
    this.struck ||= this.last !== undefined && seconds < this.last;
    this.last = seconds;
    return this.struck && seconds < this.delay / 2 ? seconds : seconds - this.delay;
  }
}

abstract class FrameRig extends Container {
  protected readonly body = new Container();
  protected readonly flashes: Container[] = [];
  protected phase = 0;

  constructor(private readonly sizeTiles: number) {
    super();
    const frame = new Container();
    frame.scale.set((sizeTiles * TILE_SIZE) / ENEMY_FRAME);
    frame.pivot.set(ENEMY_FRAME / 2);
    frame.addChild(this.body);
    this.addChild(frame);
  }

  walk(distanceTiles: number): void {
    if (distanceTiles > 0) {
      this.phase = (this.phase + (distanceTiles / this.sizeTiles) * TAU) % TAU;
      this.pose();
    }
  }

  setFlash(visible: boolean): void {
    for (const flash of this.flashes) {
      flash.visible = visible;
    }
  }

  protected abstract pose(): void;
}

export class AntRig extends FrameRig implements EnemyRig {
  private readonly legs: { joint: Container; side: number; offset: number }[];
  private readonly upper = new Container();
  private readonly jaw: Sprite;
  private readonly jawTextures: (Texture | undefined)[];
  private readonly clock = new StrikeClock(ENEMY_UNITS.ant.stat.delayattack);

  constructor(getTexture: GetTexture) {
    super(ENEMY_UNITS.ant.stat.size);
    this.legs = ANT_LEGS.map(({ part, pivot, side, offset }) => {
      const { joint } = createPart(part, getTexture, pivot);
      this.body.addChild(joint);
      return { joint, side, offset };
    });
    const jaw = createPart(ANT_JAW, getTexture);
    this.jaw = jaw.sprite;
    this.jawTextures = ANT_JAW_KEYS.map((key) => getTexture(key));
    this.flashes.push(createFlash(ANT_BODY, getTexture), createFlash(ANT_HEAD, getTexture));
    this.upper.addChild(
      createPart(ANT_BODY, getTexture).joint,
      jaw.joint,
      createPart(ANT_HEAD, getTexture).joint,
      ...this.flashes,
    );
    this.body.addChild(this.upper);
    this.pose();
  }

  attack(seconds: number | undefined): void {
    const fly = this.clock.read(seconds);
    const open = fly === null ? 0 : smoothstep((fly + 0.3) / 0.3) * (1 - smoothstep((fly - 0.12) / 0.25));
    this.upper.y = fly === null || fly < 0 ? 0 : 3 * (1 - smoothstep(fly / 0.3));
    const texture = this.jawTextures[Math.round(open * (this.jawTextures.length - 1))];
    if (texture !== undefined) {
      this.jaw.texture = texture;
    }
  }

  protected pose(): void {
    for (const { joint, side, offset } of this.legs) {
      joint.rotation = Math.sin(this.phase + offset) * 0.3 * side;
    }
  }
}

export class SnailRig extends FrameRig implements EnemyRig {
  private readonly head = new Container();
  private readonly shell = new Container();
  private readonly stalks: { joint: Container; side: number }[];
  private readonly clock = new StrikeClock(ENEMY_UNITS.snail.stat.delayattack);

  constructor(getTexture: GetTexture) {
    super(ENEMY_UNITS.snail.stat.size);
    this.stalks = SNAIL_STALKS.map(({ part, pivot, side }) => {
      const { joint } = createPart(part, getTexture, pivot);
      this.head.addChild(joint);
      return { joint, side };
    });
    this.head.addChild(createPart(SNAIL_HEAD, getTexture).joint);
    const shell = createPart(SNAIL_SHELL, getTexture, SHELL_CENTER).joint;
    const flash = createFlash(SNAIL_SHELL, getTexture, SHELL_CENTER);
    shell.position.set(0);
    flash.position.set(0);
    this.flashes.push(flash);
    this.shell.position.copyFrom(SHELL_CENTER);
    this.shell.addChild(shell, flash);
    this.body.addChild(this.head, this.shell);
  }

  attack(seconds: number | undefined): void {
    const c = this.clock.read(seconds);
    if (c === null) {
      this.body.y = 0;
      this.pose();
      return;
    }
    const pull = smoothstep((c + 0.7) / 0.5) * (1 - smoothstep((c + 0.12) / 0.12));
    const ram = smoothstep((c + 0.12) / 0.12) * (1 - smoothstep((c - 0.05) / 0.4));
    this.head.y = 8 * pull;
    this.body.y = 3 * pull - 9 * ram;
  }

  protected pose(): void {
    const wave = Math.sin(this.phase);
    this.head.y = -2 * wave;
    const stretch = 0.03 * Math.sin(this.phase - 1);
    this.shell.scale.set(1 - stretch, 1 + stretch);
    for (const { joint, side } of this.stalks) {
      joint.rotation = 0.12 * wave * side;
    }
  }
}
