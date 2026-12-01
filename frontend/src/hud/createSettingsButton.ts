import { getHudLayout } from './getHudLayout';

export type SettingsButton = {
  element: HTMLButtonElement;
  updateLayout: (screenWidth: number, screenHeight: number) => void;
  setActive: (active: boolean) => void;
  containsPoint: (x: number, y: number) => boolean;
  destroy: () => void;
};

/**
 * Nút mở cài đặt ở góc trên-phải màn hình (56×60 theo tỉ lệ Figma):
 * nền #1B1C21 (0.94), viền #3C404D, icon bánh răng #F4F4F6; khi mở cài đặt chuyển viền vàng #FFD37F.
 */
export function createSettingsButton(onClick: () => void): SettingsButton {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Cài đặt');
  button.dataset.testid = 'settings-button';
  button.tabIndex = -1;
  button.style.position = 'fixed';
  button.style.display = 'inline-flex';
  button.style.alignItems = 'center';
  button.style.justifyContent = 'center';
  button.style.padding = '0';
  button.style.backgroundColor = 'rgba(27, 28, 33, 0.94)';
  button.style.border = '2px solid #3C404D';
  button.style.color = '#F4F4F6';
  button.style.cursor = 'pointer';
  button.style.zIndex = '500';
  button.style.transition = 'background-color 140ms ease, border-color 140ms ease, color 140ms ease';

  button.innerHTML = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3.5" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  `;

  let currentRect = getHudLayout(1280, 720).settingsBtnRect;

  button.addEventListener('click', () => {
    button.blur();
    onClick();
  });

  return {
    element: button,
    updateLayout(screenWidth: number, screenHeight: number) {
      const { settingsBtnRect, scale } = getHudLayout(screenWidth, screenHeight);
      currentRect = settingsBtnRect;
      button.style.left = `${settingsBtnRect.x}px`;
      button.style.top = `${settingsBtnRect.y}px`;
      button.style.width = `${settingsBtnRect.width}px`;
      button.style.height = `${settingsBtnRect.height}px`;
      const svg = button.querySelector('svg');
      if (svg) {
        const iconSize = Math.max(18, Math.round(26 * scale));
        svg.setAttribute('width', String(iconSize));
        svg.setAttribute('height', String(iconSize));
      }
    },
    setActive(active: boolean) {
      button.style.backgroundColor = active ? '#262932' : 'rgba(27, 28, 33, 0.94)';
      button.style.borderColor = active ? '#FFD37F' : '#3C404D';
      button.style.color = active ? '#FFD37F' : '#F4F4F6';
    },
    containsPoint(x: number, y: number): boolean {
      return (
        x >= currentRect.x &&
        x <= currentRect.x + currentRect.width &&
        y >= currentRect.y &&
        y <= currentRect.y + currentRect.height
      );
    },
    destroy() {
      button.remove();
    },
  };
}
