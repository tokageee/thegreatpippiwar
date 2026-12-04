import type { TraitData, UnitData } from '../data/types';

/** ユニットの説明に出す一言と、その色 */
export interface UnitHint {
  text: string;
  /** 文字の色（"#rrggbb"） */
  color: string;
}

/**
 * 「◯◯に強い」。相性（traitBonuses）か、属性限定の特殊能力がある属性を並べる。
 * なければ undefined。色は最初の属性の色
 */
export function strongAgainstHint(
  unit: UnitData,
  traitTable: ReadonlyMap<string, TraitData>,
): UnitHint | undefined {
  const ids = new Set([
    ...unit.traitBonuses.flatMap((b) => b.traits),
    ...unit.effects.flatMap((e) => e.traits),
  ]);
  const traits = [...ids].flatMap((id) => traitTable.get(id) ?? []);
  if (traits.length === 0) return undefined;
  return { text: `${traits.map((t) => t.name).join('・')}に強い`, color: traits[0].color };
}
