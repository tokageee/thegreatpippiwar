import { POWER_UP_IDS, type PowerUpId } from '../data/types';
import { onChange } from './changes';
import { exportGacha, importGacha } from './gacha';
import { exportLineup, importLineup } from './lineup';
import { exportCleared, importCleared } from './progress';
import { exportTutorial, importTutorial } from './tutorial';
import { exportUpgrades, importUpgrades } from './upgrade';

/**
 * セーブとロード。進み具合をブラウザの localStorage に JSON で保存する。
 * - 起動時に startSaving() を1回呼ぶと、保存されていた進み具合を読み込み、
 *   以後は進み具合が変わるたびに（notifyChange）自動で保存する
 * - localStorage が使えないブラウザでは、保存しないだけでゲームはそのまま遊べる
 */

/** localStorage のキー */
const SAVE_KEY = 'thegreatpippiwar.save';
/** 読み込めなかったセーブデータを念のため残しておくキー */
const BROKEN_KEY = 'thegreatpippiwar.save.broken';

/**
 * セーブデータの形式のバージョン。形式を変えたら上げて、migrate() に古い形式からの変換を足す
 */
const SAVE_VERSION = 1;

/** セーブデータ（バージョン 1） */
interface SaveData {
  version: typeof SAVE_VERSION;
  /** クリアしたステージの ID */
  cleared: string[];
  /** 持っている経験値 */
  xp: number;
  /** ユニット ID → レベル（Lv.1 のものは入っていない） */
  unitLevels: Record<string, number>;
  /** 強化項目 → レベル（Lv.1 のものは入っていない） */
  powerUpLevels: Partial<Record<PowerUpId, number>>;
  /** ガチャで手に入れたユニットの ID（最初から持っているユニットは入らない）。古いセーブでは null */
  owned: string[] | null;
  /** 編成しているユニットの ID。null ならまだ決めていない */
  lineup: string[] | null;
  /** 遊び方を読んだか（#23 で追加。なければ false） */
  seenHowToPlay: boolean;
  /** ガチャの通貨（#29 で追加。なければ 0） */
  coins: number;
}

/** 起動時に1回呼ぶ。保存されていた進み具合を読み込み、以後は変わるたびに自動で保存する */
export function startSaving(): void {
  const data = readSave();
  if (data) {
    importCleared(data.cleared);
    importUpgrades(data);
    importLineup(data);
    importTutorial(data);
    importGacha(data);
  }
  onChange(writeSave);
}

/** セーブデータを消す（設定画面の「データを消す」）。消したあとはページを読み込み直す */
export function deleteSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {
    console.warn('セーブデータを消せませんでした', e);
  }
}

function writeSave(): void {
  const data: SaveData = {
    version: SAVE_VERSION,
    cleared: exportCleared(),
    ...exportUpgrades(),
    ...exportLineup(),
    ...exportTutorial(),
    ...exportGacha(),
  };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) {
    // 容量オーバーや、保存できない設定のブラウザなど。遊ぶのは続けられる
    console.warn('進み具合を保存できませんでした', e);
  }
}

/** 保存されていた進み具合。なければ（初めて遊ぶ・読み込めない）undefined */
function readSave(): SaveData | undefined {
  let text: string | null;
  try {
    text = localStorage.getItem(SAVE_KEY);
  } catch (e) {
    console.warn('保存された進み具合を読み込めませんでした', e);
    return undefined;
  }
  if (text === null) return undefined;

  try {
    return migrate(JSON.parse(text));
  } catch (e) {
    // 壊れたデータで遊べなくならないよう、最初から始める。元のデータは別のキーに残しておく
    console.warn('セーブデータが壊れていたので、最初から始めます', e);
    try {
      localStorage.setItem(BROKEN_KEY, text);
    } catch {
      // 残せなくても遊ぶのは続けられる
    }
    return undefined;
  }
}

/**
 * 読み込んだ JSON を今の形式（SaveData）にする。おかしなところがあればエラーを投げる。
 * 形式を変えたときは、ここに古いバージョンからの変換を足す（例：version 1 → 2）
 */
function migrate(raw: unknown): SaveData {
  const o = asObject(raw, 'セーブデータ');
  if (o.version !== SAVE_VERSION) {
    throw new Error(`知らないバージョンです（${String(o.version)}）`);
  }
  return {
    version: SAVE_VERSION,
    cleared: stringArray(o.cleared, 'cleared'),
    xp: nonNegativeNumber(o.xp, 'xp'),
    unitLevels: levelRecord(o.unitLevels, 'unitLevels'),
    powerUpLevels: Object.fromEntries(
      Object.entries(levelRecord(o.powerUpLevels, 'powerUpLevels')).filter(([id]) =>
        (POWER_UP_IDS as readonly string[]).includes(id),
      ),
    ),
    owned: o.owned === null ? null : stringArray(o.owned, 'owned'),
    lineup: o.lineup === null ? null : stringArray(o.lineup, 'lineup'),
    // 項目を足しただけなので version は上げず、古いセーブ（項目なし）は「まだ読んでいない」にする
    seenHowToPlay: o.seenHowToPlay === true,
    coins: o.coins === undefined ? 0 : nonNegativeNumber(o.coins, 'coins'),
  };
}

function asObject(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${name} がオブジェクトではありません`);
  }
  return value as Record<string, unknown>;
}

function stringArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) {
    throw new Error(`${name} が文字列の配列ではありません`);
  }
  return value;
}

function nonNegativeNumber(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`${name} が 0 以上の数ではありません`);
  }
  return value;
}

/** ID → レベル（1以上の整数）の表 */
function levelRecord(value: unknown, name: string): Record<string, number> {
  const o = asObject(value, name);
  for (const [id, level] of Object.entries(o)) {
    if (typeof level !== 'number' || !Number.isInteger(level) || level < 1) {
      throw new Error(`${name}.${id} が 1 以上の整数ではありません`);
    }
  }
  return o as Record<string, number>;
}
