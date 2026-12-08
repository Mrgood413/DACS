import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApiServer } from '../src/createApiServer.js';
import { loadMapBundle } from '../src/loadMapBundle.js';

test('API lưu trận và trả leaderboard theo repository', async (context) => {
  const savedMatches = [];
  const server = createApiServer({
    async listTop() {
      return savedMatches;
    },
    async insert(match) {
      savedMatches.push({ ...match, _id: 'match-1' });
      return 'match-1';
    },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve) => server.close(resolve)));

  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const saved = await fetch(`${baseUrl}/api/matches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerName: 'Pilot',
      outcome: 'defeat',
      durationSeconds: 42,
      resources: { copper: 5, iron: 3 },
      waveReached: 1,
      enemiesDefeated: 0,
    }),
  });
  assert.equal(saved.status, 201);

  const leaderboard = await fetch(`${baseUrl}/api/leaderboard`);
  assert.equal(leaderboard.status, 200);
  const body = await leaderboard.json();
  assert.equal(body.entries[0].score, 8);
  assert.equal(body.entries[0].outcome, 'defeat');
});

test('API từ chối payload sai và origin không được phép', async (context) => {
  const server = createApiServer({ listTop: async () => [], insert: async () => 'unused' });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const invalid = await fetch(`${baseUrl}/api/matches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerName: '', outcome: 'victory' }),
  });
  assert.equal(invalid.status, 400);

  const forbidden = await fetch(`${baseUrl}/api/leaderboard`, {
    headers: { Origin: 'https://not-allowed.example' },
  });
  assert.equal(forbidden.status, 403);
});

test('API trả map Tiled và cấu hình wave green-map phụ thuộc lẫn nhau', async (context) => {
  const { mapData, waveData } = await loadMapBundle(new URL('../maps/big-lake-map', import.meta.url));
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
  assert.equal(responseWave.mapId, 'green-map');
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
        { name: 'mapId', type: 'string', value: 'green-map' },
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
      mapId: 'green-map',
      mapFile: 'map.json',
      waves: [{ id: 1, batches: [{ id: 1, spawnNodeGroupId: 999, enemies: [{ enemyType: 'spider', count: 1 }] }] }],
    }),
  );

  await assert.rejects(() => loadMapBundle(tempDir), /spawnNodeGroupId=999/);
});
