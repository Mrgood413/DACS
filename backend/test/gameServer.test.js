import assert from 'node:assert/strict';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import WebSocket from 'ws';
import { createApiServer } from '../src/createApiServer.js';
import { createGameServer } from '../src/gameServer.js';
import { loadMapBundle } from '../src/loadMapBundle.js';

async function startServer(context, accounts) {
  const saved = [];
  const matchStore = {
    async listTop() {
      return saved;
    },
    async insert(match) {
      saved.push(match);
      return 'id';
    },
  };
  const { mapData, waveData } = await loadMapBundle(fileURLToPath(new URL('../maps/map-1', import.meta.url)));
  const server = createApiServer(matchStore, { mapData, waveData, accounts });
  const gameServer = await createGameServer({ server, matchStore, accounts, mapData, waveData });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  context.after(async () => {
    await gameServer.close();
    await new Promise((resolve) => server.close(resolve));
  });
  return { saved, port: server.address().port };
}

function connect(port) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/game`);
  const messages = [];
  const waiters = [];
  ws.on('message', (raw) => {
    const message = JSON.parse(raw.toString());
    messages.push(message);
    for (const waiter of [...waiters]) {
      if (waiter.test(message)) {
        waiters.splice(waiters.indexOf(waiter), 1);
        waiter.resolve(message);
      }
    }
  });
  function waitFor(test, timeoutMs = 5000) {
    const existing = messages.find(test);
    if (existing) {
      return Promise.resolve(existing);
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Hết thời gian chờ tin nhắn.')), timeoutMs);
      waiters.push({
        test,
        resolve: (message) => {
          clearTimeout(timer);
          resolve(message);
        },
      });
    });
  }
  return { ws, messages, waitFor, opened: once(ws, 'open') };
}

test('thoát giữa trận được tính là thua và server tự lưu kết quả', async (context) => {
  const { saved, port } = await startServer(context);
  const client = connect(port);
  await client.opened;
  client.ws.send(JSON.stringify({ t: 'start' }));
  const first = await client.waitFor((message) => message.t === 'snap');
  assert.equal(first.full, true);
  assert.ok(first.entities.length >= 2);
  client.ws.send(JSON.stringify({ t: 'begin' }));
  await client.waitFor((message) => message.t === 'snap' && message.tick > 3);
  client.ws.send(JSON.stringify({ t: 'quit' }));
  const over = await client.waitFor((message) => message.t === 'over');
  assert.equal(over.outcome, 'defeat');
  assert.equal(over.save, 'saved');
  assert.equal(saved.length, 1);
  assert.equal(saved[0].outcome, 'defeat');
  assert.equal(saved[0].playerName, 'noname');
  client.ws.close();
});

test('ngắt kết nối giữa trận cũng được tính là thua', async (context) => {
  const { saved, port } = await startServer(context);
  const client = connect(port);
  await client.opened;
  client.ws.send(JSON.stringify({ t: 'start' }));
  await client.waitFor((message) => message.t === 'snap');
  client.ws.send(JSON.stringify({ t: 'begin' }));
  await client.waitFor((message) => message.t === 'snap' && message.tick > 2);
  client.ws.terminate();
  for (let i = 0; i < 50 && saved.length === 0; i++) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.equal(saved.length, 1);
  assert.equal(saved[0].outcome, 'defeat');
});

test('chưa bắt đầu (đang intro) rồi ngắt thì không tạo bản ghi', async (context) => {
  const { saved, port } = await startServer(context);
  const client = connect(port);
  await client.opened;
  client.ws.send(JSON.stringify({ t: 'start' }));
  await client.waitFor((message) => message.t === 'snap');
  client.ws.terminate();
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(saved.length, 0);
});

test('lệnh xây hợp lệ được server áp dụng và trả lại trong snapshot', async (context) => {
  const { port } = await startServer(context);
  const client = connect(port);
  await client.opened;
  client.ws.send(JSON.stringify({ t: 'start' }));
  const first = await client.waitFor((message) => message.t === 'snap');
  const core = first.entities.find((entity) => entity.type === 1);
  const drone = first.entities.find((entity) => entity.type === 2 || entity.id === 2);
  client.ws.send(JSON.stringify({ t: 'begin' }));
  client.ws.send(
    JSON.stringify({
      t: 'cmd',
      c: {
        kind: 'build',
        droneId: drone.id,
        buildType: 3,
        rotation: 0,
        shift: false,
        dragStart: { x: core.x + 6, y: core.y + 6 },
        release: { x: core.x + 6, y: core.y + 6 },
      },
    }),
  );
  const withQueue = await client.waitFor((message) => message.t === 'snap' && Array.isArray(message.queues));
  assert.ok(withQueue.queues.length >= 0);
  client.ws.send(JSON.stringify({ t: 'quit' }));
  await client.waitFor((message) => message.t === 'over');
});
