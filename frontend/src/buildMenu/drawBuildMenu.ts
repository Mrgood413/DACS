import { Graphics, Sprite } from 'pixi.js';
import type { Container, Texture } from 'pixi.js';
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
import type { BuildMenuLayout, EntityType, ItemType, Rect } from '../types';

const ICON_PADDING = 4;
const ITEM_ICON_RATIO = 0.55;

export function drawBuildMenu(
  container: Container,
  layout: BuildMenuLayout,
  types: EntityType[],
  selectedType: EntityType | null,
  getArt?: ArtLookup,
  fadedTypes: EntityType[] = [],
): void {
  const background = drawPanel(container, layout);

  for (let i = 0; i < types.length; i++) {
    const type = types[i];
    const slot = layout.slots[i];
    if (type === undefined || slot === undefined) {
      continue;
    }

    drawSlot(background, slot, type === selectedType);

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

/** Bảng chọn item cho bộ lọc, dùng chung khung và ô với menu xây. */
export function drawItemMenu(
  container: Container,
  layout: BuildMenuLayout,
  items: ItemType[],
  selectedItem: ItemType | undefined,
  icons: ReadonlyMap<number, Texture>,
): void {
  const background = drawPanel(container, layout);
  items.forEach((item, i) => {
    const slot = layout.slots[i];
    const texture = icons.get(item);
    if (slot === undefined || texture === undefined) {
      return;
    }
    drawSlot(background, slot, item === selectedItem);
    const icon = new Sprite(texture);
    icon.anchor.set(0.5);
    icon.setSize(slot.width * ITEM_ICON_RATIO);
    icon.position.set(slot.x + slot.width / 2, slot.y + slot.height / 2);
    container.addChild(icon);
  });
}

function drawPanel(container: Container, layout: BuildMenuLayout): Graphics {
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
  layout.pageBars.forEach((bar, page) => {
    const color = page === layout.page ? BUILD_MENU_SELECTED_COLOR : 0x262932;
    background.rect(bar.x, bar.y, bar.width, bar.height).fill(color).stroke({ width: 1, color: page === layout.page ? color : 0x3c404d });
  });
  return background;
}

function drawSlot(background: Graphics, slot: Rect, selected: boolean): void {
  background.rect(slot.x, slot.y, slot.width, slot.height).fill(0x262932).stroke({ width: 1, color: 0x3c404d });
  if (selected) {
    background.rect(slot.x, slot.y, slot.width, slot.height).stroke({ width: 2, color: BUILD_MENU_SELECTED_COLOR });
  }
}
