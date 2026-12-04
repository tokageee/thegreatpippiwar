/**
 * 持っているユニットと編成（バトルに連れていくユニット）。
 * 今はメモリ上だけに持つので、ページを読み込み直すと最初に戻る（保存は #22 で付ける）。
 */

/** 編成できるユニットの最大数（バトル画面の出撃ボタンの数） */
export const MAX_LINEUP = 5;

/** 編成しているユニットの ID（並び順＝出撃ボタンの順）。まだ決めていなければ undefined */
let lineup: string[] | undefined;

/**
 * 持っているユニットの ID。ユニットを手に入れる仕組み（#29 ガチャ）ができるまでは全員
 * @param allUnitIds units.json の並び順のユニット ID
 */
export function ownedUnitIds(allUnitIds: readonly string[]): string[] {
  return [...allUnitIds];
}

/**
 * 今の編成。まだ編成を決めていなければ、持っているユニットの先頭から MAX_LINEUP 体。
 * units.json から消えたユニットは取り除く
 */
export function getLineup(allUnitIds: readonly string[]): string[] {
  const owned = ownedUnitIds(allUnitIds);
  return (lineup ?? owned.slice(0, MAX_LINEUP)).filter((id) => owned.includes(id));
}

/** 編成を決める。MAX_LINEUP 体を超えたぶんは入れない */
export function setLineup(ids: readonly string[]): void {
  lineup = ids.slice(0, MAX_LINEUP);
}
