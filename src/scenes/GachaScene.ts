import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { loadGameData } from '../data/loader';
import type { GachaConfig, GameData } from '../data/types';
import { getCoins, pullGacha, type GachaResult } from '../meta/gacha';
import { isOwned } from '../meta/lineup';
import { fitText } from '../ui/fitText';
import { menuButton } from '../ui/menuButton';
import { showError } from '../ui/showError';

/** 排出確率の表の左端と幅 */
const RATES_X = 60;
const RATES_WIDTH = 640;
const RATES_TOP = 120;
const LINE_HEIGHT = 30;

/** 「引く」ボタンのある右側の中心 */
const PULL_X = 990;

/** 結果のカード */
const CARD_WIDTH = 420;
const CARD_HEIGHT = 300;
const OVERLAY_DEPTH = 1000;

/**
 * ガチャ画面。ステージクリアでもらえる通貨を使ってユニットを引く。
 * 排出確率（レア度ごと・ユニット1体ごと）を画面に表示する。
 */
export class GachaScene extends Phaser.Scene {
  private gameData!: GameData;

  constructor() {
    super('GachaScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#87ceeb');
    try {
      this.gameData = loadGameData();
    } catch (e) {
      showError(this, e);
      return;
    }
    const { gacha } = this.gameData;

    fitText(
      this.add
        .text(GAME_WIDTH / 2, 50, 'ガチャ', {
          fontSize: '44px',
          color: '#ffffff',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 6,
        })
        .setOrigin(0.5),
      GAME_WIDTH,
    );
    this.add
      .text(GAME_WIDTH - 16, 16, `${gacha.currencyName} ${getCoins()}`, {
        fontSize: '26px',
        color: '#ffffff',
        backgroundColor: '#00000080',
      })
      .setOrigin(1, 0)
      .setPadding(8);

    this.drawRates(gacha);
    this.drawPullButton(gacha);
    menuButton(this, GAME_WIDTH / 2, GAME_HEIGHT - 50, 'ステージ選択へ', () =>
      this.scene.start('StageSelectScene'),
    );
  }

  /** 左側の排出確率の表。レア度ごとの確率と、その中のユニット1体ごとの確率 */
  private drawRates(gacha: GachaConfig): void {
    this.add
      .rectangle(RATES_X - 16, RATES_TOP - 16, RATES_WIDTH + 32, 470, 0xffffff, 0.85)
      .setOrigin(0, 0)
      .setStrokeStyle(3, 0x000000);
    let y = RATES_TOP;
    const line = (x: number, text: string, style: Phaser.Types.GameObjects.Text.TextStyle) =>
      fitText(this.add.text(x, y, text, style).setOrigin(0, 0), RATES_WIDTH - (x - RATES_X));

    line(RATES_X, '排出確率', { fontSize: '24px', color: '#000000', fontStyle: 'bold' });
    y += LINE_HEIGHT + 8;
    for (const rarity of gacha.rarities) {
      line(RATES_X, `${rarity.name}　${formatRate(rarity.rate)}`, {
        fontSize: '22px',
        color: rarity.color,
        fontStyle: 'bold',
      });
      y += LINE_HEIGHT;
      const each = rarity.rate / rarity.units.length;
      for (const id of rarity.units) {
        const unit = this.gameData.units.get(id);
        if (!unit) continue;
        const owned = isOwned(unit) ? '　持っている' : '';
        line(RATES_X + 24, `${unit.name}　${formatRate(each)}${owned}`, {
          fontSize: '18px',
          color: '#374151',
        });
        y += LINE_HEIGHT - 4;
      }
      y += 6;
    }
    fitText(
      this.add
        .text(RATES_X, RATES_TOP + 440, '持っているユニットが出たときは、レア度に応じた経験値になります', {
          fontSize: '15px',
          color: '#374151',
        })
        .setOrigin(0, 1),
      RATES_WIDTH,
    );
  }

  /** 右側の「1回引く」ボタン。通貨が足りなければ押せない */
  private drawPullButton(gacha: GachaConfig): void {
    const canPull = getCoins() >= gacha.pullCost;
    const label = `1回引く：${gacha.currencyName} ${gacha.pullCost}`;
    if (canPull) {
      menuButton(this, PULL_X, 280, label, () => this.pull(), {
        width: 420,
        height: 100,
        color: 0xfde68a,
        hoverColor: 0xfcd34d,
        fontSize: 30,
        bold: true,
      });
      return;
    }
    this.add.rectangle(PULL_X, 280, 420, 100, 0x9ca3af).setStrokeStyle(3, 0x000000);
    fitText(
      this.add.text(PULL_X, 280, label, { fontSize: '30px', color: '#4b5563' }).setOrigin(0.5),
      420 - 16,
    );
    fitText(
      this.add
        .text(PULL_X, 360, `${gacha.currencyName}が足りません\n（ステージをクリアするともらえます）`, {
          fontSize: '20px',
          color: '#dc2626',
          align: 'center',
          fontStyle: 'bold',
        })
        .setOrigin(0.5, 0),
      420,
    );
  }

  private pull(): void {
    const result = pullGacha(this.gameData.gacha, this.gameData.units);
    if (result) this.showResult(result);
  }

  /** 引いた結果（仮の演出）。レア度の色のカードが回りながら出てくる。OK で画面を作り直す */
  private showResult(result: GachaResult): void {
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2 - 20;
    const color = Phaser.Display.Color.HexStringToColor(result.rarity.color).color;

    // 後ろを暗くし、ほかのボタンを押せないようにする
    this.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.7)
      .setOrigin(0, 0)
      .setDepth(OVERLAY_DEPTH)
      .setInteractive();

    const card = this.add.container(cx, cy).setDepth(OVERLAY_DEPTH);
    card.add(
      this.add.rectangle(0, 0, CARD_WIDTH, CARD_HEIGHT, 0xffffff).setStrokeStyle(10, color),
    );
    const texts: [number, string, Phaser.Types.GameObjects.Text.TextStyle][] = [
      [-100, result.rarity.name, { fontSize: '32px', color: result.rarity.color, fontStyle: 'bold' }],
      [-20, result.unit.name, { fontSize: '44px', color: '#000000', fontStyle: 'bold' }],
      [
        70,
        result.isNew ? 'NEW!' : `持っているので 経験値 +${result.xp}`,
        { fontSize: result.isNew ? '40px' : '24px', color: result.isNew ? '#dc2626' : '#374151', fontStyle: 'bold' },
      ],
    ];
    for (const [y, text, style] of texts) {
      const t = this.add.text(0, y, text, style).setOrigin(0.5);
      fitText(t, CARD_WIDTH - 32);
      card.add(t);
    }

    // 横につぶれた状態から回って開き、少し大きくなってから戻る
    card.setScale(0, 0.2);
    this.tweens.add({
      targets: card,
      scaleX: 1.1,
      scaleY: 1.1,
      angle: 360,
      duration: 500,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({ targets: card, scaleX: 1, scaleY: 1, duration: 150 });
        // レア度の色で一瞬光る
        this.cameras.main.flash(250, (color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff);
      },
    });

    // OK ボタン（カードが出てから押せる）
    this.time.delayedCall(500, () => {
      const ok = this.add
        .rectangle(cx, cy + CARD_HEIGHT / 2 + 60, 220, 64, 0xffffff)
        .setStrokeStyle(3, 0x000000)
        .setDepth(OVERLAY_DEPTH)
        .setInteractive({ useHandCursor: true });
      fitText(
        this.add
          .text(ok.x, ok.y, 'OK', { fontSize: '28px', color: '#000000' })
          .setOrigin(0.5)
          .setDepth(OVERLAY_DEPTH),
        200,
      );
      ok.on('pointerdown', () => this.scene.restart());
    });
  }
}

/** 確率を「14%」「2.5%」「0.83%」のように、小数第2位までで余分な 0 を付けずに出す */
function formatRate(rate: number): string {
  return `${Number(rate.toFixed(2))}%`;
}
