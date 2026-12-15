import type { BuildGhost } from '../types';

export function getGhostsKey(ghosts: BuildGhost[]): string {
  return ghosts
    .map((ghost) => {
      const blocked = ghost.blockedTiles.map((tile) => `${tile.x}:${tile.y}`).join('/');
      const action = ghost.action ? `,${ghost.action}` : '';
      return `${ghost.type},${ghost.x},${ghost.y},${ghost.rotation},${blocked}${action}`;
    })
    .join(';');
}
