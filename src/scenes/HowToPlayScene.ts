import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { markHowToPlaySeen } from '../meta/tutorial';
import { fitText, TEXT_PADDING_Y } from '../ui/fitText';
import { menuButton } from '../ui/menuButton';
import { japaneseWrap } from '../ui/wrapJapanese';
import type { BattleSceneData } from './BattleScene';

/** HowToPlayScene に渡すデータ */
export interface HowToPlaySceneData {
  /**
   * 読み終わったら始めるステージ。初めてステージを始めるときに、バトルの前に出す場合に指定する。
   * 省略するとタイトルへ戻る（タイトルの「遊び方」から開いた場合）
   */
  stageId?: string;
}

/** 説明1つぶん：見出しと本文 */
const TOPICS: { title: string; body: string }[] = [
  {
    title: 'ユニットを出す',
    body: '画面下のボタンを押すとユニットが出撃します。出すにはお金が必要です。お金は時間で増え、敵を倒しても増えます。',
  },
  {
    title: '勝ち負け',
    body: 'ユニットは左へ進んで、敵や敵の城を攻撃します。敵の城を壊せば勝ち、自分の城を壊されたら負けです。',
  },
  {
    title: 'お金と大砲',
    body: '左下の「お金」を押すと、お金の上限と増える速さが上がります。右下の「大砲」は溜まったら押すと、近くの敵をまとめて吹っ飛ばします。',
  },
  {
    title: '相性',
    body: '敵には属性があります。ボタンの「◯◯に強い」を見て、相性のいいユニットを出すと有利に戦えます。',
  },
  {
    title: '画面を動かす',
    body: '戦場が広いときは、ドラッグ・マウスホイール・矢印キーで左右に動かせます。',
  },
  {
    title: 'バトルの外で',
    body: '勝つと経験値がもらえます。「強化」でユニットや大砲・財布を強くし、「編成」で連れていくユニットを選べます。',
  },
];

const COLUMNS = 2;
const BOX_WIDTH = 560;
const BOX_HEIGHT = 140;
const BOX_GAP = 20;
const BOXES_TOP = 110;
const BOX_PADDING = 16;

/**
 * 遊び方の画面。初めてステージを始めるとき（バトルの前）と、タイトルの「遊び方」から出す。
 */
export class HowToPlayScene extends Phaser.Scene {
  private stageId?: string;

  constructor() {
    super('HowToPlayScene');
  }

  init(data: HowToPlaySceneData): void {
    this.stageId = data.stageId;
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#87ceeb');

    fitText(
      this.add
        .text(GAME_WIDTH / 2, 55, '遊び方', {
          fontSize: '44px',
          color: '#ffffff',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 6,
        })
        .setOrigin(0.5),
      GAME_WIDTH,
    );

    const left = (GAME_WIDTH - (COLUMNS * BOX_WIDTH + (COLUMNS - 1) * BOX_GAP)) / 2;
    TOPICS.forEach((topic, i) => {
      const x = left + (i % COLUMNS) * (BOX_WIDTH + BOX_GAP);
      const y = BOXES_TOP + Math.floor(i / COLUMNS) * (BOX_HEIGHT + BOX_GAP);
      this.topicBox(x, y, i + 1, topic.title, topic.body);
    });

    // 初めてのバトルの前なら、読んだらそのままバトルへ
    const stageId = this.stageId;
    if (stageId !== undefined) {
      menuButton(this, GAME_WIDTH / 2, GAME_HEIGHT - 60, 'わかった！ バトルへ', () => {
        markHowToPlaySeen();
        const data: BattleSceneData = { stageId };
        this.scene.start('BattleScene', data);
      }, { width: 360, color: 0xfde68a, hoverColor: 0xfcd34d, bold: true });
    } else {
      menuButton(this, GAME_WIDTH / 2, GAME_HEIGHT - 60, 'タイトルへ', () => {
        markHowToPlaySeen();
        this.scene.start('TitleScene');
      });
    }
  }

  /** 説明1つぶんの箱（左上が x, y） */
  private topicBox(x: number, y: number, n: number, title: string, body: string): void {
    this.add
      .rectangle(x, y, BOX_WIDTH, BOX_HEIGHT, 0xffffff)
      .setOrigin(0, 0)
      .setStrokeStyle(3, 0x000000);
    fitText(
      this.add
        .text(x + BOX_PADDING, y + 12, `${n}. ${title}`, {
          fontSize: '24px',
          color: '#1d4ed8',
          fontStyle: 'bold',
        })
        .setOrigin(0, 0),
      BOX_WIDTH - BOX_PADDING * 2,
    );
    this.add
      .text(x + BOX_PADDING, y + 50, body, {
        fontSize: '18px',
        color: '#000000',
        lineSpacing: 6,
        // 日本語の決まり（句読点を行の頭に置かないなど）に沿って折り返す
        wordWrap: { callback: japaneseWrap(BOX_WIDTH - BOX_PADDING * 2) },
      })
      .setOrigin(0, 0)
      .setPadding(0, TEXT_PADDING_Y);
  }
}
