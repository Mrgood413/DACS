import { describe, expect, it, vi } from 'vitest';
import { UNIT_BUG } from '../config';
import { createEntity } from '../entity/createEntity';
import { drawHealthBars } from './drawHealthBars';
import { Graphics } from 'pixi.js';

describe('drawHealthBars', () => {
  it('vẽ thanh máu kẻ địch bị thương (không còn sương mù)', () => {
    const bug = { ...createEntity(UNIT_BUG, 5, 5), id: 8, hp: 50 };
    const graphics = new Graphics();
    const rectSpy = vi.spyOn(graphics, 'rect');

    drawHealthBars(graphics, [bug], null);

    expect(rectSpy).toHaveBeenCalled();
    graphics.destroy();
  });
});
