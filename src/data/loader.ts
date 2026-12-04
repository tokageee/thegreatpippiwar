import unitsJson from './units.json';
import enemiesJson from './enemies.json';
import stagesJson from './stages.json';
import battleJson from './battle.json';
import type {
  AttackEffect,
  BattleConfig,
  CombatantData,
  EffectKind,
  EnemyData,
  GameData,
  SpawnData,
  StageData,
  UnitData,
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

const EFFECT_KINDS: readonly EffectKind[] = ['knockback', 'freeze', 'slow'];

function parseEffect(value: unknown, path: string): AttackEffect {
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
  return { kind: kind as EffectKind, chance, duration };
}

function parseCombatant(o: Obj, path: string): CombatantData {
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
            parseEffect(e, `${path}.effects[${i}]`),
          ),
  };
  if (data.attackWindup > data.attackInterval) {
    throw new DataError(`${path}.attackWindup`, 'attackInterval 以下である必要があります');
  }
  return data;
}

function parseUnit(value: unknown, path: string): UnitData {
  const o = asObject(value, path);
  return {
    ...parseCombatant(o, path),
    cost: num(o, 'cost', path, { min: 0, integer: true }),
    cooldown: num(o, 'cooldown', path, { min: 0 }),
  };
}

function parseEnemy(value: unknown, path: string): EnemyData {
  const o = asObject(value, path);
  const traits = asArray(o.traits, `${path}.traits`).map((t, i) => {
    if (typeof t !== 'string') {
      throw new DataError(`${path}.traits[${i}]`, '文字列である必要があります');
    }
    return t;
  });
  return { ...parseCombatant(o, path), traits };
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
  return {
    playerCastleHp: num(o, 'playerCastleHp', path, { min: 1 }),
    wallet: { startMoney, levels },
    cannon: {
      chargeTime: num(c, 'chargeTime', cp, { min: 1 }),
      damage: num(c, 'damage', cp, { min: 0 }),
      range: num(c, 'range', cp, { min: 1 }),
    },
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
  const units = toMap(
    asArray(unitsJson, 'units.json').map((u, i) => parseUnit(u, `units.json[${i}]`)),
    'units.json',
  );
  const enemies = toMap(
    asArray(enemiesJson, 'enemies.json').map((e, i) => parseEnemy(e, `enemies.json[${i}]`)),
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

  return { battle, units, enemies, stages };
}
