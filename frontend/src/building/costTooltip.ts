import { Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import type { Texture } from 'pixi.js';
import { formatAmount } from '../hud/formatAmount';
import { ITEM_NAMES } from '../hud/getHoverInfo';
import type { CoreResources } from '../types';
import type { CostEntry } from './buildCost';

const STYLE = { fontFamily: "'Inter', system-ui, sans-serif", fontSize: 13, fontWeight: '700' as const };
const ROW_HEIGHT = 18;
const WIDTH = 104;

export class CostTooltip extends Container {
  private key = '';

  constructor(private readonly icons: ReadonlyMap<number, Texture>) {
    super();
  }

  show(cost: CostEntry[], resources: CoreResources, x: number, y: number): void {
    if (cost.length === 0) {
      this.visible = false;
      return;
    }
    const rows = cost.map((entry) => ({ ...entry, enough: (resources.get(entry.item) ?? 0) >= entry.amount }));
    const key = rows.map((row) => `${row.item}:${row.amount}:${row.enough}`).join('|');
    if (key !== this.key) {
      this.key = key;
      for (const child of this.removeChildren()) {
        child.destroy({ children: true });
      }
      const background = new Graphics()
        .rect(0, 0, WIDTH, rows.length * ROW_HEIGHT + 8)
        .fill({ color: 0x1b1c21, alpha: 0.92 });
      this.addChild(background);
      rows.forEach((row, index) => {
        const top = 4 + index * ROW_HEIGHT;
        const icon = new Sprite(this.icons.get(row.item));
        icon.position.set(5, top + 1);
        icon.setSize(16);
        this.addChild(icon);
        const text = new Text({
          text: `${ITEM_NAMES[row.item]} ${formatAmount(row.amount)}`,
          style: new TextStyle({ ...STYLE, fill: row.enough ? 0xf4f4f6 : 0xff6b6b }),
        });
        text.position.set(24, top + 1);
        this.addChild(text);
      });
    }
    this.position.set(Math.round(x - WIDTH / 2), Math.round(y - rows.length * ROW_HEIGHT - 36));
    this.visible = true;
  }
}
