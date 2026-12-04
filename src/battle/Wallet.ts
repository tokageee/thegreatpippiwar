import type { BattleConfig, WalletLevel } from '../data/types';

/**
 * バトル中のお金。時間で増え、上限で止まる。
 * お金を払ってレベルを上げると、上限と増える速さが上がる。
 */
export class Wallet {
  /** 現在のお金（内部では小数で持ち、表示は切り捨て） */
  private amount: number;
  private readonly levels: readonly WalletLevel[];
  /** 現在のレベル（0 始まりの添字。表示はこれ +1） */
  private levelIndex = 0;

  constructor(config: BattleConfig['wallet']) {
    this.amount = config.startMoney;
    this.levels = config.levels;
  }

  /** 画面に出すお金（整数） */
  get money(): number {
    return Math.floor(this.amount);
  }

  get max(): number {
    return this.current.max;
  }

  /** 画面に出すレベル（1 始まり） */
  get level(): number {
    return this.levelIndex + 1;
  }

  /** 次のレベルに上げる費用。最大レベルなら undefined */
  get upgradeCost(): number | undefined {
    return this.current.upgradeCost;
  }

  private get current(): WalletLevel {
    return this.levels[this.levelIndex];
  }

  /** 経過時間（ミリ秒）ぶんお金を増やす */
  update(deltaMs: number): void {
    const { max, perSecond } = this.current;
    this.amount = Math.min(max, this.amount + (perSecond * deltaMs) / 1000);
  }

  /** お金を受け取る（敵を倒したときなど）。上限は超えない */
  earn(amount: number): void {
    this.amount = Math.min(this.max, this.amount + amount);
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

  canUpgrade(): boolean {
    const cost = this.upgradeCost;
    return cost !== undefined && this.canAfford(cost);
  }

  /** お金を払ってレベルを1つ上げる。上げられたら true */
  upgrade(): boolean {
    const cost = this.upgradeCost;
    if (cost === undefined || !this.spend(cost)) return false;
    this.levelIndex++;
    return true;
  }
}
