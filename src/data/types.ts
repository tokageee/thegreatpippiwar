/**
 * ゲームデータの型。中身は src/data/*.json に書く。
 * 単位：距離・射程は px、速度は px/秒、時間は秒。
 * 項目の説明は docs/data.md を参照。
 */

/** 味方ユニット・敵に共通する戦闘の能力 */
export interface CombatantData {
  /** ほかのデータから参照するための ID（英数字） */
  id: string;
  /** 画面に出す名前 */
  name: string;
  /** 最大HP */
  hp: number;
  /** 1回の攻撃で与えるダメージ */
  attack: number;
  /** 射程（px）。相手がこの距離に入ったら止まって攻撃する */
  range: number;
  /** 移動速度（px/秒） */
  speed: number;
  /** 攻撃の間隔（秒）。攻撃を始めてから次の攻撃を始めるまで */
  attackInterval: number;
  /** 攻撃の溜め時間（秒）。攻撃を始めてからダメージが入るまで */
  attackWindup: number;
  /**
   * ノックバック回数。生きているあいだに何回後ろへ吹っ飛ぶか（1以上）。
   * 倒されたときの吹っ飛びはこれとは別に必ず起きる
   */
  knockbacks: number;
  /** 範囲攻撃なら true（射程内の相手全員に当たる）。JSON で省略すると false（単体攻撃） */
  areaAttack: boolean;
  /** 攻撃が当たったときに確率で付く効果。JSON で省略すると []（効果なし） */
  effects: AttackEffect[];
  /** 自分の属性（traits.json の id）。JSON で省略すると []（属性なし） */
  traits: string[];
  /** 特定の属性の相手との相性。JSON で省略すると []（相性なし） */
  traitBonuses: TraitBonus[];
}

/** 属性（traits.json） */
export interface TraitData {
  /** ほかのデータから参照するための ID（英数字） */
  id: string;
  /** 画面に出す名前 */
  name: string;
  /** 画面に出すときの色（"#rrggbb"） */
  color: string;
}

/** 特定の属性の相手との相性 */
export interface TraitBonus {
  /** 対象の属性。相手がこのどれかを持っていれば当てはまる */
  traits: string[];
  /** 相手に与えるダメージの倍率。JSON で省略すると 1 */
  damageDealt: number;
  /** 相手から受けるダメージの倍率。JSON で省略すると 1 */
  damageTaken: number;
}

/** 特殊能力の種類。ふっとばす／動きを止める／遅くする */
export type EffectKind = 'knockback' | 'freeze' | 'slow';

/** 攻撃に付く特殊能力1つぶん */
export interface AttackEffect {
  kind: EffectKind;
  /** 発動する確率（%、0〜100）。当たった相手ごとに判定する */
  chance: number;
  /** 効果時間（秒）。freeze と slow で使う。knockback では 0 */
  duration: number;
  /** 効く相手の属性。空なら誰にでも効く。JSON で省略すると [] */
  traits: string[];
}

/** 味方ユニット */
export interface UnitData extends CombatantData {
  /** 出撃に必要なお金 */
  cost: number;
  /** 再生産時間（秒）。出撃してから次に出せるまで */
  cooldown: number;
  /** 最初から持っているなら true。それ以外はガチャで手に入れる。JSON で省略すると false */
  startOwned: boolean;
}

/** 敵 */
export interface EnemyData extends CombatantData {
  /** 倒したときにもらえるお金 */
  reward: number;
}

/** 敵の出現ルール */
export interface SpawnData {
  /** 出てくる敵の ID（enemies.json の id） */
  enemyId: string;
  /** バトル開始から何秒後に最初の1体が出るか */
  startTime: number;
  /** 何体出すか */
  count: number;
  /** 何秒おきに出すか（count が 1 なら使わない） */
  interval: number;
  /**
   * 省略可。指定すると、敵の城のHPがこの割合（%）以下になってから出現を始める。
   * そのときの startTime は「条件を満たしてから何秒後か」になる（ボスの登場などに使う）
   */
  castleHpBelow?: number;
}

/** ステージ */
export interface StageData {
  id: string;
  name: string;
  /** 敵の城と自分の城のあいだの距離（px）。画面幅より長いと横スクロールになる */
  length: number;
  /** 敵の城のHP */
  enemyCastleHp: number;
  /** クリアしたときにもらえる経験値（何度クリアしてももらえる） */
  clearXp: number;
  /** クリアしたときにもらえるガチャの通貨（何度クリアしてももらえる） */
  clearCoins: number;
  /** 敵の出現ルール */
  spawns: SpawnData[];
}

/** バトル全体の設定（battle.json） */
export interface BattleConfig {
  /** 自分の城のHP */
  playerCastleHp: number;
  /** お金 */
  wallet: {
    /** バトル開始時のお金 */
    startMoney: number;
    /** レベルごとの設定。先頭がレベル1 */
    levels: WalletLevel[];
  };
  /** 城の大砲 */
  cannon: {
    /** 溜まるまでの時間（秒） */
    chargeTime: number;
    /** 当たった敵に与えるダメージ */
    damage: number;
    /** 自分の城の前から、どこまで届くか（px） */
    range: number;
  };
  /** ユニットのレベル（経験値で強化する） */
  unitLevel: UnitLevelConfig;
}

/** レベルを上げるのにかかる経験値の決め方（ユニットと強化項目で共通） */
export interface LevelCost {
  /** 最大レベル */
  maxLevel: number;
  /** Lv.1 → Lv.2 に上げる経験値 */
  costBase: number;
  /** レベルが1上がるごとに、次に上げる経験値がいくら増えるか */
  costPerLevel: number;
}

/**
 * 強化項目の種類（powerups.json の id）。
 * 大砲の威力・射程・チャージ時間、財布の最大・増える速さ、撃破ボーナス、生産スピード、経験値
 */
export const POWER_UP_IDS = [
  'cannonDamage',
  'cannonRange',
  'cannonCharge',
  'walletMax',
  'walletIncome',
  'killReward',
  'unitCooldown',
  'xpGain',
] as const;
export type PowerUpId = (typeof POWER_UP_IDS)[number];

/**
 * 強化項目1つぶん（powerups.json）。
 * 効果の倍率 ＝ 1 ＋ perLevel ×（レベル − 1）
 */
export interface PowerUpData extends LevelCost {
  id: PowerUpId;
  /** 画面に出す名前 */
  name: string;
  /** 何が良くなるかの説明 */
  description: string;
  /** 1レベルごとの倍率の増減（0.1 なら +10%、-0.05 なら −5%） */
  perLevel: number;
}

/**
 * ユニットのレベルの設定。
 * HP・攻撃力 ＝ 元の値 ×（1 ＋ statGrowth ×（レベル − 1））
 * 次のレベルに上げる経験値 ＝ costBase ＋ costPerLevel ×（今のレベル − 1）
 */
export interface UnitLevelConfig extends LevelCost {
  /** 1レベルごとに HP・攻撃力が元の値の何倍ぶん増えるか（0.2 なら +20%） */
  statGrowth: number;
}

/** お金のレベル1段ぶんの設定 */
export interface WalletLevel {
  /** お金の上限 */
  max: number;
  /** 1秒あたりに増えるお金 */
  perSecond: number;
  /** 次のレベルに上げる費用。最後のレベルでは undefined */
  upgradeCost?: number;
}

/** ガチャのレア度1つぶん（gacha.json の rarities） */
export interface GachaRarity {
  id: string;
  /** 画面に出す名前（ノーマル・レアなど） */
  name: string;
  /** 画面に出すときの色（"#rrggbb"） */
  color: string;
  /** このレア度が出る確率（%）。全レア度の合計は 100 */
  rate: number;
  /** すでに持っているユニットが出たときにもらえる経験値 */
  duplicateXp: number;
  /** このレア度で出るユニットの ID。どれも同じ確率で出る */
  units: string[];
}

/** ガチャの設定（gacha.json） */
export interface GachaConfig {
  /** ガチャの通貨の名前 */
  currencyName: string;
  /** 1回引くのに使う通貨 */
  pullCost: number;
  rarities: GachaRarity[];
}

/** 読み込んで検証済みのゲームデータ一式 */
export interface GameData {
  battle: BattleConfig;
  gacha: GachaConfig;
  /** 強化項目（powerups.json の並び順。POWER_UP_IDS がすべてそろっている） */
  powerUps: Map<PowerUpId, PowerUpData>;
  traits: Map<string, TraitData>;
  units: Map<string, UnitData>;
  enemies: Map<string, EnemyData>;
  stages: Map<string, StageData>;
}
