import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

/** 勝敗が決まったときに画面全体に出す結果表示 */
export function showResultOverlay(
  scene: Phaser.Scene,
  result: 'win' | 'lose',
  onRetry: () => void,
): void {
  const depth = 1000;
  const cx = GAME_WIDTH / 2;
  const cy = GAME_HEIGHT / 2;

  // 後ろを暗くし、ほかのボタンを押せないようにする
  scene.add
    .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.6)
    .setOrigin(0, 0)
    .setScrollFactor(0)
    .setDepth(depth)
    .setInteractive();

  scene.add
    .text(cx, cy - 80, result === 'win' ? '勝利！' : '敗北…', {
      fontSize: '72px',
      color: result === 'win' ? '#ffd700' : '#9ca3af',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 6,
    })
    .setOrigin(0.5)
    .setScrollFactor(0)
    .setDepth(depth);

  const button = scene.add
    .rectangle(cx, cy + 60, 240, 70, 0xffffff)
    .setStrokeStyle(3, 0x000000)
    .setScrollFactor(0)
    .setDepth(depth)
    .setInteractive({ useHandCursor: true });
  scene.add
    .text(cx, cy + 60, 'もう一度', { fontSize: '28px', color: '#000000' })
    .setOrigin(0.5)
    .setScrollFactor(0)
    .setDepth(depth);
  button.on('pointerdown', onRetry);
}
