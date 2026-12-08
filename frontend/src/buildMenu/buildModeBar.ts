import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import type { DroneToolMode, Rect } from '../types';

export type BuildModeButton = {
  mode: Exclude<DroneToolMode, 'none'>;
  label: string;
  hotkey: string;
  rect: Rect;
};

export type BuildModeBarLayout = {
  panel: Rect;
  buttons: BuildModeButton[];
};

const FONT_FAMILY = "'Inter', system-ui, -apple-system, sans-serif";

const MODE_SPECS: Array<{
  mode: Exclude<DroneToolMode, 'none'>;
  label: string;
  hotkey: string;
  activeFill: number;
  inactiveFill: number;
  textColor: number;
}> = [
  {
    mode: 'build',
    label: 'Xây dựng',
    hotkey: 'Q',
    activeFill: 0x6b5a2a,
    inactiveFill: 0x262932,
    textColor: 0xffd37f,
  },
  {
    mode: 'deconstruct',
    label: 'Phá bỏ',
    hotkey: 'E',
    activeFill: 0x6e2c33,
    inactiveFill: 0x262932,
    textColor: 0xff9a9a,
  },
  {
    mode: 'interact',
    label: 'Tương tác',
    hotkey: 'R',
    activeFill: 0x2c6140,
    inactiveFill: 0x262932,
    textColor: 0x9be89b,
  },
];

/**
 * Tính vị trí thanh lựa chọn chế độ (553×93 theo tỉ lệ Figma) nằm ngay phía trên khung dưới-phải.
 */
export function getBuildModeBarLayout(buildPanel: Rect, customScale?: number): BuildModeBarLayout {
  const scale = customScale ?? Math.max(0.5, buildPanel.width / 553);
  const barHeight = Math.round(93 * scale);
  const offsetY = Math.round(10 * scale);
  const padX = Math.max(8, Math.round(16 * scale));
  const padY = Math.max(8, Math.round(16 * scale));
  const gap = Math.max(6, Math.round(12 * scale));

  const panel: Rect = {
    x: buildPanel.x,
    y: buildPanel.y - offsetY - barHeight,
    width: buildPanel.width,
    height: barHeight,
  };

  const count = MODE_SPECS.length;
  const availableW = panel.width - padX * 2 - gap * (count - 1);
  const buttonW = Math.max(1, Math.floor(availableW / count));
  const buttonH = Math.max(20, barHeight - padY * 2);
  const totalButtonsW = buttonW * count + gap * (count - 1);
  const startX = panel.x + Math.floor((panel.width - totalButtonsW) / 2);

  const buttons: BuildModeButton[] = MODE_SPECS.map((spec, idx) => ({
    mode: spec.mode,
    label: spec.label,
    hotkey: spec.hotkey,
    rect: {
      x: startX + idx * (buttonW + gap),
      y: panel.y + padY,
      width: buttonW,
      height: buttonH,
    },
  }));

  return { panel, buttons };
}

/** Vẽ thanh chỉ báo chế độ (chỉ đổi bằng phím, không bấm được): (Xây dựng Q / Phá bỏ E / Tương tác R) theo thiết kế Figma. */
export function drawBuildModeBar(
  container: Container,
  layout: BuildModeBarLayout,
  activeMode: DroneToolMode,
): void {
  for (const child of container.removeChildren()) {
    child.destroy({ children: true });
  }

  const scale = Math.max(0.5, layout.panel.width / 553);
  const bg = new Graphics();
  const { panel, buttons } = layout;
  bg.rect(panel.x, panel.y, panel.width, panel.height)
    .fill({ color: 0x1b1c21, alpha: 0.94 });
  container.addChild(bg);

  const labelFontSize = Math.max(10, Math.round(16 * scale));
  const keyFontSize = Math.max(9, Math.round(13 * scale));
  const keyW = Math.max(16, Math.round(25 * scale));
  const keyH = Math.max(15, Math.round(23 * scale));
  const keyGap = Math.max(4, Math.round(8 * scale));

  for (let i = 0; i < buttons.length; i++) {
    const btn = buttons[i];
    const spec = MODE_SPECS[i];
    const isActive = activeMode === btn.mode;
    const fill = isActive ? spec.activeFill : spec.inactiveFill;

    bg.rect(btn.rect.x, btn.rect.y, btn.rect.width, btn.rect.height).fill(fill);

    const label = new Text({
      text: btn.label,
      style: new TextStyle({
        fontFamily: FONT_FAMILY,
        fontSize: labelFontSize,
        fontWeight: '700',
        fill: spec.textColor,
      }),
    });

    const labelWidth =
      typeof document !== 'undefined' ? label.width : Math.round(btn.label.length * labelFontSize * 0.56);
    const totalTextAndKeyW = labelWidth + keyGap + keyW;
    const groupStartX = btn.rect.x + Math.round((btn.rect.width - totalTextAndKeyW) / 2);
    const centerY = btn.rect.y + Math.round(btn.rect.height / 2);

    label.anchor.set(0, 0.5);
    label.position.set(groupStartX, centerY);
    container.addChild(label);

    const badgeX = groupStartX + labelWidth + keyGap;
    const badgeY = Math.round(centerY - keyH / 2);
    bg.rect(badgeX, badgeY, keyW, keyH).fill({ color: 0x000000, alpha: 0.35 });

    const keyLabel = new Text({
      text: btn.hotkey,
      style: new TextStyle({
        fontFamily: FONT_FAMILY,
        fontSize: keyFontSize,
        fontWeight: '700',
        fill: spec.textColor,
      }),
    });
    keyLabel.anchor.set(0.5);
    keyLabel.position.set(Math.round(badgeX + keyW / 2), centerY);
    container.addChild(keyLabel);
  }
}
