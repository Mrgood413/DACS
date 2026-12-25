import { createServer } from 'node:http';
import { isGameMode } from './leaderboard.js';
import { listMaps } from './loadCatalog.js';

const BODY_LIMIT_BYTES = 16 * 1024;
const LEADERBOARD_SIZE = 10;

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

function toLeaderboardEntry(match, rank) {
  return {
    id: String(match._id),
    rank,
    mode: match.mode,
    playerName: match.playerName,
    mapReached: match.mapReached,
    mapsCompleted: match.mapsCompleted,
    mapScores: match.mapScores,
    score: match.score,
    outcome: match.outcome,
    durationSeconds: match.durationSeconds,
    waveReached: match.waveReached,
    enemiesDefeated: match.enemiesDefeated,
    finishedAt: match.finishedAt.toISOString(),
  };
}

/** Người đang đăng nhập, `null` nếu là khách hoặc phiên đã hết hạn. */
async function findUser(request, accounts) {
  const token = readBearerToken(request);
  if (token === null || accounts === undefined) {
    return null;
  }
  return accounts.requireUser(token).catch((error) => {
    if (error?.statusCode === 401) {
      return null;
    }
    throw error;
  });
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
        const user = await findUser(request, options.accounts);
        const [entries, own] = await Promise.all([
          matchStore.listTop(mode, LEADERBOARD_SIZE),
          user === null ? null : matchStore.getStanding(mode, user.name),
        ]);
        sendJson(response, 200, {
          entries: entries.map((entry, index) => toLeaderboardEntry(entry, index + 1)),
          own: own === null ? null : toLeaderboardEntry(own, own.rank),
        });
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
