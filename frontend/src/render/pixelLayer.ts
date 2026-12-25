import { Container, Matrix, RenderTexture, Sprite } from 'pixi.js';
import type { Renderer } from 'pixi.js';
import type { Camera } from '../types';

/** Lớp hiệu ứng vẽ ở đúng cỡ 1 px của game rồi phóng to kiểu nearest, giống các hình khác. */
export class PixelLayer extends Container {
  readonly content = new Container();
  private readonly sprite = new Sprite();
  private texture: RenderTexture | undefined;

  constructor() {
    super();
    this.addChild(this.content, this.sprite);
  }

  draw(renderer: Renderer, camera: Camera, zoom: number, isEmpty: boolean): void {
    const pixelated = zoom > 1 && !isEmpty;
    this.sprite.visible = pixelated;
    if (!pixelated) {
      if (this.content.parent !== this) {
        this.addChildAt(this.content, 0);
      }
      return;
    }
    this.content.removeFromParent();
    const { width: screenWidth, height: screenHeight } = renderer.screen;
    const x = Math.floor(camera.x - screenWidth / 2 / zoom);
    const y = Math.floor(camera.y - screenHeight / 2 / zoom);
    const width = Math.ceil(screenWidth / zoom) + 1;
    const height = Math.ceil(screenHeight / zoom) + 1;
    if (this.texture === undefined) {
      this.texture = RenderTexture.create({
        width,
        height,
        resolution: 1,
        antialias: false,
        scaleMode: 'nearest',
        // Đổi mức phóng to thì ảnh đổi cỡ; thiếu cờ này sprite giữ cỡ cũ, hiệu ứng bị vẽ lệch chỗ.
        dynamic: true,
      });
      this.sprite.texture = this.texture;
    } else if (this.texture.width !== width || this.texture.height !== height) {
      this.texture.resize(width, height);
    }
    renderer.render({
      container: this.content,
      target: this.texture,
      transform: new Matrix().translate(-x, -y),
      clear: true,
      clearColor: [0, 0, 0, 0],
    });
    this.sprite.position.set(x, y);
  }
}
