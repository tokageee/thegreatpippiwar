import Phaser from 'phaser';
import type { AttackEffect, CombatantData, EffectKind } from '../data/types';
import { GROUND_Y } from './Battlefield';
import { directionOf, type Side, type Target } from './Target';

export type { Side } from './Target';

/** 見た目の大きさ（絵ができるまでの仮の四角） */
const BODY_WIDTH = 40;
const BODY_HEIGHT = 60;
const HP_BAR_WIDTH = 40;
const HP_BAR_HEIGHT = 5;

/** ノックバックで下がる距離（px）と時間（ミリ秒）、跳ねる高さ（px） */
const KNOCKBACK_DISTANCE = 90;
const KNOCKBACK_DURATION = 450;
const KNOCKBACK_HOP = 40;
/** 倒されたときは、ふつうのノックバックの何倍吹っ飛ぶか（距離・高さ・時間） */
const DEATH_DISTANCE_SCALE = 2;
const DEATH_HOP_SCALE = 3;
const DEATH_DURATION_SCALE = 1.5;
/** 倒されて吹っ飛ぶあいだに回る角度（度） */
const DEATH_SPIN = 540;

const COLORS: Record<Side, number> = {
  player: 0x3b82f6,
  enemy: 0xdc2626,
};
/** 攻撃の溜め中の色 */
const ATTACK_COLORS: Record<Side, number> = {
  player: 0x93c5fd,
  enemy: 0xfca5a5,
};

/** 遅くされているあいだの、歩き・攻撃の速さの倍率 */
const SLOW_FACTOR = 0.3;
/** 止められている／遅くされているあいだの体の色 */
const FREEZE_COLOR = 0x67e8f9;
const SLOW_COLOR = 0xa78bfa;
/** 特殊能力が発動したときに出す文字と色 */
const EFFECT_POPUPS: Record<EffectKind, { text: string; color: string }> = {
  knockback: { text: 'ふっとばし！', color: '#fde047' },
  freeze: { text: 'ストップ！', color: '#67e8f9' },
  slow: { text: 'スロー…', color: '#c4b5fd' },
};

type State = 'walk' | 'attack' | 'knockback' | 'dead';

/** 動ける範囲（両方の城の前面のあいだ） */
export interface MoveBounds {
  minX: number;
  maxX: number;
}

/**
 * 戦場にいる1体（味方ユニット・敵の共通部分）。
 *
 * 動き方：
 * - 歩く：前方の一番近い相手（ユニットか城）が射程に入るまで進む
 * - 攻撃：止まって攻撃を始め、溜め時間（attackWindup）のあとにダメージを与える。
 *         単体攻撃は一番前の相手だけ、範囲攻撃（areaAttack）は射程内の全員に当たる。
 *         攻撃間隔（attackInterval）が過ぎたら、相手がまだ射程内なら次の攻撃、いなければまた歩く
 * - ノックバック：最大HP ÷ (knockbacks + 1) のダメージを受けるたびに後ろへ吹っ飛ぶ
 *         （生きているあいだに knockbacks 回）。そのあいだは攻撃が中断され、攻撃も受けない。
 *         倒されるときは、それとは別に大きく吹っ飛んでから消える
 * - 特殊能力（effects）：攻撃が当たった相手に確率で効果を付ける。
 *         ふっとばす＝ノックバックさせる、止める＝その場で動きも攻撃の溜めも止まる、
 *         遅くする＝歩き・攻撃のテンポが SLOW_FACTOR 倍になる。城には効かない
 */
export class Combatant implements Target {
  readonly data: CombatantData;
  readonly side: Side;
  /** 足元の中心の x 座標 */
  x: number;
  private hp: number;
  private state: State = 'walk';
  /** HPが0になり、最後のノックバックが終わったら消える */
  private dying = false;
  /** 攻撃を始めてから／ノックバックを始めてからの経過時間（ミリ秒） */
  private stateElapsed = 0;
  /** 今回の攻撃でもうダメージを与えたか */
  private attackHit = false;
  /** 止められている／遅くされている残り時間（ミリ秒） */
  private freezeLeft = 0;
  private slowLeft = 0;

  private readonly scene: Phaser.Scene;
  private readonly bounds: MoveBounds;
  private readonly body: Phaser.GameObjects.Rectangle;
  private readonly hpBarBg: Phaser.GameObjects.Rectangle;
  private readonly hpBar: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    data: CombatantData,
    side: Side,
    x: number,
    bounds: MoveBounds,
  ) {
    this.scene = scene;
    this.data = data;
    this.side = side;
    this.x = x;
    this.bounds = bounds;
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

  get isTargetable(): boolean {
    return this.state === 'walk' || this.state === 'attack';
  }

  /** 消えた（もう戦場にいない）なら true */
  get isGone(): boolean {
    return this.state === 'dead';
  }

  /**
   * 毎フレーム呼ぶ。
   * @param opponents 相手側のユニットと城
   */
  update(deltaMs: number, opponents: readonly Target[]): void {
    if (this.state === 'dead') return;
    this.freezeLeft = Math.max(0, this.freezeLeft - deltaMs);
    this.slowLeft = Math.max(0, this.slowLeft - deltaMs);

    if (this.state === 'knockback') {
      // 吹っ飛びは止める・遅くするの影響を受けない
      this.stateElapsed += deltaMs;
      this.updateKnockback(deltaMs);
      this.syncView();
      return;
    }

    // 歩き・攻撃は、止められていれば進まず、遅くされていればゆっくり進む
    const dt = deltaMs * this.timeScale;
    this.stateElapsed += dt;

    if (this.state === 'walk') {
      if (this.targetsInRange(opponents).length > 0) {
        this.startAttack();
      } else {
        this.moveBy(directionOf(this.side) * this.data.speed * (dt / 1000));
      }
    } else if (this.state === 'attack') {
      // 溜め時間が終わったらダメージ
      if (!this.attackHit && this.stateElapsed >= this.data.attackWindup * 1000) {
        this.attackHit = true;
        const targets = this.targetsInRange(opponents);
        const hits = this.data.areaAttack ? targets : targets.slice(0, 1);
        for (const t of hits) {
          t.takeDamage(this.data.attack);
          if (t instanceof Combatant) t.receiveEffects(this.data.effects);
        }
      }
      // 攻撃間隔が過ぎたら、次の攻撃か、また歩くか
      if (this.stateElapsed >= this.data.attackInterval * 1000) {
        if (this.targetsInRange(opponents).length > 0) this.startAttack();
        else this.setState('walk');
      }
    }

    this.syncView();
  }

  takeDamage(amount: number): void {
    if (!this.isTargetable) return;

    // 最大HP を (knockbacks + 1) 等分した区切りを、今回のダメージでまたいだらノックバック。
    // 最後の区切り（HP 0）は倒されたときの吹っ飛びなので、生きているあいだに knockbacks 回吹っ飛ぶ
    const step = this.data.hp / (this.data.knockbacks + 1);
    const before = Math.floor((this.data.hp - this.hp) / step);
    this.hp = Math.max(0, this.hp - amount);
    const after = Math.floor((this.data.hp - this.hp) / step);
    this.showDamage(amount);

    if (this.hp <= 0) {
      this.dying = true;
      this.knockback();
    } else if (after > before) {
      this.knockback();
    }
  }

  /** 後ろへ吹っ飛ばす（ダメージによるもの以外に、大砲や特殊能力からも呼ぶ） */
  knockback(): void {
    if (this.state === 'dead') return;
    this.setState('knockback');
  }

  /**
   * 攻撃に付いていた特殊能力を、確率に従って受ける。
   * 倒された（または倒されて吹っ飛んでいる）ときは何も起きない
   */
  receiveEffects(effects: readonly AttackEffect[]): void {
    for (const e of effects) {
      if (this.dying || this.state === 'dead') return;
      if (Math.random() * 100 >= e.chance) continue;
      if (e.kind === 'knockback') this.knockback();
      else if (e.kind === 'freeze') this.freezeLeft = Math.max(this.freezeLeft, e.duration * 1000);
      else this.slowLeft = Math.max(this.slowLeft, e.duration * 1000);
      const popup = EFFECT_POPUPS[e.kind];
      this.showPopup(popup.text, popup.color, 24);
    }
  }

  /** 歩き・攻撃の速さの倍率。止められていれば 0、遅くされていれば SLOW_FACTOR */
  private get timeScale(): number {
    if (this.freezeLeft > 0) return 0;
    if (this.slowLeft > 0) return SLOW_FACTOR;
    return 1;
  }

  /** 射程内の相手を、前にいる順に並べて返す */
  private targetsInRange(opponents: readonly Target[]): Target[] {
    const dir = directionOf(this.side);
    return opponents
      .filter((t) => t.isTargetable)
      .map((t) => ({ t, d: (t.x - this.x) * dir }))
      // 少し後ろ（重なっている）相手も対象にする
      .filter(({ d }) => d >= -BODY_WIDTH && d <= this.data.range)
      .sort((a, b) => a.d - b.d)
      .map(({ t }) => t);
  }

  /** 今のノックバックにかかる時間（倒されたときは長め） */
  private get knockbackDuration(): number {
    return KNOCKBACK_DURATION * (this.dying ? DEATH_DURATION_SCALE : 1);
  }

  private updateKnockback(deltaMs: number): void {
    const back = -directionOf(this.side);
    const distance = KNOCKBACK_DISTANCE * (this.dying ? DEATH_DISTANCE_SCALE : 1);
    this.moveBy(back * distance * (deltaMs / this.knockbackDuration));
    if (this.stateElapsed >= this.knockbackDuration) {
      if (this.dying) this.die();
      else this.setState('walk');
    }
  }

  private moveBy(dx: number): void {
    this.x = Phaser.Math.Clamp(this.x + dx, this.bounds.minX, this.bounds.maxX);
  }

  private startAttack(): void {
    this.setState('attack');
    this.attackHit = false;
  }

  private setState(state: State): void {
    this.state = state;
    this.stateElapsed = 0;
  }

  private syncView(): void {
    if (this.state === 'dead') return;
    // ノックバック中は放物線を描いて跳ねる。倒されたときは高く跳ねて回る
    const t =
      this.state === 'knockback' ? Math.min(1, this.stateElapsed / this.knockbackDuration) : 0;
    const hop =
      Math.sin(Math.PI * t) * KNOCKBACK_HOP * (this.dying ? DEATH_HOP_SCALE : 1);
    this.body.angle = this.dying ? -directionOf(this.side) * DEATH_SPIN * t : 0;
    const left = this.x - HP_BAR_WIDTH / 2;
    const barY = GROUND_Y - BODY_HEIGHT - 10 - hop;

    this.body.setPosition(this.x, GROUND_Y - hop);
    this.hpBarBg.setPosition(left, barY);
    this.hpBar.setPosition(left, barY);
    this.label.setPosition(this.x, barY - 2);
    this.hpBar.scaleX = this.hp / this.data.hp;

    this.body.setFillStyle(this.bodyColor);
    this.body.setAlpha(this.dying ? 1 - t * t : 1);
  }

  /**
   * 体の色。倒されて吹っ飛んでいるあいだは灰色、止められている／遅くされているあいだはその色、
   * 攻撃の溜め中は薄い色
   */
  private get bodyColor(): number {
    if (this.dying) return 0x6b7280;
    if (this.freezeLeft > 0) return FREEZE_COLOR;
    if (this.slowLeft > 0) return SLOW_COLOR;
    if (this.state === 'attack' && !this.attackHit) return ATTACK_COLORS[this.side];
    return COLORS[this.side];
  }

  /** 受けたダメージを数字で一瞬表示する */
  private showDamage(amount: number): void {
    this.showPopup(`${amount}`, '#ffffff', 0);
  }

  /** 頭の上に文字を一瞬表示する。raise は通常の位置からさらに上へずらす量（px） */
  private showPopup(message: string, color: string, raise: number): void {
    const text = this.scene.add
      .text(this.x, GROUND_Y - BODY_HEIGHT - 20 - raise, message, {
        fontSize: '18px',
        color,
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
