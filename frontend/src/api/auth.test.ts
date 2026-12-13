import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authHeaders, login, logout, restoreSession, TOKEN_STORAGE_KEY } from './auth';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('API tài khoản', () => {
  it('đăng nhập lưu token, đăng xuất xóa token', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ name: 'Pilot', token: 'abc' })));
    await expect(login('pilot', 'secret123')).resolves.toEqual({ name: 'Pilot' });
    expect(authHeaders()).toEqual({ Authorization: 'Bearer abc' });
    await logout();
    expect(authHeaders()).toEqual({});
  });

  it('báo lỗi của backend khi sai mật khẩu', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ error: 'Sai tên tài khoản hoặc mật khẩu.' }, 401)));
    await expect(login('pilot', 'wrong-pass')).rejects.toThrow('Sai tên tài khoản hoặc mật khẩu.');
  });

  it('xóa token khi phiên đã hết hiệu lực', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'old');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ error: 'x' }, 401)));
    await expect(restoreSession()).resolves.toBeNull();
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });
});
