import type { Wave } from './types';

export function getCycleWave(waves: Wave[], waveIndex: number, cycle: number): Wave {
  const totalGroups = waves.reduce((sum, wave) => sum + wave.spawnGroups.length, 0);
  const offset = waves.slice(0, waveIndex).reduce((sum, wave) => sum + wave.spawnGroups.length, 0);
  const wave = waves[waveIndex];
  const spawnGroups = wave.spawnGroups.flatMap((group, index) => {
    const extra = Math.floor(cycle / totalGroups) + (offset + index < cycle % totalGroups ? 1 : 0);
    return Array.from({ length: 1 + extra }, () => group);
  });
  return { ...wave, spawnGroups: spawnGroups.map((group, index) => ({ ...group, id: index + 1 })) };
}
