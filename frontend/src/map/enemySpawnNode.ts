import { ENEMY_SPAWN_NODES } from '../config';
import type { EnvironmentMap, Point } from '../types';

export function isOutsideMapBounds(point: Point, width: number, height: number): boolean {
  return point.x < 0 || point.x >= width || point.y < 0 || point.y >= height;
}

export function validateSpawnNodes(width: number, height: number): boolean {
  return ENEMY_SPAWN_NODES.every((node) => isOutsideMapBounds(node, width, height));
}

export function getRandomSpawnNode(): Point {
  const nodes = ENEMY_SPAWN_NODES;
  return nodes[Math.floor(Math.random() * nodes.length)];
}

export function getSpawnInwardDirection(node: Point, width: number, height: number): Point {
  let dx = 0;
  let dy = 0;
  if (node.x < 0) dx = 1;
  else if (node.x >= width) dx = -1;
  if (node.y < 0) dy = 1;
  else if (node.y >= height) dy = -1;
  return { x: dx, y: dy };
}

export function getSpawnPosition(node: Point, width: number, height: number): Point {
  const x = Math.min(Math.max(node.x, -1), width);
  const y = Math.min(Math.max(node.y, -1), height);
  return { x, y };
}
