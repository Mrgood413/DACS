import { describe, expect, it } from 'vitest';
import { Text } from 'pixi.js';
import { ITEM_COPPER, ITEM_IRON } from '../config';
import type { CoreResources } from '../types';
import { createResourceCounter } from './createResourceCounter';

function findTexts(container: ReturnType<typeof createResourceCounter>['container']): Text[] {
  return container.children.filter((child): child is Text => child instanceof Text);
}

describe('createResourceCounter', () => {
  it('neo HUD ở góc dưới-trái màn hình, hiện Đồng, Sắt và Tổng tài nguyên trong Core', () => {
    const hud = createResourceCounter(new Map());
    const resources: CoreResources = new Map([
      [ITEM_COPPER, 3],
      [ITEM_IRON, 5],
    ]);

    hud.update(resources, 1280, 720);

    const texts = findTexts(hud.container).map((t) => t.text);
    expect(texts).toContain('TÀI NGUYÊN');
    expect(texts).toContain('CORE');
    expect(texts).toContain('Đồng');
    expect(texts).toContain('3');
    expect(texts).toContain('Sắt');
    expect(texts).toContain('5');
    expect(texts).toContain('Tổng tài nguyên');
    expect(texts).toContain('8');

    const rect = hud.getRect(1280, 720);
    expect(hud.container.position.x).toBe(rect.x);
    expect(hud.container.position.y).toBe(rect.y);
    expect(rect.y + rect.height).toBeLessThan(720);
    expect(rect.y).toBeGreaterThan(360);
  });

  it('kho rỗng thì hiện 0, đổi số liệu thì đổi nội dung và tổng', () => {
    const hud = createResourceCounter(new Map());
    hud.update(new Map(), 1280, 720);
    expect(findTexts(hud.container).map((t) => t.text)).toContain('0');

    hud.update(new Map([[ITEM_COPPER, 7], [ITEM_IRON, 4]]), 1280, 720);
    const updatedTexts = findTexts(hud.container).map((t) => t.text);
    expect(updatedTexts).toContain('7');
    expect(updatedTexts).toContain('4');
    expect(updatedTexts).toContain('11');
  });

  it('đổi kích thước màn hình thì HUD bám sát góc dưới-trái', () => {
    const hud = createResourceCounter(new Map());
    hud.update(new Map(), 1280, 720);
    const rect1 = hud.getRect(1280, 720);
    hud.update(new Map(), 1855, 1146);
    const rect2 = hud.getRect(1855, 1146);
    expect(rect2.width).toBe(214);
    expect(rect2.height).toBe(349);
    expect(hud.container.position.x).toBe(24);
    expect(hud.container.position.y).toBe(773);
    expect(rect1.y).not.toBe(rect2.y);
  });
});
