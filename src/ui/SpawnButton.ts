import Phaser from 'phaser';
import type { UnitData } from '../data/types';
import { fitText } from './fitText';
import type { UnitHint } from './unitInfo';

export const SPAWN_BUTTON_WIDTH = 170;
export const SPAWN_BUTTON_HEIGHT = 100;
const GAUGE_HEIGHT = 8;
/** ボタンの中の文字が使える横幅（左右に余白を残す） */
const TEXT_WIDTH = SPAWN_BUTTON_WIDTH - 16;


/**
 * ユニットを出撃させるボタン（画面下に固定）。
 * お金が足りないとき・再生産待ちのときは押せない。
 */
export class SpawnButton {
  readonly unit: UnitData;
  /** 再生産が終わるまでの残り時間（ミリ秒） */
  private cooldownLeft = 0;
  private enabled = false;

  private readonly bg: Phaser.GameObjects.Rectangle;
  private readonly gauge: Phaser.GameObjects.Rectangle;
  private readonly parts: (Phaser.GameObjects.Rectangle | Phaser.GameObjects.Text)[];

  /**
   * @param x, y ボタンの左上（画面上の座標）
   * @param onPress 押されたときに呼ばれる。出撃できたら true を返す
   * @param hint 名前の下に小さく出す補足（省略可）
   * @param level ユニットのレベル。左下に小さく出す（省略可）
   */
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    unit: UnitData,
    onPress: (unit: UnitData) => boolean,
    hint?: UnitHint,
    level?: number,
  ) {
    this.unit = unit;

    this.bg = scene.add
      .rectangle(x, y, SPAWN_BUTTON_WIDTH, SPAWN_BUTTON_HEIGHT, 0xffffff)
      .setOrigin(0, 0)
      .setStrokeStyle(3, 0x000000)
      .setInteractive({ useHandCursor: true });
    const name = scene.add
      .text(x + SPAWN_BUTTON_WIDTH / 2, y + 24, unit.name, {
        fontSize: '20px',
        color: '#000000',
      })
      .setOrigin(0.5);
    const cost = scene.add
      .text(x + SPAWN_BUTTON_WIDTH / 2, y + 72, `${unit.cost}`, {
        fontSize: '24px',
        color: '#b45309',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    // 再生産ゲージ（ボタンの下端。残り時間ぶん伸びている）
    this.gauge = scene.add
      .rectangle(x, y + SPAWN_BUTTON_HEIGHT - GAUGE_HEIGHT, SPAWN_BUTTON_WIDTH, GAUGE_HEIGHT, 0x2563eb)
      .setOrigin(0, 0)
      .setVisible(false);

    fitText(name, TEXT_WIDTH);
    fitText(cost, TEXT_WIDTH);
    this.parts = [this.bg, name, cost, this.gauge];
    // レベルは名前に重ならないよう左下（再生産ゲージの上）に
    if (level !== undefined) {
      this.parts.push(
        scene.add
          .text(x + 6, y + SPAWN_BUTTON_HEIGHT - GAUGE_HEIGHT - 2, `Lv.${level}`, {
            fontSize: '13px',
            color: '#1d4ed8',
            fontStyle: 'bold',
          })
          .setOrigin(0, 1),
      );
    }
    if (hint) {
      const hintText = scene.add
        .text(x + SPAWN_BUTTON_WIDTH / 2, y + 48, hint.text, {
          fontSize: '13px',
          color: hint.color,
          fontStyle: 'bold',
        })
        .setOrigin(0.5);
      fitText(hintText, TEXT_WIDTH);
      this.parts.push(hintText);
    }
    for (const p of this.parts) p.setScrollFactor(0);

    this.bg.on('pointerdown', () => {
      if (!this.enabled) return;
      if (onPress(unit)) {
        this.cooldownLeft = unit.cooldown * 1000;
      }
    });
  }

  /** 毎フレーム呼ぶ。再生産時間を進め、押せるかどうかの見た目を更新する */
  update(deltaMs: number, money: number): void {
    this.cooldownLeft = Math.max(0, this.cooldownLeft - deltaMs);
    const cooling = this.cooldownLeft > 0;
    this.enabled = !cooling && money >= this.unit.cost;

    for (const p of this.parts) p.setAlpha(this.enabled ? 1 : 0.5);
    this.bg.setFillStyle(this.enabled ? 0xffffff : 0x9ca3af);

    this.gauge.setVisible(cooling);
    if (cooling && this.unit.cooldown > 0) {
      this.gauge.scaleX = this.cooldownLeft / (this.unit.cooldown * 1000);
    }
  }
}
