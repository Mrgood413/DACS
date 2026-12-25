import { Container, Sprite } from 'pixi.js';
import type { Texture } from 'pixi.js';
import {
  BUILDING_DRILL,
  BUILDING_GLASS_FURNACE,
  BUILDING_POWER_PLANT,
  BUILDING_STEEL_FURNACE,
  BUILDING_WALL_DRILL,
  DRILL_ROTOR_SPEED,
} from '../config';
import { ART_KEYS } from '../render/buildingArt';
import { clamp01, smoothstep } from '../render/fxMath';
import type { EntityType } from '../types';

/** Vẽ khối theo số giây đã chạy, `null` là đứng yên như hình gốc. */
export type Motion = (seconds: number | null) => void;

type GetTexture = (key: string) => Texture | undefined;

const TAU = Math.PI * 2;
const GEAR_TURN_SECONDS = 2.4;
const GEARS = [
  { x: 8, direction: 1 },
  { x: 24, direction: -1 },
];
/** Hạt bụi: x, y, hướng bay x, hướng bay y, số giây bay, số giây trễ. */
const DUST = [
  [3, 25, -4, -4, 0.9, 0],
  [7, 22, -2, -6, 0.8, 0.3],
  [10, 23, 2, -6, 0.95, 0.55],
  [13, 26, 1, -5, 0.85, 0.15],
  [16, 25, -1, -6, 0.9, 0.45],
  [20, 23, -2, -6, 0.8, 0.7],
  [23, 22, 2, -6, 0.95, 0.2],
  [27, 25, 4, -4, 0.85, 0.5],
  [5, 28, -5, 2, 0.75, 0.4],
  [25, 28, 5, 2, 0.8, 0.1],
] as const;

function addSprite(parent: Container, texture: Texture | undefined, x = 0, y = 0, anchor = 0): Sprite {
  const sprite = new Sprite(texture);
  sprite.anchor.set(anchor);
  sprite.position.set(x, y);
  parent.addChild(sprite);
  return sprite;
}

function createDrill(parent: Container, getTexture: GetTexture): Motion {
  addSprite(parent, getTexture(ART_KEYS.drillBase));
  const rotor = addSprite(parent, getTexture(ART_KEYS.drillRotor), 32, 32, 0.5);
  return (seconds) => {
    rotor.rotation = seconds === null ? 0 : (seconds * DRILL_ROTOR_SPEED) % TAU;
  };
}

function createWallDrill(parent: Container, getTexture: GetTexture): Motion {
  const gears = GEARS.map(({ x, direction }) => ({
    sprite: addSprite(parent, getTexture(ART_KEYS.wallDrillGear), x, 1, 0.5),
    direction,
  }));
  addSprite(parent, getTexture(ART_KEYS.wallDrillBase));
  const dust = DUST.map(() => {
    const sprite = addSprite(parent, getTexture(ART_KEYS.wallDrillDust), 0, 0, 0.5);
    sprite.visible = false;
    return sprite;
  });
  return (seconds) => {
    for (const { sprite, direction } of gears) {
      sprite.rotation = seconds === null ? 0 : direction * (seconds / GEAR_TURN_SECONDS) * TAU;
    }
    dust.forEach((sprite, index) => {
      sprite.visible = seconds !== null;
      if (seconds === null) {
        return;
      }
      const [x, y, dx, dy, duration, delay] = DUST[index];
      const u = ((seconds + delay) % duration) / duration;
      sprite.alpha = u < 0.2 ? u / 0.2 : u < 0.6 ? 1 - (u - 0.2) * 0.5 : 0.8 * (1 - (u - 0.6) / 0.4);
      sprite.setSize(3 * (0.6 + u));
      sprite.position.set(x + 1.5 + dx * u, y - 28.5 + dy * u);
    });
  };
}

function createSteelFurnace(parent: Container, getTexture: GetTexture): Motion {
  addSprite(parent, getTexture(ART_KEYS.steelFurnaceBase));
  const glow = addSprite(parent, getTexture(ART_KEYS.steelFurnaceGlow));
  glow.setSize(64);
  glow.visible = false;
  return (seconds) => {
    const c = (seconds ?? 0) % 1;
    glow.visible = seconds !== null;
    glow.alpha = smoothstep(c / 0.35) * (1 - smoothstep((c - 0.5) / 0.5));
  };
}

function createGlassFurnace(parent: Container, getTexture: GetTexture): Motion {
  addSprite(parent, getTexture(ART_KEYS.glassFurnaceBase));
  const covers = [ART_KEYS.glassCoverSide, ART_KEYS.glassCoverSide, ART_KEYS.glassCoverEnd, ART_KEYS.glassCoverEnd].map(
    (key) => {
      const sprite = addSprite(parent, getTexture(key));
      sprite.visible = false;
      return sprite;
    },
  );
  return (seconds) => {
    const c = (seconds ?? 0) % 1;
    const shut = 7 * clamp01((c - 0.3) / 0.1) * (1 - clamp01((c - 0.6) / 0.1));
    const boxes = [
      [16.5 - shut, 24, shut, 16],
      [47.5, 24, shut, 16],
      [24, 16.5 - shut, 16, shut],
      [24, 47.5, 16, shut],
    ];
    covers.forEach((sprite, index) => {
      sprite.visible = seconds !== null && shut > 0;
      if (sprite.visible) {
        const [x, y, width, height] = boxes[index];
        sprite.position.set(x, y);
        sprite.setSize(width, height);
      }
    });
  };
}

function createPowerPlant(parent: Container, getTexture: GetTexture): Motion {
  addSprite(parent, getTexture(ART_KEYS.powerPlantBase));
  const fire = addSprite(parent, getTexture(ART_KEYS.powerPlantFire), 32, 32, 0.5);
  fire.visible = false;
  return (seconds) => {
    const pulse = 0.5 - 0.5 * Math.cos(((seconds ?? 0) / 0.8) * Math.PI);
    fire.visible = seconds !== null;
    fire.scale.set(0.92 + 0.14 * pulse);
    fire.alpha = 0.85 + 0.15 * pulse;
  };
}

export const MOTIONS: Record<EntityType, (parent: Container, getTexture: GetTexture) => Motion> = {
  [BUILDING_DRILL]: createDrill,
  [BUILDING_WALL_DRILL]: createWallDrill,
  [BUILDING_STEEL_FURNACE]: createSteelFurnace,
  [BUILDING_GLASS_FURNACE]: createGlassFurnace,
  [BUILDING_POWER_PLANT]: createPowerPlant,
};
