import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { loadGameData } from '../data/loader';
import type { GameData, UnitData } from '../data/types';
import { MAX_LINEUP, getLineup, ownedUnitIds, setLineup } from '../meta/lineup';
import { getLevel, unitAtLevel } from '../meta/upgrade';
import { fitText } from '../ui/fitText';
import { showError } from '../ui/showError';
import { strongAgainstHint } from '../ui/unitInfo';

const CARD_WIDTH = 170;
const CARD_HEIGHT = 130;
const CARD_GAP = 16;
/** カードの中の文字が使える横幅（左右に余白を残す） */
const CARD_TEXT_WIDTH = CARD_WIDTH - 16;
/** 持っているユニットの一覧で、1行に並べる数 */
const LIST_PER_ROW = 6;

const SLOTS_TOP = 150;
const LIST_TOP = 380;

const COLORS = {
  card: 0xffffff,
  hover: 0xfef3c7,
  /** 編成に入っているユニット（一覧の側） */
  picked: 0xd1d5db,
  emptySlot: 0xe5e7eb,
};

/**
 * 編成画面。上に編成枠、下に持っているユニットの一覧を並べる。
 * 一覧のユニットを押すと空いている枠に入り、枠のユニットを押すと外れる。
 * 枠の並び順が、バトル画面の出撃ボタンの順になる。
 */
export class FormationScene extends Phaser.Scene {
  private gameData!: GameData;
  /** 今の編成（ユニット ID）。変えるときは save() を通す */
  private lineup: string[] = [];

  constructor() {
    super('FormationScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#87ceeb');
    try {
      this.gameData = loadGameData();
    } catch (e) {
      showError(this, e);
      return;
    }
    this.lineup = getLineup([...this.gameData.units.values()]);
    this.draw();
  }

  /** 画面を描く。編成を変えるたびに scene.restart() で全部作り直す（数が少ないので十分速い） */
  private draw(): void {
    this.add
      .text(GAME_WIDTH / 2, 56, '編成', {
        fontSize: '44px',
        color: '#ffffff',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    this.sectionLabel(SLOTS_TOP - 24, `編成（${this.lineup.length} / ${MAX_LINEUP}）　押すと外す`);
    for (let i = 0; i < MAX_LINEUP; i++) {
      const x = this.rowLeft(MAX_LINEUP) + i * (CARD_WIDTH + CARD_GAP);
      const unit = this.gameData.units.get(this.lineup[i]);
      if (unit) {
        this.unitCard(x, SLOTS_TOP, unit, COLORS.card, () => this.remove(unit.id));
      } else {
        this.add
          .rectangle(x, SLOTS_TOP, CARD_WIDTH, CARD_HEIGHT, COLORS.emptySlot)
          .setOrigin(0, 0)
          .setStrokeStyle(3, 0x9ca3af);
        this.add
          .text(x + CARD_WIDTH / 2, SLOTS_TOP + CARD_HEIGHT / 2, '空き', {
            fontSize: '20px',
            color: '#9ca3af',
          })
          .setOrigin(0.5);
      }
    }

    const owned = ownedUnitIds([...this.gameData.units.values()]).flatMap(
      (id) => this.gameData.units.get(id) ?? [],
    );
    this.sectionLabel(LIST_TOP - 24, '持っているユニット　押すと編成に入れる');
    owned.forEach((unit, i) => {
      const row = Math.floor(i / LIST_PER_ROW);
      const col = i % LIST_PER_ROW;
      const inRow = Math.min(LIST_PER_ROW, owned.length - row * LIST_PER_ROW);
      const x = this.rowLeft(inRow) + col * (CARD_WIDTH + CARD_GAP);
      const y = LIST_TOP + row * (CARD_HEIGHT + CARD_GAP);
      const picked = this.lineup.includes(unit.id);
      const full = this.lineup.length >= MAX_LINEUP;
      // 編成に入っているユニットと、枠がいっぱいのときは押せない
      const onPress = picked || full ? undefined : () => this.addToLineup(unit.id);
      this.unitCard(x, y, unit, picked ? COLORS.picked : COLORS.card, onPress, picked);
    });

    this.backButton();
  }

  /** 見出し（左寄せ） */
  private sectionLabel(y: number, text: string): void {
    this.add
      .text(this.rowLeft(MAX_LINEUP), y, text, {
        fontSize: '20px',
        color: '#000000',
        fontStyle: 'bold',
      })
      .setOrigin(0, 0.5);
  }

  /** count 枚のカードを横に並べたときの左端（画面の中央に寄せる） */
  private rowLeft(count: number): number {
    return (GAME_WIDTH - (count * CARD_WIDTH + (count - 1) * CARD_GAP)) / 2;
  }

  /**
   * ユニット1体ぶんのカード（左上が x, y）。
   * @param onPress 押したときの処理。undefined なら押せない
   * @param picked 一覧の側で、編成に入っていることを示すなら true
   */
  private unitCard(
    x: number,
    y: number,
    unit: UnitData,
    color: number,
    onPress?: () => void,
    picked = false,
  ): void {
    const cx = x + CARD_WIDTH / 2;
    // 強化画面で上げたレベルの能力を見せる
    const level = getLevel(unit.id);
    const stats = unitAtLevel(unit, level, this.gameData.battle.unitLevel);
    const bg = this.add
      .rectangle(x, y, CARD_WIDTH, CARD_HEIGHT, color)
      .setOrigin(0, 0)
      .setStrokeStyle(3, 0x000000);
    const lines: [number, string, Phaser.Types.GameObjects.Text.TextStyle][] = [
      [24, unit.name, { fontSize: '20px', color: '#000000' }],
      [49, `HP ${stats.hp}　攻撃 ${stats.attack}`, { fontSize: '14px', color: '#374151' }],
      [68, `射程 ${unit.range}${unit.areaAttack ? '（範囲）' : ''}`, { fontSize: '14px', color: '#374151' }],
      [111, `${unit.cost}`, { fontSize: '22px', color: '#b45309', fontStyle: 'bold' }],
    ];
    const hint = strongAgainstHint(unit, this.gameData.traits);
    if (hint) lines.push([88, hint.text, { fontSize: '12px', color: hint.color, fontStyle: 'bold' }]);
    // レベルは名前に重ならないよう左下に
    this.add
      .text(x + 8, y + CARD_HEIGHT - 6, `Lv.${level}`, {
        fontSize: '15px',
        color: '#1d4ed8',
        fontStyle: 'bold',
      })
      .setOrigin(0, 1);
    for (const [dy, text, style] of lines) {
      fitText(this.add.text(cx, y + dy, text, style).setOrigin(0.5), CARD_TEXT_WIDTH);
    }
    // 編成に入っていることを示す札。名前に重ならないよう、カードの上の縁に載せる
    if (picked) {
      this.add
        .text(cx, y, '編成中', {
          fontSize: '13px',
          color: '#ffffff',
          backgroundColor: '#2563eb',
        })
        .setOrigin(0.5)
        .setPadding(6, 2);
    }

    if (!onPress) return;
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerover', () => bg.setFillStyle(COLORS.hover));
    bg.on('pointerout', () => bg.setFillStyle(color));
    bg.on('pointerdown', onPress);
  }

  /** 画面下の「ステージ選択へ」。1体も編成していなければ押せない */
  private backButton(): void {
    const x = GAME_WIDTH / 2;
    const y = GAME_HEIGHT - 60;
    const ok = this.lineup.length > 0;
    const bg = this.add
      .rectangle(x, y, 280, 64, ok ? 0xffffff : 0x9ca3af)
      .setStrokeStyle(3, 0x000000);
    this.add
      .text(x, y, 'ステージ選択へ', { fontSize: '26px', color: ok ? '#000000' : '#4b5563' })
      .setOrigin(0.5);
    if (!ok) {
      this.add
        .text(x, y - 50, '1体以上編成してください', {
          fontSize: '20px',
          color: '#dc2626',
          fontStyle: 'bold',
          stroke: '#ffffff',
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      return;
    }
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerdown', () => this.scene.start('StageSelectScene'));
  }

  /** 一覧のユニットを、空いている一番左の枠に入れる */
  private addToLineup(unitId: string): void {
    this.save([...this.lineup, unitId]);
  }

  /** 枠からユニットを外す（右の枠は左へ詰める） */
  private remove(unitId: string): void {
    this.save(this.lineup.filter((id) => id !== unitId));
  }

  /** 編成を決めて、画面を作り直す */
  private save(lineup: string[]): void {
    setLineup(lineup);
    this.scene.restart();
  }
}
