/**
 * ステージの進み具合（どこまでクリアしたか）。
 * 今はメモリ上だけに持つので、ページを読み込み直すと最初に戻る（保存は #22 で付ける）。
 */

/** クリアしたステージの ID */
const cleared = new Set<string>();

export function isCleared(stageId: string): boolean {
  return cleared.has(stageId);
}

export function markCleared(stageId: string): void {
  cleared.add(stageId);
}

/**
 * そのステージが遊べるか。最初のステージは最初から遊べ、
 * それ以降は1つ前のステージをクリアすると遊べるようになる。
 * @param stageIds stages.json の並び順のステージ ID
 */
export function isUnlocked(stageIds: readonly string[], index: number): boolean {
  return index === 0 || isCleared(stageIds[index - 1]);
}
