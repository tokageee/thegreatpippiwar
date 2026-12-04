import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { Battlefield, GROUND_Y } from '../battle/Battlefield';
import { Cannon } from '../battle/Cannon';
import { Castle } from '../battle/Castle';
import { Combatant, type MoveBounds } from '../battle/Combatant';
import { EnemySpawner } from '../battle/EnemySpawner';
import type { Target } from '../battle/Target';
import { Wallet } from '../battle/Wallet';
import {
  SPAWN_BUTTON_HEIGHT,
  SPAWN_BUTTON_WIDTH,
  SpawnButton,
} from '../ui/SpawnButton';
import { strongAgainstHint } from '../ui/unitInfo';
import { getLineup } from '../meta/lineup';
import { addXp, getLevel, powerUpRate, unitAtLevel } from '../meta/upgrade';
import { showResultOverlay, type ResultButton } from '../ui/ResultOverlay';
import { showError } from '../ui/showError';
import { isUnlocked, markCleared } from '../meta/progress';
import { HUD_BUTTON_WIDTH, HudButton } from '../ui/HudButton';
import { loadGameData } from '../data/loader';
import type {
  BattleConfig,
  EnemyData,
  GameData,
  PowerUpId,
  StageData,
  UnitData,
} from '../data/types';

/** 矢印キーでスクロールする速さ（px/秒） */
const KEY_SCROLL_SPEED = 800;
const BUTTON_GAP = 12;
/** 出撃ボタンの上端。これより下はボタン置き場なのでドラッグでスクロールしない */
const BUTTON_TOP = GAME_HEIGHT - SPAWN_BUTTON_HEIGHT - 16;

/** BattleScene に渡すデータ（scene.start('BattleScene', data)） */
export interface BattleSceneData {
  /** 遊ぶステージの ID（stages.json の id） */
  stageId: string;
}

/**
 * バトル画面。
 * 出撃ボタンで味方を出し、ステージの出現ルールに従って出てくる敵と戦う。
 * 敵の城を壊したら勝ち、自分の城を壊されたら負け。
 */
export class BattleScene extends Phaser.Scene {
  private gameData!: GameData;
  private stage!: StageData;
  private field!: Battlefield;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  /** データの読み込みに失敗したときは undefined のまま（update で何もしない） */
  private wallet?: Wallet;
  private moneyText!: Phaser.GameObjects.Text;
  private spawnButtons: SpawnButton[] = [];
  private playerCastle!: Castle;
  private enemyCastle!: Castle;
  /** 戦場にいる味方ユニット・敵 */
  private playerUnits: Combatant[] = [];
  private enemies: Combatant[] = [];
  private spawner!: EnemySpawner;
  private cannon!: Cannon;
  private walletButton!: HudButton;
  private cannonButton!: HudButton;
  /** 勝敗が決まったら true。以後バトルを進めない */
  private finished = false;
  /** ステージ選択画面から渡された、遊ぶステージの ID */
  private stageId = '';

  constructor() {
    super('BattleScene');
  }

  /** scene.start / scene.restart で渡されたデータを受け取る（create より先に呼ばれる） */
  init(data: Partial<BattleSceneData>): void {
    this.stageId = data.stageId ?? '';
  }

  create(): void {
    // scene.restart() ではコンストラクタが呼ばれないので、ここで状態を初期化する
    this.wallet = undefined;
    this.spawnButtons = [];
    this.playerUnits = [];
    this.enemies = [];
    this.finished = false;

    this.cameras.main.setBackgroundColor('#87ceeb');

    try {
      this.gameData = loadGameData();
    } catch (e) {
      showError(this, e);
      return;
    }

    const stage = this.gameData.stages.get(this.stageId);
    if (!stage) {
      showError(this, new Error(`stages.json に "${this.stageId}" というステージがありません`));
      return;
    }
    this.stage = stage;
    this.field = new Battlefield(stage);
    this.wallet = new Wallet(this.walletConfig());

    this.drawGround();
    this.createCastles();
    this.cannon = new Cannon(this, this.cannonConfig(), this.field.playerCastleFront);
    this.spawner = new EnemySpawner(stage.spawns, this.gameData.enemies, (e) =>
      this.spawnEnemy(e),
    );
    this.drawHud();
    this.createSpawnButtons();
    this.createSideButtons();
    this.setupCamera();
  }

  update(_time: number, delta: number): void {
    if (!this.wallet || this.finished) return;

    this.wallet.update(delta);
    this.updateMoneyText();
    for (const b of this.spawnButtons) b.update(delta, this.wallet.money);
    this.cannon.update(delta);
    this.updateSideButtons();

    this.spawner.update(delta, this.enemyCastle.hpPercent);
    this.updateCombat(delta);
    this.checkResult();

    if (this.cursors) {
      const cam = this.cameras.main;
      const step = (KEY_SCROLL_SPEED * delta) / 1000;
      if (this.cursors.left.isDown) cam.scrollX -= step;
      if (this.cursors.right.isDown) cam.scrollX += step;
    }
  }

  private updateMoneyText(): void {
    if (!this.wallet) return;
    this.moneyText.setText(`お金 ${this.wallet.money} / ${this.wallet.max}`);
  }

  /** 地面（レーン） */
  private drawGround(): void {
    const w = this.field.worldWidth;
    this.add
      .rectangle(0, GROUND_Y, w, GAME_HEIGHT - GROUND_Y, 0x8b5a2b)
      .setOrigin(0, 0);
    // 地面の表面の線
    this.add.rectangle(0, GROUND_Y, w, 6, 0x5b3a1b).setOrigin(0, 0);
  }

  /** 両端の城 */
  private createCastles(): void {
    this.enemyCastle = new Castle(
      this,
      'enemy',
      this.field.enemyCastleFront,
      this.field.enemyCastleCenter,
      this.stage.enemyCastleHp,
    );
    this.playerCastle = new Castle(
      this,
      'player',
      this.field.playerCastleFront,
      this.field.playerCastleCenter,
      this.gameData.battle.playerCastleHp,
    );
  }

  /** 味方と敵を動かし、倒されたものを取り除く */
  private updateCombat(delta: number): void {
    // 動かす前の時点の相手一覧を使う（更新の順番で有利不利が出にくいように）
    const playerTargets: Target[] = [...this.playerUnits, this.playerCastle];
    const enemyTargets: Target[] = [...this.enemies, this.enemyCastle];
    for (const u of this.playerUnits) u.update(delta, enemyTargets);
    for (const e of this.enemies) e.update(delta, playerTargets);
    this.playerUnits = this.playerUnits.filter((u) => !u.isGone);
    this.enemies = this.enemies.filter((e) => !e.isGone);
  }

  /** どちらかの城が壊れたら勝敗を表示する */
  private checkResult(): void {
    let result: 'win' | 'lose' | undefined;
    if (!this.enemyCastle.isAlive) result = 'win';
    else if (!this.playerCastle.isAlive) result = 'lose';
    if (!result) return;

    this.finished = true;
    if (result === 'lose') {
      showResultOverlay(this, 'lose', [
        { label: 'もう一度', onPress: () => this.startStage(this.stage.id) },
        this.backToSelectButton(),
      ]);
      return;
    }

    // 勝ったらクリアにして、次のステージが新しく遊べるようになったか調べる
    const ids = [...this.gameData.stages.keys()];
    const nextIndex = ids.indexOf(this.stage.id) + 1;
    const next = this.gameData.stages.get(ids[nextIndex]);
    const wasUnlocked = next !== undefined && isUnlocked(ids, nextIndex);
    markCleared(this.stage.id);
    const xp = Math.round(this.stage.clearXp * this.rate('xpGain'));
    addXp(xp);

    const buttons: ResultButton[] = [];
    if (next) buttons.push({ label: '次のステージへ', onPress: () => this.startStage(next.id) });
    buttons.push(this.backToSelectButton());
    const messages = [`経験値 +${xp}`];
    if (next && !wasUnlocked) messages.push(`「${next.name}」が遊べるようになった！`);
    showResultOverlay(this, 'win', buttons, messages.join('\n'));
  }

  /** 強化画面で上げた強化項目の倍率 */
  private rate(id: PowerUpId): number {
    return powerUpRate(this.gameData.powerUps, id);
  }

  /** 強化（財布の大きさ・お金の増え方）を反映したお金の設定 */
  private walletConfig(): BattleConfig['wallet'] {
    const { wallet } = this.gameData.battle;
    const maxRate = this.rate('walletMax');
    const incomeRate = this.rate('walletIncome');
    return {
      ...wallet,
      levels: wallet.levels.map((l) => ({
        ...l,
        max: Math.round(l.max * maxRate),
        perSecond: l.perSecond * incomeRate,
      })),
    };
  }

  /** 強化（大砲の威力・射程・チャージ）を反映した大砲の設定 */
  private cannonConfig(): BattleConfig['cannon'] {
    const { cannon } = this.gameData.battle;
    return {
      damage: Math.round(cannon.damage * this.rate('cannonDamage')),
      range: Math.round(cannon.range * this.rate('cannonRange')),
      chargeTime: cannon.chargeTime * this.rate('cannonCharge'),
    };
  }

  private startStage(stageId: string): void {
    const data: BattleSceneData = { stageId };
    this.scene.restart(data);
  }

  private backToSelectButton(): ResultButton {
    return { label: 'ステージ選択へ', onPress: () => this.scene.start('StageSelectScene') };
  }

  /** 敵を敵の城の前に出す。倒したらお金（reward）がもらえる */
  private spawnEnemy(enemy: EnemyData): void {
    const c = new Combatant(
      this,
      enemy,
      'enemy',
      this.field.enemyCastleFront,
      this.moveBounds,
      this.gameData.traits,
    );
    c.onDefeated = () => {
      const reward = Math.round(enemy.reward * this.rate('killReward'));
      if (reward <= 0) return;
      this.wallet?.earn(reward);
      this.showReward(c.x, reward);
    };
    this.enemies.push(c);
  }

  /** 敵を倒してもらったお金を、その場所に金色で浮かび上がらせる */
  private showReward(x: number, amount: number): void {
    const text = this.add
      .text(x, GROUND_Y - 110, `+${amount}`, {
        fontSize: '24px',
        color: '#ffd700',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 1);
    this.tweens.add({
      targets: text,
      y: text.y - 50,
      alpha: 0,
      duration: 900,
      ease: 'Cubic.easeOut',
      onComplete: () => text.destroy(),
    });
  }

  /** 画面に固定して表示する情報（スクロールしても動かない） */
  private drawHud(): void {
    this.add
      .text(16, 16, this.stage.name, {
        fontSize: '24px',
        color: '#ffffff',
        backgroundColor: '#00000080',
      })
      .setPadding(8)
      .setScrollFactor(0);

    // お金（右上）
    this.moneyText = this.add
      .text(GAME_WIDTH - 16, 16, '', {
        fontSize: '28px',
        color: '#ffd700',
        backgroundColor: '#00000080',
      })
      .setOrigin(1, 0)
      .setPadding(8)
      .setScrollFactor(0);
    this.updateMoneyText();
  }

  /** 画面下の出撃ボタン。編成画面で決めた順に並べる */
  private createSpawnButtons(): void {
    const units = this.gameData.units;
    const levelConfig = this.gameData.battle.unitLevel;
    // 強化画面で上げたレベルのぶん、HP・攻撃力を上げてから出す
    const lineup = getLineup([...units.keys()])
      .flatMap((id) => units.get(id) ?? [])
      .map((u) => ({
        ...unitAtLevel(u, getLevel(u.id), levelConfig),
        cooldown: u.cooldown * this.rate('unitCooldown'),
      }));
    const totalWidth =
      lineup.length * SPAWN_BUTTON_WIDTH + (lineup.length - 1) * BUTTON_GAP;
    const left = (GAME_WIDTH - totalWidth) / 2;
    this.spawnButtons = lineup.map(
      (unit, i) =>
        new SpawnButton(
          this,
          left + i * (SPAWN_BUTTON_WIDTH + BUTTON_GAP),
          BUTTON_TOP,
          unit,
          (u) => this.spawnPlayerUnit(u),
          strongAgainstHint(unit, this.gameData.traits),
          getLevel(unit.id),
        ),
    );
  }

  /** お金を払って味方ユニットを自分の城の前に出す。出せたら true */
  private spawnPlayerUnit(unit: UnitData): boolean {
    if (!this.wallet?.spend(unit.cost)) return false;
    const c = new Combatant(
      this,
      unit,
      'player',
      this.field.playerCastleFront,
      this.moveBounds,
      this.gameData.traits,
    );
    this.playerUnits.push(c);
    return true;
  }

  /** ユニット・敵が動ける範囲（両方の城の前面のあいだ） */
  private get moveBounds(): MoveBounds {
    return { minX: this.field.enemyCastleFront, maxX: this.field.playerCastleFront };
  }

  /** 左下：お金のレベルアップ、右下：大砲 */
  private createSideButtons(): void {
    this.walletButton = new HudButton(this, 16, BUTTON_TOP, 0xfde68a, () => {
      this.wallet?.upgrade();
    });
    this.cannonButton = new HudButton(
      this,
      GAME_WIDTH - 16 - HUD_BUTTON_WIDTH,
      BUTTON_TOP,
      0xfca5a5,
      () => this.cannon.fire(this.enemies),
    );
    this.updateSideButtons();
  }

  private updateSideButtons(): void {
    if (!this.wallet) return;
    const cost = this.wallet.upgradeCost;
    this.walletButton.set(
      `お金 Lv.${this.wallet.level}`,
      cost === undefined ? 'MAX' : `↑ ${cost}`,
      this.wallet.canUpgrade(),
    );
    this.cannonButton.set(
      '大砲',
      this.cannon.isReady ? '発射OK!' : `${Math.floor(this.cannon.progress * 100)}%`,
      this.cannon.isReady,
      this.cannon.progress,
    );
  }

  /** カメラと横スクロール操作（ドラッグ・ホイール・矢印キー） */
  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.field.worldWidth, GAME_HEIGHT);
    // 最初は自分の城が見える右端から始める
    cam.scrollX = this.field.worldWidth;

    // ドラッグ（マウス・タッチ）
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      // ボタン置き場で押し始めたとき・勝敗が決まったあとはスクロールしない
      if (!pointer.isDown || pointer.downY >= BUTTON_TOP || this.finished) return;
      cam.scrollX -= pointer.x - pointer.prevPosition.x;
    });

    // マウスホイール・トラックパッド
    this.input.on(
      'wheel',
      (_p: Phaser.Input.Pointer, _o: unknown, dx: number, dy: number) => {
        cam.scrollX += dx + dy;
      },
    );

    this.cursors = this.input.keyboard?.createCursorKeys();
  }
}
