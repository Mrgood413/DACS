import { Container, Text, TextStyle } from 'pixi.js';
import type { Rect } from '../types';
import type { HoverInfo } from './getHoverInfo';

const FONT_FAMILY = "'Inter', system-ui, sans-serif";

/** Chữ thông tin công trình đang trỏ, vẽ đè lên khung thông tin góc dưới-phải. */
export class HoverPanel extends Container {
  private key = '';

  show(info: HoverInfo | null, panel: Rect): void {
    const key = info === null ? '' : `${info.title}|${info.lines.join('|')}|${panel.x},${panel.y},${panel.width}`;
    if (key === this.key) {
      return;
    }
    this.key = key;
    for (const child of this.removeChildren()) {
      child.destroy();
    }
    if (info === null) {
      return;
    }
    // Chia chiều cao khung cho tiêu đề + tối đa 3 dòng.
    const row = (panel.height - 16) / 4;
    const size = Math.max(9, Math.min(15, Math.floor(row * 0.65)));
    [info.title, ...info.lines].forEach((line, index) => {
      const text = new Text({
        text: line,
        style: new TextStyle({
          fontFamily: FONT_FAMILY,
          fontSize: index === 0 ? size + 2 : size,
          fontWeight: index === 0 ? '700' : '400',
          fill: index === 0 ? 0xffd37f : 0xf4f4f6,
        }),
      });
      text.position.set(panel.x + 12, panel.y + 8 + index * row);
      this.addChild(text);
    });
  }
}
