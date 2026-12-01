import { MATCH_DURATION_SECONDS } from '../config';
import { hasMatchDurationElapsed } from '../spawn/hasMatchDurationElapsed';
import type { Entity } from '../types';
import { shouldTriggerGameOver } from './createGameOverModal';

export type VictoryStats = {
  waveReached: number;
  totalWaves: number;
  enemiesDefeated: number;
  totalResources: number;
  durationSeconds: number;
};

export type VictoryModal = {
  element: HTMLElement;
  show: (stats: VictoryStats) => void;
  setSaveStatus: (message: string) => void;
  hide: () => void;
  isVisible: () => boolean;
  destroy: () => void;
};

/**
 * Kiểm tra chiến thắng khi hết thời lượng trận và nhà chính vẫn còn sống.
 * @param elapsedSeconds Thời gian trận đã chạy.
 * @param durationSeconds Thời lượng trận được cấu hình.
 * @param entities Thực thể hiện có trong trận.
 * @returns true nếu nhà chính còn sống khi trận hết giờ.
 */
export function shouldTriggerVictory(
  elapsedSeconds: number,
  durationSeconds: number,
  entities: Entity[],
): boolean {
  return (
    hasMatchDurationElapsed(elapsedSeconds, durationSeconds) &&
    !shouldTriggerGameOver(entities)
  );
}

/**
 * Tạo màn hình chiến thắng (804×566 theo tỉ lệ Figma):
 * Banner CHIẾN THẮNG (#6EE06E), 3 ô số liệu WAVE / TÀI NGUYÊN / ĐỊCH ĐÃ HẠ, và nút vàng "THOÁT".
 */
export function createVictoryModal(onRestart: () => void): VictoryModal {
  const overlay = document.createElement('div');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'victory-title');
  overlay.dataset.testid = 'victory-modal';
  overlay.style.position = 'fixed';
  overlay.style.inset = '0';
  overlay.style.display = 'none';
  overlay.style.alignItems = 'center';
  overlay.style.justifyContent = 'center';
  overlay.style.backgroundColor = 'rgba(12, 13, 17, 0.72)';
  overlay.style.pointerEvents = 'auto';
  overlay.style.zIndex = '1000';
  overlay.style.fontFamily = "'Inter', system-ui, -apple-system, sans-serif";

  const card = document.createElement('div');
  card.style.boxSizing = 'border-box';
  card.style.width = 'min(804px, calc(100vw - 32px), calc((100vh - 48px) * 804 / 566))';
  card.style.backgroundColor = '#1B1C21';
  card.style.border = '2px solid #FFD37F';
  card.style.boxShadow = '0 22px 56px rgba(0, 0, 0, 0.78)';
  card.style.color = '#F4F4F6';
  card.style.display = 'flex';
  card.style.flexDirection = 'column';
  card.style.overflow = 'hidden';

  const header = document.createElement('div');
  header.style.display = 'flex';
  header.style.flexDirection = 'column';
  header.style.alignItems = 'center';
  header.style.justifyContent = 'center';
  header.style.textAlign = 'center';
  header.style.padding = 'clamp(28px, 5.2vh, 58px) 24px clamp(24px, 4vh, 46px)';
  header.style.borderBottom = '1px solid #3C404D';
  header.style.gap = 'clamp(10px, 1.4vh, 16px)';
  header.innerHTML = `
    <div style="width:clamp(54px,6.4vh,74px);height:clamp(54px,6.4vh,74px);background:#262932;border:2px solid #6EE06E;display:flex;align-items:center;justify-content:center;">
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#6EE06E" stroke-width="2.8" aria-hidden="true">
        <path d="M5 12.5 L10 17.5 L19 7.5" stroke-linecap="square" stroke-linejoin="miter" />
      </svg>
    </div>
    <h1 id="victory-title" style="margin:0;font-size:clamp(32px,4.4vh,50px);font-weight:700;line-height:1.15;letter-spacing:0.02em;color:#6EE06E;text-wrap:balance;">CHIẾN THẮNG</h1>
    <p style="margin:0;font-size:clamp(14px,1.7vh,18px);color:#C3C8D2;">Đã bảo vệ nhà chính đủ ${Math.floor(
      MATCH_DURATION_SECONDS / 60,
    )} phút</p>
  `;

  const statsGrid = document.createElement('div');
  statsGrid.style.width = '100%';
  statsGrid.style.display = 'grid';
  statsGrid.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
  statsGrid.style.backgroundColor = '#22252E';

  const makeStatTile = (label: string, withRightBorder: boolean) => {
    const box = document.createElement('div');
    box.style.padding = 'clamp(18px, 3vh, 36px) 12px';
    box.style.textAlign = 'center';
    box.style.display = 'flex';
    box.style.flexDirection = 'column';
    box.style.alignItems = 'center';
    box.style.justifyContent = 'center';
    box.style.gap = '6px';
    if (withRightBorder) {
      box.style.borderRight = '1px solid #3C404D';
    }

    const labelEl = document.createElement('div');
    labelEl.style.fontSize = 'clamp(11px, 1.2vh, 13px)';
    labelEl.style.fontWeight = '700';
    labelEl.style.letterSpacing = '0.04em';
    labelEl.style.color = '#9AA2AD';
    labelEl.textContent = label;

    const valueEl = document.createElement('div');
    valueEl.style.fontSize = 'clamp(26px, 3.4vh, 38px)';
    valueEl.style.fontWeight = '700';
    valueEl.style.lineHeight = '1.15';
    valueEl.style.fontVariantNumeric = 'tabular-nums';
    valueEl.style.color = '#FFD37F';
    valueEl.textContent = '0';

    box.append(labelEl, valueEl);
    return { box, valueEl };
  };

  const waveStat = makeStatTile('WAVE', true);
  const resourceStat = makeStatTile('TÀI NGUYÊN', true);
  const killsStat = makeStatTile('ĐỊCH ĐÃ HẠ', true);
  const durationStat = makeStatTile('THỜI GIAN', false);
  statsGrid.append(waveStat.box, resourceStat.box, killsStat.box, durationStat.box);

  const saveStatus = document.createElement('p');
  saveStatus.setAttribute('role', 'status');
  saveStatus.style.minHeight = '1.5em';
  saveStatus.style.margin = '14px 18px';
  saveStatus.style.textAlign = 'center';
  saveStatus.style.color = '#9AA2AD';

  const exitButton = document.createElement('button');
  exitButton.type = 'button';
  exitButton.dataset.start = 'true';
  exitButton.textContent = 'VỀ SẢNH';
  exitButton.style.width = '100%';
  exitButton.style.height = 'clamp(52px, 6.7vh, 77px)';
  exitButton.style.padding = '0 24px';
  exitButton.style.fontFamily = "'Inter', system-ui, -apple-system, sans-serif";
  exitButton.style.fontSize = 'clamp(16px, 2vh, 22px)';
  exitButton.style.fontWeight = '700';
  exitButton.style.letterSpacing = '0.03em';
  exitButton.style.whiteSpace = 'nowrap';
  exitButton.style.color = '#181A20';
  exitButton.style.backgroundColor = '#FFD37F';
  exitButton.style.border = 'none';
  exitButton.style.borderTop = '2px solid #FFE7B3';
  exitButton.style.cursor = 'pointer';
  exitButton.style.transition = 'background-color 150ms ease';

  exitButton.addEventListener('mouseenter', () => {
    exitButton.style.backgroundColor = '#FFE2A4';
  });
  exitButton.addEventListener('mouseleave', () => {
    exitButton.style.backgroundColor = '#FFD37F';
  });
  exitButton.addEventListener('focus', () => {
    exitButton.style.outline = '2px solid #FFFFFF';
    exitButton.style.outlineOffset = '-4px';
  });
  exitButton.addEventListener('blur', () => {
    exitButton.style.outline = 'none';
  });

  const triggerExit = () => {
    exitButton.blur();
    onRestart();
  };

  exitButton.addEventListener('click', triggerExit);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (overlay.style.display === 'none') {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      triggerExit();
    }
  };
  window.addEventListener('keydown', handleKeyDown);

  card.append(header, statsGrid, saveStatus, exitButton);
  overlay.appendChild(card);

  return {
    element: overlay,
    show(stats: VictoryStats) {
      waveStat.valueEl.textContent = `${Math.round(stats.waveReached)}/${Math.round(stats.totalWaves)}`;
      resourceStat.valueEl.textContent = `${Math.round(stats.totalResources)}`;
      killsStat.valueEl.textContent = `${Math.round(stats.enemiesDefeated)}`;
      durationStat.valueEl.textContent = `${Math.floor(stats.durationSeconds / 60)}:${String(
        Math.floor(stats.durationSeconds % 60),
      ).padStart(2, '0')}`;
      overlay.style.display = 'flex';
    },
    setSaveStatus(message: string) {
      saveStatus.textContent = message;
    },
    hide() {
      overlay.style.display = 'none';
    },
    isVisible() {
      return overlay.style.display !== 'none';
    },
    destroy() {
      window.removeEventListener('keydown', handleKeyDown);
      overlay.remove();
    },
  };
}
