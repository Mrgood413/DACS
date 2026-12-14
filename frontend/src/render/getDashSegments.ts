/** Một đoạn thẳng [x0, y0, x1, y1]. */
export type Segment = [number, number, number, number];

const DASH = 4;
const PERIOD = DASH * 2;

/**
 * Cắt viền hình chữ nhật (góc trên-trái ở (0, 0)) thành các vạch đứt, chạy theo chiều kim đồng hồ.
 * @param offset Vạch dịch đi bấy nhiêu pixel dọc theo viền.
 */
export function getDashSegments(width: number, height: number, offset: number): Segment[] {
  // Bốn cạnh: điểm đầu, hướng đi, độ dài.
  const sides = [
    [0, 0, 1, 0, width],
    [width, 0, 0, 1, height],
    [width, height, -1, 0, width],
    [0, height, 0, -1, height],
  ];
  const perimeter = 2 * (width + height);
  const segments: Segment[] = [];
  for (let start = (((offset % PERIOD) + PERIOD) % PERIOD) - PERIOD; start < perimeter; start += PERIOD) {
    let base = 0;
    for (const [x, y, dx, dy, length] of sides) {
      // Vạch đi qua góc thì tách thành hai đoạn, mỗi đoạn một cạnh.
      const from = Math.max(start, base) - base;
      const to = Math.min(start + DASH, base + length) - base;
      if (to > from) {
        segments.push([x + dx * from, y + dy * from, x + dx * to, y + dy * to]);
      }
      base += length;
    }
  }
  return segments;
}
