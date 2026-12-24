import assert from 'node:assert/strict';
import test from 'node:test';
import { BSON } from 'mongodb';
import { validateMatch } from '../src/validateMatch.js';

const validMatch = {
  playerName: '  Kỹ sư  ',
  mode: 'survival',
  outcome: 'victory',
  mapsCompleted: 1,
  mapReached: 'map-1',
  waveReached: 15,
  enemiesDefeated: 4,
  durationSeconds: 900,
  score: 3_001_234_568,
  mapScores: [{ mapName: 'map-1', resourceScore: 5, timeFactor: 0.8, score: 3_001_234_568, durationSeconds: 900 }],
};

test('chuẩn hóa tên, chỉ giữ các trường của kết quả trận', () => {
  const result = validateMatch({ ...validMatch, mapCount: 2 });
  assert.equal(result.playerName, 'Kỹ sư');
  assert.equal(result.mapCount, undefined);
  assert.ok(result.finishedAt instanceof Date);
});

test('từ chối tên trống, chế độ hoặc kết quả sai và số âm', () => {
  for (const wrong of [{ playerName: '  ' }, { mode: 'coop' }, { outcome: 'draw' }, { score: -1 }]) {
    assert.throws(() => validateMatch({ ...validMatch, ...wrong }), { statusCode: 400 });
  }
});

test('số lớn được lưu vào database đúng từng đơn vị, không bị làm gọn', () => {
  const stored = BSON.deserialize(BSON.serialize(validateMatch(validMatch)));
  assert.equal(stored.score, 3_001_234_568);
  assert.deepEqual(stored.mapScores, validMatch.mapScores);
});
