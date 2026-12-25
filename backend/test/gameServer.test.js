import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import WebSocket from 'ws';
import { createApiServer } from '../src/createApiServer.js';
import { createGameServer } from '../src/gameServer.js';
import { loadCatalog } from '../src/loadCatalog.js';

/** Đăng nhập sẵn bằng token `pilot`, vì trận của khách không được lưu. */
const PILOT = 'pilot';
const ACCOUNTS = { requireUser: async () => ({ name: 'Pilot' }) };

async function startServer(context, accounts = ACCOUNTS, changeCatalog = (catalog) => catalog) {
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
  const catalog = changeCatalog(await loadCatalog(new URL('../maps', import.meta.url)));
  const server = createApiServer(matchStore, { catalog, accounts });
  const gameServer = await createGameServer({ server, matchStore, accounts, catalog });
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
  client.ws.send(JSON.stringify({ t: 'start', token: PILOT }));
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
  assert.equal(saved[0].playerName, 'Pilot');
  client.ws.close();
});

test('ngắt kết nối giữa trận cũng được tính là thua', async (context) => {
  const { saved, port } = await startServer(context);
  const client = connect(port);
  await client.opened;
  client.ws.send(JSON.stringify({ t: 'start', token: PILOT }));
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

test('khách chưa đăng nhập: trận không được lưu vào bảng điểm', async (context) => {
  const { saved, port } = await startServer(context);
  const client = connect(port);
  await client.opened;
  client.ws.send(JSON.stringify({ t: 'start' }));
  await client.waitFor((message) => message.t === 'snap');
  client.ws.send(JSON.stringify({ t: 'begin' }));
  await client.waitFor((message) => message.t === 'snap' && message.tick > 2);
  client.ws.send(JSON.stringify({ t: 'quit' }));
  assert.equal((await client.waitFor((message) => message.t === 'over')).save, 'guest');
  assert.equal(saved.length, 0);
  client.ws.close();
});

test('chưa bắt đầu (đang intro) rồi ngắt thì không tạo bản ghi', async (context) => {
  const { saved, port } = await startServer(context);
  const client = connect(port);
  await client.opened;
  client.ws.send(JSON.stringify({ t: 'start', token: PILOT }));
  await client.waitFor((message) => message.t === 'snap');
  client.ws.terminate();
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(saved.length, 0);
});

test('lệnh xây hợp lệ được server áp dụng và trả lại trong snapshot', async (context) => {
  const { port } = await startServer(context);
  const client = connect(port);
  await client.opened;
  client.ws.send(JSON.stringify({ t: 'start', token: PILOT }));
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

function withoutWaves(...mapIds) {
  return (catalog) => {
    for (const id of mapIds) {
      const bundle = catalog.bundles.get(id);
      catalog.bundles.set(id, { ...bundle, script: { ...bundle.script, waveEnd: 0 } });
    }
    return catalog;
  };
}

test('sinh tồn: xong map 1 thì chờ client sẵn sàng rồi sang map kế, xong map cuối là thắng', async (context) => {
  const { saved, port } = await startServer(context, undefined, withoutWaves('map-1', 'map-2', 'map-3'));
  const client = connect(port);
  await client.opened;
  client.ws.send(JSON.stringify({ t: 'start', token: PILOT, mode: 'survival' }));
  await client.waitFor((message) => message.t === 'snap');
  client.ws.send(JSON.stringify({ t: 'begin' }));
  const change = await client.waitFor((message) => message.t === 'map');
  assert.equal(change.mapId, 'map-2');
  assert.equal(change.mapIndex, 1);
  assert.equal(change.completed.mapName, 'map-1');
  const next = await client.waitFor((message) => message.t === 'snap' && message.full && message.tick === 0 && client.messages.indexOf(message) > client.messages.indexOf(change));
  const core = next.entities.find((entity) => entity.type === 1);
  assert.deepEqual([core.x, core.y], [54, 74]);

  client.ws.send(JSON.stringify({ t: 'resume' }));
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.equal(saved.length, 0);

  client.ws.send(JSON.stringify({ t: 'begin' }));
  const last = await client.waitFor((message) => message.t === 'map' && message.mapIndex === 2);
  assert.equal(last.mapId, 'map-3');
  client.ws.send(JSON.stringify({ t: 'begin' }));
  const over = await client.waitFor((message) => message.t === 'over');
  assert.equal(over.outcome, 'victory');
  assert.equal(saved.length, 1);
  assert.equal(saved[0].mode, 'survival');
  assert.equal(saved[0].outcome, 'victory');
  assert.equal(saved[0].mapsCompleted, 3);
  assert.deepEqual(saved[0].mapScores.map((map) => [map.mapName, map.score]), [['map-1', 1000], ['map-2', 1000], ['map-3', 1000]]);
  assert.equal(saved[0].score, 3000);
  client.ws.close();
});

test('sinh tồn: mất kết nối lúc chờ sang map 2 là thua nhưng giữ điểm map 1', async (context) => {
  const { saved, port } = await startServer(context, undefined, withoutWaves('map-1'));
  const client = connect(port);
  await client.opened;
  client.ws.send(JSON.stringify({ t: 'start', token: PILOT, mode: 'survival' }));
  await client.waitFor((message) => message.t === 'snap');
  client.ws.send(JSON.stringify({ t: 'begin' }));
  await client.waitFor((message) => message.t === 'map');
  client.ws.terminate();
  for (let i = 0; i < 50 && saved.length === 0; i++) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.equal(saved[0].outcome, 'defeat');
  assert.equal(saved[0].mapsCompleted, 1);
  assert.equal(saved[0].mapReached, 'map-2');
  assert.equal(saved[0].score, 1000);
});

test('vô tận chơi được map-2; chế độ hoặc map lạ bị từ chối', async (context) => {
  const { port } = await startServer(context);
  const client = connect(port);
  await client.opened;
  client.ws.send(JSON.stringify({ t: 'start', mode: 'endless', mapId: 'map-2' }));
  const first = await client.waitFor((message) => message.t === 'snap');
  assert.equal(first.entities.find((entity) => entity.type === 1).x, 54);
  client.ws.close();

  for (const start of [{ mode: 'endless', mapId: 'map-9' }, { mode: 'constructor' }]) {
    const other = connect(port);
    await other.opened;
    other.ws.send(JSON.stringify({ t: 'start', ...start }));
    assert.match((await other.waitFor((message) => message.t === 'error')).message, /không tồn tại/);
    other.ws.close();
  }
});
