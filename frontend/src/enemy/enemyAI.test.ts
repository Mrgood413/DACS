import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILDING_IRON_WALL, ENEMY_BULLET, getEnemyStat, UNIT_ANT } from '../config';
import type { Bullet, Entity, EnvironmentMap, Point } from '../types';
import { updateEnemyAI } from './enemyAI';

vi.mock('../pathfinding/findPath', () => ({
  getBlockingBuildingAt: vi.fn(),
}));
vi.mock('../pathfinding/findRoute', () => ({
  findRoute: vi.fn(),
}));
import { getBlockingBuildingAt } from '../pathfinding/findPath';
import { findRoute } from '../pathfinding/findRoute';

const mockedFindRoute = findRoute as ReturnType<typeof vi.fn>;
const mockedGetBlockingBuildingAt = getBlockingBuildingAt as ReturnType<typeof vi.fn>;

function makeCore(id = 1, x = 10, y = 10, hp = 100): Entity {
  return {
    id,
    type: 1,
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
    type: 9,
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
    mockedFindRoute.mockReturnValue(null);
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
    mockedFindRoute.mockReturnValue(fakePath);

    updateEnemyAI(enemy, [core, enemy], map, 0.016);

    expect(enemy.enemyState).toBe('moving');
    expect(enemy.enemyPath).toEqual(fakePath);
    expect(enemy.enemyPathIndex).toBe(0);
  });

  it('seeking: không tìm được đường → vẫn seeking', () => {
    const enemy = makeEnemy(2, 0, 0, 'seeking');
    const core = makeCore();
    const map = makeEmptyMap();

    updateEnemyAI(enemy, [core, enemy], map, 0.016);

    expect(enemy.enemyState).toBe('seeking');
    expect(enemy.enemyPath).toEqual([]);
  });

  it('seeking: công trình chắn ngay ô kế tiếp trên đường → tấn công nó', () => {
    const enemy = makeEnemy(2, 5, 4, 'seeking');
    const core = makeCore(1, 5, 10);
    const wall = makeWall(3, 5, 5);
    mockedFindRoute.mockReturnValue([{ x: 5, y: 5 }, { x: 5, y: 10 }]);
    mockedGetBlockingBuildingAt.mockImplementation((_entities, x, y) => (x === 5 && y === 5 ? wall : undefined));

    updateEnemyAI(enemy, [core, enemy, wall], makeEmptyMap(), 0.1);

    expect(enemy.enemyTargetId).toBe(wall.id);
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

  it('moving: có công trình mới chắn ô kế tiếp, không còn lối khác → dừng lại phá', () => {
    const enemy = makeEnemy(2, 0, 0, 'moving');
    enemy.enemyPath = [{ x: 1, y: 0 }, { x: 2, y: 0 }];
    const core = makeCore();
    const newWall = makeWall(5, 1, 0, 100);
    mockedGetBlockingBuildingAt.mockReturnValue(newWall);

    updateEnemyAI(enemy, [core, enemy, newWall], makeEmptyMap(), 0.5);

    expect(enemy.enemyState).toBe('attacking');
    expect(enemy.enemyTargetId).toBe(newWall.id);
    expect(enemy.x).toBe(0);
  });

  it('moving: có công trình mới chắn nhưng còn lối khác → đổi đường đi vòng, không phá', () => {
    const enemy = makeEnemy(2, 0, 0, 'moving');
    enemy.enemyPath = [{ x: 1, y: 0 }, { x: 2, y: 0 }];
    const newWall = makeWall(5, 1, 0, 100);
    const detour = [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }];
    mockedGetBlockingBuildingAt.mockImplementation((_entities, x, y) => (x === 1 && y === 0 ? newWall : undefined));
    mockedFindRoute.mockReturnValue(detour);

    updateEnemyAI(enemy, [makeCore(), enemy, newWall], makeEmptyMap(), 0.1);

    expect(enemy.enemyState).toBe('moving');
    expect(enemy.enemyPath).toEqual(detour);
    expect(newWall.hp).toBe(100);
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

  it('moving: công trình ở xa trên đường → cứ đi tới, tới sát mới phá', () => {
    const enemy = makeEnemy(2, 0, 0, 'moving');
    enemy.enemyPath = [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }];
    const core = makeCore();
    const wall = makeWall(5, 2, 0, 100);
    const entities = [core, enemy, wall];
    mockedGetBlockingBuildingAt.mockImplementation((_entities, x, y) => (x === 2 && y === 0 ? wall : undefined));

    updateEnemyAI(enemy, entities, makeEmptyMap(), 0.1);
    expect(enemy.enemyState).toBe('moving');
    for (let i = 0; i < 10; i++) {
      updateEnemyAI(enemy, entities, makeEmptyMap(), 0.1);
    }
    expect(enemy.x).toBe(1);
    expect(enemy.enemyState).toBe('attacking');
    expect(enemy.enemyTargetId).toBe(wall.id);
  });

  it('kiến: dừng cách nhà chính 8 ô rồi bắn đạn; tường đá che thì phải đi tiếp', () => {
    const makeAnt = (): Entity => ({ ...makeEnemy(2, 2, 11, 'moving'), type: UNIT_ANT, enemyPath: [{ x: 3, y: 11 }] });
    const core = makeCore(1, 10, 10);
    const bullets: Bullet[] = [];
    const ant = makeAnt();
    updateEnemyAI(ant, [core, ant], makeEmptyMap(), 0.1, bullets);
    expect(ant.enemyState).toBe('attacking');
    updateEnemyAI(ant, [core, ant], makeEmptyMap(), getEnemyStat(UNIT_ANT).delayattack, bullets);
    expect(bullets).toHaveLength(1);
    expect(bullets[0]).toMatchObject({ targetId: core.id, style: ENEMY_BULLET, damage: 20 });
    expect(core.hp).toBe(100);

    const map = makeEmptyMap();
    map.wall[11 * map.width + 6] = 1;
    const hidden = makeAnt();
    updateEnemyAI(hidden, [core, hidden], map, 0.1, bullets);
    expect(hidden.enemyState).toBe('moving');
  });
});
