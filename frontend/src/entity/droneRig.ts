import { Container, Sprite } from 'pixi.js';
import type { Texture } from 'pixi.js';
import {
  DRONE_HOVER_PERIOD_SECONDS,
  DRONE_HOVER_PIXELS,
  DRONE_TURN_SPEED,
  TILE_SIZE,
} from '../config';

const MIN_HEADING_SPEED = 0.2;

export class DroneRig extends Container {
  private readonly body = new Container();
  private hoverSeconds = 0;
  private facingTarget = 0;

  constructor(texture: Texture, sizeTiles: number) {
    super();
    const size = sizeTiles * TILE_SIZE;
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5);
    sprite.width = size;
    sprite.height = size;
    this.body.addChild(sprite);
    this.addChild(this.body);
    this.pose();
  }

  animate(deltaSeconds: number, vx: number, vy: number, aim?: { x: number; y: number }): void {
    this.hoverSeconds = (this.hoverSeconds + deltaSeconds) % DRONE_HOVER_PERIOD_SECONDS;
    if (aim !== undefined && (aim.x !== 0 || aim.y !== 0)) {
      this.facingTarget = Math.atan2(aim.y, aim.x) + Math.PI / 2;
    } else if (Math.hypot(vx, vy) > MIN_HEADING_SPEED) {
      this.facingTarget = Math.atan2(vy, vx) + Math.PI / 2;
    }
    const difference = this.facingTarget - this.body.rotation;
    const turn = Math.atan2(Math.sin(difference), Math.cos(difference));
    const limit = DRONE_TURN_SPEED * deltaSeconds;
    this.body.rotation += Math.max(-limit, Math.min(limit, turn));
    this.pose();
  }

  private pose(): void {
    const lift = Math.sin((this.hoverSeconds / DRONE_HOVER_PERIOD_SECONDS) * Math.PI * 2);
    this.body.y = -DRONE_HOVER_PIXELS * lift;
  }
}
