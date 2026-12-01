/**
 * Lấy chỉ số wave tiếp theo, quay lại đầu lịch khi đã hết wave.
 * @param currentIndex Chỉ số wave hiện tại.
 * @param totalWaves Tổng số wave trong lịch.
 * @returns Chỉ số wave kế tiếp, hoặc 0 khi lịch rỗng.
 */
export function getNextWaveIndex(currentIndex: number, totalWaves: number): number {
  if (!Number.isInteger(totalWaves) || totalWaves <= 0 || !Number.isInteger(currentIndex)) {
    return 0;
  }
  return ((currentIndex + 1) % totalWaves + totalWaves) % totalWaves;
}
