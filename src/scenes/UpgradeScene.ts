import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { loadGameData } from '../data/loader';
import type { GameData, PowerUpData, PowerUpId, UnitData } from '../data/types';
import { ownedUnitIds } from '../meta/lineup';
import {
  getLevel,
  getPowerUpLevel,
  getXp,
  powerUpRateAt,
  unitAtLevel,
  upgradeCost,
  upgradePowerUp,
  upgradeUnit,
} from '../meta/upgrade';
import { fitText } from '../ui/fitText';
import { showError } from '../ui/showError';

/** タブ。ユニットのレベル／城とお財布（大砲・財布・経験値の強化項目） */
type Tab = 'units' | 'powerUps';

/** UpgradeScene に渡すデータ（scene.start('UpgradeScene', data)） */
export interface UpgradeSceneData {
  tab: Tab;
}

const TABS: { tab: Tab; label: string }[] = [
  { tab: 'units', label: 'ユニット' },
  { tab: 'powerUps', label: '城とお財布' },
];
const TAB_Y = 112;
const TAB_WIDTH = 220;
const TAB_HEIGHT = 48;
/** タブの下に出す説明文の y */
const HELP_Y = 154;

/** ユニットのカード */
const UNIT_CARD = { width: 200, height: 220, gap: 20, top: 190, perRow: 5 };
/** 強化項目のカード */
const POWER_CARD = { width: 230, height: 128, gap: 20 };
/** 強化項目をグループごとに1行ずつ並べる */
const POWER_GROUPS: { label: string; ids: PowerUpId[] }[] = [
  { label: '大砲', ids: ['cannonDamage', 'cannonRange', 'cannonCharge'] },
  { label: '財布', ids: ['walletMax', 'walletIncome', 'killReward', 'unitCooldown'] },
  { label: 'そのほか', ids: ['xpGain'] },
];
const POWER_ROWS_TOP = 205;
const POWER_ROW_PITCH = 160;

const COLORS = {
  card: 0xffffff,
  hover: 0xfef3c7,
  /** 経験値が足りない・最大レベル */
  disabled: 0xd1d5db,
  tab: 0xffffff,
  activeTab: 0xfde68a,
};

/** カードの中身1行ぶん：[カード上端からの y, 文字, 見た目] */
type Line = [number, string, Phaser.Types.GameObjects.Text.TextStyle];

/**
 * 強化画面。ステージクリアで手に入る経験値を払って、レベルを上げる。
 * - ユニット：HP・攻撃力が上がる（計算式は battle.json の unitLevel）
 * - 城とお財布：大砲・財布・経験値の強化項目（powerups.json）
 */
export class UpgradeScene extends Phaser.Scene {
  private gameData!: GameData;
  private tab: Tab = 'units';

  constructor() {
    super('UpgradeScene');
  }

  init(data: Partial<UpgradeSceneData>): void {
    this.tab = data.tab ?? 'units';
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#87ceeb');
    try {
      this.gameData = loadGameData();
    } catch (e) {
      showError(this, e);
      return;
    }

    // 日本語は上下の端が欠けやすいので、文字はすべて fitText で上下に余白を付ける
    fitText(
      this.add
        .text(GAME_WIDTH / 2, 50, '強化', {
          fontSize: '44px',
          color: '#ffffff',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 6,
        })
        .setOrigin(0.5),
      GAME_WIDTH,
    );
    this.add
      .text(GAME_WIDTH - 16, 16, `経験値 ${getXp()}`, {
        fontSize: '26px',
        color: '#ffffff',
        backgroundColor: '#00000080',
      })
      .setOrigin(1, 0)
      .setPadding(8);
    // 説明文はタブの下に1行で（画面の端に置くと文字の上が欠けることがある）
    fitText(
      this.add
        .text(
          GAME_WIDTH / 2,
          HELP_Y,
          'カードを押すと経験値を払ってレベルを上げる（経験値はステージをクリアするともらえる）',
          { fontSize: '16px', color: '#000000' },
        )
        .setOrigin(0.5),
      GAME_WIDTH - 40,
    );

    this.createTabs();
    if (this.tab === 'units') this.createUnitCards();
    else this.createPowerUpCards();
    this.backButton();
  }

  /** 経験値を払ったあと、同じタブのまま画面を作り直す */
  private refresh(): void {
    const data: UpgradeSceneData = { tab: this.tab };
    this.scene.restart(data);
  }

  private createTabs(): void {
    TABS.forEach(({ tab, label }, i) => {
      const x = GAME_WIDTH / 2 + (i - (TABS.length - 1) / 2) * (TAB_WIDTH + 20);
      const active = tab === this.tab;
      const bg = this.add
        .rectangle(x, TAB_Y, TAB_WIDTH, TAB_HEIGHT, active ? COLORS.activeTab : COLORS.tab)
        .setStrokeStyle(active ? 4 : 2, 0x000000);
      fitText(
        this.add
          .text(x, TAB_Y, label, { fontSize: '22px', color: '#000000', fontStyle: active ? 'bold' : '' })
          .setOrigin(0.5),
        TAB_WIDTH - 16,
      );
      if (active) return;
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerdown', () => {
        const data: UpgradeSceneData = { tab };
        this.scene.restart(data);
      });
    });
  }

  // ---- ユニット ----

  private createUnitCards(): void {
    const { width, height, gap, top, perRow } = UNIT_CARD;
    const units = ownedUnitIds([...this.gameData.units.values()]).flatMap(
      (id) => this.gameData.units.get(id) ?? [],
    );
    units.forEach((unit, i) => {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const inRow = Math.min(perRow, units.length - row * perRow);
      const left = (GAME_WIDTH - (inRow * width + (inRow - 1) * gap)) / 2;
      this.unitCard(left + col * (width + gap), top + row * (height + gap), unit);
    });
  }

  /** ユニット1体ぶんのカード（左上が x, y）。押すとレベルが1つ上がる */
  private unitCard(x: number, y: number, unit: UnitData): void {
    const config = this.gameData.battle.unitLevel;
    const level = getLevel(unit.id);
    const cost = upgradeCost(level, config);
    const now = unitAtLevel(unit, level, config);
    const next = cost === undefined ? undefined : unitAtLevel(unit, level + 1, config);
    const stat = (label: string, a: number, b?: number) =>
      b === undefined ? `${label} ${a}` : `${label} ${a} → ${b}`;
    const canUpgrade = cost !== undefined && getXp() >= cost;

    this.card(
      x,
      y,
      UNIT_CARD.width,
      UNIT_CARD.height,
      [
        [26, unit.name, { fontSize: '22px', color: '#000000' }],
        [58, levelText(level, cost), { fontSize: '20px', color: '#1d4ed8', fontStyle: 'bold' }],
        [98, stat('HP', now.hp, next?.hp), { fontSize: '18px', color: '#374151' }],
        [126, stat('攻撃', now.attack, next?.attack), { fontSize: '18px', color: '#374151' }],
        [180, costText(cost), costStyle(canUpgrade, 22)],
      ],
      canUpgrade ? () => upgradeUnit(unit.id, config) : undefined,
    );
  }

  // ---- 城とお財布 ----

  private createPowerUpCards(): void {
    const { width, gap } = POWER_CARD;
    POWER_GROUPS.forEach((group, row) => {
      const top = POWER_ROWS_TOP + row * POWER_ROW_PITCH;
      const powerUps = group.ids.flatMap((id) => this.gameData.powerUps.get(id) ?? []);
      const left = (GAME_WIDTH - (powerUps.length * width + (powerUps.length - 1) * gap)) / 2;
      fitText(
        this.add
          .text(left, top - 4, group.label, { fontSize: '18px', color: '#000000', fontStyle: 'bold' })
          .setOrigin(0, 1),
        GAME_WIDTH,
      );
      powerUps.forEach((p, i) => this.powerUpCard(left + i * (width + gap), top, p));
    });
  }

  /** 強化項目1つぶんのカード（左上が x, y）。押すとレベルが1つ上がる */
  private powerUpCard(x: number, y: number, powerUp: PowerUpData): void {
    const level = getPowerUpLevel(powerUp.id);
    const cost = upgradeCost(level, powerUp);
    const canUpgrade = cost !== undefined && getXp() >= cost;
    const now = percentText(powerUpRateAt(powerUp, level));
    const effect =
      cost === undefined ? now : `${now} → ${percentText(powerUpRateAt(powerUp, level + 1))}`;

    this.card(
      x,
      y,
      POWER_CARD.width,
      POWER_CARD.height,
      [
        [20, powerUp.name, { fontSize: '20px', color: '#000000' }],
        [42, powerUp.description, { fontSize: '13px', color: '#374151' }],
        [64, levelText(level, cost), { fontSize: '16px', color: '#1d4ed8', fontStyle: 'bold' }],
        [85, effect, { fontSize: '16px', color: '#374151' }],
        [109, costText(cost), costStyle(canUpgrade, 18)],
      ],
      canUpgrade ? () => upgradePowerUp(powerUp) : undefined,
    );
  }

  // ---- 共通 ----

  /**
   * カード（左上が x, y）。
   * @param onUpgrade 押したときにレベルを上げる処理。undefined なら押せない（灰色）
   */
  private card(
    x: number,
    y: number,
    width: number,
    height: number,
    lines: Line[],
    onUpgrade?: () => boolean,
  ): void {
    const color = onUpgrade ? COLORS.card : COLORS.disabled;
    const bg = this.add
      .rectangle(x, y, width, height, color)
      .setOrigin(0, 0)
      .setStrokeStyle(3, 0x000000);
    for (const [dy, text, style] of lines) {
      fitText(this.add.text(x + width / 2, y + dy, text, style).setOrigin(0.5), width - 16);
    }
    if (!onUpgrade) return;
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => bg.setFillStyle(COLORS.hover));
    bg.on('pointerout', () => bg.setFillStyle(color));
    bg.on('pointerdown', () => {
      if (onUpgrade()) this.refresh();
    });
  }

  /** 画面下の「ステージ選択へ」 */
  private backButton(): void {
    const x = GAME_WIDTH / 2;
    const y = GAME_HEIGHT - 36;
    const bg = this.add
      .rectangle(x, y, 280, 52, 0xffffff)
      .setStrokeStyle(3, 0x000000)
      .setInteractive({ useHandCursor: true });
    fitText(
      this.add.text(x, y, 'ステージ選択へ', { fontSize: '24px', color: '#000000' }).setOrigin(0.5),
      280 - 16,
    );
    bg.on('pointerdown', () => this.scene.start('StageSelectScene'));
  }
}

/** 「Lv.1 → 2」。最大レベルなら「Lv.10（最大）」 */
function levelText(level: number, cost: number | undefined): string {
  return cost === undefined ? `Lv.${level}（最大）` : `Lv.${level} → ${level + 1}`;
}

/** 「経験値 400」。最大レベルなら「最大レベル」 */
function costText(cost: number | undefined): string {
  return cost === undefined ? '最大レベル' : `経験値 ${cost}`;
}

function costStyle(canUpgrade: boolean, size: number): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontSize: `${size}px`, color: canUpgrade ? '#b45309' : '#6b7280', fontStyle: 'bold' };
}

/** 倍率を「+15%」「−5%」「±0%」で表す */
function percentText(rate: number): string {
  const d = Math.round((rate - 1) * 100);
  if (d === 0) return '±0%';
  return d > 0 ? `+${d}%` : `−${-d}%`;
}
