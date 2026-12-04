import type { BattleConfig } from '../data/types';

/** バトル中のお金。時間で増え、上限で止まる */
export class Wallet {
  /** 現在のお金（内部では小数で持ち、表示は切り捨て） */
  private amount: number;
  readonly max: number;
  private readonly perSecond: number;

  constructor(config: BattleConfig['wallet']) {
    this.amount = config.startMoney;
    this.max = config.max;
    this.perSecond = config.perSecond;
  }

  /** 画面に出すお金（整数） */
  get money(): number {
    return Math.floor(this.amount);
  }

  /** 経過時間（ミリ秒）ぶんお金を増やす */
  update(deltaMs: number): void {
    this.amount = Math.min(this.max, this.amount + (this.perSecond * deltaMs) / 1000);
  }

  canAfford(cost: number): boolean {
    return this.money >= cost;
  }

  /** 払えたら true。足りなければ何もせず false */
  spend(cost: number): boolean {
    if (!this.canAfford(cost)) return false;
    this.amount -= cost;
    return true;
  }
}
