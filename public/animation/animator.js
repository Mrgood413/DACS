/**
 * Module xử lý lắp ghép các bộ phận ảnh tĩnh từ /assets/ và điều khiển animation theo từng bộ phận.
 */

export async function loadAssetManifest(url = '/animation/assetManifest.json') {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Không tải được manifest animation (${response.status})`);
  }
  return response.json();
}

/**
 * Dựng lớp hiển thị cho một thực thể từ danh sách các bộ phận tĩnh.
 * Hỗ trợ lắp đầu súng lên bệ súng dùng chung hoặc chồng nhiều bộ phận (base + rotor, base + coil...).
 */
export function buildPartAssembly(entry, options = {}) {
  const { tilePx = 48, hiddenParts = new Set() } = options;
  const [tilesW, tilesH] = entry.tiles ?? [1, 1];
  const width = tilesW * tilePx;
  const height = tilesH * tilePx;

  const stage = document.createElement('div');
  stage.className = 'part-assembly';
  stage.style.width = `${width}px`;
  stage.style.height = `${height}px`;
  stage.style.position = 'relative';

  const partElements = new Map();
  const sortedParts = [...(entry.parts ?? [])].sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0));

  for (const part of sortedParts) {
    const img = document.createElement('img');
    img.src = part.src;
    img.alt = part.label || part.id;
    img.dataset.partId = part.id;
    img.draggable = false;
    const scale = part.scale ?? 1;
    const partW = width * scale;
    const partH = height * scale;
    img.style.position = 'absolute';
    img.style.width = `${partW}px`;
    img.style.height = `${partH}px`;
    img.style.left = `${(width - partW) / 2}px`;
    img.style.top = `${(height - partH) / 2}px`;
    // pivot: toạ độ khớp xoay theo tỉ lệ khung (0..1). Mặc định là tâm ảnh.
    const [pivotX, pivotY] = part.pivot ?? [0.5, 0.5];
    img.style.transformOrigin = `${pivotX * 100}% ${pivotY * 100}%`;
    img.style.imageRendering = entry.pixelArt ? 'pixelated' : 'auto';
    img.style.display = hiddenParts.has(part.id) ? 'none' : 'block';
    stage.appendChild(img);
    partElements.set(part.id, { el: img, part });
  }

  return { stage, partElements };
}

/**
 * Cập nhật trạng thái animation tại thời điểm timeMs cho các bộ phận trong một assembly.
 */
export function applyAnimationTick(entry, partElements, timeMs, playing = true) {
  const animations = entry.animations ?? [];
  for (const { el, part } of partElements.values()) {
    el.style.transform = '';
    if (part.frames && part.frames.length > 0 && !playing) {
      el.src = part.frames[0];
    }
  }
  if (!playing) {
    return;
  }

  for (const anim of animations) {
    if (anim.type === 'walk') {
      // Dáng bước 3 chân xen kẽ: hai nhóm lệch pha PI, chân trái/phải xoay ngược chiều nhau.
      const swing = (id, offset) => {
        const leg = partElements.get(id);
        if (leg === undefined) {
          return;
        }
        // id chân kết thúc bằng "l" (trái) hoặc "r" (phải): hai bên xoay ngược chiều để đối xứng.
        const direction = id.endsWith('l') ? 1 : -1;
        const phase = (timeMs / 1000) * Math.PI * 2 * (anim.hz ?? 1.75);
        const rad = Math.sin(phase + offset) * anim.amplitudeRad * direction;
        leg.el.style.transform = `rotate(${rad.toFixed(4)}rad)`;
      };
      (anim.legs ?? []).forEach((id) => swing(id, 0));
      (anim.opposite ?? []).forEach((id) => swing(id, Math.PI));
      continue;
    }
    const target = partElements.get(anim.part);
    if (!target) {
      continue;
    }
    const { el, part } = target;
    if (anim.type === 'rotate') {
      const deg = ((timeMs / 1000) * anim.radPerSec * 180) / Math.PI;
      el.style.transform = `rotate(${deg.toFixed(2)}deg)`;
    } else if (anim.type === 'aimSweep') {
      const rad = Math.sin((timeMs / anim.periodMs) * Math.PI * 2) * anim.amplitudeRad;
      const deg = (rad * 180) / Math.PI;
      el.style.transform = `rotate(${deg.toFixed(2)}deg)`;
    } else if (anim.type === 'pulse') {
      const t = (Math.sin((timeMs / anim.periodMs) * Math.PI * 2) + 1) / 2;
      const s = anim.minScale + (anim.maxScale - anim.minScale) * t;
      el.style.transform = `scale(${s.toFixed(4)})`;
    } else if (anim.type === 'frameSwap' && part.frames && part.frames.length > 0) {
      const frameIndex = Math.floor(timeMs / anim.intervalMs) % part.frames.length;
      const nextSrc = part.frames[frameIndex];
      if (!el.src.endsWith(nextSrc)) {
        el.src = nextSrc;
      }
    }
  }
}
