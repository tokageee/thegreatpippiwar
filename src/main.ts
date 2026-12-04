import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { startSaving } from './meta/save';
import { BattleScene } from './scenes/BattleScene';
import { FormationScene } from './scenes/FormationScene';
import { GachaScene } from './scenes/GachaScene';
import { HowToPlayScene } from './scenes/HowToPlayScene';
import { SettingsScene } from './scenes/SettingsScene';
import { StageSelectScene } from './scenes/StageSelectScene';
import { TitleScene } from './scenes/TitleScene';
import { UpgradeScene } from './scenes/UpgradeScene';

// 保存されていた進み具合を読み込み、以後は変わるたびに自動で保存する
startSaving();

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
  // 先頭のシーンが最初に始まる
  scene: [
    TitleScene,
    StageSelectScene,
    FormationScene,
    UpgradeScene,
    GachaScene,
    SettingsScene,
    HowToPlayScene,
    BattleScene,
  ],
});
