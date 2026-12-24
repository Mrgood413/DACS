import { formatAmount } from './formatAmount';
import type { MapScore } from '../match/matchProgress';

export type ResultKind = 'defeat' | 'disconnected' | 'victory' | 'map';

export type ResultStats = {
  waveReached: number;
  score: number | null;
  enemiesDefeated: number;
  durationSeconds: number;
  mapScores: MapScore[];
};

export type ResultModal = {
  element: HTMLElement;
  show: (kind: ResultKind, stats: ResultStats, status: string, nextMap?: string) => void;
  hide: () => void;
};

const ICONS: Record<ResultKind, string> = {
  defeat: '<path d="M6 6 L18 18 M18 6 L6 18" stroke-linecap="square" />',
  disconnected: '<path d="M6 6 L18 18 M18 6 L6 18" stroke-linecap="square" />',
  victory: '<path d="M5 12.5 L10 17.5 L19 7.5" stroke-linecap="square" stroke-linejoin="miter" />',
  map: '<path d="M5 12.5 L10 17.5 L19 7.5" stroke-linecap="square" stroke-linejoin="miter" />',
};

export function formatDuration(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export function getMapScoreCells(map: MapScore): string[] {
  return [
    map.mapName,
    `Tài nguyên ${formatAmount(map.resourceScore)}`,
    `Thời gian ${formatDuration(map.durationSeconds)} (×${map.timeFactor.toFixed(2)})`,
    `${formatAmount(map.score)} điểm`,
  ];
}

export function createResultModal(onExit: () => void): ResultModal {
  const overlay = document.createElement('div');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'result-title');
  overlay.dataset.testid = 'result-modal';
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
  const renderHeader = (kind: ResultKind, nextMap: string) => {
    const color = kind === 'defeat' || kind === 'disconnected' ? '#FF5B5B' : '#6EE06E';
    const subtitles: Record<ResultKind, string> = {
      defeat: 'Nhà chính đã bị phá hủy',
      disconnected: 'Mất kết nối tới máy chủ',
      victory: 'Đã hoàn thành tất cả map',
      map: `Map tiếp theo: ${nextMap}`,
    };
    header.innerHTML = `
    <div style="width:clamp(54px,6.4vh,74px);height:clamp(54px,6.4vh,74px);background:#262932;border:2px solid ${color};display:flex;align-items:center;justify-content:center;">
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.8" aria-hidden="true">
        ${ICONS[kind]}
      </svg>
    </div>
    <h1 id="result-title" style="margin:0;font-size:clamp(32px,4.4vh,50px);font-weight:700;line-height:1.15;letter-spacing:0.02em;color:#FFD37F;text-wrap:balance;">${
      kind === 'map' ? 'HOÀN THÀNH MAP' : 'KẾT QUẢ'
    }</h1>
    <p style="margin:0;font-size:clamp(14px,1.7vh,18px);color:#C3C8D2;"></p>
  `;
    header.lastElementChild!.textContent = subtitles[kind];
  };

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
  const scoreStat = makeStatTile('ĐIỂM', true);
  const killsStat = makeStatTile('ĐỊCH ĐÃ HẠ', true);
  const durationStat = makeStatTile('THỜI GIAN', false);
  statsGrid.append(waveStat.box, scoreStat.box, killsStat.box, durationStat.box);

  const mapRows = document.createElement('div');
  mapRows.style.backgroundColor = '#22252E';
  mapRows.style.fontSize = 'clamp(12px, 1.5vh, 15px)';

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
    onExit();
  };

  exitButton.addEventListener('click', triggerExit);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (overlay.style.display === 'none' || exitButton.style.display === 'none') {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      triggerExit();
    }
  };
  window.addEventListener('keydown', handleKeyDown);

  card.append(header, statsGrid, mapRows, saveStatus, exitButton);
  overlay.appendChild(card);

  return {
    element: overlay,
    show(kind, stats, status, nextMap = '') {
      renderHeader(kind, nextMap);
      waveStat.valueEl.textContent = `${stats.waveReached}`;
      scoreStat.valueEl.textContent = stats.score === null ? '--' : formatAmount(stats.score);
      killsStat.valueEl.textContent = `${stats.enemiesDefeated}`;
      durationStat.valueEl.textContent = formatDuration(stats.durationSeconds);
      mapRows.replaceChildren(
        ...stats.mapScores.map((map) => {
          const row = document.createElement('div');
          row.style.display = 'grid';
          row.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
          row.style.padding = '10px 12px';
          row.style.borderTop = '1px solid #3C404D';
          row.style.textAlign = 'center';
          for (const text of getMapScoreCells(map)) {
            const cell = document.createElement('span');
            cell.textContent = text;
            row.append(cell);
          }
          return row;
        }),
      );
      saveStatus.textContent = status;
      exitButton.style.display = kind === 'map' ? 'none' : 'block';
      overlay.style.display = 'flex';
    },
    hide() {
      overlay.style.display = 'none';
    },
  };
}
