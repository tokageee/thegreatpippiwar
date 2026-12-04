import Phaser from 'phaser';
import type { BattleConfig } from '../data/types';
import { CASTLE_HEIGHT, GROUND_Y } from './Battlefield';
import type { Combatant } from './Combatant';

/**
 * 自分の城の大砲。時間で溜まり、撃つと城の前から range までの敵全員に
 * ダメージを与えてノックバックさせる。
 */
export class Cannon {
  /** 溜まった時間（ミリ秒） */
  private charged = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly config: BattleConfig['cannon'],
    /** 自分の城の前面の x 座標 */
    private readonly origin: number,
  ) {}

  /** 溜まり具合（0〜1） */
  get progress(): number {
    return Math.min(1, this.charged / (this.config.chargeTime * 1000));
  }

  get isReady(): boolean {
    return this.progress >= 1;
  }

  update(deltaMs: number): void {
    this.charged += deltaMs;
  }

  /** 撃つ。溜まっていなければ何もしない */
  fire(enemies: readonly Combatant[]): void {
    if (!this.isReady) return;
    this.charged = 0;

    const reach = this.origin - this.config.range;
    for (const e of enemies) {
      if (e.isTargetable && e.x >= reach && e.x <= this.origin) {
        e.takeDamage(this.config.damage);
        e.knockback();
      }
    }
    this.showBeam(reach);
  }

  /** 城から左へ伸びる光線の演出 */
  private showBeam(reach: number): void {
    const y = GROUND_Y - CASTLE_HEIGHT / 3;
    const beam = this.scene.add
      .rectangle(this.origin, y, this.origin - reach, 40, 0xfde047)
      .setOrigin(1, 0.5)
      .setAlpha(0.9);
    beam.scaleX = 0;
    this.scene.tweens.add({
      targets: beam,
      scaleX: 1,
      duration: 200,
      onComplete: () =>
        this.scene.tweens.add({
          targets: beam,
          alpha: 0,
          duration: 300,
          onComplete: () => beam.destroy(),
        }),
    });
    this.scene.cameras.main.shake(200, 0.01);
  }
}
