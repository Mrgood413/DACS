import { formatAmount } from '../hud/formatAmount';
import { login, logout, register, restoreSession, type Account } from '../api/auth';
import { loadMap } from '../api/gameMap';
import { getMaps, type MapSummary } from '../api/maps';
import { getLeaderboard, type LeaderboardEntry } from '../api/matches';
import { createSettingsModal } from '../hud/createSettingsModal';
import type { Modes } from '../match/matchRules';
import { formatDuration } from '../hud/createResultModal';
import type { GameMode } from '../sim/gameState';
import { createMapDetails } from './createMapDetails';

export type LobbyUI = {
  element: HTMLElement;
  showStart: () => void;
  showLobby: () => void;
  hide: () => void;
};

export type MatchStart = { mode: GameMode; mapId: string };

const GUEST_NAME = 'noname';
const MODES: GameMode[] = ['survival', 'endless'];
const MODE_NAMES: Record<GameMode, string> = { survival: 'SINH TỒN', endless: 'VÔ TẬN' };

type LobbyView = 'leaderboard' | 'create' | 'account';

export function createLobbyUI(onStart: (start: MatchStart) => void): LobbyUI {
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
  startTitle.textContent = 'EXTRACTOR';

  const enterButton = document.createElement('button');
  enterButton.className = 'button button-primary';
  enterButton.type = 'button';
  enterButton.textContent = 'VÀO GAME';

  const settingsButton = document.createElement('button');
  settingsButton.className = 'button button-secondary';
  settingsButton.type = 'button';
  settingsButton.textContent = 'CÀI ĐẶT';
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
  const playerBest = document.createElement('div');
  playerBest.className = 'player-best';
  const lobbyStatus = document.createElement('p');
  lobbyStatus.className = 'lobby-status';
  lobbyStatus.setAttribute('role', 'status');
  const leaderboardTabs = document.createElement('div');
  leaderboardTabs.className = 'mode-tabs';
  const tableWrapper = document.createElement('div');
  tableWrapper.className = 'leaderboard-scroll';
  const table = document.createElement('table');
  table.className = 'leaderboard-table';
  table.innerHTML = `
    <thead>
      <tr>
        <th scope="col">#</th>
        <th scope="col">NGƯỜI CHƠI</th>
        <th scope="col">ĐIỂM</th>
        <th scope="col">KẾT QUẢ</th>
        <th scope="col">THỜI GIAN</th>
        <th scope="col">HOÀN THÀNH</th>
      </tr>
    </thead>
  `;
  const tableBody = document.createElement('tbody');
  table.append(tableBody);
  tableWrapper.append(table);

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
  const playButton = document.createElement('button');
  playButton.className = 'button button-primary';
  playButton.type = 'button';
  const createChoices = document.createElement('div');
  createChoices.className = 'create-column';
  createChoices.append(modeHeading, modeList, mapHeading, mapList, playButton);
  const mapDetails = document.createElement('div');
  mapDetails.className = 'create-column map-details';
  createView.append(createChoices, mapDetails);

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

  informationPanel.append(leaderboardTitle, currentPlayer, playerBest, lobbyStatus, leaderboardTabs, tableWrapper, createView, accountView);
  lobbyScreen.append(sidebar, informationPanel);
  element.append(startScreen, lobbyScreen, settingsModal.element);

  let account: Account | null = null;
  /** Tăng mỗi khi tài khoản đổi, để bỏ kết quả của yêu cầu cũ về muộn. */
  let accountVersion = 0;
  let view: LobbyView = 'leaderboard';
  let maps: MapSummary[] = [];
  let modes: Modes = { survival: [], endless: [] };
  let selectedMapId = '';
  let selectedMode: GameMode = 'survival';
  let leaderboardMode: GameMode = 'survival';

  function addCell(row: HTMLTableRowElement, text: string, className = ''): void {
    const cell = document.createElement('td');
    cell.textContent = text;
    if (className) {
      cell.className = className;
    }
    row.append(cell);
  }

  function getResultText(entry: LeaderboardEntry): string {
    return entry.outcome === 'victory' ? 'HOÀN THÀNH' : `${entry.mapReached} · WAVE ${entry.waveReached}`;
  }

  function createChoice(text: string, selected: boolean, onSelect: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.className = 'button button-choice';
    button.type = 'button';
    button.setAttribute('aria-pressed', String(selected));
    button.textContent = text;
    button.addEventListener('click', onSelect);
    return button;
  }

  function renderLeaderboardTabs(): void {
    leaderboardTabs.replaceChildren(
      ...MODES.map((mode) =>
        createChoice(MODE_NAMES[mode], mode === leaderboardMode, () => {
          leaderboardMode = mode;
          renderLeaderboardTabs();
          void refreshLeaderboard();
        }),
      ),
    );
  }

  function renderLeaderboard(entries: LeaderboardEntry[]): void {
    tableBody.replaceChildren();
    for (const [index, entry] of entries.entries()) {
      const row = document.createElement('tr');
      row.classList.toggle('is-current-player', entry.playerName === account?.name);
      addCell(row, String(index + 1), 'leaderboard-rank');
      addCell(row, entry.playerName);
      addCell(row, formatAmount(entry.score), 'leaderboard-score');
      (row.lastElementChild as HTMLElement).title = entry.score.toLocaleString();
      addCell(row, getResultText(entry), 'leaderboard-score');
      addCell(row, formatDuration(entry.durationSeconds));
      addCell(row, new Date(entry.finishedAt).toLocaleString());
      tableBody.append(row);
    }
    lobbyStatus.textContent = entries.length === 0 ? 'Chưa có dữ liệu' : '';
  }

  async function refreshLeaderboard(): Promise<void> {
    lobbyStatus.textContent = 'Đang tải bảng điểm...';
    const mode = leaderboardMode;
    try {
      const entries = await getLeaderboard(mode);
      if (view === 'leaderboard' && mode === leaderboardMode) {
        renderLeaderboard(entries);
      }
    } catch (error) {
      if (view === 'leaderboard') {
        lobbyStatus.textContent =
          error instanceof Error ? `Không thể tải bảng điểm: ${error.message}` : 'Không thể tải bảng điểm.';
      }
    }
  }

  function getStartMapId(): string {
    return selectedMode === 'survival' ? (modes.survival[0] ?? '') : selectedMapId;
  }

  function renderChoices(): void {
    const descriptions: Record<GameMode, string> = {
      survival: modes.survival.join(' → '),
      endless: 'wave tăng mãi đến khi thua',
    };
    modeList.replaceChildren(
      ...MODES.map((mode) =>
        createChoice(`${MODE_NAMES[mode]} — ${descriptions[mode]}`, mode === selectedMode, () => {
          selectedMode = mode;
          renderChoices();
        }),
      ),
    );
    mapHeading.hidden = selectedMode === 'survival';
    mapList.hidden = selectedMode === 'survival';
    mapList.replaceChildren(
      ...maps
        .filter((map) => modes.endless.includes(map.id))
        .map((map) =>
          createChoice(`${map.name} — ${map.width}×${map.height}`, map.id === selectedMapId, () => {
            selectedMapId = map.id;
            renderChoices();
          }),
        ),
    );
    void refreshMapDetails();
  }

  async function refreshMapDetails(): Promise<void> {
    const id = getStartMapId();
    playButton.disabled = true;
    playButton.textContent = 'ĐANG TẢI...';
    if (id === '') {
      return;
    }
    try {
      const { gameMap, script } = await loadMap(id);
      if (id === getStartMapId()) {
        mapDetails.replaceChildren(...createMapDetails(gameMap.environment, script));
        playButton.disabled = false;
        playButton.textContent = 'VÀO TRẬN';
      }
    } catch (error) {
      if (view === 'create') {
        lobbyStatus.textContent =
          error instanceof Error ? `Không thể tải map: ${error.message}` : 'Không thể tải map.';
      }
    }
  }

  async function refreshMaps(): Promise<void> {
    lobbyStatus.textContent = 'Đang tải danh sách map...';
    try {
      ({ maps, modes } = await getMaps());
      if (!modes.endless.includes(selectedMapId)) {
        selectedMapId = modes.endless[0] ?? '';
      }
      renderChoices();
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
    accountButton.textContent = account ? account.name : 'ĐĂNG NHẬP';
    accountForm.hidden = account !== null;
    logoutButton.hidden = account === null;
    currentPlayer.textContent = `NGƯỜI CHƠI: ${account?.name ?? GUEST_NAME}`;
    renderPlayerBest();
  }

  function renderPlayerBest(): void {
    playerBest.hidden = view === 'create';
    if (account === null) {
      playerBest.textContent = 'Đăng nhập để được tính điểm vào bảng xếp hạng.';
      return;
    }
    const { standings } = account;
    playerBest.replaceChildren(
      ...MODES.map((mode) => {
        const card = document.createElement('div');
        const heading = document.createElement('span');
        heading.textContent = `ĐIỂM CAO NHẤT · ${MODE_NAMES[mode]}`;
        const score = document.createElement('strong');
        const rank = document.createElement('span');
        const standing = standings?.[mode];
        score.textContent = standing ? standing.score.toLocaleString() : '—';
        rank.textContent = standing ? `HẠNG ${standing.rank}` : 'CHƯA CÓ ĐIỂM';
        card.append(heading, score, rank);
        return card;
      }),
    );
  }

  async function refreshAccount(): Promise<void> {
    const version = ++accountVersion;
    const restored = await restoreSession();
    if (version === accountVersion) {
      account = restored;
      renderAccount();
    }
  }

  function showView(next: LobbyView): void {
    view = next;
    const titles: Record<LobbyView, string> = {
      leaderboard: 'BẢNG ĐIỂM CAO NHẤT',
      create: 'TẠO TRẬN',
      account: account ? 'TÀI KHOẢN' : 'ĐĂNG NHẬP / ĐĂNG KÝ',
    };
    leaderboardTitle.textContent = titles[next];
    leaderboardTabs.hidden = next !== 'leaderboard';
    tableWrapper.hidden = next !== 'leaderboard';
    createView.hidden = next !== 'create';
    accountView.hidden = next !== 'account';
    renderPlayerBest();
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
    void refreshAccount().catch(() => undefined);
  }

  enterButton.addEventListener('click', showLobby);
  backButton.addEventListener('click', showStart);
  scoreButton.addEventListener('click', () => showView('leaderboard'));
  createButton.addEventListener('click', () => showView('create'));
  accountButton.addEventListener('click', () => showView('account'));
  playButton.addEventListener('click', () => {
    element.classList.remove('is-visible');
    onStart({ mode: selectedMode, mapId: getStartMapId() });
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
      void refreshAccount().catch(() => undefined);
      lobbyStatus.textContent = isRegister ? 'Đăng ký thành công.' : 'Đăng nhập thành công.';
    } catch (error) {
      lobbyStatus.textContent = error instanceof Error ? error.message : 'Không thể đăng nhập.';
    } finally {
      loginButton.disabled = false;
      registerButton.disabled = false;
    }
  });
  logoutButton.addEventListener('click', async () => {
    accountVersion += 1;
    await logout();
    account = null;
    showStart();
    renderAccount();
  });
  settingsButton.addEventListener('click', () => settingsModal.show());

  renderLeaderboardTabs();
  renderChoices();
  void refreshAccount().catch(() => undefined);

  return {
    element,
    showStart,
    showLobby,
    hide() {
      element.classList.remove('is-visible');
    },
  };
}
