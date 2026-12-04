import { notifyChange } from './changes';

/**
 * 持っているユニットと編成（バトルに連れていくユニット）。
 * 変わるたびに notifyChange() で知らせ、save.ts がブラウザに保存する。
 */

/** 編成できるユニットの最大数（バトル画面の出撃ボタンの数） */
export const MAX_LINEUP = 5;

/**
 * 持っているユニットの ID。undefined なら全員を持っている。
 * ユニットを手に入れる仕組み（#29 ガチャ）ができるまでは undefined のまま
 */
let owned: string[] | undefined;
/** 編成しているユニットの ID（並び順＝出撃ボタンの順）。まだ決めていなければ undefined */
let lineup: string[] | undefined;

/**
 * 持っているユニットの ID（units.json の並び順）。units.json から消えたユニットは取り除く
 * @param allUnitIds units.json の並び順のユニット ID
 */
export function ownedUnitIds(allUnitIds: readonly string[]): string[] {
  return owned ? allUnitIds.filter((id) => owned?.includes(id)) : [...allUnitIds];
}

/**
 * 今の編成。まだ編成を決めていなければ、持っているユニットの先頭から MAX_LINEUP 体。
 * 持っていないユニット・units.json から消えたユニットは取り除く
 */
export function getLineup(allUnitIds: readonly string[]): string[] {
  const ownedIds = ownedUnitIds(allUnitIds);
  return (lineup ?? ownedIds.slice(0, MAX_LINEUP)).filter((id) => ownedIds.includes(id));
}

/** 編成を決める。MAX_LINEUP 体を超えたぶんは入れない */
export function setLineup(ids: readonly string[]): void {
  lineup = ids.slice(0, MAX_LINEUP);
  notifyChange();
}

/** セーブ用：持っているユニットと編成（どちらも、決まっていなければ null） */
export function exportLineup(): { owned: string[] | null; lineup: string[] | null } {
  return { owned: owned ?? null, lineup: lineup ?? null };
}

/** セーブから戻す */
export function importLineup(data: { owned: string[] | null; lineup: string[] | null }): void {
  owned = data.owned ?? undefined;
  lineup = data.lineup?.slice(0, MAX_LINEUP) ?? undefined;
}
