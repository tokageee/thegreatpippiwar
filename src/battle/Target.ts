/** 味方か敵か。味方は左へ、敵は右へ進む */
export type Side = 'player' | 'enemy';

/** 攻撃の対象になれるもの（ユニット・敵・城） */
export interface Target {
  readonly side: Side;
  /** 位置（x 座標）。ユニットは足元の中心、城は前面 */
  readonly x: number;
  /** いま攻撃の対象にできるか（倒された・ノックバック中は false） */
  readonly isTargetable: boolean;
  takeDamage(amount: number): void;
}

/** その陣営が進む向き。味方は左（-1）、敵は右（+1） */
export function directionOf(side: Side): 1 | -1 {
  return side === 'player' ? -1 : 1;
}
