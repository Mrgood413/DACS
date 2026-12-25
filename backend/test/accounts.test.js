import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createAccountService, MAX_SESSIONS } from '../src/accounts.js';
import { createApiServer } from '../src/createApiServer.js';
import { createGameServer } from '../src/gameServer.js';
import { listMaps, loadCatalog } from '../src/loadCatalog.js';
import WebSocket from 'ws';

function createMemoryUserStore() {
  const users = new Map();
  return {
    users,
    async findByNameKey(nameKey) {
      return users.get(nameKey) ?? null;
    },
    async findByTokenHash(tokenHash) {
      return [...users.values()].find((user) => user.sessions.includes(tokenHash)) ?? null;
    },
    async insert(user) {
      users.set(user.nameKey, user);
    },
    async addSession(nameKey, tokenHash, maxSessions) {
      const user = users.get(nameKey);
      user.sessions = [...user.sessions, tokenHash].slice(-maxSessions);
    },
    async removeSession(tokenHash) {
      for (const user of users.values()) {
        user.sessions = user.sessions.filter((item) => item !== tokenHash);
      }
    },
  };
}

test('đăng ký băm mật khẩu, trùng tên bị từ chối, đăng nhập và đăng xuất', async () => {
  const store = createMemoryUserStore();
  const accounts = createAccountService(store);

  const registered = await accounts.register({ name: ' Pilot ', password: 'secret123' });
  assert.equal(registered.name, 'Pilot');
  const stored = store.users.get('pilot');
  assert.ok(!JSON.stringify(stored).includes('secret123'));
  assert.ok(!stored.sessions.includes(registered.token));

  await assert.rejects(accounts.register({ name: 'PILOT', password: 'secret123' }), { statusCode: 409 });
  await assert.rejects(accounts.register({ name: 'Other', password: '123' }), { statusCode: 400 });
  await assert.rejects(accounts.login({ name: 'pilot', password: 'wrong-pass' }), { statusCode: 401 });
  await assert.rejects(accounts.login({ name: 'nobody', password: 'secret123' }), { statusCode: 401 });

  const session = await accounts.login({ name: 'pilot', password: 'secret123' });
  assert.equal((await accounts.requireUser(session.token)).name, 'Pilot');
  await accounts.logout(session.token);
  await assert.rejects(accounts.requireUser(session.token), { statusCode: 401 });

  for (let i = 0; i < MAX_SESSIONS + 2; i++) {
    await accounts.login({ name: 'pilot', password: 'secret123' });
  }
  assert.equal(stored.sessions.length, MAX_SESSIONS);
});

test('API tài khoản: trận do server lưu bằng tên tài khoản, trận của khách không lưu, token sai bị từ chối', async (context) => {
  const saved = [];
  const accounts = createAccountService(createMemoryUserStore());
  const matchStore = {
    getStanding: async (mode, playerName) =>
      playerName === 'Pilot' && saved.length > 0 ? { ...saved[0], mode, rank: 14 } : null,
    listTop: async () => [], 
    insert: async (match) => saved.push(match),
  };
  const catalog = await loadCatalog(new URL('../maps', import.meta.url));
  const server = createApiServer(matchStore, { catalog, accounts });
  const gameServer = await createGameServer({ server, matchStore, accounts, catalog });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(async () => {
    await gameServer.close();
    await new Promise((resolve) => server.close(resolve));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const post = (path, body, token) =>
    fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });

  const registered = await post('/api/register', { name: 'Pilot', password: 'secret123' });
  assert.equal(registered.status, 201);
  const { token } = await registered.json();

  const me = await fetch(`${baseUrl}/api/me`, { headers: { Authorization: `Bearer ${token}` } });
  assert.deepEqual(await me.json(), { name: 'Pilot' });

  async function playAndQuit(startMessage) {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/game`);
    const received = [];
    ws.on('message', (raw) => received.push(JSON.parse(raw.toString())));
    await once(ws, 'open');
    ws.send(JSON.stringify({ t: 'start', ...startMessage }));
    for (let i = 0; i < 100 && !received.some((m) => m.t === 'snap' || m.t === 'error'); i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    if (received.some((m) => m.t === 'snap')) {
      ws.send(JSON.stringify({ t: 'begin' }));
      await new Promise((resolve) => setTimeout(resolve, 150));
      ws.send(JSON.stringify({ t: 'quit' }));
      for (let i = 0; i < 100 && !received.some((m) => m.t === 'over'); i++) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    }
    ws.close();
    return received;
  }

  const bad = await playAndQuit({ token: 'bad-token' });
  assert.equal(bad.find((m) => m.t === 'error') !== undefined, true);
  assert.equal(saved.length, 0);

  await playAndQuit({ token, mapId: 'map-1' });
  assert.equal(saved[0].playerName, 'Pilot');
  assert.equal(saved[0].mapReached, 'map-1');
  assert.equal(saved[0].mode, 'endless');
  assert.equal(saved[0].outcome, 'defeat');

  const getOwn = async (headers) =>
    (await (await fetch(`${baseUrl}/api/leaderboard?mode=endless`, { headers })).json()).own;
  const own = await getOwn({ Authorization: `Bearer ${token}` });
  assert.equal(own.playerName, 'Pilot');
  assert.equal(own.rank, 14);
  assert.equal(await getOwn({}), null);
  assert.equal(await getOwn({ Authorization: 'Bearer bad-token' }), null);

  await playAndQuit({});
  assert.equal(saved.length, 1);
  assert.equal((await post('/api/register', { name: 'NoName', password: 'secret123' })).status, 409);

  assert.equal((await post('/api/logout', {}, token)).status, 200);
  const afterLogout = await playAndQuit({ token });
  assert.equal(afterLogout.some((m) => m.t === 'error'), true);
  assert.equal(saved.length, 1);
});

test('tài khoản tạo sẵn đăng nhập được với mật khẩu ngắn và không bị đăng ký lại', async () => {
  const store = createMemoryUserStore();
  const accounts = createAccountService(store);
  await accounts.ensureAccount('cheat', '1111');
  const { passwordHash } = store.users.get('cheat');
  await accounts.ensureAccount('cheat', '1111');
  assert.equal(store.users.get('cheat').passwordHash, passwordHash);
  assert.equal((await accounts.login({ name: 'cheat', password: '1111' })).name, 'cheat');
  await assert.rejects(accounts.register({ name: 'Cheat', password: 'secret123' }), { statusCode: 409 });
});

test('listMaps chỉ liệt kê thư mục map hợp lệ', async () => {
  const { bundles, modes } = await loadCatalog(new URL('../maps', import.meta.url));
  assert.deepEqual(modes, { survival: ['map-1', 'map-2', 'map-3'], endless: ['map-1', 'map-2', 'map-3'] });
  const maps = listMaps(bundles);
  assert.deepEqual(maps, [
    { id: 'map-1', name: 'map-1', width: 100, height: 100, waves: bundles.get('map-1').script.waveEnd },
    { id: 'map-2', name: 'map-2', width: 100, height: 100, waves: bundles.get('map-2').script.waveEnd },
    { id: 'map-3', name: 'map-3', width: 200, height: 200, waves: bundles.get('map-3').script.waveEnd },
  ]);
});
