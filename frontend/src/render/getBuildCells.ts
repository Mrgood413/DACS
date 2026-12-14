import type { Point } from '../types';

/**
 * Các ô nhỏ đã đắp xong, theo đúng thứ tự: hàng dưới trước, hàng sau quét ngược chiều hàng trước
 * nên điểm hàn đi liền mạch.
 * @param count Số ô đã đắp.
 * @param columns Số ô theo chiều ngang.
 * @param rows Số ô theo chiều dọc.
 * @returns Toạ độ (cột, hàng) của từng ô, hàng 0 ở trên cùng.
 */
export function getBuildCells(count: number, columns: number, rows: number): Point[] {
  return Array.from({ length: Math.max(0, Math.min(count, columns * rows)) }, (_, index) => {
    const fromBottom = Math.floor(index / columns);
    const step = index % columns;
    return { x: fromBottom % 2 === 0 ? step : columns - 1 - step, y: rows - 1 - fromBottom };
  });
}
