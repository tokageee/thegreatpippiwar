import type { UnitData } from '../data/types';
import { notifyChange } from './changes';

/**
 * 持っているユニットと編成（バトルに連れていくユニット）。
 * 変わるたびに notifyChange() で知らせ、save.ts がブラウザに保存する。
 */

/** 編成できるユニットの最大数（バトル画面の出撃ボタンの数） */
export const MAX_LINEUP = 5;

/**
 * ガチャで手に入れたユニットの ID。
 * 最初から持っているユニット（units.json の startOwned）はここに入れなくても持っている扱い
 */
const obtained = new Set<string>();
/** 編成しているユニットの ID（並び順＝出撃ボタンの順）。まだ決めていなければ undefined */
let lineup: string[] | undefined;

/**
 * 持っているユニットの ID（units.json の並び順）。
 * 最初から持っているユニットと、ガチャで手に入れたユニット。units.json から消えたユニットは入らない
 * @param units units.json の並び順のユニット
 */
export function ownedUnitIds(units: readonly UnitData[]): string[] {
  return units.filter((u) => u.startOwned || obtained.has(u.id)).map((u) => u.id);
}

export function isOwned(unit: UnitData): boolean {
  return unit.startOwned || obtained.has(unit.id);
}

/** ガチャで手に入れたユニットを持ち物に加える。編成に空きがあれば、編成の最後にも入れる */
export function addOwnedUnit(units: readonly UnitData[], unitId: string): void {
  const current = getLineup(units);
  obtained.add(unitId);
  if (current.length < MAX_LINEUP && !current.includes(unitId)) {
    lineup = [...current, unitId];
  }
  notifyChange();
}

/**
 * 今の編成。まだ編成を決めていなければ、持っているユニットの先頭から MAX_LINEUP 体。
 * 持っていないユニット・units.json から消えたユニットは取り除く
 */
export function getLineup(units: readonly UnitData[]): string[] {
  const ownedIds = ownedUnitIds(units);
  return (lineup ?? ownedIds.slice(0, MAX_LINEUP)).filter((id) => ownedIds.includes(id));
}

/** 編成を決める。MAX_LINEUP 体を超えたぶんは入れない */
export function setLineup(ids: readonly string[]): void {
  lineup = ids.slice(0, MAX_LINEUP);
  notifyChange();
}

/** セーブ用：ガチャで手に入れたユニットと編成（編成は、決まっていなければ null） */
export function exportLineup(): { owned: string[]; lineup: string[] | null } {
  return { owned: [...obtained], lineup: lineup ?? null };
}

/** セーブから戻す */
export function importLineup(data: { owned: string[] | null; lineup: string[] | null }): void {
  obtained.clear();
  for (const id of data.owned ?? []) obtained.add(id);
  lineup = data.lineup?.slice(0, MAX_LINEUP) ?? undefined;
}
