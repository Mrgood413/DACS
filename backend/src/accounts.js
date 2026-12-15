import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

const MAX_NAME_LENGTH = 24;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 72;
const KEY_LENGTH = 64;
export const GUEST_NAME = 'noname';
export const MAX_SESSIONS = 5;

function fail(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

export function toNameKey(name) {
  return name.trim().normalize('NFC').toLowerCase();
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function readCredentials(input, minPasswordLength) {
  const name = typeof input?.name === 'string' ? input.name.trim().normalize('NFC') : '';
  const password = typeof input?.password === 'string' ? input.password : '';
  if (name.length === 0 || name.length > MAX_NAME_LENGTH) {
    throw fail(400, `Tên tài khoản phải có từ 1 đến ${MAX_NAME_LENGTH} ký tự.`);
  }
  if (password.length < minPasswordLength || password.length > MAX_PASSWORD_LENGTH) {
    throw fail(400, `Mật khẩu phải có từ ${minPasswordLength} đến ${MAX_PASSWORD_LENGTH} ký tự.`);
  }
  return { name, password };
}

export function createAccountService(userStore) {
  async function openSession(user) {
    const token = randomBytes(32).toString('hex');
    await userStore.addSession(user.nameKey, hashToken(token), MAX_SESSIONS);
    return { name: user.name, token };
  }

  async function buildUser(name, password) {
    const salt = randomBytes(16).toString('hex');
    const passwordHash = (await scryptAsync(password, salt, KEY_LENGTH)).toString('hex');
    return { name, nameKey: toNameKey(name), salt, passwordHash, sessions: [], createdAt: new Date() };
  }

  return {
    async ensureAccount(name, password) {
      if (!(await userStore.findByNameKey(toNameKey(name)))) {
        await userStore.insert(await buildUser(name, password));
      }
    },

    async register(input) {
      const { name, password } = readCredentials(input, MIN_PASSWORD_LENGTH);
      const nameKey = toNameKey(name);
      if (nameKey === GUEST_NAME) {
        throw fail(409, 'Tên tài khoản đã tồn tại.');
      }
      if (await userStore.findByNameKey(nameKey)) {
        throw fail(409, 'Tên tài khoản đã tồn tại.');
      }
      const user = await buildUser(name, password);
      try {
        await userStore.insert(user);
      } catch (error) {
        if (error?.code === 11000) {
          throw fail(409, 'Tên tài khoản đã tồn tại.');
        }
        throw error;
      }
      return openSession(user);
    },

    async login(input) {
      const { name, password } = readCredentials(input, 1);
      const user = await userStore.findByNameKey(toNameKey(name));
      const expected = user ? Buffer.from(user.passwordHash, 'hex') : null;
      const actual = await scryptAsync(password, user?.salt ?? 'missing-user', KEY_LENGTH);
      if (!user || !timingSafeEqual(actual, expected)) {
        throw fail(401, 'Sai tên tài khoản hoặc mật khẩu.');
      }
      return openSession(user);
    },

    async requireUser(token) {
      const user = token ? await userStore.findByTokenHash(hashToken(token)) : null;
      if (!user) {
        throw fail(401, 'Phiên đăng nhập không hợp lệ. Hãy đăng nhập lại.');
      }
      return user;
    },

    async logout(token) {
      if (token) {
        await userStore.removeSession(hashToken(token));
      }
    },
  };
}
