export function getDirectionBetween(fromX: number, fromY: number, toX: number, toY: number): number {
  const dx = toX - fromX;
  const dy = toY - fromY;
  if (dx === 1 && dy === 0) {
    return 1;
  }
  if (dx === -1 && dy === 0) {
    return 3;
  }
  if (dx === 0 && dy === 1) {
    return 2;
  }
  if (dx === 0 && dy === -1) {
    return 0;
  }
  return -1;
}
