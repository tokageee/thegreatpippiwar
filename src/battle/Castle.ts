import Phaser from 'phaser';
import { CASTLE_HEIGHT, CASTLE_WIDTH, GROUND_Y } from './Battlefield';
import type { Side, Target } from './Target';

const HP_BAR_WIDTH = 160;
const HP_BAR_HEIGHT = 14;

/** 城。HPが0になると負け（自分の城）／勝ち（敵の城） */
export class Castle implements Target {
  readonly side: Side;
  /** 前面の x 座標（ユニットはここを目がけて攻撃する） */
  readonly x: number;
  readonly maxHp: number;
  private hp: number;

  private readonly body: Phaser.GameObjects.Rectangle;
  private readonly hpBar: Phaser.GameObjects.Rectangle;
  private readonly hpText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, side: Side, front: number, centerX: number, maxHp: number) {
    this.side = side;
    this.x = front;
    this.maxHp = maxHp;
    this.hp = maxHp;

    const color = side === 'player' ? 0x1e3a8a : 0x8b0000;
    const label = side === 'player' ? '自分の城' : '敵の城';
    const top = GROUND_Y - CASTLE_HEIGHT;

    this.body = scene.add
      .rectangle(centerX, GROUND_Y, CASTLE_WIDTH, CASTLE_HEIGHT, color)
      .setOrigin(0.5, 1)
      .setStrokeStyle(4, 0x000000);
    scene.add
      .text(centerX, top - 52, label, { fontSize: '22px', color: '#000000' })
      .setOrigin(0.5, 1);

    // HPバー（背景＋中身）と数値
    scene.add
      .rectangle(centerX - HP_BAR_WIDTH / 2, top - 40, HP_BAR_WIDTH, HP_BAR_HEIGHT, 0x333333)
      .setOrigin(0, 0);
    this.hpBar = scene.add
      .rectangle(centerX - HP_BAR_WIDTH / 2, top - 40, HP_BAR_WIDTH, HP_BAR_HEIGHT, 0x22c55e)
      .setOrigin(0, 0);
    this.hpText = scene.add
      .text(centerX, top - 22, '', { fontSize: '16px', color: '#000000' })
      .setOrigin(0.5, 0);
    this.refresh();
  }

  get isAlive(): boolean {
    return this.hp > 0;
  }

  get isTargetable(): boolean {
    return this.isAlive;
  }

  /** 残りHPの割合（0〜100） */
  get hpPercent(): number {
    return (this.hp / this.maxHp) * 100;
  }

  takeDamage(amount: number): void {
    if (!this.isAlive) return;
    this.hp = Math.max(0, this.hp - amount);
    this.refresh();
    if (!this.isAlive) this.body.setFillStyle(0x444444);
  }

  private refresh(): void {
    this.hpBar.scaleX = this.hp / this.maxHp;
    this.hpText.setText(`${Math.ceil(this.hp)} / ${this.maxHp}`);
  }
}
