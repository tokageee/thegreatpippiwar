import { notifyChange } from './changes';

/**
 * ステージの進み具合（どこまでクリアしたか）。
 * 変わるたびに notifyChange() で知らせ、save.ts がブラウザに保存する。
 */

/** クリアしたステージの ID */
const cleared = new Set<string>();

export function isCleared(stageId: string): boolean {
  return cleared.has(stageId);
}

export function markCleared(stageId: string): void {
  if (cleared.has(stageId)) return;
  cleared.add(stageId);
  notifyChange();
}

/**
 * そのステージが遊べるか。最初のステージは最初から遊べ、
 * それ以降は1つ前のステージをクリアすると遊べるようになる。
 * @param stageIds stages.json の並び順のステージ ID
 */
export function isUnlocked(stageIds: readonly string[], index: number): boolean {
  return index === 0 || isCleared(stageIds[index - 1]);
}

/** セーブ用：クリアしたステージの ID */
export function exportCleared(): string[] {
  return [...cleared];
}

/** セーブから戻す */
export function importCleared(stageIds: readonly string[]): void {
  cleared.clear();
  for (const id of stageIds) cleared.add(id);
}
