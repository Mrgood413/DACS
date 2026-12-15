export function getNextWaveIndex(currentIndex: number, totalWaves: number): number {
  if (!Number.isInteger(totalWaves) || totalWaves <= 0 || !Number.isInteger(currentIndex)) {
    return 0;
  }
  return ((currentIndex + 1) % totalWaves + totalWaves) % totalWaves;
}
