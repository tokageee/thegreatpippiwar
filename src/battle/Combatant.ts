import Phaser from 'phaser';
import type { CombatantData } from '../data/types';
import { GROUND_Y } from './Battlefield';
import { directionOf, type Side, type Target } from './Target';

export type { Side } from './Target';

/** 見た目の大きさ（絵ができるまでの仮の四角） */
const BODY_WIDTH = 40;
const BODY_HEIGHT = 60;
const HP_BAR_WIDTH = 40;
const HP_BAR_HEIGHT = 5;

const COLORS: Record<Side, number> = {
  player: 0x3b82f6,
  enemy: 0xdc2626,
};
/** 攻撃中（溜め〜攻撃）の色 */
const ATTACK_COLORS: Record<Side, number> = {
  player: 0x93c5fd,
  enemy: 0xfca5a5,
};

type State = 'walk' | 'attack' | 'dead';

/**
 * 戦場にいる1体（味方ユニット・敵の共通部分）。
 *
 * 動き方：
 * - 歩く：前方の一番近い相手（ユニットか城）が射程に入るまで進む
 * - 攻撃：止まって攻撃を始め、溜め時間（attackWindup）のあとにダメージを与える。
 *         攻撃間隔（attackInterval）が過ぎたら、相手がまだ射程内なら次の攻撃、いなければまた歩く
 */
export class Combatant implements Target {
  readonly data: CombatantData;
  readonly side: Side;
  /** 足元の中心の x 座標 */
  x: number;
  private hp: number;
  private state: State = 'walk';
  /** 攻撃を始めてからの経過時間（ミリ秒） */
  private attackElapsed = 0;
  /** 今回の攻撃でもうダメージを与えたか */
  private attackHit = false;

  private readonly scene: Phaser.Scene;
  private readonly body: Phaser.GameObjects.Rectangle;
  private readonly hpBarBg: Phaser.GameObjects.Rectangle;
  private readonly hpBar: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, data: CombatantData, side: Side, x: number) {
    this.scene = scene;
    this.data = data;
    this.side = side;
    this.x = x;
    this.hp = data.hp;

    this.body = scene.add
      .rectangle(x, GROUND_Y, BODY_WIDTH, BODY_HEIGHT, COLORS[side])
      .setOrigin(0.5, 1)
      .setStrokeStyle(2, 0x000000);
    const barY = GROUND_Y - BODY_HEIGHT - 10;
    this.hpBarBg = scene.add
      .rectangle(x - HP_BAR_WIDTH / 2, barY, HP_BAR_WIDTH, HP_BAR_HEIGHT, 0x333333)
      .setOrigin(0, 0);
    this.hpBar = scene.add
      .rectangle(x - HP_BAR_WIDTH / 2, barY, HP_BAR_WIDTH, HP_BAR_HEIGHT, 0x22c55e)
      .setOrigin(0, 0);
    this.label = scene.add
      .text(x, barY - 2, data.name, { fontSize: '14px', color: '#000000' })
      .setOrigin(0.5, 1);
  }

  get isAlive(): boolean {
    return this.state !== 'dead';
  }

  /**
   * 毎フレーム呼ぶ。
   * @param opponents 相手側のユニットと城（生きているもの）
   */
  update(deltaMs: number, opponents: readonly Target[]): void {
    if (this.state === 'dead') return;

    if (this.state === 'walk') {
      if (this.findTargetInRange(opponents)) {
        this.startAttack();
      } else {
        this.x += directionOf(this.side) * this.data.speed * (deltaMs / 1000);
      }
    }

    if (this.state === 'attack') {
      this.attackElapsed += deltaMs;

      // 溜め時間が終わったらダメージ。そのとき射程内にいる一番近い相手に当たる（単体攻撃）
      if (!this.attackHit && this.attackElapsed >= this.data.attackWindup * 1000) {
        this.attackHit = true;
        this.findTargetInRange(opponents)?.takeDamage(this.data.attack);
      }

      // 攻撃間隔が過ぎたら、次の攻撃か、また歩くか
      if (this.attackElapsed >= this.data.attackInterval * 1000) {
        if (this.findTargetInRange(opponents)) {
          this.startAttack();
        } else {
          this.state = 'walk';
        }
      }
    }

    this.syncView();
  }

  takeDamage(amount: number): void {
    if (this.state === 'dead') return;
    this.hp -= amount;
    this.showDamage(amount);
    if (this.hp <= 0) {
      this.hp = 0;
      this.die();
    }
  }

  /** 前方で一番近い相手。射程外なら undefined */
  private findTargetInRange(opponents: readonly Target[]): Target | undefined {
    const dir = directionOf(this.side);
    let nearest: Target | undefined;
    let nearestDistance = Infinity;
    for (const t of opponents) {
      if (!t.isAlive) continue;
      // 進む向きに測った距離。少し後ろ（重なっている）相手も対象にする
      const d = (t.x - this.x) * dir;
      if (d < -BODY_WIDTH) continue;
      if (d < nearestDistance) {
        nearest = t;
        nearestDistance = d;
      }
    }
    return nearestDistance <= this.data.range ? nearest : undefined;
  }

  private startAttack(): void {
    this.state = 'attack';
    this.attackElapsed = 0;
    this.attackHit = false;
  }

  private syncView(): void {
    const left = this.x - HP_BAR_WIDTH / 2;
    this.body.x = this.x;
    this.hpBarBg.x = left;
    this.hpBar.x = left;
    this.label.x = this.x;
    this.hpBar.scaleX = Math.max(0, this.hp / this.data.hp);
    // 溜め中は色を薄くして、攻撃しようとしているのが分かるようにする
    const charging = this.state === 'attack' && !this.attackHit;
    this.body.setFillStyle(charging ? ATTACK_COLORS[this.side] : COLORS[this.side]);
  }

  /** 受けたダメージを数字で一瞬表示する */
  private showDamage(amount: number): void {
    const text = this.scene.add
      .text(this.x, GROUND_Y - BODY_HEIGHT - 20, `${amount}`, {
        fontSize: '18px',
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1);
    this.scene.tweens.add({
      targets: text,
      y: text.y - 30,
      alpha: 0,
      duration: 600,
      onComplete: () => text.destroy(),
    });
  }

  private die(): void {
    this.state = 'dead';
    for (const o of [this.body, this.hpBarBg, this.hpBar, this.label]) o.destroy();
  }
}
