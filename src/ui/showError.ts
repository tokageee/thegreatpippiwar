import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';

/** データの書き間違いなどを、画面の左上とコンソールの両方に出す */
export function showError(scene: Phaser.Scene, e: unknown): void {
  console.error(e);
  scene.add
    .text(20, 20, String(e instanceof Error ? e.message : e), {
      color: '#ff0000',
      backgroundColor: '#ffffff',
      fontSize: '20px',
      wordWrap: { width: GAME_WIDTH - 40 },
    })
    .setPadding(8)
    .setScrollFactor(0)
    .setDepth(2000);
}
