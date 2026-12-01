import { describe, expect, it, vi } from 'vitest';
import { UNIT_BUG } from '../config';
import { createEntity } from '../entity/createEntity';
import { drawHealthBars } from './drawHealthBars';
import { Graphics } from 'pixi.js';

describe('drawHealthBars', () => {
  it('không vẽ thanh máu kẻ địch ngoài tầm nhìn', () => {
    const bug = { ...createEntity(UNIT_BUG, 5, 5), id: 8, hp: 50 };
    const graphics = new Graphics();
    const rectSpy = vi.spyOn(graphics, 'rect');

    drawHealthBars(graphics, [bug], null, new Set());

    expect(rectSpy).not.toHaveBeenCalled();
    graphics.destroy();
  });
});
