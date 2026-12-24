import { GUEST_NAME } from './accounts.js';

const SORTS = {
  survival: { outcome: -1, mapsCompleted: -1, waveReached: -1, durationSeconds: 1 },
  endless: { waveReached: -1, durationSeconds: 1 },
};

export function isGameMode(mode) {
  return Object.hasOwn(SORTS, mode);
}

export function createMatchStore(collection) {
  return {
    async ensureIndexes() {
      for (const sort of Object.values(SORTS)) {
        await collection.createIndex({ mode: 1, ...sort });
      }
    },
    async listTop(mode, limit) {
      return collection
        .find({ mode, playerName: { $ne: GUEST_NAME } })
        .sort(SORTS[mode])
        .limit(limit)
        .toArray();
    },
    async insert(match) {
      const result = await collection.insertOne(match);
      return result.insertedId;
    },
  };
}
