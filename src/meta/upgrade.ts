import type {
  LevelCost,
  PowerUpData,
  PowerUpId,
  UnitData,
  UnitLevelConfig,
} from '../data/types';

/**
 * 経験値と、ユニット・強化項目（大砲・財布など）のレベル。
 * 今はメモリ上だけに持つので、ページを読み込み直すと最初に戻る（保存は #22 で付ける）。
 */

/** 持っている経験値 */
let xp = 0;
/** ユニット ID → レベル。入っていなければ Lv.1 */
const levels = new Map<string, number>();
/** 強化項目 → レベル。入っていなければ Lv.1 */
const powerUpLevels = new Map<PowerUpId, number>();

export function getXp(): number {
  return xp;
}

/** 経験値を受け取る（ステージクリアなど） */
export function addXp(amount: number): void {
  xp += amount;
}

export function getLevel(unitId: string): number {
  return levels.get(unitId) ?? 1;
}

/** 今のレベルから次のレベルに上げる経験値。最大レベルなら undefined */
export function upgradeCost(level: number, config: LevelCost): number | undefined {
  if (level >= config.maxLevel) return undefined;
  return config.costBase + config.costPerLevel * (level - 1);
}

/** 経験値を払ってユニットのレベルを1つ上げる。上げられたら true */
export function upgradeUnit(unitId: string, config: UnitLevelConfig): boolean {
  return payAndLevelUp(levels, unitId, config);
}

export function getPowerUpLevel(id: PowerUpId): number {
  return powerUpLevels.get(id) ?? 1;
}

/** 経験値を払って強化項目のレベルを1つ上げる。上げられたら true */
export function upgradePowerUp(powerUp: PowerUpData): boolean {
  return payAndLevelUp(powerUpLevels, powerUp.id, powerUp);
}

/** 強化項目のそのレベルでの倍率（1 ＋ perLevel ×（レベル − 1）） */
export function powerUpRateAt(powerUp: PowerUpData, level: number): number {
  return 1 + powerUp.perLevel * (level - 1);
}

/** 強化項目の今の倍率。バトルで大砲・財布などの数値に掛ける */
export function powerUpRate(powerUps: ReadonlyMap<PowerUpId, PowerUpData>, id: PowerUpId): number {
  const powerUp = powerUps.get(id);
  return powerUp ? powerUpRateAt(powerUp, getPowerUpLevel(id)) : 1;
}

/** 経験値を払って、map の key のレベルを1つ上げる。上げられたら true */
function payAndLevelUp<K>(map: Map<K, number>, key: K, cost: LevelCost): boolean {
  const level = map.get(key) ?? 1;
  const price = upgradeCost(level, cost);
  if (price === undefined || xp < price) return false;
  xp -= price;
  map.set(key, level + 1);
  return true;
}

/** レベルで HP・攻撃力が何倍になるか */
function statRate(level: number, config: UnitLevelConfig): number {
  return 1 + config.statGrowth * (level - 1);
}

/** そのレベルのユニットの能力（HP・攻撃力だけが上がる。小数点以下は四捨五入） */
export function unitAtLevel(unit: UnitData, level: number, config: UnitLevelConfig): UnitData {
  const rate = statRate(level, config);
  return { ...unit, hp: Math.round(unit.hp * rate), attack: Math.round(unit.attack * rate) };
}
