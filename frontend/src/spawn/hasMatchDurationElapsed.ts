/**
 * Kiểm tra trận đã đạt thời lượng tối đa hay chưa.
 * @param elapsedSeconds Thời gian trận đã chạy.
 * @param durationSeconds Thời lượng trận được cấu hình.
 * @returns true khi thời gian chạy bằng hoặc vượt giới hạn hợp lệ.
 */
export function hasMatchDurationElapsed(elapsedSeconds: number, durationSeconds: number): boolean {
  return (
    Number.isFinite(elapsedSeconds) &&
    Number.isFinite(durationSeconds) &&
    elapsedSeconds >= 0 &&
    durationSeconds >= 0 &&
    elapsedSeconds >= durationSeconds
  );
}
