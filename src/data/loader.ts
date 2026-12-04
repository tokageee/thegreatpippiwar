import unitsJson from './units.json';
import enemiesJson from './enemies.json';
import stagesJson from './stages.json';
import battleJson from './battle.json';
import type {
  BattleConfig,
  CombatantData,
  EnemyData,
  GameData,
  SpawnData,
  StageData,
  UnitData,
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
  const wallet = {
    startMoney: num(w, 'startMoney', wp, { min: 0 }),
    max: num(w, 'max', wp, { min: 1 }),
    perSecond: num(w, 'perSecond', wp, { min: 0 }),
  };
  if (wallet.startMoney > wallet.max) {
    throw new DataError(`${wp}.startMoney`, 'max 以下である必要があります');
  }
  return {
    playerCastleHp: num(o, 'playerCastleHp', path, { min: 1 }),
    wallet,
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
