import type { CombatantData, TraitBonus } from '../data/types';

/** traits のどれか1つでも wanted に入っていれば true */
export function hasAnyTrait(traits: readonly string[], wanted: readonly string[]): boolean {
  return wanted.some((t) => traits.includes(t));
}

/** 相手の属性に当てはまる相性だけを返す */
function matchingBonuses(bonuses: readonly TraitBonus[], opponentTraits: readonly string[]) {
  return bonuses.filter((b) => hasAnyTrait(opponentTraits, b.traits));
}

/**
 * attacker が defender を攻撃したときのダメージ倍率。
 * attacker の「与えるダメージ」と defender の「受けるダメージ」を掛け合わせる。
 * 当てはまる相性が複数あるときも掛け算
 */
export function damageRate(attacker: CombatantData, defender: CombatantData): number {
  let rate = 1;
  for (const b of matchingBonuses(attacker.traitBonuses, defender.traits)) rate *= b.damageDealt;
  for (const b of matchingBonuses(defender.traitBonuses, attacker.traits)) rate *= b.damageTaken;
  return rate;
}
