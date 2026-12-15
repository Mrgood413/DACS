import type { ConveyorItem } from '../types';

export function insertConveyorItem(items: ConveyorItem[], item: ConveyorItem): void {
  let index = items.length;
  for (let i = 0; i < items.length; i++) {
    if (items[i].progress > item.progress) {
      index = i;
      break;
    }
  }
  items.splice(index, 0, item);
}
