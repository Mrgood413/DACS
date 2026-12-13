const MAX_PLAYER_NAME_LENGTH = 24;
const MAX_DURATION_SECONDS = 24 * 60 * 60;

function isNonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

/**
 * Kiểm tra đầu vào và tính điểm từ tài nguyên do client gửi.
 * @param {unknown} input Dữ liệu JSON nhận từ frontend.
 * @returns {object} Bản ghi đã chuẩn hóa để lưu MongoDB.
 * @throws {Error} Khi payload sai định dạng.
 */
export function validateMatch(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw Object.assign(new Error('Dữ liệu trận đấu không hợp lệ.'), { statusCode: 400 });
  }

  const { playerName, outcome, durationSeconds, resources, waveReached, enemiesDefeated, mapName } = input;
  if (typeof playerName !== 'string' || playerName.trim().length === 0) {
    throw Object.assign(new Error('Tên người chơi là bắt buộc.'), { statusCode: 400 });
  }
  const normalizedName = playerName.trim();
  if (normalizedName.length > MAX_PLAYER_NAME_LENGTH) {
    throw Object.assign(new Error('Tên người chơi không được dài quá 24 ký tự.'), { statusCode: 400 });
  }
  if (outcome !== 'victory' && outcome !== 'defeat') {
    throw Object.assign(new Error('Kết quả trận đấu không hợp lệ.'), { statusCode: 400 });
  }
  if (!isNonNegativeInteger(durationSeconds) || durationSeconds > MAX_DURATION_SECONDS) {
    throw Object.assign(new Error('Thời lượng trận đấu không hợp lệ.'), { statusCode: 400 });
  }
  if (
    resources === null ||
    typeof resources !== 'object' ||
    !isNonNegativeInteger(resources.copper) ||
    !isNonNegativeInteger(resources.iron)
  ) {
    throw Object.assign(new Error('Số lượng tài nguyên không hợp lệ.'), { statusCode: 400 });
  }
  if (!isNonNegativeInteger(waveReached) || !isNonNegativeInteger(enemiesDefeated)) {
    throw Object.assign(new Error('Thống kê trận đấu không hợp lệ.'), { statusCode: 400 });
  }

  if (mapName !== undefined && (typeof mapName !== 'string' || mapName.trim().length === 0 || mapName.length > 64)) {
    throw Object.assign(new Error('Tên map không hợp lệ.'), { statusCode: 400 });
  }

  return {
    playerName: normalizedName,
    ...(mapName === undefined ? {} : { mapName: mapName.trim() }),
    outcome,
    durationSeconds,
    resources: {
      copper: resources.copper,
      iron: resources.iron,
    },
    score: resources.copper + resources.iron,
    waveReached,
    enemiesDefeated,
    finishedAt: new Date(),
  };
}
