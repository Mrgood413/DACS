import { Container, Graphics, Sprite } from 'pixi.js';
import type { Texture } from 'pixi.js';
import { BUILDING_POWER_NODE, POWER_WIRE_COLOR, TILE_SIZE } from '../config';
import { getEntityCenter } from '../entity/getEntityCenter';
import type { Entity, Point, PowerLink } from '../types';

// Theo preview/power-preview.html: dây đồng đơn giản, cắm vào cuộn đồng trên nút điện.
const WIRE_WIDTH = 2;
const IDLE_ALPHA = 0.45;
/** Đoạn dây đè lên thân nút dài quá mép thân một chút để nối liền với đoạn nằm dưới. */
const NODE_EDGE_RADIUS = 17;
const COIL_SHAPE = [-2.5, -6, 2.5, -6, 6, -2.5, 6, 2.5, 2.5, 6, -2.5, 6, -6, 2.5, -6, -2.5];
/** Nới ra để gồm cả viền tối quanh cuộn. */
const COIL_OUTLINE_SCALE = 1.11;

type ResolvedLink = { a: Entity; b: Entity; alpha: number };

function resolveLinks(links: PowerLink[], entities: Entity[]): ResolvedLink[] {
  const byId = new Map(entities.map((entity) => [entity.id, entity]));
  const resolved: ResolvedLink[] = [];
  for (const link of links) {
    const a = byId.get(link.fromId);
    const b = byId.get(link.toId);
    if (a !== undefined && b !== undefined) {
      resolved.push({ a, b, alpha: link.active ? 1 : IDLE_ALPHA });
    }
  }
  return resolved;
}

function strokeWire(graphics: Graphics, from: Point, to: Point, alpha: number): void {
  graphics
    .moveTo(from.x, from.y)
    .lineTo(to.x, to.y)
    .stroke({ width: WIRE_WIDTH, color: POWER_WIRE_COLOR, alpha, cap: 'round' });
}

/** Vẽ dây nối giữa tâm hai công trình. Graphics này phải nằm DƯỚI lớp công trình. */
export function drawPowerLines(graphics: Graphics, links: PowerLink[], entities: Entity[]): void {
  graphics.clear();
  for (const { a, b, alpha } of resolveLinks(links, entities)) {
    strokeWire(graphics, getEntityCenter(a), getEntityCenter(b), alpha);
  }
}

/** Lớp nằm TRÊN công trình: đoạn dây chạy trên thân nút điện, rồi vẽ lại cuộn đồng đè lên dây. */
export class PowerCoilLayer extends Container {
  private readonly wires = new Graphics();
  private readonly coils = new Container();
  private coilKey = '';

  constructor(private readonly nodeTexture: Texture | undefined) {
    super();
    this.addChild(this.wires, this.coils);
  }

  update(links: PowerLink[], entities: Entity[]): void {
    this.wires.clear();
    const nodes = new Map<number, Entity>();
    for (const { a, b, alpha } of resolveLinks(links, entities)) {
      for (const [from, to] of [
        [a, b],
        [b, a],
      ]) {
        if (from.type !== BUILDING_POWER_NODE) {
          continue;
        }
        nodes.set(from.id, from);
        const start = getEntityCenter(from);
        const end = getEntityCenter(to);
        const length = Math.hypot(end.x - start.x, end.y - start.y) || 1;
        const reach = Math.min(NODE_EDGE_RADIUS, length);
        const edge = {
          x: start.x + ((end.x - start.x) / length) * reach,
          y: start.y + ((end.y - start.y) / length) * reach,
        };
        strokeWire(this.wires, start, edge, alpha);
      }
    }

    const key = [...nodes.keys()].join(',');
    if (key === this.coilKey) {
      return;
    }
    this.coilKey = key;
    for (const child of this.coils.removeChildren()) {
      child.destroy({ children: true });
    }
    if (this.nodeTexture === undefined) {
      return;
    }
    for (const node of nodes.values()) {
      const center = getEntityCenter(node);
      const coil = new Sprite(this.nodeTexture);
      coil.anchor.set(0.5);
      coil.position.set(center.x, center.y);
      coil.width = TILE_SIZE;
      coil.height = TILE_SIZE;
      const mask = new Graphics()
        .poly(COIL_SHAPE.map((value, i) => value * COIL_OUTLINE_SCALE + (i % 2 === 0 ? center.x : center.y)))
        .fill(0xffffff);
      coil.mask = mask;
      this.coils.addChild(coil, mask);
    }
  }
}
