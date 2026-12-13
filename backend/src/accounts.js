import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

const MAX_NAME_LENGTH = 24;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 72;
const KEY_LENGTH = 64;
/** Tên ghi vào bảng điểm cho người chơi chưa đăng nhập; không cho đăng ký tên này. */
export const GUEST_NAME = 'noname';
/** Số phiên đăng nhập tối đa giữ lại cho mỗi tài khoản. */
export const MAX_SESSIONS = 5;

function fail(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

/** Khóa so trùng tên: không phân biệt hoa thường. */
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

/**
 * Đăng ký, đăng nhập và phiên làm việc. Mật khẩu lưu bằng scrypt kèm salt,
 * token chỉ lưu mã băm.
 * @param {object} userStore Repository có findByNameKey, findByTokenHash, insert, addSession, removeSession.
 */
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
    /** Tạo sẵn tài khoản hệ thống nếu chưa có (không áp độ dài mật khẩu tối thiểu). */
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
        // Chỉ mục unique của MongoDB chặn hai lần đăng ký cùng lúc.
        if (error?.code === 11000) {
          throw fail(409, 'Tên tài khoản đã tồn tại.');
        }
        throw error;
      }
      return openSession(user);
    },

    async login(input) {
      // Không chặn độ dài ở đây để tài khoản tạo sẵn (mật khẩu ngắn) đăng nhập được.
      const { name, password } = readCredentials(input, 1);
      const user = await userStore.findByNameKey(toNameKey(name));
      const expected = user ? Buffer.from(user.passwordHash, 'hex') : null;
      const actual = await scryptAsync(password, user?.salt ?? 'missing-user', KEY_LENGTH);
      if (!user || !timingSafeEqual(actual, expected)) {
        throw fail(401, 'Sai tên tài khoản hoặc mật khẩu.');
      }
      return openSession(user);
    },

    /** @returns Tài khoản sở hữu token; ném lỗi 401 nếu token không hợp lệ. */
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
