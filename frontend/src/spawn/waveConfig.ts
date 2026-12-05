import type { EnemyKind } from '../config';
import { MATCH_DURATION_SECONDS } from '../config';
import type { EnemyBatchEntry, SpawnGroup, SpawnNodeGroup, Wave } from './types';

export interface WaveTemplate extends Wave {
  id: number;
  interWaveIntervalSeconds: number;
  preWaveDelaySeconds: number;
  interGroupIntervalSeconds: number;
  spawnGroups: SpawnGroup[];
}

export type GreenMapWaveBundle = {
  mapId: string;
  mapFile: string;
  matchDurationSeconds: number;
  waves: WaveTemplate[];
};

const VALID_ENEMY_KINDS = new Set<EnemyKind>(['Bug', 'Tank', 'spider', 'small_spider']);

/**
 * Fallback SpawnNodeGroup dùng cho unit test khi không nạp từ map.json.
 */
export const SPAWN_NODE_GROUPS: SpawnNodeGroup[] = [
  {
    id: 1,
    nodes: [
      {
        id: 1,
        position: { x: 43, y: -1 },
        inwardDirection: { x: 0, y: 1 },
        darkZone: { center: { x: 43, y: -10 }, radius: 6, visual: { color: 0x000000, alpha: 0.8 } },
      },
      {
        id: 2,
        position: { x: 55, y: -1 },
        inwardDirection: { x: 0, y: 1 },
        darkZone: { center: { x: 55, y: -10 }, radius: 6, visual: { color: 0x000000, alpha: 0.8 } },
      },
    ],
    selectionRule: { kind: 'roundRobin' },
  },
];

function makeBatchGroup(
  id: number,
  entries: EnemyBatchEntry[],
  spawnNodeGroupId: number,
): SpawnGroup {
  const totalCount = entries.reduce((sum, entry) => sum + entry.count, 0);
  return {
    id,
    enemyType: entries[0]?.enemyType ?? 'spider',
    totalCount,
    batchSize: totalCount,
    intervalSeconds: 0,
    spawnNodeGroupId,
    entries,
  };
}

/**
 * Tạo lịch 5 wave mặc định cho green-map (dùng chung khi test hoặc fallback):
 * - 3 phút chuẩn bị → Wave 1: 1 spider
 * - 5 phút → Wave 2: 3 spider
 * - 5 phút → Wave 3: 3 spider đợt 1, 4 spider đợt 2
 * - 7 phút → Wave 4: 4 spider + 2 small_spider đợt 1, 8 small_spider + 2 spider đợt 2
 * - 5 phút → Wave 5: 4 spider đợt 1, 4 spider đợt 2, 10 small_spider đợt 3
 * Khoảng cách nghỉ giữa các đợt là 10 giây.
 */
export function createWaveTemplates(spawnNodeGroupId = 1): WaveTemplate[] {
  return [
    {
      id: 1,
      preWaveDelaySeconds: 180,
      interWaveIntervalSeconds: 300,
      interGroupIntervalSeconds: 10,
      spawnGroups: [makeBatchGroup(1, [{ enemyType: 'spider', count: 1 }], spawnNodeGroupId)],
    },
    {
      id: 2,
      preWaveDelaySeconds: 0,
      interWaveIntervalSeconds: 300,
      interGroupIntervalSeconds: 10,
      spawnGroups: [makeBatchGroup(1, [{ enemyType: 'spider', count: 3 }], spawnNodeGroupId)],
    },
    {
      id: 3,
      preWaveDelaySeconds: 0,
      interWaveIntervalSeconds: 420,
      interGroupIntervalSeconds: 10,
      spawnGroups: [
        makeBatchGroup(1, [{ enemyType: 'spider', count: 3 }], spawnNodeGroupId),
        makeBatchGroup(2, [{ enemyType: 'spider', count: 4 }], spawnNodeGroupId),
      ],
    },
    {
      id: 4,
      preWaveDelaySeconds: 0,
      interWaveIntervalSeconds: 300,
      interGroupIntervalSeconds: 10,
      spawnGroups: [
        makeBatchGroup(
          1,
          [
            { enemyType: 'spider', count: 4 },
            { enemyType: 'small_spider', count: 2 },
          ],
          spawnNodeGroupId,
        ),
        makeBatchGroup(
          2,
          [
            { enemyType: 'small_spider', count: 8 },
            { enemyType: 'spider', count: 2 },
          ],
          spawnNodeGroupId,
        ),
      ],
    },
    {
      id: 5,
      preWaveDelaySeconds: 0,
      interWaveIntervalSeconds: 300,
      interGroupIntervalSeconds: 10,
      spawnGroups: [
        makeBatchGroup(1, [{ enemyType: 'spider', count: 4 }], spawnNodeGroupId),
        makeBatchGroup(2, [{ enemyType: 'spider', count: 4 }], spawnNodeGroupId),
        makeBatchGroup(3, [{ enemyType: 'small_spider', count: 10 }], spawnNodeGroupId),
      ],
    },
  ];
}

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} không hợp lệ.`);
  }
  return value as Record<string, unknown>;
}

function readNonNegativeNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`${label} phải là số không âm.`);
  }
  return value;
}

function readPositiveInt(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} phải là số nguyên dương.`);
  }
  return value;
}

/**
 * Ràng buộc file wave.json với spawnnode đã parse từ map.json trong thư mục green-map.
 * Ném lỗi nếu mapId không khớp hoặc wave tham chiếu spawnNodeGroupId không tồn tại trong map.
 */
export function bindWavesToMap(
  rawWaveData: unknown,
  spawnNodeGroups: SpawnNodeGroup[],
  expectedMapId?: string,
): GreenMapWaveBundle {
  const data = asObject(rawWaveData, 'Dữ liệu wave');
  const mapId = typeof data.mapId === 'string' && data.mapId.trim() !== '' ? data.mapId : '';
  const mapFile = typeof data.mapFile === 'string' && data.mapFile.trim() !== '' ? data.mapFile : '';
  if (!mapId || !mapFile) {
    throw new Error('File wave thiếu liên kết mapId hoặc mapFile.');
  }
  if (expectedMapId !== undefined && mapId !== expectedMapId) {
    throw new Error(`Wave mapId="${mapId}" không khớp với mapId="${expectedMapId}" của bản đồ.`);
  }
  if (spawnNodeGroups.length === 0) {
    throw new Error('Bản đồ không có spawnnode nào để gắn wave.');
  }

  const validGroupIds = new Set(
    spawnNodeGroups.filter((group) => group.nodes.length > 0).map((group) => group.id),
  );
  const defaultSpawnGroupId =
    typeof data.spawnNodeGroupId === 'number' && Number.isInteger(data.spawnNodeGroupId)
      ? data.spawnNodeGroupId
      : spawnNodeGroups[0].id;

  const defaultInterBatch =
    data.interBatchIntervalSeconds !== undefined
      ? readNonNegativeNumber(data.interBatchIntervalSeconds, 'interBatchIntervalSeconds')
      : 10;

  const matchDurationSeconds =
    data.matchDurationSeconds !== undefined
      ? readPositiveInt(data.matchDurationSeconds, 'matchDurationSeconds')
      : MATCH_DURATION_SECONDS;

  if (!Array.isArray(data.waves) || data.waves.length === 0) {
    throw new Error('Danh sách waves trong file cấu hình không được rỗng.');
  }

  const waves: WaveTemplate[] = data.waves.map((rawWave, waveIdx) => {
    const waveObj = asObject(rawWave, `Wave #${waveIdx + 1}`);
    const waveId = readPositiveInt(waveObj.id, `id của wave #${waveIdx + 1}`);
    const preWaveDelaySeconds = readNonNegativeNumber(
      waveObj.preWaveDelaySeconds ?? 0,
      `preWaveDelaySeconds của wave ${waveId}`,
    );
    const interWaveIntervalSeconds = readNonNegativeNumber(
      waveObj.interWaveIntervalSeconds ?? 300,
      `interWaveIntervalSeconds của wave ${waveId}`,
    );
    const interGroupIntervalSeconds = readNonNegativeNumber(
      waveObj.interGroupIntervalSeconds ?? defaultInterBatch,
      `interGroupIntervalSeconds của wave ${waveId}`,
    );

    if (!Array.isArray(waveObj.batches) || waveObj.batches.length === 0) {
      throw new Error(`Wave ${waveId} phải có ít nhất một đợt (batches).`);
    }

    const spawnGroups: SpawnGroup[] = waveObj.batches.map((rawBatch, batchIdx) => {
      const batchObj = asObject(rawBatch, `Đợt #${batchIdx + 1} của wave ${waveId}`);
      const batchId = readPositiveInt(batchObj.id ?? batchIdx + 1, `id đợt của wave ${waveId}`);
      const spawnNodeGroupId =
        typeof batchObj.spawnNodeGroupId === 'number' && Number.isInteger(batchObj.spawnNodeGroupId)
          ? batchObj.spawnNodeGroupId
          : defaultSpawnGroupId;

      if (!validGroupIds.has(spawnNodeGroupId)) {
        throw new Error(
          `Wave ${waveId} đợt ${batchId} tham chiếu spawnNodeGroupId=${spawnNodeGroupId} không có trong layer spawnnode của map.`,
        );
      }

      if (!Array.isArray(batchObj.enemies) || batchObj.enemies.length === 0) {
        throw new Error(`Wave ${waveId} đợt ${batchId} phải có danh sách kẻ địch.`);
      }

      const entries: EnemyBatchEntry[] = batchObj.enemies.map((rawEnemy, enemyIdx) => {
        const enemyObj = asObject(rawEnemy, `Enemy #${enemyIdx + 1} của wave ${waveId} đợt ${batchId}`);
        const enemyType = enemyObj.enemyType;
        if (typeof enemyType !== 'string' || !VALID_ENEMY_KINDS.has(enemyType as EnemyKind)) {
          throw new Error(`Loại kẻ địch không hợp lệ "${String(enemyType)}" trong wave ${waveId}.`);
        }
        const count = readPositiveInt(enemyObj.count, `Số lượng địch trong wave ${waveId} đợt ${batchId}`);
        return { enemyType: enemyType as EnemyKind, count };
      });

      return makeBatchGroup(batchId, entries, spawnNodeGroupId);
    });

    return {
      id: waveId,
      preWaveDelaySeconds,
      interWaveIntervalSeconds,
      interGroupIntervalSeconds,
      spawnGroups,
    };
  });

  return {
    mapId,
    mapFile,
    matchDurationSeconds,
    waves,
  };
}
