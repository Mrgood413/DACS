import { isGameMode } from './leaderboard.js';

const MAX_NAME_LENGTH = 64;
const COUNT_FIELDS = ['mapsCompleted', 'waveReached', 'enemiesDefeated', 'durationSeconds', 'score'];

function fail(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function readName(value, label) {
  if (typeof value !== 'string' || value.trim() === '' || value.length > MAX_NAME_LENGTH) {
    throw fail(`${label} không hợp lệ.`);
  }
  return value.trim();
}

function readCount(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw fail(`${label} phải là số nguyên không âm.`);
  }
  return value;
}

export function validateMatch(input) {
  if (!isGameMode(input.mode)) {
    throw fail('Chế độ chơi không hợp lệ.');
  }
  if (input.outcome !== 'victory' && input.outcome !== 'defeat') {
    throw fail('Kết quả trận đấu không hợp lệ.');
  }
  return {
    playerName: readName(input.playerName, 'Tên người chơi'),
    mode: input.mode,
    outcome: input.outcome,
    mapReached: readName(input.mapReached, 'Tên map'),
    ...Object.fromEntries(COUNT_FIELDS.map((field) => [field, readCount(input[field], field)])),
    mapScores: input.mapScores.map((map) => ({
      mapName: readName(map.mapName, 'Tên map'),
      resourceScore: map.resourceScore,
      timeFactor: map.timeFactor,
      score: readCount(map.score, 'Điểm map'),
      durationSeconds: readCount(map.durationSeconds, 'Thời gian map'),
    })),
    finishedAt: new Date(),
  };
}
