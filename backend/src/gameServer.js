import { WebSocketServer } from 'ws';
import { GUEST_NAME } from './accounts.js';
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

export async function createGameServer({ server, matchStore, accounts, mapData, waveData, maps = [], allowedOrigin }) {
  registerTypeScriptResolver();
  const [{ parseTiledMap }, { bindWavesToMap }, { createGameState, stepGame, getTotalCoreResources }, commands, snapshot, cheat, config] =
    await Promise.all([
      import(frontendModule('map/parseTiledMap')),
      import(frontendModule('spawn/waveConfig')),
      import(frontendModule('sim/gameState')),
      import(frontendModule('sim/commands')),
      import(frontendModule('sim/snapshot')),
      import(frontendModule('cheat/isCheatPlayer')),
      import(frontendModule('config')),
    ]);

  const parsedMap = parseTiledMap(mapData);
  const waves = bindWavesToMap(waveData, parsedMap.spawnNodeGroups, parsedMap.mapId).waves;
  const allowedOrigins = new Set(
    (allowedOrigin ?? 'http://localhost:3000,http://127.0.0.1:3000').split(',').map((value) => value.trim()),
  );
  const sessions = new Set();
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });

  function resolveMapName(mapId) {
    const known = maps.find((item) => item.id === mapId);
    return known ? known.name : parsedMap.mapId ?? mapId;
  }

  function send(ws, message) {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  function createSession(ws, user, mapId) {
    const isCheat = cheat.isCheatPlayer(user.name);
    const state = createGameState({
      map: parsedMap.environment,
      corePosition: parsedMap.corePosition,
      spawnNodeGroups: parsedMap.spawnNodeGroups,
      waves,
      cheat: isCheat,
    });
    const encoder = snapshot.createSnapshotEncoder();
    const session = {
      ws,
      user,
      mapName: resolveMapName(mapId),
      state,
      encoder,
      isCheat,
      begun: false,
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
    const encoded = session.encoder.encode(session.state, { full, view: session.view });
    encoded.events = takeEvents(session);
    send(session.ws, encoded);
  }

  function collectEvents(session) {
    const events = session.state.events;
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
    let steps = 0;
    while (session.accumulator >= STEP_SECONDS && steps < MAX_STEPS_PER_LOOP) {
      stepGame(session.state, STEP_SECONDS);
      collectEvents(session);
      session.accumulator -= STEP_SECONDS;
      steps += 1;
      if (session.state.outcome !== 'playing') {
        break;
      }
    }
    if (steps === MAX_STEPS_PER_LOOP) {
      session.accumulator = 0;
    }
    if (steps > 0) {
      sendSnapshot(session);
    }
    if (session.state.outcome !== 'playing') {
      void finish(session, 'defeat');
    }
  }

  function setRunning(session, running) {
    if (session.finished || !session.begun || session.running === running) {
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
    const { state } = session;
    state.outcome = 'defeat';
    const stats = {
      waveReached: state.waveTemplates.length > 0 ? state.waveNumber : 0,
      totalWaves: state.waveTemplates.length,
      enemiesDefeated: state.enemiesDefeated,
      totalResources: getTotalCoreResources(state),
      durationSeconds: Math.floor(state.elapsedSeconds),
    };
    let saveStatus = 'skipped';
    let saveMessage = '';
    if (session.isCheat) {
      saveStatus = 'cheat';
    } else {
      try {
        const match = validateMatch({
          playerName: session.user.name,
          mapName: session.mapName,
          outcome: 'defeat',
          durationSeconds: stats.durationSeconds,
          resources: {
            copper: state.coreResources.get(config.ITEM_COPPER) ?? 0,
            iron: state.coreResources.get(config.ITEM_IRON) ?? 0,
          },
          waveReached: stats.waveReached,
          enemiesDefeated: stats.enemiesDefeated,
        });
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
    send(session.ws, { t: 'over', reason, outcome: 'defeat', stats, save: saveStatus, message: saveMessage });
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
    const mapId = typeof message.mapId === 'string' ? message.mapId : parsedMap.mapId;
    if (mapId !== undefined && parsedMap.mapId !== undefined && mapId !== parsedMap.mapId) {
      send(ws, { t: 'error', message: 'Map không tồn tại.' });
      return;
    }
    const session = createSession(ws, user, mapId ?? '');
    current.session = session;
    sessions.add(session);
    send(ws, { t: 'ready', player: user.name, cheat: session.isCheat });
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
        if (!session.begun) {
          session.begun = true;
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
          commands.applyCommand(session.state, message.c);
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
