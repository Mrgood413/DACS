import assert from 'node:assert/strict';
import test from 'node:test';
import { BSON } from 'mongodb';
import { validateMatch } from '../src/validateMatch.js';

const validMatch = {
  playerName: '  Kỹ sư  ',
  outcome: 'victory',
  durationSeconds: 900,
  resources: { copper: 12, iron: 7 },
  waveReached: 3,
  enemiesDefeated: 4,
};

test('chuẩn hóa tên và tính điểm bằng tổng tài nguyên', () => {
  const result = validateMatch(validMatch);
  assert.equal(result.playerName, 'Kỹ sư');
  assert.equal(result.score, 19);
  assert.ok(result.finishedAt instanceof Date);
});

test('từ chối tên trống, kết quả sai và tài nguyên âm', () => {
  assert.throws(() => validateMatch({ ...validMatch, playerName: '  ' }), { statusCode: 400 });
  assert.throws(() => validateMatch({ ...validMatch, outcome: 'draw' }), { statusCode: 400 });
  assert.throws(
    () => validateMatch({ ...validMatch, resources: { copper: -1, iron: 0 } }),
    { statusCode: 400 },
  );
});

test('số lớn được lưu vào database đúng từng đơn vị, không bị làm gọn', () => {
  const record = validateMatch({ ...validMatch, resources: { copper: 1_234_567, iron: 3_000_000_001 } });
  const stored = BSON.deserialize(BSON.serialize(record));
  assert.deepEqual(stored.resources, { copper: 1_234_567, iron: 3_000_000_001 });
  assert.equal(stored.score, 3_001_234_568);
});
