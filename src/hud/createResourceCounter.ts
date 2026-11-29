import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import { ITEM_COPPER, ITEM_IRON } from '../config';
import type { CoreResources, Rect } from '../types';
import { getHudLayout } from './getHudLayout';

/** Trạng thái HUD kho tài nguyên: container cần add vào stage, hàm cập nhật và lấy vùng HUD. */
export type ResourceCounter = {
  container: Container;
  update: (resources: CoreResources, screenWidth: number, screenHeight: number) => void;
  getRect: (screenWidth: number, screenHeight: number) => Rect;
};

const FONT_FAMILY = "'Inter', system-ui, -apple-system, sans-serif";

/**
 * Tạo HUD kho tài nguyên nhà chính ở góc dưới-trái màn hình theo thiết kế Figma:
 * khung #1B1C21 viền #3C404D, header TÀI NGUYÊN / CORE, hai hàng Đồng (#D97A38) và Sắt (#8A94A3),
 * và dòng tổng tài nguyên ở đáy khung.
 */
export function createResourceCounter(): ResourceCounter {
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

  const copperName = makeText('Đồng', 14, '600', 0xf4f4f6);
  const copperCount = makeText('0', 20, '700', 0xffd37f);
  copperCount.anchor.set(1, 0.5);

  const ironName = makeText('Sắt', 14, '600', 0xf4f4f6);
  const ironCount = makeText('0', 20, '700', 0xffd37f);
  ironCount.anchor.set(1, 0.5);

  const totalLabel = makeText('Tổng tài nguyên', 12, '400', 0x9aa2ad);
  const totalValue = makeText('0', 12, '700', 0xf4f4f6);
  totalValue.anchor.set(1, 0.5);

  container.addChild(
    titleLeft,
    titleRight,
    copperName,
    copperCount,
    ironName,
    ironCount,
    totalLabel,
    totalValue,
  );

  let lastCopper = -1;
  let lastIron = -1;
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
    const rowH = Math.max(32, Math.round(58 * scale));
    const rowGap = Math.max(6, Math.round(12 * scale));
    const swatchSize = Math.max(10, Math.round(18 * scale));
    const footerLineY = rect.height - Math.max(26, Math.round(41 * scale));

    bg.clear();
    // Khung ngoài
    bg.rect(0, 0, rect.width, rect.height)
      .fill({ color: 0x1b1c21, alpha: 0.94 })
      .stroke({ width: 2, color: 0x3c404d });
    // Header nền tối hơn + đường phân cách
    bg.rect(2, 2, rect.width - 4, headerH - 2).fill(0x14161c);
    bg.moveTo(2, headerH).lineTo(rect.width - 2, headerH).stroke({ width: 1, color: 0x3c404d });

    const rowW = rect.width - padX * 2;
    const row1Y = headerH + Math.max(8, Math.round(14 * scale));
    const row2Y = row1Y + rowH + rowGap;

    // Hàng Đồng
    bg.rect(padX, row1Y, rowW, rowH).fill(0x262932).stroke({ width: 1, color: 0x3c404d });
    bg.rect(padX + Math.round(12 * scale), row1Y + Math.round((rowH - swatchSize) / 2), swatchSize, swatchSize)
      .fill(0xd97a38)
      .stroke({ width: 1, color: 0xffffff, alpha: 0.2 });

    // Hàng Sắt
    bg.rect(padX, row2Y, rowW, rowH).fill(0x262932).stroke({ width: 1, color: 0x3c404d });
    bg.rect(padX + Math.round(12 * scale), row2Y + Math.round((rowH - swatchSize) / 2), swatchSize, swatchSize)
      .fill(0x8a94a3)
      .stroke({ width: 1, color: 0xffffff, alpha: 0.2 });

    // Đường kẻ footer
    bg.moveTo(padX, footerLineY).lineTo(rect.width - padX, footerLineY).stroke({ width: 1, color: 0x3c404d });

    // Typography & positions
    const headerFont = Math.max(9, Math.round(12 * scale));
    const headerTextY = Math.round((headerH - headerFont) / 2);
    titleLeft.style.fontSize = headerFont;
    titleLeft.position.set(padX, headerTextY);
    titleRight.style.fontSize = headerFont;
    titleRight.position.set(rect.width - padX, headerTextY);

    const nameFont = Math.max(10, Math.round(14 * scale));
    const qtyFont = Math.max(13, Math.round(20 * scale));
    const nameX = padX + Math.round(12 * scale) + swatchSize + Math.max(6, Math.round(10 * scale));
    const qtyX = rect.width - padX - Math.round(12 * scale);

    copperName.style.fontSize = nameFont;
    copperName.anchor.set(0, 0.5);
    copperName.position.set(nameX, row1Y + rowH / 2);
    copperCount.style.fontSize = qtyFont;
    copperCount.position.set(qtyX, row1Y + rowH / 2);

    ironName.style.fontSize = nameFont;
    ironName.anchor.set(0, 0.5);
    ironName.position.set(nameX, row2Y + rowH / 2);
    ironCount.style.fontSize = qtyFont;
    ironCount.position.set(qtyX, row2Y + rowH / 2);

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
      const copper = resources.get(ITEM_COPPER) ?? 0;
      const iron = resources.get(ITEM_IRON) ?? 0;

      if (copper !== lastCopper || iron !== lastIron) {
        copperCount.text = String(copper);
        ironCount.text = String(iron);
        totalValue.text = String(copper + iron);
        lastCopper = copper;
        lastIron = iron;
      }
    },
  };
}
