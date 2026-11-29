export type SettingsModal = {
  element: HTMLElement;
  show: () => void;
  hide: () => void;
  isVisible: () => boolean;
  destroy: () => void;
};

/**
 * Tạo hộp thoại Cài đặt (850×1086 theo tỉ lệ Figma):
 * - Header #15171D: tiêu đề "CÀI ĐẶT" (#FFD37F) ở giữa và nút đóng "X" viền đỏ (#FF5B5B) ở góc trên-phải.
 * - Thân hộp trống trơn (#1B1C21).
 * - Footer #15171D: nút vàng "THOÁT" (#FFD37F) căn giữa.
 */
export function createSettingsModal(onClose: () => void, onExit: () => void): SettingsModal {
  const overlay = document.createElement('div');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'settings-modal-title');
  overlay.dataset.testid = 'settings-modal';
  overlay.style.position = 'fixed';
  overlay.style.inset = '0';
  overlay.style.display = 'none';
  overlay.style.alignItems = 'center';
  overlay.style.justifyContent = 'center';
  overlay.style.backgroundColor = 'rgba(12, 13, 17, 0.72)';
  overlay.style.pointerEvents = 'auto';
  overlay.style.zIndex = '900';
  overlay.style.fontFamily = "'Inter', system-ui, -apple-system, sans-serif";

  const card = document.createElement('div');
  card.style.boxSizing = 'border-box';
  card.style.width = 'min(850px, calc(100vw - 48px), calc((100vh - 48px) * 850 / 1086))';
  card.style.height = 'min(1086px, calc(100vh - 48px))';
  card.style.backgroundColor = '#1B1C21';
  card.style.border = '2px solid #FFD37F';
  card.style.boxShadow = '0 22px 56px rgba(0, 0, 0, 0.78)';
  card.style.display = 'flex';
  card.style.flexDirection = 'column';
  card.style.overflow = 'hidden';

  const header = document.createElement('div');
  header.style.position = 'relative';
  header.style.height = 'clamp(56px, 7vh, 80px)';
  header.style.backgroundColor = '#15171D';
  header.style.borderBottom = '1px solid #3C404D';
  header.style.display = 'flex';
  header.style.alignItems = 'center';
  header.style.justifyContent = 'center';
  header.style.flexShrink = '0';

  const title = document.createElement('h1');
  title.id = 'settings-modal-title';
  title.textContent = 'CÀI ĐẶT';
  title.style.margin = '0';
  title.style.fontSize = 'clamp(20px, 2.5vh, 28px)';
  title.style.fontWeight = '700';
  title.style.letterSpacing = '0.02em';
  title.style.color = '#FFD37F';
  title.style.textAlign = 'center';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Đóng cài đặt');
  closeBtn.dataset.testid = 'settings-close-btn';
  closeBtn.style.position = 'absolute';
  closeBtn.style.right = 'clamp(10px, 1.3vh, 14px)';
  closeBtn.style.top = '50%';
  closeBtn.style.transform = 'translateY(-50%)';
  closeBtn.style.width = 'clamp(38px, 5.2vh, 60px)';
  closeBtn.style.height = 'clamp(38px, 5.2vh, 60px)';
  closeBtn.style.padding = '0';
  closeBtn.style.display = 'inline-flex';
  closeBtn.style.alignItems = 'center';
  closeBtn.style.justifyContent = 'center';
  closeBtn.style.backgroundColor = '#262932';
  closeBtn.style.border = '2px solid #FF5B5B';
  closeBtn.style.color = '#FF5B5B';
  closeBtn.style.cursor = 'pointer';
  closeBtn.innerHTML = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="square" aria-hidden="true">
      <path d="M6 6 L18 18 M18 6 L6 18" />
    </svg>
  `;

  closeBtn.addEventListener('mouseenter', () => {
    closeBtn.style.backgroundColor = '#3A2125';
  });
  closeBtn.addEventListener('mouseleave', () => {
    closeBtn.style.backgroundColor = '#262932';
  });
  closeBtn.addEventListener('click', () => {
    closeBtn.blur();
    onClose();
  });

  header.append(title, closeBtn);

  const body = document.createElement('div');
  body.style.flex = '1';
  body.style.backgroundColor = '#1B1C21';

  const footer = document.createElement('div');
  footer.style.height = 'clamp(64px, 8vh, 92px)';
  footer.style.backgroundColor = '#15171D';
  footer.style.borderTop = '1px solid #3C404D';
  footer.style.display = 'flex';
  footer.style.alignItems = 'center';
  footer.style.justifyContent = 'center';
  footer.style.flexShrink = '0';

  const exitBtn = document.createElement('button');
  exitBtn.type = 'button';
  exitBtn.dataset.testid = 'settings-exit-btn';
  exitBtn.textContent = 'THOÁT';
  exitBtn.style.width = 'clamp(148px, 27%, 228px)';
  exitBtn.style.height = 'clamp(38px, 4.6vh, 52px)';
  exitBtn.style.padding = '0 16px';
  exitBtn.style.backgroundColor = '#FFD37F';
  exitBtn.style.border = '2px solid #FFE7B3';
  exitBtn.style.color = '#181A20';
  exitBtn.style.fontFamily = "'Inter', system-ui, -apple-system, sans-serif";
  exitBtn.style.fontSize = 'clamp(15px, 1.7vh, 18px)';
  exitBtn.style.fontWeight = '700';
  exitBtn.style.letterSpacing = '0.02em';
  exitBtn.style.cursor = 'pointer';

  exitBtn.addEventListener('mouseenter', () => {
    exitBtn.style.backgroundColor = '#FFE2A4';
  });
  exitBtn.addEventListener('mouseleave', () => {
    exitBtn.style.backgroundColor = '#FFD37F';
  });
  exitBtn.addEventListener('click', () => {
    exitBtn.blur();
    onExit();
  });

  footer.appendChild(exitBtn);
  card.append(header, body, footer);
  overlay.appendChild(card);

  return {
    element: overlay,
    show() {
      overlay.style.display = 'flex';
    },
    hide() {
      overlay.style.display = 'none';
    },
    isVisible() {
      return overlay.style.display !== 'none';
    },
    destroy() {
      overlay.remove();
    },
  };
}
