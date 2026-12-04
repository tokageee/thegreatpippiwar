import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { fitText } from '../ui/fitText';
import { menuButton } from '../ui/menuButton';
import type { HowToPlaySceneData } from './HowToPlayScene';

/** タイトル画面。ゲームを開くと最初に出る */
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#87ceeb');

    // 地面（バトル画面と同じ色）
    this.add.rectangle(0, 560, GAME_WIDTH, 160, 0x8b5a2b).setOrigin(0, 0);
    this.add.rectangle(0, 560, GAME_WIDTH, 6, 0x5b3a1b).setOrigin(0, 0);

    fitText(
      this.add
        .text(GAME_WIDTH / 2, 150, 'THE GREAT PIPPI WAR', {
          fontSize: '76px',
          color: '#ffd700',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 10,
        })
        .setOrigin(0.5),
      GAME_WIDTH - 60,
    );
    fitText(
      this.add
        .text(GAME_WIDTH / 2, 240, 'クマモトアキラが日本を征服する', {
          fontSize: '32px',
          color: '#ffffff',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 6,
        })
        .setOrigin(0.5),
      GAME_WIDTH - 60,
    );

    menuButton(this, GAME_WIDTH / 2, 360, 'はじめる', () => this.scene.start('StageSelectScene'), {
      width: 340,
      height: 84,
      color: 0xfde68a,
      hoverColor: 0xfcd34d,
      fontSize: 38,
      bold: true,
    });
    menuButton(this, GAME_WIDTH / 2 - 130, 470, '遊び方', () => {
      const data: HowToPlaySceneData = {};
      this.scene.start('HowToPlayScene', data);
    }, { width: 220, height: 60, fontSize: 24 });
    menuButton(this, GAME_WIDTH / 2 + 130, 470, '設定', () => this.scene.start('SettingsScene'), {
      width: 220,
      height: 60,
      fontSize: 24,
    });
  }
}
