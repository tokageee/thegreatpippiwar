import type { EnemyData, SpawnData } from '../data/types';

/** 出現ルール1件ぶんの進み具合 */
interface SpawnTrack {
  rule: SpawnData;
  enemy: EnemyData;
  /** 出現を数え始めた時刻（秒）。条件待ちのあいだは undefined */
  origin: number | undefined;
  /** もう出した数 */
  spawned: number;
}

/**
 * ステージの出現ルール（stages.json の spawns）に従って、敵を出すタイミングを決める。
 * 実際に画面に出すのは呼び出し側（onSpawn）。
 */
export class EnemySpawner {
  private readonly tracks: SpawnTrack[];
  /** バトル開始からの経過時間（秒） */
  private elapsed = 0;

  constructor(
    rules: readonly SpawnData[],
    enemies: ReadonlyMap<string, EnemyData>,
    private readonly onSpawn: (enemy: EnemyData) => void,
  ) {
    this.tracks = rules.map((rule) => {
      const enemy = enemies.get(rule.enemyId);
      // loader で確認済みなので、ここに来ることはないはず
      if (!enemy) throw new Error(`敵 "${rule.enemyId}" が見つかりません`);
      return {
        rule,
        enemy,
        origin: rule.castleHpBelow === undefined ? 0 : undefined,
        spawned: 0,
      };
    });
  }

  /**
   * 毎フレーム呼ぶ。
   * @param enemyCastleHpPercent 敵の城の残りHP（%）。castleHpBelow の判定に使う
   */
  update(deltaMs: number, enemyCastleHpPercent: number): void {
    this.elapsed += deltaMs / 1000;

    for (const t of this.tracks) {
      // 城のHP条件を満たしたら、そこから数え始める
      if (t.origin === undefined) {
        if (enemyCastleHpPercent <= (t.rule.castleHpBelow ?? 100)) t.origin = this.elapsed;
        else continue;
      }
      // 出すべき時刻を過ぎていれば出す（1フレームで複数体になることもある）
      while (
        t.spawned < t.rule.count &&
        this.elapsed >= t.origin + t.rule.startTime + t.spawned * t.rule.interval
      ) {
        t.spawned++;
        this.onSpawn(t.enemy);
      }
    }
  }
}
