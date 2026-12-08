import { MongoClient } from 'mongodb';
import { createApiServer } from './createApiServer.js';
import { loadMapBundle } from './loadMapBundle.js';

const mongoUri = process.env.MONGODB_URI;
if (!mongoUri) {
  throw new Error('Thiếu MONGODB_URI. Hãy cấu hình MongoDB Atlas trong backend/.env hoặc atlas-credentials.env.');
}

const port = Number(process.env.PORT ?? 4000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT phải là số nguyên từ 1 đến 65535.');
}

const { mapData, waveData } = await loadMapBundle(new URL('../maps/big-lake-map', import.meta.url));
const client = new MongoClient(mongoUri);
await client.connect();

const database = client.db(process.env.MONGODB_DB || undefined);
const collection = database.collection('match_results');
await collection.createIndex({ score: -1, finishedAt: -1 });

const matchStore = {
  async listTop(limit) {
    return collection.find({}).sort({ score: -1, finishedAt: -1 }).limit(limit).toArray();
  },
  async insert(match) {
    const result = await collection.insertOne(match);
    return result.insertedId;
  },
};

const server = createApiServer(matchStore, {
  allowedOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000',
  mapData,
  waveData,
});
server.listen(port, '127.0.0.1', () => {
  console.log(`DACS backend listening at http://localhost:${port}`);
});

async function shutdown() {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  await client.close();
}

process.once('SIGINT', () => void shutdown());
process.once('SIGTERM', () => void shutdown());
