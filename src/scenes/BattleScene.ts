import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import {
  Battlefield,
  CASTLE_HEIGHT,
  CASTLE_WIDTH,
  GROUND_Y,
} from '../battle/Battlefield';
import { Combatant } from '../battle/Combatant';
import { Wallet } from '../battle/Wallet';
import {
  SPAWN_BUTTON_HEIGHT,
  SPAWN_BUTTON_WIDTH,
  SpawnButton,
} from '../ui/SpawnButton';
import { loadGameData } from '../data/loader';
import type { GameData, StageData, UnitData } from '../data/types';

/** 矢印キーでスクロールする速さ（px/秒） */
const KEY_SCROLL_SPEED = 800;
/** 出撃ボタンの最大数 */
const MAX_LINEUP = 5;
const BUTTON_GAP = 12;
/** 出撃ボタンの上端。これより下はボタン置き場なのでドラッグでスクロールしない */
const BUTTON_TOP = GAME_HEIGHT - SPAWN_BUTTON_HEIGHT - 16;

/**
 * バトル画面。
 * レーンと両端の城、時間で溜まるお金、出撃ボタンを表示する。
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
  /** 戦場にいる味方ユニット */
  private playerUnits: Combatant[] = [];

  constructor() {
    super('BattleScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#87ceeb');

    try {
      this.gameData = loadGameData();
    } catch (e) {
      this.showError(e);
      return;
    }

    // ステージ選択（#19）ができるまでは、最初のステージで固定
    const stage = this.gameData.stages.values().next().value;
    if (!stage) {
      this.showError(new Error('stages.json にステージがありません'));
      return;
    }
    this.stage = stage;
    this.field = new Battlefield(stage);
    this.wallet = new Wallet(this.gameData.battle.wallet);

    this.drawGround();
    this.drawCastles();
    this.drawHud();
    this.createSpawnButtons();
    this.setupCamera();
  }

  update(_time: number, delta: number): void {
    if (!this.wallet) return;

    this.wallet.update(delta);
    this.updateMoneyText();
    for (const b of this.spawnButtons) b.update(delta, this.wallet.money);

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
  private drawCastles(): void {
    this.drawCastle(this.field.enemyCastleCenter, 0x8b0000, '敵の城');
    this.drawCastle(this.field.playerCastleCenter, 0x1e3a8a, '自分の城');
  }

  private drawCastle(centerX: number, color: number, label: string): void {
    this.add
      .rectangle(centerX, GROUND_Y, CASTLE_WIDTH, CASTLE_HEIGHT, color)
      .setOrigin(0.5, 1)
      .setStrokeStyle(4, 0x000000);
    this.add
      .text(centerX, GROUND_Y - CASTLE_HEIGHT - 12, label, {
        fontSize: '22px',
        color: '#000000',
      })
      .setOrigin(0.5, 1);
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

  /** 画面下の出撃ボタン。編成画面（#20）ができるまでは units.json の先頭から並べる */
  private createSpawnButtons(): void {
    const lineup = [...this.gameData.units.values()].slice(0, MAX_LINEUP);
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
        ),
    );
  }

  /** お金を払って味方ユニットを自分の城の前に出す。出せたら true */
  private spawnPlayerUnit(unit: UnitData): boolean {
    if (!this.wallet?.spend(unit.cost)) return false;
    const c = new Combatant(this, unit, 'player', this.field.playerCastleFront);
    this.playerUnits.push(c);
    return true;
  }

  /** カメラと横スクロール操作（ドラッグ・ホイール・矢印キー） */
  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.field.worldWidth, GAME_HEIGHT);
    // 最初は自分の城が見える右端から始める
    cam.scrollX = this.field.worldWidth;

    // ドラッグ（マウス・タッチ）
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      // ボタン置き場で押し始めたときはスクロールしない
      if (!pointer.isDown || pointer.downY >= BUTTON_TOP) return;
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

  /** データの書き間違いなどを画面とコンソールの両方に出す */
  private showError(e: unknown): void {
    console.error(e);
    this.add
      .text(20, 20, String(e instanceof Error ? e.message : e), {
        color: '#ff0000',
        backgroundColor: '#ffffff',
        fontSize: '20px',
        wordWrap: { width: 1240 },
      })
      .setPadding(8);
  }
}
