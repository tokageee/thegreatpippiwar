import Phaser from 'phaser';
import { loadGameData } from '../data/loader';
import type { GameData } from '../data/types';

/**
 * バトル画面。
 * いまは背景色だけ。レーンや城は #4 で追加する。
 */
export class BattleScene extends Phaser.Scene {
  private gameData?: GameData;

  constructor() {
    super('BattleScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#87ceeb');

    try {
      this.gameData = loadGameData();
    } catch (e) {
      // データの書き間違いは画面とコンソールの両方に出して、すぐ気づけるようにする
      console.error(e);
      this.add
        .text(20, 20, String(e instanceof Error ? e.message : e), {
          color: '#ff0000',
          backgroundColor: '#ffffff',
          fontSize: '20px',
          wordWrap: { width: 1240 },
        })
        .setPadding(8);
      return;
    }

    console.log('ゲームデータを読み込みました', {
      units: [...this.gameData.units.keys()],
      enemies: [...this.gameData.enemies.keys()],
      stages: [...this.gameData.stages.keys()],
    });
  }
}
