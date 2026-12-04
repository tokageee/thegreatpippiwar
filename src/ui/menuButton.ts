import Phaser from 'phaser';
import { fitText } from './fitText';

export interface MenuButtonOptions {
  width?: number;
  height?: number;
  /** 背景の色 */
  color?: number;
  /** マウスを乗せたときの色 */
  hoverColor?: number;
  fontSize?: number;
  bold?: boolean;
}

/** 四角い押せるボタン（中心が x, y）。文字は枠に収まるよう縮める */
export function menuButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onPress: () => void,
  options: MenuButtonOptions = {},
): void {
  const {
    width = 300,
    height = 70,
    color = 0xffffff,
    hoverColor = 0xfef3c7,
    fontSize = 28,
    bold = false,
  } = options;
  const bg = scene.add
    .rectangle(x, y, width, height, color)
    .setStrokeStyle(3, 0x000000)
    .setInteractive({ useHandCursor: true });
  fitText(
    scene.add
      .text(x, y, label, {
        fontSize: `${fontSize}px`,
        color: '#000000',
        fontStyle: bold ? 'bold' : '',
      })
      .setOrigin(0.5),
    width - 16,
  );
  bg.on('pointerover', () => bg.setFillStyle(hoverColor));
  bg.on('pointerout', () => bg.setFillStyle(color));
  bg.on('pointerdown', onPress);
}
