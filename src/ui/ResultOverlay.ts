import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

const BUTTON_WIDTH = 260;
const BUTTON_HEIGHT = 70;
const BUTTON_GAP = 24;

/** 結果表示に並べるボタン1つぶん */
export interface ResultButton {
  label: string;
  onPress: () => void;
}

/**
 * 勝敗が決まったときに画面全体に出す結果表示。
 * @param message 勝敗の下に出す一言（「◯◯が遊べるようになった！」など）。省略可
 * @param buttons 横に並べるボタン（左から順に）
 */
export function showResultOverlay(
  scene: Phaser.Scene,
  result: 'win' | 'lose',
  buttons: readonly ResultButton[],
  message?: string,
): void {
  const depth = 1000;
  const cx = GAME_WIDTH / 2;
  const cy = GAME_HEIGHT / 2;
  const fixed = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(
    o: T,
  ): T => {
    o.setScrollFactor(0);
    o.setDepth(depth);
    return o;
  };

  // 後ろを暗くし、ほかのボタンを押せないようにする
  fixed(
    scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.6).setOrigin(0, 0),
  ).setInteractive();

  fixed(
    scene.add
      .text(cx, cy - 100, result === 'win' ? '勝利！' : '敗北…', {
        fontSize: '72px',
        color: result === 'win' ? '#ffd700' : '#9ca3af',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5),
  );

  if (message) {
    fixed(
      scene.add
        .text(cx, cy - 10, message, {
          fontSize: '26px',
          align: 'center',
          color: '#ffffff',
          stroke: '#000000',
          strokeThickness: 4,
        })
        .setOrigin(0.5),
    );
  }

  const totalWidth = buttons.length * BUTTON_WIDTH + (buttons.length - 1) * BUTTON_GAP;
  buttons.forEach((b, i) => {
    const x = cx - totalWidth / 2 + BUTTON_WIDTH / 2 + i * (BUTTON_WIDTH + BUTTON_GAP);
    const y = cy + 80;
    const bg = fixed(
      scene.add
        .rectangle(x, y, BUTTON_WIDTH, BUTTON_HEIGHT, 0xffffff)
        .setStrokeStyle(3, 0x000000)
        .setInteractive({ useHandCursor: true }),
    );
    fixed(scene.add.text(x, y, b.label, { fontSize: '26px', color: '#000000' }).setOrigin(0.5));
    bg.on('pointerdown', b.onPress);
  });
}
