import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILDING_IRON_WALL } from '../config';
import type { Entity, EnvironmentMap, Point } from '../types';
import { updateEnemyAI } from './enemyAI';

// Mock findPath để kiểm soát việc tìm đường.
vi.mock('../pathfinding/findPath', () => ({
  findPath: vi.fn(),
  findWeakestBreakPath: vi.fn(),
  getBlockingBuildingAt: vi.fn(),
}));
import { findPath, findWeakestBreakPath, getBlockingBuildingAt } from '../pathfinding/findPath';

const mockedFindPath = findPath as ReturnType<typeof vi.fn>;
const mockedFindWeakestBreakPath = findWeakestBreakPath as ReturnType<typeof vi.fn>;
const mockedGetBlockingBuildingAt = getBlockingBuildingAt as ReturnType<typeof vi.fn>;

function makeCore(id = 1, x = 10, y = 10, hp = 100): Entity {
  return {
    id,
    type: 1, // BUILDING_CORE
    x,
    y,
    width: 3,
    height: 3,
    rotation: 0,
    hp,
    maxHp: 100,
    constructing: false,
  };
}

function makeWall(id: number, x: number, y: number, hp = 100): Entity {
  return {
    id,
    type: BUILDING_IRON_WALL,
    x,
    y,
    width: 1,
    height: 1,
    rotation: 0,
    hp,
    maxHp: 100,
    constructing: false,
  };
}

function makeEnemy(
  id = 2,
  x = 0,
  y = 0,
  state: 'spawning' | 'entering' | 'seeking' | 'moving' | 'attacking' = 'spawning',
): Entity {
  return {
    id,
    type: 9, // UNIT_BUG
    x,
    y,
    width: 1,
    height: 1,
    rotation: 0,
    hp: 30,
    maxHp: 30,
    constructing: false,
    enemyState: state,
    enemyTargetId: 1,
    enemyPath: [],
    enemyPathIndex: 0,
    enemyLastAttackTime: 0,
    enemySpawnNodeId: 100,
  };
}

function makeEmptyMap(width = 20, height = 20): EnvironmentMap {
  return {
    width,
    height,
    terrain: new Uint8Array(width * height).fill(1),
    wall: new Uint8Array(width * height).fill(0),
  };
}

describe('updateEnemyAI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedFindPath.mockReturnValue(null);
    mockedFindWeakestBreakPath.mockReturnValue(null);
    mockedGetBlockingBuildingAt.mockReturnValue(undefined);
  });

  it('spawning → entering ngay lập tức', () => {
    const enemy = makeEnemy(2, 0, 0, 'spawning');
    const core = makeCore();
    const map = makeEmptyMap();

    updateEnemyAI(enemy, [core, enemy], map, 0.016);

    expect(enemy.enemyState).toBe('entering');
  });

  it('entering: đã trong bản đồ → seeking ngay', () => {
    const enemy = makeEnemy(2, 0, 0, 'entering');
    const core = makeCore();
    const map = makeEmptyMap();

    updateEnemyAI(enemy, [core, enemy], map, 0.016);

    expect(enemy.enemyState).toBe('seeking');
  });

  it('seeking: tìm được đường → moving, thiết lập enemyPath', () => {
    const enemy = makeEnemy(2, 0, 0, 'seeking');
    const core = makeCore();
    const map = makeEmptyMap();
    const fakePath: Point[] = [{ x: 1, y: 0 }, { x: 2, y: 0 }];
    mockedFindPath.mockReturnValue(fakePath);

    updateEnemyAI(enemy, [core, enemy], map, 0.016);

    expect(enemy.enemyState).toBe('moving');
    expect(enemy.enemyPath).toEqual(fakePath);
    expect(enemy.enemyPathIndex).toBe(0);
  });

  it('seeking: không tìm được đường tự do và cũng không có đường phá → vẫn staying seeking', () => {
    const enemy = makeEnemy(2, 0, 0, 'seeking');
    const core = makeCore();
    const map = makeEmptyMap();

    updateEnemyAI(enemy, [core, enemy], map, 0.016);

    expect(enemy.enemyState).toBe('seeking');
    expect(enemy.enemyPath).toEqual([]);
  });

  it('seeking: bị chặn đường tự do → tìm block yếu nhất từ findWeakestBreakPath và chuyển sang tấn công khi sát cạnh', () => {
    const enemy = makeEnemy(2, 5, 4, 'seeking');
    const core = makeCore(1, 5, 10);
    const weakWall = makeWall(3, 5, 5, 20);
    const map = makeEmptyMap();
    mockedFindPath.mockReturnValue(null);
    mockedFindWeakestBreakPath.mockReturnValue({
      path: [{ x: 5, y: 5 }, { x: 5, y: 10 }],
      targetEntity: weakWall,
    });

    updateEnemyAI(enemy, [core, enemy, weakWall], map, 0.1);

    expect(enemy.enemyTargetId).toBe(weakWall.id);
    expect(enemy.enemyState).toBe('attacking');
  });

  it('moving: di chuyển theo path từng ô một', () => {
    const enemy = makeEnemy(2, 0, 0, 'moving');
    enemy.enemyPath = [{ x: 2, y: 0 }];
    enemy.enemyPathIndex = 0;
    const core = makeCore();
    const map = makeEmptyMap();

    updateEnemyAI(enemy, [core, enemy], map, 0.5);

    expect(enemy.x).toBe(1);
    expect(enemy.y).toBe(0);
    expect(enemy.enemyPathIndex).toBe(0);
  });

  it('moving: có công trình mới chặn trên bước tiếp theo → chuyển sang seeking', () => {
    const enemy = makeEnemy(2, 0, 0, 'moving');
    enemy.enemyPath = [{ x: 1, y: 0 }, { x: 2, y: 0 }];
    enemy.enemyPathIndex = 0;
    const core = makeCore();
    const newWall = makeWall(5, 1, 0, 100);
    const map = makeEmptyMap();
    mockedGetBlockingBuildingAt.mockReturnValue(newWall);

    updateEnemyAI(enemy, [core, enemy, newWall], map, 0.5);

    expect(enemy.enemyState).toBe('seeking');
    expect(enemy.x).toBe(0);
  });

  it('moving: đến cuối path → attacking', () => {
    const enemy = makeEnemy(2, 0, 0, 'moving');
    enemy.enemyPath = [{ x: 0.5, y: 0 }];
    enemy.enemyPathIndex = 0;
    const core = makeCore();
    const map = makeEmptyMap();

    updateEnemyAI(enemy, [core, enemy], map, 1);

    expect(enemy.x).toBe(0.5);
    expect(enemy.y).toBe(0);
    expect(enemy.enemyPathIndex).toBe(1);
    expect(enemy.enemyState).toBe('attacking');
  });

  it('attacking: trong tầm 0.5 ô tính từ mép Core và đủ 1 giây → spider trừ 30 hp Core', () => {
    const enemy = makeEnemy(2, 11, 9, 'attacking');
    enemy.enemyLastAttackTime = 0;
    const core = makeCore(1, 10, 10, 100);
    const map = makeEmptyMap();

    updateEnemyAI(enemy, [core, enemy], map, 1);

    expect(core.hp).toBe(70);
    expect(enemy.enemyLastAttackTime).toBe(0);

    updateEnemyAI(enemy, [core, enemy], map, 2);
    expect(core.hp).toBe(10);
  });

  it('attacking: phá block yếu cho tới khi hp về 0 → xoá block khỏi entities và quay lại seeking Core', () => {
    const core = makeCore(1, 10, 10, 100);
    const wall = makeWall(3, 5, 5, 40);
    const enemy = makeEnemy(2, 5, 4, 'attacking');
    enemy.enemyTargetId = wall.id;
    const entities: Entity[] = [core, wall, enemy];
    const map = makeEmptyMap();

    const firstHit = updateEnemyAI(enemy, entities, map, 1);
    expect(firstHit).toBeNull();
    expect(wall.hp).toBe(10);
    expect(enemy.enemyState).toBe('attacking');

    const secondHit = updateEnemyAI(enemy, entities, map, 1);
    expect(secondHit).toBe(wall.id);
    expect(wall.hp).toBe(0);
    expect(entities.find((e) => e.id === wall.id)).toBeUndefined();
    expect(enemy.enemyState).toBe('seeking');
    expect(enemy.enemyTargetId).toBe(core.id);
  });

  it('attacking: trong tầm tấn công nhưng chưa đủ 1 giây → không giảm hp', () => {
    const enemy = makeEnemy(2, 11, 9, 'attacking');
    enemy.enemyLastAttackTime = 0;
    const core = makeCore(1, 10, 10, 100);
    const map = makeEmptyMap();

    updateEnemyAI(enemy, [core, enemy], map, 0.5);

    expect(core.hp).toBe(100);
    expect(enemy.enemyLastAttackTime).toBeCloseTo(0.5);
  });

  it('attacking: đứng chéo góc hoặc xa hơn 0.5 ô → quay lại seeking', () => {
    const enemy = makeEnemy(2, 9, 9, 'attacking');
    enemy.enemyLastAttackTime = 0;
    const core = makeCore(1, 10, 10, 100);
    const map = makeEmptyMap();

    updateEnemyAI(enemy, [core, enemy], map, 0.016);

    expect(enemy.enemyState).toBe('seeking');
  });

  it('không có Core → không làm gì', () => {
    const enemy = makeEnemy(2, 0, 0, 'attacking');
    const map = makeEmptyMap();
    const entities: Entity[] = [enemy];

    updateEnemyAI(enemy, entities, map, 0.016);

    expect(enemy.enemyState).toBe('attacking');
  });

  it('moving: có công trình mới chặn ở ô phía sau trên enemyPath → tính lại đường đi ngay', () => {
    const enemy = makeEnemy(2, 0, 0, 'moving');
    enemy.enemyPath = [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }];
    enemy.enemyPathIndex = 0;
    const core = makeCore();
    const distantWall = makeWall(5, 2, 0, 100);
    const detourPath: Point[] = [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }];
    const map = makeEmptyMap();

    mockedGetBlockingBuildingAt.mockImplementation((_entities, x, y) =>
      x === 2 && y === 0 ? distantWall : undefined,
    );
    mockedFindPath.mockReturnValue(detourPath);

    updateEnemyAI(enemy, [core, enemy, distantWall], map, 0.1);

    expect(enemy.enemyState).toBe('moving');
    expect(enemy.enemyPath).toEqual(detourPath);
    expect(enemy.enemyPathIndex).toBe(0);
  });

  it('moving: đang tiến tới phá tường nhưng phát hiện có đường hở mới tới Core → đổi sang đi vòng tới Core', () => {
    const wall = makeWall(3, 5, 5, 100);
    const enemy = makeEnemy(2, 4.9, 3, 'moving');
    enemy.enemyTargetId = wall.id;
    enemy.enemyPath = [{ x: 5, y: 3 }, { x: 5, y: 4 }, { x: 5, y: 5 }];
    enemy.enemyPathIndex = 0;
    const core = makeCore(1, 5, 10);
    const openPath: Point[] = [{ x: 6, y: 3 }, { x: 6, y: 4 }, { x: 5, y: 10 }];
    const map = makeEmptyMap();

    mockedFindPath.mockReturnValue(openPath);

    updateEnemyAI(enemy, [core, wall, enemy], map, 0.1);

    expect(enemy.enemyTargetId).toBe(core.id);
    expect(enemy.enemyPath).toEqual(openPath);
    expect(enemy.enemyPathIndex).toBe(0);
    expect(enemy.enemyState).toBe('moving');
  });
});
