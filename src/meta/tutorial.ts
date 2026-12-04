import { notifyChange } from './changes';

/**
 * 遊び方を読んだか。初めてステージを始めるときだけ、バトルの前に遊び方を出すのに使う。
 * 変わるたびに notifyChange() で知らせ、save.ts がブラウザに保存する。
 */

let seenHowToPlay = false;

export function hasSeenHowToPlay(): boolean {
  return seenHowToPlay;
}

export function markHowToPlaySeen(): void {
  if (seenHowToPlay) return;
  seenHowToPlay = true;
  notifyChange();
}

/** セーブ用 */
export function exportTutorial(): { seenHowToPlay: boolean } {
  return { seenHowToPlay };
}

/** セーブから戻す */
export function importTutorial(data: { seenHowToPlay: boolean }): void {
  seenHowToPlay = data.seenHowToPlay;
}
