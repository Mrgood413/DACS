import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApiServer } from '../src/createApiServer.js';
import { loadCatalog } from '../src/loadCatalog.js';
import { loadMapBundle } from '../src/loadMapBundle.js';

test('API trả leaderboard theo repository', async (context) => {
  const server = createApiServer({
    async listTop(mode) {
      return mode !== 'survival' ? [] : [
        {
          _id: 'match-1',
          playerName: 'Pilot',
          mode: 'survival',
          mapReached: 'map-1',
          mapsCompleted: 0,
          mapScores: [],
          score: 8,
          outcome: 'defeat',
          durationSeconds: 42,
          waveReached: 1,
          enemiesDefeated: 0,
          finishedAt: new Date(),
        },
      ];
    },
    async insert() {
      throw new Error('API không được tự lưu trận do client gửi.');
    },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const leaderboard = await fetch(`${baseUrl}/api/leaderboard?mode=survival`);
  assert.equal(leaderboard.status, 200);
  const body = await leaderboard.json();
  assert.equal(body.entries[0].score, 8);
  assert.equal(body.entries[0].outcome, 'defeat');
  assert.equal(body.entries[0].mapReached, 'map-1');

  const other = await fetch(`${baseUrl}/api/leaderboard?mode=endless`);
  assert.deepEqual((await other.json()).entries, []);
  assert.equal((await fetch(`${baseUrl}/api/leaderboard?mode=abc`)).status, 400);
});

test('API không còn nhận kết quả trận do client gửi và từ chối origin lạ', async (context) => {
  const server = createApiServer({ listTop: async () => [], insert: async () => 'unused' });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const submitted = await fetch(`${baseUrl}/api/matches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerName: 'Pilot',
      outcome: 'victory',
      durationSeconds: 1,
      resources: { copper: 999999, iron: 999999 },
      waveReached: 99,
      enemiesDefeated: 99,
    }),
  });
  assert.equal(submitted.status, 404);

  const forbidden = await fetch(`${baseUrl}/api/leaderboard`, {
    headers: { Origin: 'https://not-allowed.example' },
  });
  assert.equal(forbidden.status, 403);
});

test('API trả map và scriptmap theo id, mặc định là map vô tận đầu tiên', async (context) => {
  const catalog = await loadCatalog(new URL('../maps', import.meta.url));
  const server = createApiServer({ listTop: async () => [], insert: async () => 'unused' }, { catalog });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const get = async (path) => (await fetch(`http://127.0.0.1:${server.address().port}${path}`)).json();

  assert.deepEqual(await get('/api/map'), catalog.bundles.get('map-1').mapData);
  assert.deepEqual(await get('/api/map?id=map-2'), catalog.bundles.get('map-2').mapData);
  assert.deepEqual(await get('/api/scriptmap?id=map-2'), catalog.bundles.get('map-2').scriptData);
  assert.deepEqual(await get('/api/map?id=map-9'), { error: 'Map không tồn tại.' });
  assert.deepEqual((await get('/api/maps')).modes.survival, ['map-1', 'map-2', 'map-3']);
});

test('loadMapBundle từ chối khi scriptmap dùng node không có trong map', async (context) => {
  const tempDir = await mkdtemp(join(tmpdir(), 'dacs-bundle-'));
  context.after(() => rm(tempDir, { recursive: true, force: true }));
  const { mapData, scriptData } = await loadMapBundle(new URL('../maps/map-1', import.meta.url));

  const mapDir = join(tempDir, 'map-x');
  await mkdir(mapDir);
  await writeFile(join(tempDir, 'difficulty.json'), '{}');
  await writeFile(join(mapDir, 'map.json'), JSON.stringify(mapData));
  await writeFile(
    join(mapDir, 'scriptmap.json'),
    JSON.stringify({ ...scriptData, wavespawn: { ...scriptData.wavespawn, spawnnode: [{ node: 2 }] } }),
  );

  await assert.rejects(() => loadMapBundle(mapDir), /node 2 không có/);
});
