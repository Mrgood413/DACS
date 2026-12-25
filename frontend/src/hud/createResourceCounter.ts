import { Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import type { Texture } from 'pixi.js';
import { ITEM_ICON_CONTENT_RATIO, ITEM_TYPES } from '../config';
import type { CoreResources, Rect } from '../types';
import { getHudLayout } from './getHudLayout';
import { formatAmount } from './formatAmount';
import { ITEM_LABELS } from './itemLabels';

export type ResourceCounter = {
  container: Container;
  update: (resources: CoreResources, screenWidth: number, screenHeight: number) => void;
  getRect: (screenWidth: number, screenHeight: number) => Rect;
};

const FONT_FAMILY = "'Inter', system-ui, -apple-system, sans-serif";

export function createResourceCounter(icons: ReadonlyMap<number, Texture>): ResourceCounter {
  const container = new Container();
  const bg = new Graphics();
  container.addChild(bg);

  const makeText = (text: string, fontSize: number, fontWeight: '400' | '600' | '700', fill: number) =>
    new Text({
      text,
      style: new TextStyle({ fontFamily: FONT_FAMILY, fontSize, fontWeight, fill }),
    });

  const titleLeft = makeText('TÀI NGUYÊN', 12, '700', 0xffd37f);
  const titleRight = makeText('CORE', 12, '700', 0xffd37f);
  titleRight.anchor.set(1, 0);

  const rows = ITEM_TYPES.map((item) => {
    const icon = new Sprite(icons.get(item));
    icon.anchor.set(0.5);
    const name = makeText(ITEM_LABELS[item], 14, '600', 0xf4f4f6);
    name.anchor.set(0, 0.5);
    const count = makeText('0', 20, '700', 0xffd37f);
    count.anchor.set(1, 0.5);
    return { item, icon, name, count };
  });

  const totalLabel = makeText('Tổng tài nguyên', 12, '400', 0x9aa2ad);
  const totalValue = makeText('0', 12, '700', 0xf4f4f6);
  totalValue.anchor.set(1, 0.5);

  container.addChild(titleLeft, titleRight, totalLabel, totalValue);
  for (const { icon, name, count } of rows) {
    container.addChild(icon, name, count);
  }

  let lastAmounts = '';
  let lastSizeKey = '';

  function layout(screenWidth: number, screenHeight: number): void {
    const { resourcesRect: rect, scale } = getHudLayout(screenWidth, screenHeight);
    container.position.set(rect.x, rect.y);

    const key = `${screenWidth}x${screenHeight}`;
    if (key === lastSizeKey) {
      return;
    }
    lastSizeKey = key;

    const padX = Math.max(8, Math.round(14 * scale));
    const headerH = Math.max(24, Math.round(40 * scale));
    const swatchSize = Math.max(10, Math.round(18 * scale));
    const footerLineY = rect.height - Math.max(26, Math.round(41 * scale));

    bg.clear();
    bg.rect(0, 0, rect.width, rect.height)
      .fill({ color: 0x1b1c21, alpha: 0.94 })
      .stroke({ width: 2, color: 0x3c404d });
    bg.rect(2, 2, rect.width - 4, headerH - 2).fill(0x14161c);
    bg.moveTo(2, headerH).lineTo(rect.width - 2, headerH).stroke({ width: 1, color: 0x3c404d });

    const rowW = rect.width - padX * 2;
    const rowGap = Math.max(3, Math.round(6 * scale));
    const firstRowY = headerH + rowGap;
    const rowH = Math.floor((footerLineY - headerH - rowGap) / rows.length) - rowGap;
    rows.forEach((_, index) => {
      bg.rect(padX, firstRowY + index * (rowH + rowGap), rowW, rowH)
        .fill(0x262932)
        .stroke({ width: 1, color: 0x3c404d });
    });

    bg.moveTo(padX, footerLineY).lineTo(rect.width - padX, footerLineY).stroke({ width: 1, color: 0x3c404d });

    const headerFont = Math.max(9, Math.round(12 * scale));
    const headerTextY = Math.round((headerH - headerFont) / 2);
    titleLeft.style.fontSize = headerFont;
    titleLeft.position.set(padX, headerTextY);
    titleRight.style.fontSize = headerFont;
    titleRight.position.set(rect.width - padX, headerTextY);

    const nameFont = Math.max(10, Math.round(14 * scale));
    const qtyFont = Math.max(11, Math.round(18 * scale));
    const nameX = padX + Math.round(12 * scale) + swatchSize + Math.max(6, Math.round(10 * scale));
    const qtyX = rect.width - padX - Math.round(12 * scale);

    const iconSize = swatchSize / ITEM_ICON_CONTENT_RATIO;
    const iconX = padX + Math.round(12 * scale) + swatchSize / 2;
    rows.forEach(({ icon, name, count }, index) => {
      const centerY = firstRowY + index * (rowH + rowGap) + rowH / 2;
      icon.setSize(iconSize);
      icon.position.set(iconX, centerY);
      name.style.fontSize = nameFont;
      name.position.set(nameX, centerY);
      count.style.fontSize = qtyFont;
      count.position.set(qtyX, centerY);
    });

    const footerFont = Math.max(9, Math.round(12 * scale));
    const footerCenterY = footerLineY + (rect.height - footerLineY) / 2;
    totalLabel.style.fontSize = footerFont;
    totalLabel.anchor.set(0, 0.5);
    totalLabel.position.set(padX, footerCenterY);
    totalValue.style.fontSize = footerFont;
    totalValue.position.set(rect.width - padX, footerCenterY);
  }

  return {
    container,
    getRect(screenWidth: number, screenHeight: number): Rect {
      return getHudLayout(screenWidth, screenHeight).resourcesRect;
    },
    update(resources: CoreResources, screenWidth: number, screenHeight: number): void {
      layout(screenWidth, screenHeight);
      const amounts = rows.map(({ item }) => resources.get(item) ?? 0);
      const key = amounts.join(',');
      if (key !== lastAmounts) {
        lastAmounts = key;
        rows.forEach(({ count }, index) => {
          count.text = formatAmount(amounts[index]);
        });
        totalValue.text = formatAmount(amounts.reduce((sum, amount) => sum + amount, 0));
      }
    },
  };
}
