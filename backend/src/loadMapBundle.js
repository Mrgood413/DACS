import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

function getTiledProperty(entity, name) {
  if (!entity || !Array.isArray(entity.properties)) {
    return undefined;
  }
  const prop = entity.properties.find((item) => item && item.name === name);
  return prop?.value;
}

/**
 * Đọc và kiểm tra cặp file map.json + wave.json trong cùng thư mục bản đồ (ví dụ: green-map).
 * Hai file phụ thuộc chéo nhau: map khai báo mapId/waveFile và lớp spawnnode,
 * còn wave khai báo mapId/mapFile và tham chiếu đúng spawnNodeGroupId có trong map.
 * @param {string | URL} bundleDir Đường dẫn thư mục chứa map.json và file wave.
 * @returns {Promise<{ mapData: object, waveData: object }>}
 */
export async function loadMapBundle(bundleDir) {
  const dirPath = bundleDir instanceof URL ? fileURLToPath(bundleDir) : bundleDir;
  const mapFileName = 'map.json';
  const mapData = JSON.parse(await readFile(join(dirPath, mapFileName), 'utf8'));

  const mapId = getTiledProperty(mapData, 'mapId');
  const waveFileName = getTiledProperty(mapData, 'waveFile');
  if (typeof mapId !== 'string' || mapId.trim() === '') {
    throw new Error('Map thiếu thuộc tính "mapId" để liên kết với cấu hình wave.');
  }
  if (typeof waveFileName !== 'string' || waveFileName.trim() === '') {
    throw new Error('Map thiếu thuộc tính "waveFile" để trỏ tới file wave.');
  }

  const layers = Array.isArray(mapData.layers) ? mapData.layers : [];
  const spawnLayer = layers.find((layer) => layer && layer.name === 'spawnnode');
  if (!spawnLayer || spawnLayer.type !== 'objectgroup' || !Array.isArray(spawnLayer.objects) || spawnLayer.objects.length === 0) {
    throw new Error(`Map "${mapId}" thiếu layer objectgroup "spawnnode" hoặc chưa có khung spawn.`);
  }

  const spawnIds = new Set(
    spawnLayer.objects
      .map((obj) => getTiledProperty(obj, 'spawnNodeGroupId') ?? obj?.id)
      .filter((id) => Number.isInteger(id)),
  );
  if (spawnIds.size === 0) {
    throw new Error(`Layer "spawnnode" của map "${mapId}" không có spawn node hợp lệ.`);
  }

  const waveData = JSON.parse(await readFile(join(dirPath, waveFileName), 'utf8'));
  if (waveData?.mapId !== mapId || waveData?.mapFile !== mapFileName) {
    throw new Error(`File "${waveFileName}" không khớp mapId="${mapId}" / mapFile="${mapFileName}".`);
  }
  if (!Array.isArray(waveData.waves) || waveData.waves.length === 0) {
    throw new Error(`File "${waveFileName}" phải có ít nhất một wave.`);
  }

  for (const wave of waveData.waves) {
    if (!Array.isArray(wave.batches) || wave.batches.length === 0) {
      throw new Error(`Wave ${wave?.id ?? '?'} thiếu danh sách đợt (batches).`);
    }
    for (const batch of wave.batches) {
      const targetSpawnId = batch.spawnNodeGroupId ?? waveData.spawnNodeGroupId;
      if (!spawnIds.has(targetSpawnId)) {
        throw new Error(
          `Wave ${wave.id} batch ${batch.id} tham chiếu spawnNodeGroupId=${targetSpawnId} không tồn tại trong "${mapFileName}".`,
        );
      }
    }
  }

  return { mapData, waveData };
}
