import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createAccountService, MAX_SESSIONS } from '../src/accounts.js';
import { createApiServer } from '../src/createApiServer.js';
import { listMaps } from '../src/listMaps.js';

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

test('API tài khoản: trận đã đăng nhập lấy tên tài khoản, khách được lưu là noname', async (context) => {
  const saved = [];
  const server = createApiServer(
    { listTop: async () => saved, insert: async (match) => saved.push(match) },
    { accounts: createAccountService(createMemoryUserStore()) },
  );
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, token) =>
    fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
  const match = {
    playerName: 'pilot',
    outcome: 'defeat',
    durationSeconds: 10,
    resources: { copper: 1, iron: 1 },
    waveReached: 7,
    enemiesDefeated: 0,
    mapName: 'big-lake-map',
  };

  const registered = await post('/api/register', { name: 'Pilot', password: 'secret123' });
  assert.equal(registered.status, 201);
  const { token } = await registered.json();

  const me = await fetch(`${baseUrl}/api/me`, { headers: { Authorization: `Bearer ${token}` } });
  assert.deepEqual(await me.json(), { name: 'Pilot' });

  assert.equal((await post('/api/matches', match, 'bad-token')).status, 401);
  assert.equal((await post('/api/matches', { ...match, playerName: 'Someone else' }, token)).status, 201);
  assert.equal(saved[0].playerName, 'Pilot');
  assert.equal(saved[0].mapName, 'big-lake-map');
  // Khách nhập tên gì (kể cả trùng tài khoản) cũng được lưu là noname.
  assert.equal((await post('/api/matches', match)).status, 201);
  assert.equal(saved[1].playerName, 'noname');
  assert.equal((await post('/api/register', { name: 'NoName', password: 'secret123' })).status, 409);

  assert.equal((await post('/api/logout', {}, token)).status, 200);
  assert.equal((await post('/api/matches', match, token)).status, 401);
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
  const maps = await listMaps(new URL('../maps', import.meta.url));
  assert.deepEqual(maps, [{ id: 'big-lake-map', name: 'big-lake-map', width: 100, height: 100, waves: 5 }]);
});
