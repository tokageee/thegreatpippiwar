import Phaser from 'phaser';
import { BattleScene } from './scenes/BattleScene';

// ゲーム画面の基準サイズ（16:9）。実際の表示はウィンドウに合わせて拡大縮小する。
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#111111',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BattleScene],
});
