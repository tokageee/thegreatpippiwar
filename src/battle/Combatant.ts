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
const HP_BAR_Y = GROUND_Y - BODY_HEIGHT - 10;

/** ノックバック：後ろへ跳ねながら下がる距離・高さ・時間 */
const KNOCKBACK_DISTANCE = 90;
const KNOCKBACK_HEIGHT = 40;
const KNOCKBACK_MS = 450;
/** 倒されたとき：大きく吹っ飛んで回りながら消える */
const DEATH_DISTANCE = 180;
const DEATH_HEIGHT = 120;
const DEATH_MS = 700;

const COLORS: Record<Side, number> = {
  player: 0x3b82f6,
  enemy: 0xdc2626,
};
/** 攻撃中（溜め〜攻撃）の色 */
const ATTACK_COLORS: Record<Side, number> = {
  player: 0x93c5fd,
  enemy: 0xfca5a5,
};

type State = 'walk' | 'attack' | 'knockback' | 'dead';

/** 0→1 の進み具合 t に対する放物線の高さ（t=0.5 で height） */
function arc(t: number, height: number): number {
  return 4 * height * t * (1 - t);
}

/**
 * 戦場にいる1体（味方ユニット・敵の共通部分）。
 *
 * 動き方：
 * - 歩く：前方の一番近い相手（ユニットか城）が射程に入るまで進む
 * - 攻撃：止まって攻撃を始め、溜め時間（attackWindup）のあとにダメージを与える。
 *         攻撃間隔（attackInterval）が過ぎたら、相手がまだ射程内なら次の攻撃、いなければまた歩く
 * - ノックバック：最大HP÷ノックバック回数 のダメージを受けるたびに後ろへ跳ねて下がる。
 *         そのあいだは攻撃・移動しない（溜め中の攻撃も取り消し）。
 *         HPが0になったときは、最後のノックバックとして大きく吹っ飛んで消える
 */
export class Combatant implements Target {
  readonly data: CombatantData;
  readonly side: Side;
  /** 足元の中心の x 座標 */
  x: number;
  private hp: number;
  private state: State = 'walk';
  /** 出撃した位置（自分の城の前）。ノックバックでこれより後ろには下がらない */
  private readonly homeX: number;
  /** 攻撃を始めてからの経過時間（ミリ秒） */
  private attackElapsed = 0;
  /** 今回の攻撃でもうダメージを与えたか */
  private attackHit = false;
  /** これまでにノックバックした回数 */
  private knockbacksTaken = 0;
  /** ノックバックを始めてからの経過時間（ミリ秒）と、始めた位置 */
  private knockbackElapsed = 0;
  private knockbackFromX = 0;
  /** 地面から浮いている高さ（ノックバック中に跳ねる） */
  private lift = 0;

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
    this.homeX = x;
    this.hp = data.hp;

    this.body = scene.add
      .rectangle(x, GROUND_Y, BODY_WIDTH, BODY_HEIGHT, COLORS[side])
      .setOrigin(0.5, 1)
      .setStrokeStyle(2, 0x000000);
    this.hpBarBg = scene.add
      .rectangle(x - HP_BAR_WIDTH / 2, HP_BAR_Y, HP_BAR_WIDTH, HP_BAR_HEIGHT, 0x333333)
      .setOrigin(0, 0);
    this.hpBar = scene.add
      .rectangle(x - HP_BAR_WIDTH / 2, HP_BAR_Y, HP_BAR_WIDTH, HP_BAR_HEIGHT, 0x22c55e)
      .setOrigin(0, 0);
    this.label = scene.add
      .text(x, HP_BAR_Y - 2, data.name, { fontSize: '14px', color: '#000000' })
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

    if (this.state === 'knockback') {
      this.updateKnockback(deltaMs);
      this.syncView();
      return;
    }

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
    this.hp = Math.max(0, this.hp - amount);
    this.showDamage(amount);
    if (this.hp <= 0) {
      this.die();
      return;
    }

    // 最大HP÷ノックバック回数 のダメージごとに1回ノックバック。
    // 1発で複数の区切りをまたいでも、吹っ飛ぶのは1回
    const step = this.data.hp / this.data.knockbacks;
    const crossed = Math.floor((this.data.hp - this.hp) / step);
    if (crossed > this.knockbacksTaken) {
      this.knockbacksTaken = crossed;
      this.startKnockback();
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

  private startKnockback(): void {
    // ノックバック中にさらに区切りをまたいでも、今の吹っ飛びを続ける
    if (this.state === 'knockback') return;
    this.state = 'knockback';
    this.knockbackElapsed = 0;
    this.knockbackFromX = this.x;
  }

  private updateKnockback(deltaMs: number): void {
    this.knockbackElapsed += deltaMs;
    const t = Math.min(1, this.knockbackElapsed / KNOCKBACK_MS);
    // 最初は勢いよく、だんだんゆっくり後ろへ（ease-out）
    const back = KNOCKBACK_DISTANCE * (1 - (1 - t) * (1 - t));
    const dir = directionOf(this.side);
    this.x = this.knockbackFromX - dir * back;
    // 自分の城より後ろには下がらない
    if ((this.x - this.homeX) * dir < 0) this.x = this.homeX;
    this.lift = arc(t, KNOCKBACK_HEIGHT);

    if (t >= 1) {
      this.lift = 0;
      this.state = 'walk';
    }
  }

  private syncView(): void {
    const left = this.x - HP_BAR_WIDTH / 2;
    this.body.x = this.x;
    this.hpBarBg.x = left;
    this.hpBar.x = left;
    this.label.x = this.x;
    this.body.y = GROUND_Y - this.lift;
    this.hpBarBg.y = HP_BAR_Y - this.lift;
    this.hpBar.y = HP_BAR_Y - this.lift;
    this.label.y = HP_BAR_Y - 2 - this.lift;
    this.hpBar.scaleX = Math.max(0, this.hp / this.data.hp);
    // 溜め中は色を薄くして、攻撃しようとしているのが分かるようにする
    const charging = this.state === 'attack' && !this.attackHit;
    this.body.setFillStyle(charging ? ATTACK_COLORS[this.side] : COLORS[this.side]);
  }

  /** 受けたダメージを数字で一瞬表示する */
  private showDamage(amount: number): void {
    const text = this.scene.add
      .text(this.x, GROUND_Y - BODY_HEIGHT - 20 - this.lift, `${amount}`, {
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

  /**
   * 倒された。すぐに戦場から外し（isAlive が false になる）、
   * 見た目だけ大きく吹っ飛びながら回って消える
   */
  private die(): void {
    this.state = 'dead';
    for (const o of [this.hpBarBg, this.hpBar, this.label]) o.destroy();

    const body = this.body;
    const dir = directionOf(this.side);
    const fromX = this.x;
    const fromY = body.y;
    body.setFillStyle(COLORS[this.side]);
    body.setOrigin(0.5, 0.5);
    body.y = fromY - BODY_HEIGHT / 2;
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: DEATH_MS,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 1;
        body.x = fromX - dir * DEATH_DISTANCE * t;
        // 跳ね上がってから地面より下へ落ちていく
        body.y = fromY - BODY_HEIGHT / 2 - arc(t, DEATH_HEIGHT) + t * t * 60;
        body.angle = -dir * 540 * t;
        body.alpha = 1 - t * t;
      },
      onComplete: () => body.destroy(),
    });
  }
}
