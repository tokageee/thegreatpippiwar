/**
 * 進み具合（クリア・経験値・レベル・編成など）が変わったことを知らせる仕組み。
 * 記録を持つモジュールは変えたら notifyChange() を呼び、セーブ（save.ts）は onChange で受け取って保存する。
 * こうするとセーブと各モジュールがお互いを読み込まずに済む。
 */

type Listener = () => void;

const listeners = new Set<Listener>();

/** 進み具合が変わったときに呼ばれる処理を登録する */
export function onChange(listener: Listener): void {
  listeners.add(listener);
}

/** 進み具合を変えたら呼ぶ */
export function notifyChange(): void {
  for (const listener of listeners) listener();
}
