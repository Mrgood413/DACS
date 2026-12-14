import { describe, expect, it } from 'vitest';
import { getCycleWave } from './getCycleWave';
import type { SpawnGroup, Wave } from './types';

const group = (id: number, totalCount: number) => ({ id, totalCount }) as SpawnGroup;
const waves = [
  { id: 1, spawnGroups: [group(1, 1), group(2, 2)] },
  { id: 2, spawnGroups: [group(1, 3), group(2, 4), group(3, 5)] },
] as Wave[];
/** Số con của từng nhóm, theo thứ tự spawn. */
const counts = (cycle: number) => waves.map((_, i) => getCycleWave(waves, i, cycle).spawnGroups.map((g) => g.totalCount));

describe('getCycleWave', () => {
  it('vòng đầu giữ nguyên, mỗi cycle chèn thêm bản sao của một nhóm theo thứ tự', () => {
    expect(counts(0)).toEqual([[1, 2], [3, 4, 5]]);
    expect(counts(1)).toEqual([[1, 1, 2], [3, 4, 5]]);
    expect(counts(3)).toEqual([[1, 1, 2, 2], [3, 3, 4, 5]]);
  });

  it('hết danh sách thì quay lại nhóm đầu, id không trùng và lịch gốc không đổi', () => {
    expect(counts(6)).toEqual([[1, 1, 1, 2, 2], [3, 3, 4, 4, 5, 5]]);
    expect(getCycleWave(waves, 1, 6).spawnGroups.map((g) => g.id)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(waves[1].spawnGroups).toHaveLength(3);
  });
});
