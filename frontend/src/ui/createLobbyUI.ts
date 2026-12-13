import { login, logout, register, restoreSession, type Account } from '../api/auth';
import { getMaps, type MapSummary } from '../api/maps';
import { getLeaderboard, type LeaderboardEntry } from '../api/matches';
import { createSettingsModal } from '../hud/createSettingsModal';
import type { Wave } from '../spawn/types';
import type { EnvironmentMap } from '../types';
import { createMapDetails } from './createMapDetails';

export type LobbyUI = {
  element: HTMLElement;
  showStart: () => void;
  showLobby: () => void;
  hide: () => void;
  setReady: (ready: boolean) => void;
  /** Nạp mini map, tài nguyên và kẻ thù của map đã tải để hiện ở "Tạo trận". */
  setMapDetails: (map: EnvironmentMap, waves: Wave[]) => void;
};

/** Tên hiển thị và lưu cho người chơi chưa đăng nhập. */
const GUEST_NAME = 'noname';

type LobbyView = 'leaderboard' | 'create' | 'account';

/**
 * Tạo màn hình bắt đầu và lobby: bảng điểm, tạo trận (chọn map/chế độ) và tài khoản.
 * @param onStart Được gọi với tên người chơi và tên map khi bắt đầu trận.
 * @returns Các thao tác hiển thị màn hình lobby.
 */
export function createLobbyUI(onStart: (playerName: string, mapName: string) => void): LobbyUI {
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

  const enterButton = document.createElement('button');
  enterButton.className = 'button button-primary';
  enterButton.type = 'button';
  enterButton.textContent = 'VÀO GAME';

  const settingsButton = document.createElement('button');
  settingsButton.className = 'button button-secondary';
  settingsButton.type = 'button';
  settingsButton.textContent = 'CÀI ĐẶT';
  // Cùng hộp thoại cài đặt với trong trận; ở menu thì "THOÁT" chỉ đóng hộp thoại.
  const settingsModal = createSettingsModal(
    () => settingsModal.hide(),
    () => settingsModal.hide(),
  );

  const startHero = document.createElement('div');
  startHero.className = 'start-hero';
  const heroCaption = document.createElement('p');
  heroCaption.textContent = 'XÂY DỰNG • KHAI THÁC • PHÒNG THỦ';
  startHero.append(startTitle, heroCaption);
  startControls.append(enterButton, settingsButton);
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
  const createButton = document.createElement('button');
  createButton.className = 'button button-nav';
  createButton.type = 'button';
  createButton.textContent = 'TẠO TRẬN';
  const accountButton = document.createElement('button');
  accountButton.className = 'button button-nav button-account';
  accountButton.type = 'button';
  accountButton.textContent = 'ĐĂNG NHẬP';
  sidebar.append(backButton, scoreButton, createButton, accountButton);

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

  // Bảng "tạo trận": chọn map có trên backend và chế độ chơi.
  const createView = document.createElement('div');
  createView.className = 'lobby-view create-view';
  const mapHeading = document.createElement('h3');
  mapHeading.textContent = 'CHỌN MAP';
  const mapList = document.createElement('div');
  mapList.className = 'choice-list';
  const modeHeading = document.createElement('h3');
  modeHeading.textContent = 'CHẾ ĐỘ';
  const modeList = document.createElement('div');
  modeList.className = 'choice-list';
  const endlessButton = document.createElement('button');
  endlessButton.className = 'button button-choice';
  endlessButton.type = 'button';
  endlessButton.setAttribute('aria-pressed', 'true');
  endlessButton.textContent = 'ENDLESS — wave lặp lại đến khi thua';
  modeList.append(endlessButton);
  const playButton = document.createElement('button');
  playButton.className = 'button button-primary';
  playButton.type = 'button';
  const createChoices = document.createElement('div');
  createChoices.className = 'create-column';
  createChoices.append(mapHeading, mapList, modeHeading, modeList, playButton);
  const mapDetails = document.createElement('div');
  mapDetails.className = 'create-column map-details';
  createView.append(createChoices, mapDetails);

  // Bảng tài khoản: đăng nhập / đăng ký, hoặc đăng xuất khi đã đăng nhập.
  const accountView = document.createElement('div');
  accountView.className = 'lobby-view';
  const accountForm = document.createElement('form');
  accountForm.className = 'name-form account-form';
  const createField = (id: string, labelText: string, type: string, autocomplete: string, maxLength: number) => {
    const label = document.createElement('label');
    label.htmlFor = id;
    label.textContent = labelText;
    const input = document.createElement('input');
    input.id = id;
    input.type = type;
    input.setAttribute('autocomplete', autocomplete);
    input.maxLength = maxLength;
    input.required = true;
    accountForm.append(label, input);
    return input;
  };
  const accountNameInput = createField('account-name', 'TÊN TÀI KHOẢN', 'text', 'username', 24);
  const passwordInput = createField('account-password', 'MẬT KHẨU (ÍT NHẤT 6 KÝ TỰ)', 'password', 'current-password', 72);
    const loginButton = document.createElement('button');
  loginButton.className = 'button button-primary';
  loginButton.type = 'submit';
  loginButton.textContent = 'ĐĂNG NHẬP';
  const registerButton = document.createElement('button');
  registerButton.className = 'button button-secondary';
  registerButton.type = 'submit';
  registerButton.value = 'register';
  registerButton.textContent = 'ĐĂNG KÝ';
  accountForm.append(loginButton, registerButton);
  const logoutButton = document.createElement('button');
  logoutButton.className = 'button button-secondary';
  logoutButton.type = 'button';
  logoutButton.textContent = 'ĐĂNG XUẤT';
  accountView.append(accountForm, logoutButton);

  informationPanel.append(leaderboardTitle, currentPlayer, lobbyStatus, tableWrapper, createView, accountView);
  lobbyScreen.append(sidebar, informationPanel);
  element.append(startScreen, lobbyScreen, settingsModal.element);

  let gameReady = false;
  let currentName = GUEST_NAME;
  let account: Account | null = null;
  let view: LobbyView = 'leaderboard';
  let maps: MapSummary[] = [];
  let selectedMapId = '';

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
      addCell(row, `WAVE ${entry.waveReached}`, 'leaderboard-score');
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
      if (view === 'leaderboard') {
        renderLeaderboard(entries);
      }
    } catch (error) {
      if (view === 'leaderboard') {
        lobbyStatus.textContent =
          error instanceof Error ? `Không thể tải bảng điểm: ${error.message}` : 'Không thể tải bảng điểm.';
      }
    }
  }

  function updatePlayButton(): void {
    const ready = gameReady && selectedMapId !== '';
    playButton.disabled = !ready;
    playButton.textContent = gameReady ? 'VÀO TRẬN' : 'ĐANG TẢI...';
  }

  function renderMaps(): void {
    mapList.replaceChildren(
      ...maps.map((map) => {
        const button = document.createElement('button');
        button.className = 'button button-choice';
        button.type = 'button';
        button.setAttribute('aria-pressed', String(map.id === selectedMapId));
        button.textContent = `${map.name} — ${map.width}×${map.height}, ${map.waves} wave`;
        button.addEventListener('click', () => {
          selectedMapId = map.id;
          renderMaps();
        });
        return button;
      }),
    );
    updatePlayButton();
  }

  async function refreshMaps(): Promise<void> {
    lobbyStatus.textContent = 'Đang tải danh sách map...';
    try {
      maps = await getMaps();
      if (!maps.some((map) => map.id === selectedMapId)) {
        selectedMapId = maps[0]?.id ?? '';
      }
      renderMaps();
      if (view === 'create') {
        lobbyStatus.textContent = maps.length === 0 ? 'Chưa có map nào' : '';
      }
    } catch (error) {
      if (view === 'create') {
        lobbyStatus.textContent =
          error instanceof Error ? `Không thể tải map: ${error.message}` : 'Không thể tải map.';
      }
    }
  }

  function renderAccount(): void {
    currentName = account ? account.name : GUEST_NAME;
    accountButton.textContent = account ? account.name : 'ĐĂNG NHẬP';
    accountForm.hidden = account !== null;
    logoutButton.hidden = account === null;
    currentPlayer.textContent = `NGƯỜI CHƠI: ${currentName}`;
  }

  function showView(next: LobbyView): void {
    view = next;
    const titles: Record<LobbyView, string> = {
      leaderboard: 'BẢNG ĐIỂM CAO NHẤT',
      create: 'TẠO TRẬN',
      account: account ? 'TÀI KHOẢN' : 'ĐĂNG NHẬP / ĐĂNG KÝ',
    };
    leaderboardTitle.textContent = titles[next];
    tableWrapper.hidden = next !== 'leaderboard';
    createView.hidden = next !== 'create';
    accountView.hidden = next !== 'account';
    lobbyStatus.textContent = '';
    if (next === 'leaderboard') {
      void refreshLeaderboard();
    } else if (next === 'create') {
      void refreshMaps();
    }
  }

  function showStart(): void {
    startScreen.hidden = false;
    lobbyScreen.hidden = true;
    settingsModal.hide();
    element.classList.add('is-visible');
    enterButton.focus();
  }

  function showLobby(): void {
    startScreen.hidden = true;
    lobbyScreen.hidden = false;
    settingsModal.hide();
    renderAccount();
    element.classList.add('is-visible');
    showView('leaderboard');
  }

  enterButton.addEventListener('click', showLobby);
  backButton.addEventListener('click', showStart);
  scoreButton.addEventListener('click', () => showView('leaderboard'));
  createButton.addEventListener('click', () => showView('create'));
  accountButton.addEventListener('click', () => showView('account'));
  playButton.addEventListener('click', () => {
    const map = maps.find((item) => item.id === selectedMapId);
    if (gameReady && map) {
      element.classList.remove('is-visible');
      onStart(currentName, map.name);
    }
  });
  accountForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const isRegister = event.submitter === registerButton;
    loginButton.disabled = true;
    registerButton.disabled = true;
    lobbyStatus.textContent = isRegister ? 'Đang đăng ký...' : 'Đang đăng nhập...';
    try {
      const submit = isRegister ? register : login;
      account = await submit(accountNameInput.value.trim(), passwordInput.value);
      accountForm.reset();
      renderAccount();
      showView('account');
      lobbyStatus.textContent = isRegister ? 'Đăng ký thành công.' : 'Đăng nhập thành công.';
    } catch (error) {
      lobbyStatus.textContent = error instanceof Error ? error.message : 'Không thể đăng nhập.';
    } finally {
      loginButton.disabled = false;
      registerButton.disabled = false;
    }
  });
  logoutButton.addEventListener('click', async () => {
    await logout();
    account = null;
    showStart();
    renderAccount();
  });
  settingsButton.addEventListener('click', () => settingsModal.show());

  updatePlayButton();
  void restoreSession()
    .then((restored) => {
      if (restored) {
        account = restored;
        renderAccount();
      }
    })
    .catch(() => undefined);

  return {
    element,
    showStart,
    showLobby,
    hide() {
      element.classList.remove('is-visible');
    },
    setMapDetails(map, waves) {
      mapDetails.replaceChildren(...createMapDetails(map, waves));
    },
    setReady(ready) {
      gameReady = ready;
      updatePlayButton();
    },
  };
}
