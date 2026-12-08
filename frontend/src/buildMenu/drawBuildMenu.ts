import { Graphics } from 'pixi.js';
import type { Container } from 'pixi.js';
import {
  BUILD_MENU_BACKGROUND_ALPHA,
  BUILD_MENU_BACKGROUND_COLOR,
  BUILD_MENU_SELECTED_COLOR,
  BUILD_MENU_SLOT_COLOR,
  BUILD_MENU_UNAFFORDABLE_ALPHA,
} from '../config';
import { createEntity } from '../entity/createEntity';
import { drawEntity } from '../entity/drawEntity';
import type { ArtLookup } from '../entity/drawEntity';
import type { BuildMenuLayout, EntityType } from '../types';

/** Khoảng đệm giữa biểu tượng và viền ô (pixel). */
const ICON_PADDING = 4;

/**
 * Xoá nội dung cũ rồi vẽ lại menu xây dựng: khung nền, các ô, biểu tượng công trình (không có chữ),
 * viền vàng quanh ô đang chọn. Chỉ gọi khi có thay đổi (hiện/ẩn, đổi lựa chọn, đổi kích thước màn hình).
 * Biểu tượng dùng chính hình vẽ của thực thể (drawEntity) nên giống hệt công trình trên map.
 * @param container Container dùng riêng cho menu (toạ độ màn hình).
 * @param layout Bố cục từ getBuildMenuLayout; slots[i] ứng với types[i].
 * @param types Các loại công trình cần hiện, từ getBuildableTypes.
 * @param selectedType Loại đang chọn để xây, hoặc null.
 * @param getArt Tra ảnh theo khoá (tuỳ chọn).
 * @param fadedTypes Loại không đủ tài nguyên: biểu tượng vẽ mờ (vẫn chọn được để xem giá).
 */
export function drawBuildMenu(
  container: Container,
  layout: BuildMenuLayout,
  types: EntityType[],
  selectedType: EntityType | null,
  getArt?: ArtLookup,
  fadedTypes: EntityType[] = [],
): void {
  for (const child of container.removeChildren()) {
    child.destroy({ children: true });
  }

  const background = new Graphics();
  const { panel } = layout;
  background
    .rect(panel.x, panel.y, panel.width, panel.height)
    .fill({ color: 0x1b1c21, alpha: 0.94 })
    .stroke({ width: 2, color: 0x3c404d });
  container.addChild(background);

  for (let i = 0; i < types.length; i++) {
    const type = types[i];
    const slot = layout.slots[i];
    if (type === undefined || slot === undefined) {
      continue;
    }

    background.rect(slot.x, slot.y, slot.width, slot.height).fill(0x262932).stroke({ width: 1, color: 0x3c404d });
    if (type === selectedType) {
      background.rect(slot.x, slot.y, slot.width, slot.height).stroke({ width: 2, color: BUILD_MENU_SELECTED_COLOR });
    }

    // Biểu tượng: co hình thực thể cho vừa ô rồi căn giữa. Tính theo khung bao thật của hình
    // (không theo số ô), vì đầu trụ súng to hơn ô một chút — tính theo ô sẽ bị tràn khỏi ô.
    const icon = drawEntity(createEntity(type, 0, 0), getArt);
    const bounds = icon.getLocalBounds();
    const scale = (slot.width - ICON_PADDING * 2) / Math.max(bounds.width, bounds.height, 1);
    icon.scale.set(scale);
    icon.position.set(
      slot.x + (slot.width - bounds.width * scale) / 2 - bounds.x * scale,
      slot.y + (slot.height - bounds.height * scale) / 2 - bounds.y * scale,
    );
    icon.alpha = fadedTypes.includes(type) ? BUILD_MENU_UNAFFORDABLE_ALPHA : 1;
    container.addChild(icon);
  }
}
