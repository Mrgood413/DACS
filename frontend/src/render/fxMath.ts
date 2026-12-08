import type { Graphics } from 'pixi.js';

/** Bộ sinh số giả ngẫu nhiên có hạt giống (mulberry32) để hiệu ứng vẽ lại được y hệt theo thời gian. */
export function mulberry32(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function smoothstep(value: number): number {
  const p = clamp01(value);
  return p * p * (3 - 2 * p);
}

/**
 * Quầng sáng tròn mờ dần ra ngoài, xấp xỉ radial gradient bằng 4 hình tròn chồng lên nhau
 * (rẻ hơn nhiều so với tạo gradient mỗi khung hình). alpha là độ đậm ở tâm.
 */
export function drawGlow(graphics: Graphics, x: number, y: number, radius: number, color: number, alpha: number): void {
  if (alpha <= 0.005 || radius <= 0) {
    return;
  }
  for (const [size, share] of [
    [1, 0.14],
    [0.7, 0.2],
    [0.45, 0.28],
    [0.22, 0.38],
  ]) {
    graphics.circle(x, y, radius * size).fill({ color, alpha: alpha * share });
  }
}
