import type { Wave } from './types';

/**
 * Wave dùng cho một cycle của Endless: mỗi cycle mới chọn thêm một SpawnGroup (lần lượt Wave 1 nhóm 1, 2...
 * rồi Wave 2..., hết thì quay lại) và chèn thêm một bản sao ngay sau nhóm đó. Các bản sao ra cách nhau
 * theo interGroupIntervalSeconds như mọi nhóm khác.
 * @param waves Lịch wave gốc (không bị sửa).
 * @param waveIndex Wave cần lấy.
 * @param cycle Số cycle đã qua; 0 là vòng đầu, giữ nguyên cấu hình map.
 * @returns Bản wave mới; nhóm được đánh lại id để mỗi bản sao có tiến độ spawn riêng.
 */
export function getCycleWave(waves: Wave[], waveIndex: number, cycle: number): Wave {
  const totalGroups = waves.reduce((sum, wave) => sum + wave.spawnGroups.length, 0);
  // Vị trí của nhóm đầu tiên thuộc wave này trong danh sách gộp mọi wave.
  const offset = waves.slice(0, waveIndex).reduce((sum, wave) => sum + wave.spawnGroups.length, 0);
  const wave = waves[waveIndex];
  const spawnGroups = wave.spawnGroups.flatMap((group, index) => {
    const extra = Math.floor(cycle / totalGroups) + (offset + index < cycle % totalGroups ? 1 : 0);
    return Array.from({ length: 1 + extra }, () => group);
  });
  return { ...wave, spawnGroups: spawnGroups.map((group, index) => ({ ...group, id: index + 1 })) };
}
