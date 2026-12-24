import { describe, expect, it } from 'vitest';
import { formatDuration, getMapScoreCells } from './createResultModal';

describe('màn kết quả', () => {
  it('hiện thời gian dạng phút:giây', () => {
    expect([0, 65, 3600].map(formatDuration)).toEqual(['0:00', '1:05', '60:00']);
  });

  it('mỗi map một dòng: tên, tài nguyên, thời gian kèm hệ số, điểm', () => {
    expect(
      getMapScoreCells({ mapName: 'map-1', resourceScore: 500, timeFactor: 0.8, score: 1200, durationSeconds: 1800 }),
    ).toEqual(['map-1', 'Tài nguyên 500', 'Thời gian 30:00 (×0.80)', '1.2k điểm']);
  });
});
