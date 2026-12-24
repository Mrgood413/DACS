export function readObject(value: unknown, label: string, allowedKeys?: string[]): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} phải là một object.`);
  }
  const unknownKey = allowedKeys && Object.keys(value).find((key) => !allowedKeys.includes(key));
  if (unknownKey !== undefined) {
    throw new Error(`${label} có khóa lạ "${unknownKey}".`);
  }
  return value as Record<string, unknown>;
}

export function readArray(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`${label} phải là danh sách không rỗng.`);
  }
  return value;
}

export function readNumber(value: unknown, label: string, min = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min) {
    throw new Error(`${label} phải là số từ ${min} trở lên.`);
  }
  return value;
}

export function readPositive(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} phải là số lớn hơn 0.`);
  }
  return value;
}

export function readPositiveInt(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} phải là số nguyên dương.`);
  }
  return value;
}
