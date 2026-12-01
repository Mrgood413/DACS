import { getLeaderboard, type LeaderboardEntry } from '../api/matches';

export type LobbyUI = {
  element: HTMLElement;
  showStart: () => void;
  showLobby: () => void;
  hide: () => void;
  setReady: (ready: boolean) => void;
};

/**
 * Tạo màn hình nhập tên và lobby có bảng điểm cao nhất.
 * @param onStart Được gọi với tên người chơi khi bắt đầu trận.
 * @returns Các thao tác hiển thị màn hình lobby.
 */
export function createLobbyUI(onStart: (playerName: string) => void): LobbyUI {
  const element = document.createElement('main');
  element.className = 'lobby-shell';
  element.setAttribute('aria-label', 'DACS game lobby');

  const startScreen = document.createElement('section');
  startScreen.className = 'lobby-screen start-screen';
  startScreen.setAttribute('aria-labelledby', 'game-title');

  const startControls = document.createElement('div');
  startControls.className = 'start-controls';

  const startTitle = document.createElement('h1');
  startTitle.id = 'game-title';
  startTitle.className = 'start-title';
  startTitle.textContent = 'EXTRACTOR.IO';

  const nameForm = document.createElement('form');
  nameForm.className = 'name-form';
  const nameLabel = document.createElement('label');
  nameLabel.htmlFor = 'player-name';
  nameLabel.textContent = 'TÊN NGƯỜI CHƠI';
  const nameInput = document.createElement('input');
  nameInput.id = 'player-name';
  nameInput.name = 'playerName';
  nameInput.type = 'text';
  nameInput.setAttribute('autocomplete', 'nickname');
  nameInput.maxLength = 24;
  nameInput.required = true;
  nameInput.placeholder = 'Nhập tên của bạn';
  nameInput.setAttribute('aria-describedby', 'name-error');
  const nameError = document.createElement('span');
  nameError.id = 'name-error';
  nameError.className = 'visually-hidden';
  nameError.textContent = 'Bạn cần nhập tên người chơi để tiếp tục.';
  const enterButton = document.createElement('button');
  enterButton.className = 'button button-primary';
  enterButton.type = 'submit';
  enterButton.textContent = 'VÀO GAME';
  nameForm.append(nameLabel, nameInput, nameError, enterButton);

  const settingsButton = document.createElement('button');
  settingsButton.className = 'button button-secondary';
  settingsButton.type = 'button';
  settingsButton.textContent = 'CÀI ĐẶT';
  const settingsDialog = document.createElement('dialog');
  settingsDialog.className = 'settings-dialog';
  const settingsTitle = document.createElement('h2');
  settingsTitle.textContent = 'CÀI ĐẶT';
  const fullscreenButton = document.createElement('button');
  fullscreenButton.className = 'button button-secondary';
  fullscreenButton.type = 'button';
  fullscreenButton.textContent = 'BẬT / TẮT TOÀN MÀN HÌNH';
  const settingsMessage = document.createElement('p');
  settingsMessage.className = 'lobby-status';
  const closeSettingsButton = document.createElement('button');
  closeSettingsButton.className = 'button button-primary';
  closeSettingsButton.type = 'button';
  closeSettingsButton.textContent = 'ĐÓNG';
  settingsDialog.append(settingsTitle, fullscreenButton, settingsMessage, closeSettingsButton);

  const startHero = document.createElement('div');
  startHero.className = 'start-hero';
  const heroCaption = document.createElement('p');
  heroCaption.textContent = 'XÂY DỰNG • KHAI THÁC • PHÒNG THỦ';
  startHero.append(startTitle, heroCaption);
  startControls.append(nameForm, settingsButton);
  startScreen.append(startControls, startHero);

  const lobbyScreen = document.createElement('section');
  lobbyScreen.className = 'lobby-screen game-lobby';
  lobbyScreen.setAttribute('aria-labelledby', 'leaderboard-title');

  const sidebar = document.createElement('nav');
  sidebar.className = 'lobby-sidebar';
  sidebar.setAttribute('aria-label', 'Lobby navigation');
  const backButton = document.createElement('button');
  backButton.className = 'button button-nav';
  backButton.type = 'button';
  backButton.textContent = 'QUAY LẠI';
  const scoreButton = document.createElement('button');
  scoreButton.className = 'button button-nav';
  scoreButton.type = 'button';
  scoreButton.textContent = 'BẢNG ĐIỂM';
  const playButton = document.createElement('button');
  playButton.className = 'button button-nav';
  playButton.type = 'button';
  playButton.textContent = 'VÀO TRẬN';
  sidebar.append(backButton, scoreButton, playButton);

  const informationPanel = document.createElement('div');
  informationPanel.className = 'lobby-information';
  const leaderboardTitle = document.createElement('h2');
  leaderboardTitle.id = 'leaderboard-title';
  leaderboardTitle.textContent = 'BẢNG ĐIỂM CAO NHẤT';
  const currentPlayer = document.createElement('p');
  currentPlayer.className = 'current-player';
  const lobbyStatus = document.createElement('p');
  lobbyStatus.className = 'lobby-status';
  lobbyStatus.setAttribute('role', 'status');
  const tableWrapper = document.createElement('div');
  tableWrapper.className = 'leaderboard-scroll';
  const table = document.createElement('table');
  table.className = 'leaderboard-table';
  table.innerHTML = `
    <thead>
      <tr>
        <th scope="col">#</th>
        <th scope="col">NGƯỜI CHƠI</th>
        <th scope="col">TÀI NGUYÊN</th>
        <th scope="col">KẾT QUẢ</th>
        <th scope="col">THỜI GIAN</th>
        <th scope="col">HOÀN THÀNH</th>
      </tr>
    </thead>
  `;
  const tableBody = document.createElement('tbody');
  table.append(tableBody);
  tableWrapper.append(table);
  informationPanel.append(leaderboardTitle, currentPlayer, lobbyStatus, tableWrapper);
  lobbyScreen.append(sidebar, informationPanel);
  element.append(startScreen, lobbyScreen, settingsDialog);

  let gameReady = false;
  let currentName = '';

  function formatDuration(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60);
    return `${minutes}:${String(remainder).padStart(2, '0')}`;
  }

  function addCell(row: HTMLTableRowElement, text: string, className = ''): void {
    const cell = document.createElement('td');
    cell.textContent = text;
    if (className) {
      cell.className = className;
    }
    row.append(cell);
  }

  function renderLeaderboard(entries: LeaderboardEntry[]): void {
    tableBody.replaceChildren();
    for (const [index, entry] of entries.entries()) {
      const row = document.createElement('tr');
      addCell(row, String(index + 1), 'leaderboard-rank');
      addCell(row, entry.playerName);
      addCell(row, entry.score.toLocaleString(), 'leaderboard-score');
      addCell(row, entry.outcome === 'victory' ? 'THẮNG' : 'THUA');
      addCell(row, formatDuration(entry.durationSeconds));
      addCell(row, new Date(entry.finishedAt).toLocaleString());
      tableBody.append(row);
    }
    lobbyStatus.textContent = entries.length === 0 ? 'Chưa có dữ liệu' : '';
  }

  async function refreshLeaderboard(): Promise<void> {
    lobbyStatus.textContent = 'Đang tải bảng điểm...';
    try {
      const entries = await getLeaderboard();
      renderLeaderboard(entries);
    } catch (error) {
      lobbyStatus.textContent =
        error instanceof Error ? `Không thể tải bảng điểm: ${error.message}` : 'Không thể tải bảng điểm.';
    }
  }

  function showStart(): void {
    startScreen.hidden = false;
    lobbyScreen.hidden = true;
    settingsDialog.close();
    element.classList.add('is-visible');
    nameInput.focus();
  }

  function showLobby(): void {
    startScreen.hidden = true;
    lobbyScreen.hidden = false;
    settingsDialog.close();
    currentPlayer.textContent = `NGƯỜI CHƠI: ${currentName}`;
    element.classList.add('is-visible');
    void refreshLeaderboard();
  }

  nameForm.addEventListener('submit', (event) => {
    event.preventDefault();
    currentName = nameInput.value.trim();
    if (!currentName) {
      nameInput.setCustomValidity('Vui lòng nhập tên người chơi.');
      nameInput.reportValidity();
      return;
    }
    nameInput.setCustomValidity('');
    showLobby();
  });
  nameInput.addEventListener('input', () => nameInput.setCustomValidity(''));
  backButton.addEventListener('click', showStart);
  scoreButton.addEventListener('click', () => {
    void refreshLeaderboard();
    tableWrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  playButton.addEventListener('click', () => {
    if (gameReady && currentName) {
      element.classList.remove('is-visible');
      onStart(currentName);
    }
  });
  settingsButton.addEventListener('click', () => settingsDialog.showModal());
  closeSettingsButton.addEventListener('click', () => settingsDialog.close());
  fullscreenButton.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
      settingsMessage.textContent = '';
    } catch (error) {
      settingsMessage.textContent =
        error instanceof Error ? `Không thể đổi chế độ toàn màn hình: ${error.message}` : 'Không thể đổi chế độ toàn màn hình.';
    }
  });

  return {
    element,
    showStart,
    showLobby,
    hide() {
      element.classList.remove('is-visible');
    },
    setReady(ready) {
      gameReady = ready;
      playButton.disabled = !ready;
      playButton.textContent = ready ? 'VÀO TRẬN' : 'ĐANG TẢI...';
    },
  };
}
