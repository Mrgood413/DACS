import { describe, expect, it } from 'vitest';
import { clearToolHotkeys, createToolHotkeys } from './createToolHotkeys';

function keyEvent(props: Record<string, unknown>): Event {
  return Object.assign(new Event('keydown'), props);
}

describe('createToolHotkeys', () => {
  it('mới tạo → chưa có phím tắt nào được nhấn', () => {
    expect(createToolHotkeys(new EventTarget())).toEqual({
      buildPressed: false,
      deconstructPressed: false,
      interactPressed: false,
      nudgeX: 0,
      nudgeY: 0,
    });
  });

  it('nhấn Q → buildPressed = true; E → deconstructPressed = true; R → interactPressed = true', () => {
    const target = new EventTarget();
    const hotkeys = createToolHotkeys(target);
    target.dispatchEvent(keyEvent({ code: 'KeyQ', key: 'q', repeat: false }));
    expect(hotkeys.buildPressed).toBe(true);
    expect(hotkeys.deconstructPressed).toBe(false);
    expect(hotkeys.interactPressed).toBe(false);

    target.dispatchEvent(keyEvent({ code: 'KeyE', key: 'e', repeat: false }));
    expect(hotkeys.deconstructPressed).toBe(true);

    target.dispatchEvent(keyEvent({ code: 'KeyR', key: 'r', repeat: false }));
    expect(hotkeys.interactPressed).toBe(true);
  });

  it('nhấn B cũ → không kích hoạt chế độ xây/xóa nữa', () => {
    const target = new EventTarget();
    const hotkeys = createToolHotkeys(target);
    target.dispatchEvent(keyEvent({ code: 'KeyB', key: 'b', repeat: false }));
    expect(hotkeys).toEqual({
      buildPressed: false,
      deconstructPressed: false,
      interactPressed: false,
      nudgeX: 0,
      nudgeY: 0,
    });
  });

  it('giữ phím (repeat: true) → bỏ qua để không bật tắt liên tục', () => {
    const target = new EventTarget();
    const hotkeys = createToolHotkeys(target);
    target.dispatchEvent(keyEvent({ code: 'KeyQ', key: 'q', repeat: true }));
    target.dispatchEvent(keyEvent({ code: 'KeyE', key: 'e', repeat: true }));
    target.dispatchEvent(keyEvent({ code: 'KeyR', key: 'r', repeat: true }));
    expect(hotkeys.buildPressed).toBe(false);
    expect(hotkeys.deconstructPressed).toBe(false);
    expect(hotkeys.interactPressed).toBe(false);
  });

  it('clearToolHotkeys → đặt lại cả ba cờ về false', () => {
    const target = new EventTarget();
    const hotkeys = createToolHotkeys(target);
    target.dispatchEvent(keyEvent({ code: 'KeyQ', key: 'q', repeat: false }));
    target.dispatchEvent(keyEvent({ code: 'KeyE', key: 'e', repeat: false }));
    target.dispatchEvent(keyEvent({ code: 'KeyR', key: 'r', repeat: false }));
    clearToolHotkeys(hotkeys);
    expect(hotkeys).toEqual({ buildPressed: false, deconstructPressed: false, interactPressed: false, nudgeX: 0, nudgeY: 0 });
  });
});
