import { describe, expect, it } from 'vitest';

interface ManifestPart {
  id: string;
  src: string;
  frames?: string[];
  shared?: boolean;
}

interface ManifestEntry {
  id: string;
  usesSharedTurretBase?: boolean;
  parts: ManifestPart[];
}

interface AssetManifest {
  sharedParts: {
    turretBase: { src: string };
  };
  categories: Record<string, ManifestEntry[]>;
}

const manifestModules = import.meta.glob('/public/animation/assetManifest.json', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const assetFiles = new Set(
  Object.keys(import.meta.glob('/public/assets/**/*', { query: '?url', eager: true })),
);

const manifest = JSON.parse(manifestModules['/public/animation/assetManifest.json']) as AssetManifest;

describe('public/animation/assetManifest.json', () => {
  it('có đủ 5 nhóm asset tĩnh: buildings, units, enemies, effects, objects', () => {
    expect(Object.keys(manifest.categories).sort()).toEqual([
      'buildings',
      'effects',
      'enemies',
      'objects',
      'units',
    ]);
  });

  it('chứa đủ toàn bộ 11 công trình hiện tại', () => {
    const ids = manifest.categories.buildings.map((b) => b.id);
    expect(ids).toEqual([
      'core',
      'conveyor',
      'router',
      'junction',
      'drill',
      'windmill',
      'power_node',
      'copper_wall',
      'iron_wall',
      'turret',
      'arc_turret',
    ]);
  });

  it('tất cả trụ súng đều dùng chung 1 bệ súng duy nhất và chỉ thay đầu súng', () => {
    const sharedBaseSrc = manifest.sharedParts.turretBase.src;
    expect(sharedBaseSrc).toBe('/assets/buildings/turret_base/base.png');
    const turrets = manifest.categories.buildings.filter((b) => b.usesSharedTurretBase);
    expect(turrets.map((t) => t.id)).toEqual(['turret', 'arc_turret']);
    for (const turret of turrets) {
      const basePart = turret.parts.find((p) => p.id === 'base');
      const headPart = turret.parts.find((p) => p.id === 'head');
      expect(basePart?.src).toBe(sharedBaseSrc);
      expect(basePart?.shared).toBe(true);
      expect(headPart?.src).toBeDefined();
      expect(headPart?.src).not.toBe(sharedBaseSrc);
    }
  });

  it('mọi đường dẫn ảnh bộ phận trong manifest đều tồn tại thật trong public/assets', () => {
    const allEntries = Object.values(manifest.categories).flat();
    for (const entry of allEntries) {
      expect(entry.parts.length).toBeGreaterThan(0);
      for (const part of entry.parts) {
        const sources = [part.src, ...(part.frames ?? [])];
        for (const src of sources) {
          expect(src.startsWith('/assets/')).toBe(true);
          expect(assetFiles.has(`/public${src}`), `Thiếu file asset: /public${src}`).toBe(true);
        }
      }
    }
  });
});
