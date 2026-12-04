import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { deleteSave } from '../meta/save';
import { fitText } from '../ui/fitText';

const BUTTON_WIDTH = 320;
const BUTTON_HEIGHT = 64;

/**
 * 設定画面。今は「データを消す」だけ。
 * 消すときは確認を出し、「はい」でセーブデータを消してページを読み込み直す（最初から遊べる）。
 */
export class SettingsScene extends Phaser.Scene {
  constructor() {
    super('SettingsScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#87ceeb');

    fitText(
      this.add
        .text(GAME_WIDTH / 2, 70, '設定', {
          fontSize: '44px',
          color: '#ffffff',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 6,
        })
        .setOrigin(0.5),
      GAME_WIDTH,
    );

    this.label(GAME_WIDTH / 2, 220, '進み具合はこのブラウザに自動で保存されています', '20px');
    this.button(GAME_WIDTH / 2, 300, 'データを消す', 0xfca5a5, () => this.confirmDelete());
    this.button(GAME_WIDTH / 2, GAME_HEIGHT - 70, 'ステージ選択へ', 0xffffff, () =>
      this.scene.start('StageSelectScene'),
    );
  }

  /** 「本当に消しますか？」を画面全体に出す */
  private confirmDelete(): void {
    const depth = 1000;
    const parts: Phaser.GameObjects.GameObject[] = [];
    const add = <T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Depth>(o: T): T => {
      o.setDepth(depth);
      parts.push(o);
      return o;
    };

    // 後ろを暗くし、ほかのボタンを押せないようにする
    add(
      this.add
        .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.6)
        .setOrigin(0, 0)
        .setInteractive(),
    );
    const cy = GAME_HEIGHT / 2;
    // 後ろのボタンと文字が重ならないよう、確認の中身は枠の上に出す
    add(
      this.add
        .rectangle(GAME_WIDTH / 2, cy - 10, 960, 300, 0x1f2937)
        .setStrokeStyle(4, 0xffffff),
    );
    add(this.label(GAME_WIDTH / 2, cy - 90, '本当に消しますか？', '36px', '#ffffff'));
    add(
      this.label(
        GAME_WIDTH / 2,
        cy - 40,
        'クリアしたステージ・経験値・レベル・編成がすべて消えて、最初からになります',
        '20px',
        '#ffffff',
      ),
    );
    for (const o of this.button(GAME_WIDTH / 2 - 180, cy + 60, 'はい（消す）', 0xfca5a5, () => {
      deleteSave();
      // メモリ上の進み具合も含めて最初に戻すため、ページごと読み込み直す
      window.location.reload();
    })) {
      add(o);
    }
    for (const o of this.button(GAME_WIDTH / 2 + 180, cy + 60, 'いいえ', 0xffffff, () => {
      for (const p of parts) p.destroy();
    })) {
      add(o);
    }
  }

  private label(
    x: number,
    y: number,
    text: string,
    fontSize: string,
    color = '#000000',
  ): Phaser.GameObjects.Text {
    const t = this.add
      .text(x, y, text, { fontSize, color, stroke: color === '#ffffff' ? '#000000' : undefined, strokeThickness: color === '#ffffff' ? 4 : 0 })
      .setOrigin(0.5);
    fitText(t, GAME_WIDTH - 40);
    return t;
  }

  /** 押せるボタン。作った部品（背景と文字）を返す */
  private button(
    x: number,
    y: number,
    label: string,
    color: number,
    onPress: () => void,
  ): [Phaser.GameObjects.Rectangle, Phaser.GameObjects.Text] {
    const bg = this.add
      .rectangle(x, y, BUTTON_WIDTH, BUTTON_HEIGHT, color)
      .setStrokeStyle(3, 0x000000)
      .setInteractive({ useHandCursor: true });
    const text = this.add.text(x, y, label, { fontSize: '26px', color: '#000000' }).setOrigin(0.5);
    fitText(text, BUTTON_WIDTH - 16);
    bg.on('pointerdown', onPress);
    return [bg, text];
  }
}
