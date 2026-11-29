export type ToolHotkeys = {
  buildPressed: boolean;
  deconstructPressed: boolean;
  repairPressed: boolean;
};

/**
 * Ghi nhận phím tắt thao tác công trình một lần (Q: xây dựng, E: xóa, R: sửa chữa).
 * Bỏ qua sự kiện lặp khi giữ phím (event.repeat) để chế độ không bị bật/tắt liên tục.
 */
export function createToolHotkeys(target: EventTarget): ToolHotkeys {
  const hotkeys: ToolHotkeys = {
    buildPressed: false,
    deconstructPressed: false,
    repairPressed: false,
  };

  target.addEventListener('keydown', (event) => {
    const e = event as KeyboardEvent;
    if (e.repeat) {
      return;
    }
    if (e.code === 'KeyQ' || e.key === 'q' || e.key === 'Q') {
      hotkeys.buildPressed = true;
    } else if (e.code === 'KeyE' || e.key === 'e' || e.key === 'E') {
      hotkeys.deconstructPressed = true;
    } else if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R') {
      hotkeys.repairPressed = true;
    }
  });

  return hotkeys;
}

/** Xoá cờ phím tắt ở cuối mỗi khung hình sau khi main đã xử lý. */
export function clearToolHotkeys(hotkeys: ToolHotkeys): void {
  hotkeys.buildPressed = false;
  hotkeys.deconstructPressed = false;
  hotkeys.repairPressed = false;
}
