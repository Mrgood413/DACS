import { Texture } from 'pixi.js';

interface AnimatedSvgTexture {
  texture: Texture;
  image: HTMLImageElement;
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
}

const animatedSvgTextures = new Set<AnimatedSvgTexture>();

export async function loadAnimatedSvgTexture(url: string): Promise<Texture> {
  const image = new Image();
  image.src = url;
  await image.decode();

  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d');
  if (context === null) {
    throw new Error(`Could not create a canvas context for animated SVG: ${url}`);
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const texture = Texture.from(canvas, true);
  animatedSvgTextures.add({ texture, image, canvas, context });
  return texture;
}

export function updateAnimatedSvgTextures(): void {
  for (const animatedSvgTexture of animatedSvgTextures) {
    const { texture, image, canvas, context } = animatedSvgTexture;
    if (texture.destroyed) {
      animatedSvgTextures.delete(animatedSvgTexture);
      continue;
    }

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    texture.source.update();
  }
}
