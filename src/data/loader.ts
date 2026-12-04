import unitsJson from './units.json';
import enemiesJson from './enemies.json';
import stagesJson from './stages.json';
import battleJson from './battle.json';
import traitsJson from './traits.json';
import powerUpsJson from './powerups.json';
import gachaJson from './gacha.json';
import { POWER_UP_IDS } from './types';
import type {
  AttackEffect,
  BattleConfig,
  CombatantData,
  EffectKind,
  EnemyData,
  GachaConfig,
  GachaRarity,
  GameData,
  PowerUpData,
  PowerUpId,
  SpawnData,
  StageData,
  TraitBonus,
  TraitData,
  UnitData,
  UnitLevelConfig,
  WalletLevel,
} from './types';

/** データの書き間違いを見つけたときに投げるエラー。どのファイルのどこかを示す */
export class DataError extends Error {
  constructor(path: string, message: string) {
    super(`[データエラー] ${path}: ${message}`);
    this.name = 'DataError';
  }
}

type Obj = Record<string, unknown>;

function asObject(value: unknown, path: string): Obj {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new DataError(path, 'オブジェクト { ... } である必要があります');
  }
  return value as Obj;
}

function asArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new DataError(path, '配列 [ ... ] である必要があります');
  }
  return value;
}

function str(o: Obj, key: string, path: string): string {
  const v = o[key];
  if (typeof v !== 'string' || v === '') {
    throw new DataError(`${path}.${key}`, `空でない文字列である必要があります（今の値: ${JSON.stringify(v)}）`);
  }
  return v;
}

function num(
  o: Obj,
  key: string,
  path: string,
  opts: { min?: number; integer?: boolean } = {},
): number {
  const v = o[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw new DataError(`${path}.${key}`, `数値である必要があります（今の値: ${JSON.stringify(v)}）`);
  }
  if (opts.integer && !Number.isInteger(v)) {
    throw new DataError(`${path}.${key}`, `整数である必要があります（今の値: ${v}）`);
  }
  if (opts.min !== undefined && v < opts.min) {
    throw new DataError(`${path}.${key}`, `${opts.min} 以上である必要があります（今の値: ${v}）`);
  }
  return v;
}

/** 省略できる true / false。省略時は fallback */
function optionalBool(o: Obj, key: string, path: string, fallback: boolean): boolean {
  const v = o[key];
  if (v === undefined) return fallback;
  if (typeof v !== 'boolean') {
    throw new DataError(`${path}.${key}`, `true か false である必要があります（今の値: ${JSON.stringify(v)}）`);
  }
  return v;
}

/** 省略できる数値。省略時は fallback */
function optionalNum(
  o: Obj,
  key: string,
  path: string,
  fallback: number,
  opts: { min?: number } = {},
): number {
  return o[key] === undefined ? fallback : num(o, key, path, opts);
}

/** 読み込み済みの属性の ID 一覧。ほかのデータが存在しない属性を書いていないか確かめるのに使う */
type TraitIds = ReadonlySet<string>;

/**
 * 属性 ID の配列。省略時は []。traits.json にない ID があればエラー
 * @param key o の中の項目名
 */
function traitList(o: Obj, key: string, path: string, traitIds: TraitIds): string[] {
  if (o[key] === undefined) return [];
  return asArray(o[key], `${path}.${key}`).map((t, i) => {
    const tp = `${path}.${key}[${i}]`;
    if (typeof t !== 'string') throw new DataError(tp, '文字列である必要があります');
    if (!traitIds.has(t)) throw new DataError(tp, `"${t}" という属性は traits.json にありません`);
    return t;
  });
}

const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

function parseTrait(value: unknown, path: string): TraitData {
  const o = asObject(value, path);
  const color = str(o, 'color', path);
  if (!COLOR_PATTERN.test(color)) {
    throw new DataError(`${path}.color`, `"#rrggbb" の形で書いてください（今の値: "${color}"）`);
  }
  return { id: str(o, 'id', path), name: str(o, 'name', path), color };
}

function parseTraitBonus(value: unknown, path: string, traitIds: TraitIds): TraitBonus {
  const o = asObject(value, path);
  const traits = traitList(o, 'traits', path, traitIds);
  if (traits.length === 0) {
    throw new DataError(`${path}.traits`, '属性を1つ以上書いてください');
  }
  return {
    traits,
    damageDealt: optionalNum(o, 'damageDealt', path, 1, { min: 0 }),
    damageTaken: optionalNum(o, 'damageTaken', path, 1, { min: 0 }),
  };
}

const EFFECT_KINDS: readonly EffectKind[] = ['knockback', 'freeze', 'slow'];

function parseEffect(value: unknown, path: string, traitIds: TraitIds): AttackEffect {
  const o = asObject(value, path);
  const kind = str(o, 'kind', path);
  if (!(EFFECT_KINDS as readonly string[]).includes(kind)) {
    throw new DataError(
      `${path}.kind`,
      `${EFFECT_KINDS.map((k) => `"${k}"`).join(' / ')} のどれかである必要があります（今の値: "${kind}"）`,
    );
  }
  const chance = num(o, 'chance', path, { min: 0 });
  if (chance > 100) {
    throw new DataError(`${path}.chance`, '0〜100（%）で指定してください');
  }
  // ふっとばすは一瞬で終わるので効果時間はいらない。止める・遅くするには必要
  const duration = kind === 'knockback' ? 0 : num(o, 'duration', path, { min: 0.1 });
  return {
    kind: kind as EffectKind,
    chance,
    duration,
    traits: traitList(o, 'traits', path, traitIds),
  };
}

function parseCombatant(o: Obj, path: string, traitIds: TraitIds): CombatantData {
  const data: CombatantData = {
    id: str(o, 'id', path),
    name: str(o, 'name', path),
    hp: num(o, 'hp', path, { min: 1 }),
    attack: num(o, 'attack', path, { min: 0 }),
    range: num(o, 'range', path, { min: 1 }),
    speed: num(o, 'speed', path, { min: 0 }),
    attackInterval: num(o, 'attackInterval', path, { min: 0.1 }),
    attackWindup: num(o, 'attackWindup', path, { min: 0 }),
    knockbacks: num(o, 'knockbacks', path, { min: 1, integer: true }),
    areaAttack: optionalBool(o, 'areaAttack', path, false),
    effects:
      o.effects === undefined
        ? []
        : asArray(o.effects, `${path}.effects`).map((e, i) =>
            parseEffect(e, `${path}.effects[${i}]`, traitIds),
          ),
    traits: traitList(o, 'traits', path, traitIds),
    traitBonuses:
      o.traitBonuses === undefined
        ? []
        : asArray(o.traitBonuses, `${path}.traitBonuses`).map((b, i) =>
            parseTraitBonus(b, `${path}.traitBonuses[${i}]`, traitIds),
          ),
  };
  if (data.attackWindup > data.attackInterval) {
    throw new DataError(`${path}.attackWindup`, 'attackInterval 以下である必要があります');
  }
  return data;
}

function parseUnit(value: unknown, path: string, traitIds: TraitIds): UnitData {
  const o = asObject(value, path);
  return {
    ...parseCombatant(o, path, traitIds),
    cost: num(o, 'cost', path, { min: 0, integer: true }),
    cooldown: num(o, 'cooldown', path, { min: 0 }),
    startOwned: optionalBool(o, 'startOwned', path, false),
  };
}

function parseEnemy(value: unknown, path: string, traitIds: TraitIds): EnemyData {
  const o = asObject(value, path);
  return {
    ...parseCombatant(o, path, traitIds),
    reward: num(o, 'reward', path, { min: 0, integer: true }),
  };
}

function parseSpawn(value: unknown, path: string): SpawnData {
  const o = asObject(value, path);
  const spawn: SpawnData = {
    enemyId: str(o, 'enemyId', path),
    startTime: num(o, 'startTime', path, { min: 0 }),
    count: num(o, 'count', path, { min: 1, integer: true }),
    interval: num(o, 'interval', path, { min: 0 }),
  };
  if (o.castleHpBelow !== undefined) {
    spawn.castleHpBelow = num(o, 'castleHpBelow', path, { min: 0 });
    if (spawn.castleHpBelow > 100) {
      throw new DataError(`${path}.castleHpBelow`, '0〜100（%）で指定してください');
    }
  }
  return spawn;
}

function parseStage(value: unknown, path: string): StageData {
  const o = asObject(value, path);
  return {
    id: str(o, 'id', path),
    name: str(o, 'name', path),
    length: num(o, 'length', path, { min: 400 }),
    enemyCastleHp: num(o, 'enemyCastleHp', path, { min: 1 }),
    clearXp: num(o, 'clearXp', path, { min: 0, integer: true }),
    clearCoins: num(o, 'clearCoins', path, { min: 0, integer: true }),
    spawns: asArray(o.spawns, `${path}.spawns`).map((s, i) =>
      parseSpawn(s, `${path}.spawns[${i}]`),
    ),
  };
}

function parseBattle(value: unknown, path: string): BattleConfig {
  const o = asObject(value, path);
  const w = asObject(o.wallet, `${path}.wallet`);
  const wp = `${path}.wallet`;
  const rawLevels = asArray(w.levels, `${wp}.levels`);
  if (rawLevels.length === 0) {
    throw new DataError(`${wp}.levels`, '1つ以上必要です');
  }
  const levels: WalletLevel[] = rawLevels.map((v, i) => {
    const lp = `${wp}.levels[${i}]`;
    const lo = asObject(v, lp);
    const level: WalletLevel = {
      max: num(lo, 'max', lp, { min: 1 }),
      perSecond: num(lo, 'perSecond', lp, { min: 0 }),
    };
    // 最後以外のレベルには、次に上げる費用が必要
    if (i < rawLevels.length - 1) {
      level.upgradeCost = num(lo, 'upgradeCost', lp, { min: 0, integer: true });
    }
    return level;
  });
  const startMoney = num(w, 'startMoney', wp, { min: 0 });
  if (startMoney > levels[0].max) {
    throw new DataError(`${wp}.startMoney`, 'レベル1の max 以下である必要があります');
  }

  const c = asObject(o.cannon, `${path}.cannon`);
  const cp = `${path}.cannon`;
  const l = asObject(o.unitLevel, `${path}.unitLevel`);
  const lp = `${path}.unitLevel`;
  const unitLevel: UnitLevelConfig = {
    maxLevel: num(l, 'maxLevel', lp, { min: 1, integer: true }),
    statGrowth: num(l, 'statGrowth', lp, { min: 0 }),
    costBase: num(l, 'costBase', lp, { min: 0, integer: true }),
    costPerLevel: num(l, 'costPerLevel', lp, { min: 0, integer: true }),
  };
  return {
    playerCastleHp: num(o, 'playerCastleHp', path, { min: 1 }),
    wallet: { startMoney, levels },
    cannon: {
      chargeTime: num(c, 'chargeTime', cp, { min: 1 }),
      damage: num(c, 'damage', cp, { min: 0 }),
      range: num(c, 'range', cp, { min: 1 }),
    },
    unitLevel,
  };
}

function parsePowerUp(value: unknown, path: string): PowerUpData {
  const o = asObject(value, path);
  const id = str(o, 'id', path);
  if (!(POWER_UP_IDS as readonly string[]).includes(id)) {
    throw new DataError(`${path}.id`, `${POWER_UP_IDS.join(' / ')} のどれかである必要があります（今の値: "${id}"）`);
  }
  const data: PowerUpData = {
    id: id as PowerUpId,
    name: str(o, 'name', path),
    description: str(o, 'description', path),
    maxLevel: num(o, 'maxLevel', path, { min: 1, integer: true }),
    perLevel: num(o, 'perLevel', path),
    costBase: num(o, 'costBase', path, { min: 0, integer: true }),
    costPerLevel: num(o, 'costPerLevel', path, { min: 0, integer: true }),
  };
  // 下げる項目（チャージ時間など）で、最大レベルの倍率が 0 以下になると壊れるので止める
  if (1 + data.perLevel * (data.maxLevel - 1) <= 0) {
    throw new DataError(`${path}.perLevel`, '最大レベルで倍率が 0 以下になります。perLevel か maxLevel を小さくしてください');
  }
  return data;
}

/**
 * gacha.json。レア度の確率の合計が 100 か、ユニットが units.json にあるか、
 * 同じユニットが2か所に入っていないかも確かめる
 */
function parseGacha(value: unknown, path: string, unitIds: ReadonlySet<string>): GachaConfig {
  const o = asObject(value, path);
  const seen = new Set<string>();
  const rarities = asArray(o.rarities, `${path}.rarities`).map((v, i): GachaRarity => {
    const rp = `${path}.rarities[${i}]`;
    const r = asObject(v, rp);
    const color = str(r, 'color', rp);
    if (!COLOR_PATTERN.test(color)) {
      throw new DataError(`${rp}.color`, `"#rrggbb" の形で書いてください（今の値: "${color}"）`);
    }
    const units = asArray(r.units, `${rp}.units`).map((u, j) => {
      const up = `${rp}.units[${j}]`;
      if (typeof u !== 'string') throw new DataError(up, '文字列である必要があります');
      if (!unitIds.has(u)) throw new DataError(up, `"${u}" というユニットは units.json にありません`);
      if (seen.has(u)) throw new DataError(up, `"${u}" がほかのレア度にも入っています`);
      seen.add(u);
      return u;
    });
    if (units.length === 0) throw new DataError(`${rp}.units`, 'ユニットを1つ以上書いてください');
    return {
      id: str(r, 'id', rp),
      name: str(r, 'name', rp),
      color,
      rate: num(r, 'rate', rp, { min: 0 }),
      duplicateXp: num(r, 'duplicateXp', rp, { min: 0, integer: true }),
      units,
    };
  });
  if (rarities.length === 0) throw new DataError(`${path}.rarities`, '1つ以上必要です');
  const total = rarities.reduce((sum, r) => sum + r.rate, 0);
  if (Math.abs(total - 100) > 1e-6) {
    throw new DataError(`${path}.rarities`, `rate の合計が 100 になっていません（今の合計: ${total}）`);
  }
  return {
    currencyName: str(o, 'currencyName', path),
    pullCost: num(o, 'pullCost', path, { min: 0, integer: true }),
    rarities,
  };
}

/** 配列を id をキーにした Map にする。id が重なっていたらエラー */
function toMap<T extends { id: string }>(items: T[], file: string): Map<string, T> {
  const map = new Map<string, T>();
  items.forEach((item, i) => {
    if (map.has(item.id)) {
      throw new DataError(`${file}[${i}].id`, `"${item.id}" がほかと重なっています`);
    }
    map.set(item.id, item);
  });
  return map;
}

/** JSON をすべて読み込んで検証する。おかしなところがあれば DataError を投げる */
export function loadGameData(): GameData {
  const battle = parseBattle(battleJson, 'battle.json');
  const powerUps = toMap(
    asArray(powerUpsJson, 'powerups.json').map((p, i) => parsePowerUp(p, `powerups.json[${i}]`)),
    'powerups.json',
  ) as Map<PowerUpId, PowerUpData>; // id は parsePowerUp で確かめてある
  const missing = POWER_UP_IDS.filter((id) => !powerUps.has(id));
  if (missing.length > 0) {
    throw new DataError('powerups.json', `${missing.join(', ')} がありません`);
  }
  // 属性を先に読み込み、ユニット・敵が存在しない属性を書いていないか確かめられるようにする
  const traits = toMap(
    asArray(traitsJson, 'traits.json').map((t, i) => parseTrait(t, `traits.json[${i}]`)),
    'traits.json',
  );
  const traitIds: TraitIds = new Set(traits.keys());
  const units = toMap(
    asArray(unitsJson, 'units.json').map((u, i) => parseUnit(u, `units.json[${i}]`, traitIds)),
    'units.json',
  );
  const enemies = toMap(
    asArray(enemiesJson, 'enemies.json').map((e, i) =>
      parseEnemy(e, `enemies.json[${i}]`, traitIds),
    ),
    'enemies.json',
  );
  const stages = toMap(
    asArray(stagesJson, 'stages.json').map((s, i) => parseStage(s, `stages.json[${i}]`)),
    'stages.json',
  );

  // ステージが存在しない敵を参照していないか確認
  for (const [stageIndex, stage] of [...stages.values()].entries()) {
    stage.spawns.forEach((spawn, i) => {
      if (!enemies.has(spawn.enemyId)) {
        throw new DataError(
          `stages.json[${stageIndex}].spawns[${i}].enemyId`,
          `"${spawn.enemyId}" という敵は enemies.json にありません`,
        );
      }
    });
  }

  if (![...units.values()].some((u) => u.startOwned)) {
    throw new DataError('units.json', '最初から持っているユニット（startOwned: true）が1体以上必要です');
  }
  const gacha = parseGacha(gachaJson, 'gacha.json', new Set(units.keys()));

  return { battle, gacha, powerUps, traits, units, enemies, stages };
}
