import { createServer } from 'node:http';
import { isGameMode } from './leaderboard.js';
import { listMaps } from './loadCatalog.js';

const BODY_LIMIT_BYTES = 16 * 1024;

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

async function readJsonBody(request) {
  const chunks = [];
  let byteLength = 0;
  for await (const chunk of request) {
    byteLength += chunk.length;
    if (byteLength > BODY_LIMIT_BYTES) {
      throw Object.assign(new Error('Nội dung gửi lên quá lớn.'), { statusCode: 413 });
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Nội dung JSON không hợp lệ.'), { statusCode: 400 });
  }
}

function readBearerToken(request) {
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.authorization ?? '');
  return match ? match[1] : null;
}

export function createApiServer(matchStore, options = {}) {
  const { catalog } = options;
  const allowedOrigins = new Set(
    (options.allowedOrigin ?? 'http://localhost:3000,http://127.0.0.1:3000')
      .split(',')
      .map((value) => value.trim()),
  );
  return createServer(async (request, response) => {
    const origin = request.headers.origin;
    if (origin && !allowedOrigins.has(origin)) {
      sendJson(response, 403, { error: 'Origin không được phép truy cập API.' });
      return;
    }
    if (origin) {
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Vary', 'Origin');
    }
    if (request.method === 'OPTIONS') {
      response.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      });
      response.end();
      return;
    }

    const url = new URL(request.url ?? '/', 'http://localhost');
    try {
      if (request.method === 'GET' && url.pathname === '/api/health') {
        sendJson(response, 200, { status: 'ok' });
        return;
      }
      if (request.method === 'GET' && url.pathname === '/api/maps') {
        sendJson(response, 200, { maps: listMaps(catalog?.bundles ?? new Map()), modes: catalog?.modes });
        return;
      }
      if (['/api/register', '/api/login', '/api/logout', '/api/me'].includes(url.pathname)) {
        const { accounts } = options;
        if (accounts === undefined) {
          sendJson(response, 503, { error: 'Chức năng tài khoản chưa được cấu hình.' });
          return;
        }
        if (request.method === 'POST' && url.pathname === '/api/register') {
          sendJson(response, 201, await accounts.register(await readJsonBody(request)));
          return;
        }
        if (request.method === 'POST' && url.pathname === '/api/login') {
          sendJson(response, 200, await accounts.login(await readJsonBody(request)));
          return;
        }
        if (request.method === 'POST' && url.pathname === '/api/logout') {
          await accounts.logout(readBearerToken(request));
          sendJson(response, 200, { status: 'ok' });
          return;
        }
        if (request.method === 'GET' && url.pathname === '/api/me') {
          const user = await accounts.requireUser(readBearerToken(request));
          sendJson(response, 200, { name: user.name });
          return;
        }
      }
      if (request.method === 'GET' && (url.pathname === '/api/map' || url.pathname === '/api/scriptmap')) {
        if (catalog === undefined) {
          sendJson(response, 503, { error: 'Dữ liệu map chưa được cấu hình.' });
          return;
        }
        const bundle = catalog.bundles.get(url.searchParams.get('id') ?? catalog.modes.endless[0]);
        if (bundle === undefined) {
          sendJson(response, 404, { error: 'Map không tồn tại.' });
          return;
        }
        sendJson(response, 200, url.pathname === '/api/map' ? bundle.mapData : bundle.scriptData);
        return;
      }
      if (request.method === 'GET' && url.pathname === '/api/leaderboard') {
        const mode = url.searchParams.get('mode') ?? 'endless';
        if (!isGameMode(mode)) {
          sendJson(response, 400, { error: 'Chế độ chơi không hợp lệ.' });
          return;
        }
        const requestedLimit = Number(url.searchParams.get('limit') ?? 10);
        const limit = Number.isInteger(requestedLimit) ? Math.min(50, Math.max(1, requestedLimit)) : 10;
        const entries = await matchStore.listTop(mode, limit);
        sendJson(
          response,
          200,
          {
            entries: entries.map((entry) => ({
              id: String(entry._id),
              mode: entry.mode,
              playerName: entry.playerName,
              mapReached: entry.mapReached,
              mapsCompleted: entry.mapsCompleted,
              mapScores: entry.mapScores,
              score: entry.score,
              outcome: entry.outcome,
              durationSeconds: entry.durationSeconds,
              waveReached: entry.waveReached,
              enemiesDefeated: entry.enemiesDefeated,
              finishedAt: entry.finishedAt.toISOString(),
            })),
          },
        );
        return;
      }
      sendJson(response, 404, { error: 'Không tìm thấy API.' });
    } catch (error) {
      const statusCode =
        error !== null && typeof error === 'object' && 'statusCode' in error
          ? Number(error.statusCode)
          : 500;
      if (statusCode >= 500) {
        console.error('API request failed:', error);
      }
      const message =
        statusCode < 500 && error instanceof Error
          ? error.message
          : 'Không thể xử lý yêu cầu. Vui lòng thử lại sau.';
      sendJson(response, statusCode, { error: message });
    }
  });
}
