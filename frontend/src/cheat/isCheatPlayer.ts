import { CHEAT_PLAYER_NAME } from '../config';

/** Người chơi tên "cheat" được bật chế độ cheat. */
export function isCheatPlayer(playerName: string): boolean {
  return playerName.trim().toLowerCase() === CHEAT_PLAYER_NAME;
}
