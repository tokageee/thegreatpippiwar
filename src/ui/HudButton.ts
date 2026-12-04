import Phaser from 'phaser';
import { fitText } from './fitText';

export const HUD_BUTTON_WIDTH = 160;
export const HUD_BUTTON_HEIGHT = 100;
const GAUGE_HEIGHT = 10;
/** ボタンの中の文字が使える横幅（左右に余白を残す） */
const TEXT_WIDTH = HUD_BUTTON_WIDTH - 16;

/**
 * 画面に固定された、押せる／押せないが切り替わる四角いボタン。
 * 下端にゲージ（0〜1）を出せる。お金のレベルアップや大砲に使う。
 */
export class HudButton {
  private enabled = false;
  private readonly bg: Phaser.GameObjects.Rectangle;
  private readonly title: Phaser.GameObjects.Text;
  private readonly sub: Phaser.GameObjects.Text;
  private readonly gauge: Phaser.GameObjects.Rectangle;
  private readonly baseColor: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    color: number,
    onPress: () => void,
  ) {
    this.baseColor = color;
    this.bg = scene.add
      .rectangle(x, y, HUD_BUTTON_WIDTH, HUD_BUTTON_HEIGHT, color)
      .setOrigin(0, 0)
      .setStrokeStyle(3, 0x000000)
      .setInteractive({ useHandCursor: true });
    this.title = scene.add
      .text(x + HUD_BUTTON_WIDTH / 2, y + 30, '', { fontSize: '20px', color: '#000000' })
      .setOrigin(0.5);
    this.sub = scene.add
      .text(x + HUD_BUTTON_WIDTH / 2, y + 62, '', {
        fontSize: '20px',
        color: '#000000',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    this.gauge = scene.add
      .rectangle(x, y + HUD_BUTTON_HEIGHT - GAUGE_HEIGHT, HUD_BUTTON_WIDTH, GAUGE_HEIGHT, 0xf59e0b)
      .setOrigin(0, 0);
    for (const p of [this.bg, this.title, this.sub, this.gauge]) p.setScrollFactor(0);

    this.bg.on('pointerdown', () => {
      if (this.enabled) onPress();
    });
  }

  /**
   * 表示を更新する。
   * @param gauge 下端のゲージ（0〜1）。undefined ならゲージを出さない
   */
  set(title: string, sub: string, enabled: boolean, gauge?: number): void {
    this.enabled = enabled;
    // 毎フレーム呼ばれるので、文字が変わったときだけ収め直す
    if (this.title.text !== title) fitText(this.title.setText(title), TEXT_WIDTH);
    if (this.sub.text !== sub) fitText(this.sub.setText(sub), TEXT_WIDTH);
    this.bg.setFillStyle(enabled ? this.baseColor : 0x9ca3af);
    for (const p of [this.bg, this.title, this.sub]) p.setAlpha(enabled ? 1 : 0.6);
    this.gauge.setVisible(gauge !== undefined);
    if (gauge !== undefined) this.gauge.scaleX = Phaser.Math.Clamp(gauge, 0, 1);
  }
}
