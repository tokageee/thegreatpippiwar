import type { GachaConfig, GachaRarity, UnitData } from '../data/types';
import { notifyChange } from './changes';
import { addOwnedUnit, isOwned } from './lineup';
import { addXp } from './upgrade';

/**
 * ガチャとその通貨（コイン）。通貨はステージクリアでもらえる（現金の課金はしない）。
 * 特定の組み合わせをそろえると景品がもらえる方式（コンプガチャ）にはしない。
 * 変わるたびに notifyChange() で知らせ、save.ts がブラウザに保存する。
 */

/** 持っている通貨 */
let coins = 0;

export function getCoins(): number {
  return coins;
}

/** 通貨を受け取る（ステージクリアなど） */
export function addCoins(amount: number): void {
  coins += amount;
  notifyChange();
}

/** 1回引いた結果 */
export interface GachaResult {
  unit: UnitData;
  rarity: GachaRarity;
  /** 初めて手に入れたなら true */
  isNew: boolean;
  /** すでに持っていたときにもらえた経験値（初めてなら 0） */
  xp: number;
}

/**
 * レア度を確率どおりに選び、その中からユニットを同じ確率で選ぶ。
 * @param random 0 以上 1 未満の乱数を返す関数（確かめるときに差し替えられる）
 */
export function drawGacha(
  rarities: readonly GachaRarity[],
  random: () => number = Math.random,
): { rarity: GachaRarity; unitId: string } {
  let roll = random() * 100;
  // 小数の誤差で最後まで当たらないときのため、最後のレア度を既定にしておく
  let rarity = rarities[rarities.length - 1];
  for (const r of rarities) {
    if (roll < r.rate) {
      rarity = r;
      break;
    }
    roll -= r.rate;
  }
  const unitId = rarity.units[Math.floor(random() * rarity.units.length)];
  return { rarity, unitId };
}

/**
 * 通貨を払って1回引く。足りなければ何もせず undefined。
 * 初めてのユニットは持ち物に加え、すでに持っていればレア度に応じた経験値に変わる
 */
export function pullGacha(
  config: GachaConfig,
  units: ReadonlyMap<string, UnitData>,
): GachaResult | undefined {
  if (coins < config.pullCost) return undefined;
  const { rarity, unitId } = drawGacha(config.rarities);
  const unit = units.get(unitId);
  // loader で確かめてあるので、ここに来ることはないはず
  if (!unit) throw new Error(`ユニット "${unitId}" が見つかりません`);

  coins -= config.pullCost;
  const isNew = !isOwned(unit);
  if (isNew) addOwnedUnit([...units.values()], unit.id);
  else addXp(rarity.duplicateXp);
  notifyChange();
  return { unit, rarity, isNew, xp: isNew ? 0 : rarity.duplicateXp };
}

/** セーブ用 */
export function exportGacha(): { coins: number } {
  return { coins };
}

/** セーブから戻す */
export function importGacha(data: { coins: number }): void {
  coins = data.coins;
}
