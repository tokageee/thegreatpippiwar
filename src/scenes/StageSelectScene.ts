import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { loadGameData } from '../data/loader';
import type { StageData } from '../data/types';
import { isCleared, isUnlocked } from '../meta/progress';
import { getXp } from '../meta/upgrade';
import { getCoins } from '../meta/gacha';
import { fitText } from '../ui/fitText';
import { showError } from '../ui/showError';
import type { BattleSceneData } from './BattleScene';
import type { HowToPlaySceneData } from './HowToPlayScene';
import { hasSeenHowToPlay } from '../meta/tutorial';

const CARD_WIDTH = 380;
/** カードの中の文字の左右の余白（px）。文字がこれより広がるときは縮めて収める */
const CARD_PADDING = 16;
const CARD_TEXT_WIDTH = CARD_WIDTH - CARD_PADDING * 2;
const CARD_HEIGHT = 150;
const CARD_GAP = 30;
/** 1行に並べるカードの数 */
const CARDS_PER_ROW = 3;
const CARDS_TOP = 170;

const CARD_COLORS = {
  open: 0xffffff,
  hover: 0xfef3c7,
  locked: 0x9ca3af,
};

/**
 * ステージ選択画面。ゲームを開いたら最初に出る。
 * stages.json の順にカードを並べ、遊べるステージを押すとバトルが始まる。
 */
export class StageSelectScene extends Phaser.Scene {
  constructor() {
    super('StageSelectScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#87ceeb');

    let stages: StageData[];
    let currencyName: string;
    try {
      const gameData = loadGameData();
      stages = [...gameData.stages.values()];
      currencyName = gameData.gacha.currencyName;
    } catch (e) {
      showError(this, e);
      return;
    }

    this.add
      .text(GAME_WIDTH / 2, 80, 'ステージ選択', {
        fontSize: '48px',
        color: '#ffffff',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    const ids = stages.map((s) => s.id);
    stages.forEach((stage, i) =>
      this.createCard(stage, i, stages.length, isUnlocked(ids, i)),
    );
    // 画面下に「編成」「強化」、右上に経験値
    this.menuButton(GAME_WIDTH / 2 - 300, '編成', 'FormationScene');
    this.menuButton(GAME_WIDTH / 2, '強化', 'UpgradeScene');
    this.menuButton(GAME_WIDTH / 2 + 300, 'ガチャ', 'GachaScene');
    this.backToTitleButton();
    this.add
      .text(GAME_WIDTH - 16, 16, `経験値 ${getXp()}\n${currencyName} ${getCoins()}`, {
        fontSize: '24px',
        color: '#ffffff',
        backgroundColor: '#00000080',
        align: 'right',
      })
      .setOrigin(1, 0)
      .setPadding(8);
  }

  /** 左上の小さな「タイトルへ」ボタン（設定はタイトルから開く） */
  private backToTitleButton(): void {
    const bg = this.add
      .rectangle(16, 16, 150, 48, 0xffffff)
      .setOrigin(0, 0)
      .setStrokeStyle(3, 0x000000)
      .setInteractive({ useHandCursor: true });
    fitText(
      this.add.text(16 + 75, 16 + 24, 'タイトルへ', { fontSize: '22px', color: '#000000' }).setOrigin(0.5),
      134,
    );
    bg.on('pointerdown', () => this.scene.start('TitleScene'));
  }

  /** 画面下のボタン。押すと sceneKey の画面へ */
  private menuButton(x: number, label: string, sceneKey: string): void {
    const y = GAME_HEIGHT - 70;
    const bg = this.add
      .rectangle(x, y, 260, 70, 0xfde68a)
      .setStrokeStyle(3, 0x000000)
      .setInteractive({ useHandCursor: true });
    this.add.text(x, y, label, { fontSize: '30px', color: '#000000', fontStyle: 'bold' }).setOrigin(0.5);
    bg.on('pointerover', () => bg.setFillStyle(0xfcd34d));
    bg.on('pointerout', () => bg.setFillStyle(0xfde68a));
    bg.on('pointerdown', () => this.scene.start(sceneKey));
  }

  /**
   * ステージ1つぶんのカード
   * @param stageCount ステージの総数（行の中央寄せに使う）
   */
  private createCard(
    stage: StageData,
    index: number,
    stageCount: number,
    unlocked: boolean,
  ): void {
    const row = Math.floor(index / CARDS_PER_ROW);
    const col = index % CARDS_PER_ROW;
    // その行にあるカードの数に合わせて中央に寄せる
    const total = Math.min(CARDS_PER_ROW, stageCount - row * CARDS_PER_ROW);
    const rowWidth = total * CARD_WIDTH + (total - 1) * CARD_GAP;
    const left = (GAME_WIDTH - rowWidth) / 2;
    const x = left + col * (CARD_WIDTH + CARD_GAP) + CARD_WIDTH / 2;
    const y = CARDS_TOP + row * (CARD_HEIGHT + CARD_GAP) + CARD_HEIGHT / 2;
    const cleared = isCleared(stage.id);

    const card = this.add
      .rectangle(x, y, CARD_WIDTH, CARD_HEIGHT, unlocked ? CARD_COLORS.open : CARD_COLORS.locked)
      .setStrokeStyle(cleared ? 6 : 3, cleared ? 0xf59e0b : 0x000000);

    const textColor = unlocked ? '#000000' : '#4b5563';
    fitText(
      this.add
        .text(x, y - 46, `ステージ ${index + 1}`, { fontSize: '18px', color: textColor })
        .setOrigin(0.5),
      CARD_TEXT_WIDTH,
    );
    fitText(
      this.add
        .text(x, y - 12, stage.name, { fontSize: '28px', color: textColor, fontStyle: 'bold' })
        .setOrigin(0.5),
      CARD_TEXT_WIDTH,
    );

    const status = !unlocked
      ? { text: '未解放（前のステージをクリアすると遊べる）', color: '#374151' }
      : cleared
        ? { text: '★ クリア済み', color: '#b45309' }
        : { text: '挑戦できる', color: '#2563eb' };
    fitText(
      this.add
        .text(x, y + 40, status.text, {
          fontSize: unlocked ? '22px' : '16px',
          color: status.color,
          fontStyle: 'bold',
        })
        .setOrigin(0.5),
      CARD_TEXT_WIDTH,
    );

    if (!unlocked) return;
    card.setInteractive({ useHandCursor: true });
    card.on('pointerover', () => card.setFillStyle(CARD_COLORS.hover));
    card.on('pointerout', () => card.setFillStyle(CARD_COLORS.open));
    card.on('pointerdown', () => {
      // 初めてステージを始めるときは、バトルの前に遊び方を出す
      if (!hasSeenHowToPlay()) {
        const data: HowToPlaySceneData = { stageId: stage.id };
        this.scene.start('HowToPlayScene', data);
        return;
      }
      const data: BattleSceneData = { stageId: stage.id };
      this.scene.start('BattleScene', data);
    });
  }
}
