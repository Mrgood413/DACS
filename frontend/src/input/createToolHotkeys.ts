export type ToolHotkeys = {
  buildPressed: boolean;
  deconstructPressed: boolean;
  interactPressed: boolean;
  menuX: number;
  menuY: number;
};

const MENU_STEP_BY_CODE: Record<string, [number, number]> = {
  KeyW: [0, -1],
  KeyA: [-1, 0],
  KeyS: [0, 1],
  KeyD: [1, 0],
};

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

export function clearToolHotkeys(hotkeys: ToolHotkeys): void {
  hotkeys.buildPressed = false;
  hotkeys.deconstructPressed = false;
  hotkeys.interactPressed = false;
  hotkeys.menuX = 0;
  hotkeys.menuY = 0;
}
