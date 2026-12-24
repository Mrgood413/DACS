import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApiServer } from '../src/createApiServer.js';
import { loadMapBundle } from '../src/loadMapBundle.js';

test('API trả leaderboard theo repository', async (context) => {
  const server = createApiServer({
    async listTop() {
      return [
        {
          _id: 'match-1',
          playerName: 'Pilot',
          mapName: 'map-1',
          score: 8,
          outcome: 'defeat',
          durationSeconds: 42,
          resources: { copper: 5, iron: 3 },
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

  const leaderboard = await fetch(`${baseUrl}/api/leaderboard`);
  assert.equal(leaderboard.status, 200);
  const body = await leaderboard.json();
  assert.equal(body.entries[0].score, 8);
  assert.equal(body.entries[0].outcome, 'defeat');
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

test('API trả map Tiled và scriptmap của map-1', async (context) => {
  const bundle = await loadMapBundle(new URL('../maps/map-1', import.meta.url));
  const server = createApiServer(
    { listTop: async () => [], insert: async () => 'unused' },
    bundle,
  );
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const address = server.address();
  assert.ok(address && typeof address === 'object');

  const response = await fetch(`http://127.0.0.1:${address.port}/api/map`);
  assert.equal(response.status, 200);
  const responseMap = await response.json();
  assert.deepEqual(responseMap, bundle.mapData);
  assert.equal(responseMap.width, 100);
  assert.equal(responseMap.height, 100);

  const waveResponse = await fetch(`http://127.0.0.1:${address.port}/api/scriptmap`);
  assert.equal(waveResponse.status, 200);
  const responseWave = await waveResponse.json();
  assert.deepEqual(responseWave, bundle.scriptData);
  assert.equal(responseWave.wavespawn.waveend.number, 15);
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
