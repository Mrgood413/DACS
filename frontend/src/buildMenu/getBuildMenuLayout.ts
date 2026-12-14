import { getHudLayout } from '../hud/getHudLayout';
import type { BuildMenuLayout, Rect } from '../types';

export const BUILD_GRID_COLUMNS = 6;

/**
 * Tính vị trí khung menu dưới-phải (khớp hộp "thông tin / selected unit" 553×196 theo tỉ lệ Figma)
 * và chia các ô biểu tượng công trình (tối đa 6 cột) căn giữa bên trong khung đó.
 * Khi itemCount = 0 → trả về slots rỗng để vẽ hộp trống trơn theo Figma.
 */
export function getBuildMenuLayout(itemCount: number, screenWidth: number, screenHeight: number): BuildMenuLayout {
  const { selectedRect: panel, scale } = getHudLayout(screenWidth, screenHeight);

  if (itemCount <= 0) {
    return { panel, slots: [] };
  }

  const columns = Math.min(itemCount, BUILD_GRID_COLUMNS);
  const rows = Math.max(1, Math.ceil(itemCount / BUILD_GRID_COLUMNS));
  const padX = Math.max(10, Math.round(18 * scale));
  const padY = Math.max(8, Math.round(14 * scale));
  const gap = Math.max(5, Math.round(10 * scale));

  const maxSlotW = Math.floor((panel.width - padX * 2 - gap * (columns - 1)) / columns);
  const maxSlotH = Math.floor((panel.height - padY * 2 - gap * (rows - 1)) / rows);
  const slotSize = Math.max(20, Math.min(maxSlotW, maxSlotH));

  const totalW = columns * slotSize + (columns - 1) * gap;
  const totalH = rows * slotSize + (rows - 1) * gap;
  const startX = panel.x + Math.round((panel.width - totalW) / 2);
  const startY = panel.y + Math.round((panel.height - totalH) / 2);

  const slots: Rect[] = [];
  for (let i = 0; i < itemCount; i++) {
    const column = i % BUILD_GRID_COLUMNS;
    const row = Math.floor(i / BUILD_GRID_COLUMNS);
    slots.push({
      x: startX + column * (slotSize + gap),
      y: startY + row * (slotSize + gap),
      width: slotSize,
      height: slotSize,
    });
  }

  return { panel, slots };
}
