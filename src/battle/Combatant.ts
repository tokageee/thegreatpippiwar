import Phaser from 'phaser';
import type { CombatantData } from '../data/types';
import { GROUND_Y } from './Battlefield';

/** 味方か敵か。味方は左へ、敵は右へ進む */
export type Side = 'player' | 'enemy';

/** 見た目の大きさ（絵ができるまでの仮の四角） */
const BODY_WIDTH = 40;
const BODY_HEIGHT = 60;

const COLORS: Record<Side, number> = {
  player: 0x3b82f6,
  enemy: 0xdc2626,
};

/**
 * 戦場にいる1体（味方ユニット・敵の共通部分）。
 * いまは表示だけ。移動は #7、攻撃は #8、HP は #9 で追加する。
 */
export class Combatant {
  readonly data: CombatantData;
  readonly side: Side;
  /** 足元の中心の x 座標 */
  x: number;
  private readonly body: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, data: CombatantData, side: Side, x: number) {
    this.data = data;
    this.side = side;
    this.x = x;

    this.body = scene.add
      .rectangle(x, GROUND_Y, BODY_WIDTH, BODY_HEIGHT, COLORS[side])
      .setOrigin(0.5, 1)
      .setStrokeStyle(2, 0x000000);
    this.label = scene.add
      .text(x, GROUND_Y - BODY_HEIGHT - 4, data.name, {
        fontSize: '14px',
        color: '#000000',
      })
      .setOrigin(0.5, 1);
  }

  /** x 座標の変更を見た目に反映する */
  syncView(): void {
    this.body.x = this.x;
    this.label.x = this.x;
  }

  destroy(): void {
    this.body.destroy();
    this.label.destroy();
  }
}
