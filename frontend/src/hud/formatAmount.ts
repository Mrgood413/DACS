const UNITS: [number, string][] = [
  [1_000_000_000, 'b'],
  [1_000_000, 'm'],
  [1_000, 'k'],
];

export function formatAmount(amount: number): string {
  for (const [size, suffix] of UNITS) {
    if (amount >= size) {
      return `${Math.floor(amount / (size / 10)) / 10}${suffix}`;
    }
  }
  return String(amount);
}
