export type ToolHotkeys = {
  buildPressed: boolean;
  deconstructPressed: boolean;
  interactPressed: boolean;
  /** Số ô cần dịch ô xem trước theo WASD kể từ khung hình trước. */
  nudgeX: number;
  nudgeY: number;
};

const NUDGE_BY_CODE: Record<string, [number, number]> = {
  KeyW: [0, -1],
  KeyA: [-1, 0],
  KeyS: [0, 1],
  KeyD: [1, 0],
};

/**
 * Ghi nhận phím tắt: Q (xây dựng), E (xóa), R (tương tác) và WASD (dịch ô muốn xây).
 * Q/E/R bỏ qua sự kiện lặp khi giữ phím; WASD thì giữ phím sẽ dịch liên tục.
 */
export function createToolHotkeys(target: EventTarget): ToolHotkeys {
  const hotkeys: ToolHotkeys = {
    buildPressed: false,
    deconstructPressed: false,
    interactPressed: false,
    nudgeX: 0,
    nudgeY: 0,
  };

  target.addEventListener('keydown', (event) => {
    const e = event as KeyboardEvent;
    const nudge = NUDGE_BY_CODE[e.code];
    if (nudge !== undefined) {
      hotkeys.nudgeX += nudge[0];
      hotkeys.nudgeY += nudge[1];
      return;
    }
    if (e.repeat) {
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
  hotkeys.nudgeX = 0;
  hotkeys.nudgeY = 0;
}
