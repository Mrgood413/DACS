/** Đọc phản hồi JSON của backend; báo lỗi rõ ràng khi nội dung không phải object JSON. */
export async function readJsonObject(response: Response): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Backend phản hồi không hợp lệ (HTTP ${response.status}).`);
    }
    throw error;
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error(`Backend phản hồi không hợp lệ (HTTP ${response.status}).`);
  }
  return body as Record<string, unknown>;
}

export function getErrorMessage(body: Record<string, unknown>, fallback: string): string {
  return typeof body.error === 'string' ? body.error : fallback;
}
