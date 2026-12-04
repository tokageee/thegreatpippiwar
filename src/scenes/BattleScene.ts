import Phaser from 'phaser';

/**
 * バトル画面。
 * いまは背景色だけ。レーンや城は #4 で追加する。
 */
export class BattleScene extends Phaser.Scene {
  constructor() {
    super('BattleScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#87ceeb');
  }
}
