export type ToolHotkeys = {
  buildPressed: boolean;
  deconstructPressed: boolean;
  interactPressed: boolean;
  /** Số bước chuyển loại công trình trong menu xây bằng A/D (ngang) và W/S (dọc) kể từ khung hình trước. */
  menuX: number;
  menuY: number;
};

const MENU_STEP_BY_CODE: Record<string, [number, number]> = {
  KeyW: [0, -1],
  KeyA: [-1, 0],
  KeyS: [0, 1],
  KeyD: [1, 0],
};

/**
 * Ghi nhận phím tắt: Q (xây dựng), E (xóa), R (tương tác) và WASD (chuyển loại công trình muốn xây).
 * Giữ phím không lặp lại: mỗi lần nhấn là một bước.
 */
export function createToolHotkeys(target: EventTarget): ToolHotkeys {
  const hotkeys: ToolHotkeys = {
    buildPressed: false,
    deconstructPressed: false,
    interactPressed: false,
    menuX: 0,
    menuY: 0,
  };

  target.addEventListener('keydown', (event) => {
    const e = event as KeyboardEvent;
    if (e.repeat) {
      return;
    }
    const step = MENU_STEP_BY_CODE[e.code];
    if (step !== undefined) {
      hotkeys.menuX += step[0];
      hotkeys.menuY += step[1];
      return;
    }
    if (e.code === 'KeyQ' || e.key === 'q' || e.key === 'Q') {
      hotkeys.buildPressed = true;
    } else if (e.code === 'KeyE' || e.key === 'e' || e.key === 'E') {
      hotkeys.deconstructPressed = true;
    } else if (e.code === 'KeyR' || e.key === 'r' || e.key === 'R') {
      hotkeys.interactPressed = true;
    }
  });

  return hotkeys;
}

/** Xoá cờ phím tắt ở cuối mỗi khung hình sau khi main đã xử lý. */
export function clearToolHotkeys(hotkeys: ToolHotkeys): void {
  hotkeys.buildPressed = false;
  hotkeys.deconstructPressed = false;
  hotkeys.interactPressed = false;
  hotkeys.menuX = 0;
  hotkeys.menuY = 0;
}
