import { CHEAT_PLAYER_NAME } from '../config';

export function isCheatPlayer(playerName: string): boolean {
  return playerName.trim().toLowerCase() === CHEAT_PLAYER_NAME;
}
