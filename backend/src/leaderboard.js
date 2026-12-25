import { GUEST_NAME } from './accounts.js';

const MODES = ['survival', 'endless'];
/** Điểm cao đứng trước, bằng điểm thì ai đạt trước đứng trước. */
const RANK_SORT = { score: -1, finishedAt: 1 };

export function isGameMode(mode) {
  return MODES.includes(mode);
}

export function createMatchStore(collection) {
  const rankedMatches = (mode) => ({ mode, playerName: { $ne: GUEST_NAME }, score: { $type: 'number' } });

  async function getStanding(mode, playerName) {
    const best = await collection.findOne({ ...rankedMatches(mode), playerName }, { sort: RANK_SORT });
    if (best === null) {
      return null;
    }
    const [ahead] = await collection
      .aggregate([
        {
          $match: {
            ...rankedMatches(mode),
            $or: [{ score: { $gt: best.score } }, { score: best.score, finishedAt: { $lt: best.finishedAt } }],
          },
        },
        { $group: { _id: '$playerName' } },
        { $count: 'players' },
      ])
      .toArray();
    return { score: best.score, rank: (ahead?.players ?? 0) + 1 };
  }

  return {
    async ensureIndexes() {
      await collection.createIndex({ mode: 1, ...RANK_SORT });
    },
    /** Mỗi người chơi một dòng, lấy trận điểm cao nhất. */
    async listTop(mode, limit) {
      return collection
        .aggregate([
          { $match: rankedMatches(mode) },
          { $sort: RANK_SORT },
          { $group: { _id: '$playerName', best: { $first: '$$ROOT' } } },
          { $replaceRoot: { newRoot: '$best' } },
          { $sort: RANK_SORT },
          { $limit: limit },
        ])
        .toArray();
    },
    /** Điểm cao nhất và thứ hạng của một người chơi ở từng chế độ, `null` nếu chưa có trận nào. */
    async getStandings(playerName) {
      const standings = await Promise.all(MODES.map((mode) => getStanding(mode, playerName)));
      return Object.fromEntries(MODES.map((mode, index) => [mode, standings[index]]));
    },
    async insert(match) {
      const result = await collection.insertOne(match);
      return result.insertedId;
    },
  };
}
