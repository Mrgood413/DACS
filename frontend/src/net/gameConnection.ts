import type { MapScore, MatchSummary } from '../match/matchProgress';
import type { GameCommand } from '../sim/commands';
import type { GameMode } from '../sim/gameState';
import type { Snapshot } from '../sim/snapshot';

export type MatchStats = MatchSummary;

export type SaveStatus = 'saved' | 'cheat' | 'guest' | 'error' | 'skipped';

export type ServerMessage =
  | Snapshot
  | { t: 'ready'; player: string; cheat: boolean; mapCount: number }
  | { t: 'over'; reason: string; outcome: 'victory' | 'defeat'; stats: MatchStats; save: SaveStatus; message: string }
  | { t: 'map'; mapId: string; mapIndex: number; mapCount: number; completed: MapScore }
  | { t: 'error'; message: string };

export type GameConnection = {
  open(): Promise<void>;
  start(token: string | null, mode: GameMode, mapId: string): void;
  begin(): void;
  pause(): void;
  resume(): void;
  quit(): void;
  command(command: GameCommand): void;
  sendView(view: { x: number; y: number; w: number; h: number }): void;
  close(): void;
  readonly isOpen: boolean;
};

export function createGameConnection(
  onMessage: (message: ServerMessage) => void,
  onClose: () => void,
): GameConnection {
  let socket: WebSocket | null = null;

  function send(message: Record<string, unknown>): void {
    if (socket !== null && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  }

  return {
    open() {
      return new Promise<void>((resolve, reject) => {
        const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
        const ws = new WebSocket(`${protocol}://${window.location.host}/ws/game`);
        socket = ws;
        ws.addEventListener('open', () => resolve());
        ws.addEventListener('error', () => reject(new Error('Không kết nối được tới máy chủ game.')));
        ws.addEventListener('message', (event) => {
          if (typeof event.data === 'string') {
            onMessage(JSON.parse(event.data) as ServerMessage);
          }
        });
        ws.addEventListener('close', () => {
          if (socket === ws) {
            socket = null;
            onClose();
          }
        });
      });
    },
    start(token, mode, mapId) {
      send({ t: 'start', token, mode, mapId });
    },
    begin() {
      send({ t: 'begin' });
    },
    pause() {
      send({ t: 'pause' });
    },
    resume() {
      send({ t: 'resume' });
    },
    quit() {
      send({ t: 'quit' });
    },
    command(command) {
      send({ t: 'cmd', c: command });
    },
    sendView(view) {
      send({ t: 'view', ...view });
    },
    close() {
      const ws = socket;
      socket = null;
      ws?.close();
    },
    get isOpen() {
      return socket !== null && socket.readyState === WebSocket.OPEN;
    },
  };
}
