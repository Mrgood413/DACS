import type { GameMode } from '../sim/gameState';
import { getErrorMessage, readJsonObject } from './http';

export const TOKEN_STORAGE_KEY = 'dacs.token';

export type Standing = { score: number; rank: number };

export type Account = { name: string; standings?: Record<GameMode, Standing | null> };

export function getToken(): string | null {
  return globalThis.localStorage?.getItem(TOKEN_STORAGE_KEY) ?? null;
}

function setToken(token: string | null): void {
  if (token === null) {
    globalThis.localStorage?.removeItem(TOKEN_STORAGE_KEY);
  } else {
    globalThis.localStorage?.setItem(TOKEN_STORAGE_KEY, token);
  }
}

export function authHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function openSession(path: string, name: string, password: string, fallback: string): Promise<Account> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, password }),
  });
  const body = await readJsonObject(response);
  if (!response.ok || typeof body.name !== 'string' || typeof body.token !== 'string') {
    throw new Error(getErrorMessage(body, fallback));
  }
  setToken(body.token);
  return { name: body.name };
}

export function register(name: string, password: string): Promise<Account> {
  return openSession('/api/register', name, password, 'Không thể đăng ký.');
}

export function login(name: string, password: string): Promise<Account> {
  return openSession('/api/login', name, password, 'Không thể đăng nhập.');
}

export async function restoreSession(): Promise<Account | null> {
  if (!getToken()) {
    return null;
  }
  const response = await fetch('/api/me', { headers: authHeaders() });
  if (response.status === 401) {
    setToken(null);
    return null;
  }
  const body = await readJsonObject(response);
  return response.ok && typeof body.name === 'string' 
    ? { name: body.name, standings: body.standings as Account['standings'] }
    : null;
}

export async function logout(): Promise<void> {
  const headers = authHeaders();
  setToken(null);
  await fetch('/api/logout', { method: 'POST', headers }).catch(() => undefined);
}
