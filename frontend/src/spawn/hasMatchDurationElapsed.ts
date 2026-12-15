export function hasMatchDurationElapsed(elapsedSeconds: number, durationSeconds: number): boolean {
  return (
    Number.isFinite(elapsedSeconds) &&
    Number.isFinite(durationSeconds) &&
    elapsedSeconds >= 0 &&
    durationSeconds >= 0 &&
    elapsedSeconds >= durationSeconds
  );
}
