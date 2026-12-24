import { MongoClient } from 'mongodb';
import { createAccountService } from './accounts.js';
import { createApiServer } from './createApiServer.js';
import { createGameServer } from './gameServer.js';
import { listMaps } from './listMaps.js';
import { loadMapBundle } from './loadMapBundle.js';

const mongoUri = process.env.MONGODB_URI;
if (!mongoUri) {
  throw new Error('Thiếu MONGODB_URI. Hãy cấu hình MongoDB Atlas trong backend/.env hoặc atlas-credentials.env.');
}

const port = Number(process.env.PORT ?? 4000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT phải là số nguyên từ 1 đến 65535.');
}

const bundle = await loadMapBundle(new URL('../maps/map-1', import.meta.url));
const maps = (await listMaps(new URL('../maps', import.meta.url))).filter((map) => map.id === bundle.map.mapId);
const client = new MongoClient(mongoUri);
await client.connect();

const database = client.db(process.env.MONGODB_DB || undefined);
const collection = database.collection('match_results');
await collection.createIndex({ score: -1, finishedAt: -1 });

const users = database.collection('users');
await users.createIndex({ nameKey: 1 }, { unique: true });

const userStore = {
  async findByNameKey(nameKey) {
    return users.findOne({ nameKey });
  },
  async findByTokenHash(tokenHash) {
    return users.findOne({ sessions: tokenHash });
  },
  async insert(user) {
    await users.insertOne(user);
  },
  async addSession(nameKey, tokenHash, maxSessions) {
    await users.updateOne({ nameKey }, { $push: { sessions: { $each: [tokenHash], $slice: -maxSessions } } });
  },
  async removeSession(tokenHash) {
    await users.updateOne({ sessions: tokenHash }, { $pull: { sessions: tokenHash } });
  },
};

const matchStore = {
  async listTop(limit) {
    return collection.find({}).sort({ score: -1, finishedAt: -1 }).limit(limit).toArray();
  },
  async insert(match) {
    const result = await collection.insertOne(match);
    return result.insertedId;
  },
};

const accounts = createAccountService(userStore);
await accounts.ensureAccount('cheat', '1111');

const server = createApiServer(matchStore, {
  allowedOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000',
  mapData: bundle.mapData,
  scriptData: bundle.scriptData,
  maps,
  accounts,
});
const gameServer = await createGameServer({
  server,
  matchStore,
  accounts,
  bundle,
  maps,
  allowedOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000',
});
server.listen(port, '127.0.0.1', () => {
  console.log(`DACS backend listening at http://localhost:${port}`);
});

async function shutdown() {
  await gameServer.close();
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  await client.close();
}

process.once('SIGINT', () => void shutdown());
process.once('SIGTERM', () => void shutdown());
