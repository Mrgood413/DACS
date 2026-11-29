import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSettingsModal } from './createSettingsModal';

type MockElement = {
  tagName: string;
  id: string;
  type: string;
  innerHTML: string;
  textContent: string;
  style: Record<string, string>;
  dataset: Record<string, string>;
  attributes: Record<string, string>;
  children: MockElement[];
  listeners: Record<string, Array<() => void>>;
  setAttribute: (name: string, value: string) => void;
  addEventListener: (event: string, fn: () => void) => void;
  append: (...nodes: MockElement[]) => void;
  appendChild: (node: MockElement) => MockElement;
  querySelector: (selector: string) => MockElement | null;
  click: () => void;
  blur: () => void;
  remove: () => void;
};

function createMockElement(tagName: string): MockElement {
  const el: MockElement = {
    tagName,
    id: '',
    type: '',
    innerHTML: '',
    textContent: '',
    style: {},
    dataset: {},
    attributes: {},
    children: [],
    listeners: {},
    setAttribute(name: string, value: string) {
      el.attributes[name] = value;
    },
    addEventListener(event: string, fn: () => void) {
      el.listeners[event] ??= [];
      el.listeners[event].push(fn);
    },
    append(...nodes: MockElement[]) {
      el.children.push(...nodes);
    },
    appendChild(node: MockElement) {
      el.children.push(node);
      return node;
    },
    querySelector(selector: string): MockElement | null {
      const testIdMatch = /^\[data-testid="(.+)"\]$/.exec(selector);
      const targetId = testIdMatch?.[1];
      if (!targetId) return null;
      const walk = (node: MockElement): MockElement | null => {
        if (node.dataset.testid === targetId) return node;
        for (const child of node.children) {
          const hit = walk(child);
          if (hit) return hit;
        }
        return null;
      };
      return walk(el);
    },
    click() {
      for (const fn of el.listeners.click ?? []) fn();
    },
    blur() {},
    remove() {},
  };
  return el;
}

function collectText(node: MockElement): string {
  return [node.textContent, ...node.children.map(collectText)].join(' ');
}

describe('createSettingsModal', () => {
  const originalDocument = globalThis.document;

  beforeEach(() => {
    (globalThis as unknown as { document: { createElement: (tag: string) => MockElement } }).document = {
      createElement: (tag: string) => createMockElement(tag),
    };
  });

  afterEach(() => {
    if (originalDocument === undefined) {
      delete (globalThis as unknown as { document?: Document }).document;
    } else {
      globalThis.document = originalDocument;
    }
  });

  it('hiển thị đúng cấu trúc CÀI ĐẶT, nút X đỏ và nút THOÁT, và ẩn/hiện đúng trạng thái', () => {
    const onClose = vi.fn();
    const onExit = vi.fn();
    const modal = createSettingsModal(onClose, onExit);

    expect(modal.isVisible()).toBe(false);
    modal.show();
    expect(modal.isVisible()).toBe(true);

    const text = collectText(modal.element as unknown as MockElement);
    expect(text).toContain('CÀI ĐẶT');
    expect(text).toContain('THOÁT');

    const closeBtn = modal.element.querySelector('[data-testid="settings-close-btn"]') as HTMLButtonElement;
    const exitBtn = modal.element.querySelector('[data-testid="settings-exit-btn"]') as HTMLButtonElement;
    expect(closeBtn).not.toBeNull();
    expect(exitBtn).not.toBeNull();

    closeBtn.click();
    expect(onClose).toHaveBeenCalledTimes(1);

    exitBtn.click();
    expect(onExit).toHaveBeenCalledTimes(1);

    modal.hide();
    expect(modal.isVisible()).toBe(false);
    modal.destroy();
  });
});
