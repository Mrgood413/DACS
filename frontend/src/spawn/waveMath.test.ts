import { describe, expect, it } from 'vitest';
import { parseDifficulty, parseScriptMap } from './parseScriptMap';
import { allocateWave, getGrowthScale, getUnitCount } from './waveMath';

const RAW = {
  wavespawn: {
    spawngroup: [
      { typeunit: 'spider', begin: 1, space: 1, amount: 1, scaling: 2, max: 12 },
      { typeunit: 'small_spider', begin: 4, space: 2, amount: 2, scaling: 1, max: 20 },
    ],
    spawnnode: [
      { node: 1, take: 60 },
      { node: 2, take: 40 },
      { node: 3, begin: 10, space: 5, take: 50 },
    ],
    waveend: { number: 30 },
  },
  wavetime: { first: 120, space: 90 },
  score: { par: 3000 },
};
const DIFFICULTY = parseDifficulty({
  spider: {
    hp: { begin: 2, space: 2, add: 10, cap: 300 },
    damage: { begin: 3, space: 3, add: 10, cap: 100 },
    max: { begin: 5, space: 5, add: 1, cap: 20 },
  },
});

function withNodes(spawnnode: unknown[]) {
  return parseScriptMap({ ...RAW, wavespawn: { ...RAW.wavespawn, spawnnode } }, 3);
}

describe('tính quái mỗi wave', () => {
  const script = parseScriptMap(RAW, 3);

  it('số quái theo begin, space, scaling và max', () => {
    const [spider, small] = script.groups;
    expect([1, 2, 3, 10].map((wave) => getUnitCount(spider, {}, wave))).toEqual([1, 1, 2, 5]);
    expect([3, 4, 5, 6, 10].map((wave) => getUnitCount(small, {}, wave))).toEqual([0, 2, 0, 4, 8]);
    expect(getUnitCount(spider, {}, 100)).toBe(12);
    expect([10, 100].map((wave) => getUnitCount({ ...spider, amount: 99 }, DIFFICULTY, wave))).toEqual([14, 20]);
  });

  it('máu và sát thương tăng theo bậc, dừng ở cap', () => {
    const rules = DIFFICULTY.spider;
    expect([1, 2, 10, 1000].map((wave) => getGrowthScale(rules?.hp, wave))).toEqual([1, 1.1, 1.5, 4]);
    expect([2, 10].map((wave) => getGrowthScale(rules?.damage, wave))).toEqual([1, 1.3]);
    expect(getGrowthScale(undefined, 50)).toBe(1);
  });

  it('chia node đúng ví dụ wave 10: con lẻ bù cho node thiếu nhiều nhất', () => {
    const units = (spider: number, small: number) => [
      { unit: 'spider', count: spider },
      { unit: 'small_spider', count: small },
    ];
    expect(allocateWave(script, {}, 10)).toEqual([
      { nodeNumber: 1, units: units(2, 3) },
      { nodeNumber: 2, units: units(1, 3) },
      { nodeNumber: 3, units: units(2, 2) },
    ]);
  });

  it('tổng mỗi loại luôn đúng ở mọi wave', () => {
    for (let wave = 1; wave <= 60; wave++) {
      const allocation = allocateWave(script, DIFFICULTY, wave);
      for (const group of script.groups) {
        const sent = allocation.flatMap((node) => node.units).filter((entry) => entry.unit === group.unit);
        expect(sent.reduce((sum, entry) => sum + entry.count, 0)).toBe(getUnitCount(group, DIFFICULTY, wave));
      }
    }
  });

  it('take bỏ trống chia đều phần còn lại', () => {
    const counts = (node: unknown[]) =>
      allocateWave({ ...withNodes(node), groups: [{ ...script.groups[0], amount: 10, scaling: null }] }, {}, 1).map(
        (entry) => entry.units[0]?.count ?? 0,
      );
    expect(counts([{ node: 1 }, { node: 2 }])).toEqual([5, 5]);
    expect(counts([{ node: 1, take: 60 }, { node: 2 }, { node: 3 }])).toEqual([6, 2, 2]);
  });
});

describe('đọc scriptmap và difficulty', () => {
  it('báo lỗi rõ khi cấu hình sai', () => {
    expect(() => withNodes([{ node: 4 }])).toThrow('map chỉ có 3 khung');
    expect(() => withNodes([{ node: 1 }, { node: 1 }])).toThrow('bị trùng');
    expect(() => withNodes([{ node: 1, begin: 3 }])).toThrow('Wave 1 không có spawnnode');
    expect(() => withNodes([{ node: 1, tke: 3 }])).toThrow('khóa lạ "tke"');
    expect(parseScriptMap({ ...RAW, startlevel: 10 }, 3).startLevel).toBe(10);
    expect(() => parseDifficulty({ bee: {} })).toThrow('không có đơn vị "bee"');
  });
});
