import { WebSocketServer } from 'ws';
import { GUEST_NAME } from './accounts.js';
import { isGameMode } from './leaderboard.js';
import { registerTypeScriptResolver } from './registerTs.js';
import { validateMatch } from './validateMatch.js';

const STEP_SECONDS = 1 / 30;
const LOOP_INTERVAL_MS = 15;
const MAX_STEPS_PER_LOOP = 5;
const MAX_BUFFERED_BYTES = 512 * 1024;
const PING_INTERVAL_MS = 10_000;
const PONG_TIMEOUT_MS = 30_000;
const MAX_MESSAGE_BYTES = 16 * 1024;

function frontendModule(path) {
  return new URL(`../../frontend/src/${path}.ts`, import.meta.url).href;
}

export async function createGameServer({ server, matchStore, accounts, catalog, allowedOrigin }) {
  registerTypeScriptResolver();
  const [{ stepGame }, progress, commands, snapshot, cheat] = await Promise.all([
    import(frontendModule('sim/gameState')),
    import(frontendModule('match/matchProgress')),
    import(frontendModule('sim/commands')),
    import(frontendModule('sim/snapshot')),
    import(frontendModule('cheat/isCheatPlayer')),
  ]);

  const { bundles, modes, scoring } = catalog;
  const allowedOrigins = new Set(
    (allowedOrigin ?? 'http://localhost:3000,http://127.0.0.1:3000').split(',').map((value) => value.trim()),
  );
  const sessions = new Set();
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });

  function send(ws, message) {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  function createSession(ws, user, mode, mapIds) {
    const isCheat = cheat.isCheatPlayer(user.name);
    const match = progress.createMatch({ mode, mapIds, bundles, scoring, cheat: isCheat });
    const encoder = snapshot.createSnapshotEncoder();
    const session = {
      ws,
      user,
      match,
      encoder,
      isCheat,
      begun: false,
      changingMap: false,
      running: false,
      finished: false,
      view: null,
      pendingEvents: { muzzles: [], chains: [], hits: [], sunk: [] },
      lastLoop: 0,
      accumulator: 0,
      timer: null,
      lastPong: Date.now(),
    };
    return session;
  }

  function takeEvents(session) {
    const events = session.pendingEvents;
    session.pendingEvents = { muzzles: [], chains: [], hits: [], sunk: [] };
    return events;
  }

  function sendSnapshot(session, full = false) {
    if (session.ws.bufferedAmount > MAX_BUFFERED_BYTES) {
      return;
    }
    const encoded = session.encoder.encode(session.match.state, { full, view: session.view });
    encoded.events = takeEvents(session);
    encoded.score = progress.getLiveScore(session.match);
    send(session.ws, encoded);
  }

  function collectEvents(session) {
    const events = session.match.state.events;
    session.pendingEvents.muzzles.push(...events.muzzles);
    session.pendingEvents.chains.push(...events.chains);
    session.pendingEvents.hits.push(...events.hits);
    session.pendingEvents.sunk.push(...events.sunk);
  }

  function loop(session) {
    if (!session.running || session.finished) {
      return;
    }
    const now = performance.now();
    session.accumulator += Math.min((now - session.lastLoop) / 1000, 0.25);
    session.lastLoop = now;
    const { state } = session.match;
    let steps = 0;
    while (session.accumulator >= STEP_SECONDS && steps < MAX_STEPS_PER_LOOP) {
      stepGame(state, STEP_SECONDS);
      collectEvents(session);
      session.accumulator -= STEP_SECONDS;
      steps += 1;
      if (state.outcome !== 'playing') {
        break;
      }
    }
    if (steps === MAX_STEPS_PER_LOOP) {
      session.accumulator = 0;
    }
    if (steps > 0) {
      sendSnapshot(session);
    }
    if (state.outcome === 'defeat') {
      void finish(session, 'defeat');
    } else if (state.outcome === 'complete') {
      finishMap(session);
    }
  }

  function finishMap(session) {
    const { match } = session;
    setRunning(session, false);
    const completed = progress.completeMap(match);
    if (!progress.goToNextMap(match)) {
      void finish(session, 'victory');
      return;
    }
    session.changingMap = true;
    session.view = null;
    takeEvents(session);
    const { mapIndex, mapIds } = match;
    send(session.ws, { t: 'map', mapId: mapIds[mapIndex], mapIndex, mapCount: mapIds.length, completed });
    sendSnapshot(session, true);
  }

  function setRunning(session, running) {
    if (session.finished || !session.begun || session.changingMap || session.running === running) {
      return;
    }
    session.running = running;
    if (running) {
      session.lastLoop = performance.now();
      session.accumulator = 0;
      session.timer = setInterval(() => loop(session), LOOP_INTERVAL_MS);
    } else if (session.timer !== null) {
      clearInterval(session.timer);
      session.timer = null;
    }
  }

  async function finish(session, reason) {
    if (session.finished) {
      return;
    }
    session.finished = true;
    setRunning(session, false);
    if (session.timer !== null) {
      clearInterval(session.timer);
      session.timer = null;
    }
    sessions.delete(session);
    if (!session.begun) {
      return;
    }
    const outcome = reason === 'victory' ? 'victory' : 'defeat';
    const { state } = session.match;
    state.outcome = outcome === 'victory' ? 'complete' : 'defeat';
    const stats = progress.getMatchSummary(session.match);
    let saveStatus = 'skipped';
    let saveMessage = '';
    if (session.isCheat) {
      saveStatus = 'cheat';
    } else {
      try {
        const match = validateMatch({ ...stats, playerName: session.user.name, outcome });
        await matchStore.insert(match);
        saveStatus = 'saved';
      } catch (error) {
        console.error('Không thể lưu kết quả trận:', error);
        saveStatus = 'error';
        saveMessage = error instanceof Error ? error.message : 'Lỗi không xác định.';
      }
    }
    if (reason !== 'disconnect') {
      sendSnapshot(session);
    }
    send(session.ws, { t: 'over', reason, outcome, stats, save: saveStatus, message: saveMessage });
  }

  async function handleStart(ws, current, message) {
    if (current.session !== null) {
      await finish(current.session, 'restart');
      current.session = null;
    }
    let user = { name: GUEST_NAME };
    if (typeof message.token === 'string' && message.token !== '' && accounts !== undefined) {
      try {
        user = await accounts.requireUser(message.token);
      } catch {
        send(ws, { t: 'error', message: 'Phiên đăng nhập không hợp lệ. Hãy đăng nhập lại.' });
        return;
      }
    }
    const mode = message.mode ?? 'endless';
    const mapIds = mode === 'survival' ? modes.survival : [message.mapId ?? modes.endless[0]];
    if (!isGameMode(mode) || !mapIds.every((id) => modes[mode].includes(id))) {
      send(ws, { t: 'error', message: 'Chế độ chơi hoặc map không tồn tại.' });
      return;
    }
    const session = createSession(ws, user, mode, mapIds);
    current.session = session;
    sessions.add(session);
    send(ws, { t: 'ready', player: user.name, cheat: session.isCheat, mapCount: mapIds.length });
    sendSnapshot(session, true);
  }

  function handleMessage(ws, current, raw) {
    let message;
    try {
      message = JSON.parse(raw.toString('utf8'));
    } catch {
      return;
    }
    if (message === null || typeof message !== 'object') {
      return;
    }
    if (message.t === 'start') {
      void handleStart(ws, current, message);
      return;
    }
    const session = current.session;
    if (session === null || session.finished) {
      return;
    }
    switch (message.t) {
      case 'begin':
        if (!session.begun || session.changingMap) {
          session.begun = true;
          session.changingMap = false;
          setRunning(session, true);
        }
        break;
      case 'pause':
        setRunning(session, false);
        break;
      case 'resume':
        setRunning(session, true);
        break;
      case 'cmd':
        if (session.running) {
          commands.applyCommand(session.match.state, message.c);
        }
        break;
      case 'view': {
        const { x, y, w, h } = message;
        if ([x, y, w, h].every((value) => Number.isFinite(value)) && w > 0 && h > 0) {
          const margin = 6;
          session.view = { x: x - margin, y: y - margin, width: w + margin * 2, height: h + margin * 2 };
        }
        break;
      }
      case 'quit':
        void finish(session, 'quit');
        break;
      default:
        break;
    }
  }

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const origin = request.headers.origin;
    if (url.pathname !== '/ws/game' || (origin && !allowedOrigins.has(origin))) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      const current = { session: null };
      ws.isAlive = true;
      ws.lastPong = Date.now();
      ws.on('pong', () => {
        ws.lastPong = Date.now();
      });
      ws.on('message', (raw) => handleMessage(ws, current, raw));
      ws.on('close', () => {
        if (current.session !== null) {
          void finish(current.session, 'disconnect');
        }
      });
      ws.on('error', () => ws.terminate());
    });
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (Date.now() - ws.lastPong > PONG_TIMEOUT_MS) {
        ws.terminate();
      } else {
        ws.ping();
      }
    }
  }, PING_INTERVAL_MS);
  heartbeat.unref();

  return {
    async close() {
      clearInterval(heartbeat);
      for (const session of [...sessions]) {
        await finish(session, 'disconnect');
      }
      for (const ws of wss.clients) {
        ws.terminate();
      }
      await new Promise((resolve) => wss.close(resolve));
    },
  };
}
