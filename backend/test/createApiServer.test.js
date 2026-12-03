import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createApiServer } from '../src/createApiServer.js';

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

test('API trả map Tiled đã cấu hình', async (context) => {
  const mapData = JSON.parse(await readFile(new URL('../maps/map.json', import.meta.url), 'utf8'));
  const server = createApiServer(
    { listTop: async () => [], insert: async () => 'unused' },
    { mapData },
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
});
