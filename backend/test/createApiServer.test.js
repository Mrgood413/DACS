import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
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

test('API trả map Tiled và cấu hình wave map-1 phụ thuộc lẫn nhau', async (context) => {
  const { mapData, waveData } = await loadMapBundle(new URL('../maps/map-1', import.meta.url));
  const server = createApiServer(
    { listTop: async () => [], insert: async () => 'unused' },
    { mapData, waveData },
  );
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const address = server.address();
  assert.ok(address && typeof address === 'object');

  const response = await fetch(`http://127.0.0.1:${address.port}/api/map`);
  assert.equal(response.status, 200);
  const responseMap = await response.json();
  assert.deepEqual(responseMap, mapData);
  assert.equal(responseMap.width, 100);
  assert.equal(responseMap.height, 100);

  const waveResponse = await fetch(`http://127.0.0.1:${address.port}/api/waves`);
  assert.equal(waveResponse.status, 200);
  const responseWave = await waveResponse.json();
  assert.deepEqual(responseWave, waveData);
  assert.equal(responseWave.mapId, 'map-1');
  assert.equal(responseWave.waves.length, 5);
});

test('loadMapBundle từ chối khi map và wave không khớp tham chiếu spawnnode', async (context) => {
  const tempDir = await mkdtemp(join(tmpdir(), 'dacs-bundle-'));
  context.after(() => rm(tempDir, { recursive: true, force: true }));

  await writeFile(
    join(tempDir, 'map.json'),
    JSON.stringify({
      width: 10,
      height: 10,
      tilewidth: 32,
      tileheight: 32,
      properties: [
        { name: 'mapId', type: 'string', value: 'map-1' },
        { name: 'waveFile', type: 'string', value: 'wave.json' },
      ],
      layers: [
        { name: 'spawnnode', type: 'objectgroup', objects: [{ id: 4, x: -16, y: 64, width: 32, height: 64 }] },
      ],
    }),
  );
  await writeFile(
    join(tempDir, 'wave.json'),
    JSON.stringify({
      mapId: 'map-1',
      mapFile: 'map.json',
      waves: [{ id: 1, batches: [{ id: 1, spawnNodeGroupId: 999, enemies: [{ enemyType: 'spider', count: 1 }] }] }],
    }),
  );

  await assert.rejects(() => loadMapBundle(tempDir), /spawnNodeGroupId=999/);
});
