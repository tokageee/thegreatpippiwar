import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { fitText } from './fitText';

const BUTTON_WIDTH = 260;
const BUTTON_HEIGHT = 70;
const BUTTON_GAP = 24;
/** ほかの表示より手前に出す */
const DEPTH = 1000;

/** 画面全体の表示に並べるボタン1つぶん */
export interface ResultButton {
  label: string;
  onPress: () => void;
}

export interface OverlayOptions {
  /** 大きく出す見出し（「勝利！」「一時停止中」など） */
  title: string;
  /** 見出しの色（"#rrggbb"） */
  titleColor: string;
  /** 見出しの下に出す一言。省略可 */
  message?: string;
  /** 横に並べるボタン（左から順に） */
  buttons: readonly ResultButton[];
}

/**
 * 画面全体に出す表示（後ろを暗くし、見出し・一言・ボタンを並べる）。
 * カメラがスクロールしていても画面に固定され、後ろのボタンは押せなくなる。
 * @returns 表示を消す関数
 */
export function showOverlay(scene: Phaser.Scene, options: OverlayOptions): () => void {
  const cx = GAME_WIDTH / 2;
  const cy = GAME_HEIGHT / 2;
  const parts: Phaser.GameObjects.GameObject[] = [];
  const fixed = <
    T extends Phaser.GameObjects.GameObject &
      Phaser.GameObjects.Components.ScrollFactor &
      Phaser.GameObjects.Components.Depth,
  >(
    o: T,
  ): T => {
    o.setScrollFactor(0);
    o.setDepth(DEPTH);
    parts.push(o);
    return o;
  };

  // 後ろを暗くし、ほかのボタンを押せないようにする
  fixed(
    scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.6).setOrigin(0, 0),
  ).setInteractive();

  fitText(
    fixed(
      scene.add
        .text(cx, cy - 100, options.title, {
          fontSize: '72px',
          color: options.titleColor,
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 6,
        })
        .setOrigin(0.5),
    ),
    GAME_WIDTH - 40,
  );

  if (options.message) {
    fixed(
      scene.add
        .text(cx, cy - 10, options.message, {
          fontSize: '26px',
          align: 'center',
          color: '#ffffff',
          stroke: '#000000',
          strokeThickness: 4,
        })
        .setOrigin(0.5),
    );
  }

  const { buttons } = options;
  const totalWidth = buttons.length * BUTTON_WIDTH + (buttons.length - 1) * BUTTON_GAP;
  buttons.forEach((b, i) => {
    const x = cx - totalWidth / 2 + BUTTON_WIDTH / 2 + i * (BUTTON_WIDTH + BUTTON_GAP);
    const y = cy + 80;
    const bg = fixed(
      scene.add
        .rectangle(x, y, BUTTON_WIDTH, BUTTON_HEIGHT, 0xffffff)
        .setStrokeStyle(3, 0x000000)
        .setInteractive({ useHandCursor: true }),
    );
    fitText(
      fixed(scene.add.text(x, y, b.label, { fontSize: '26px', color: '#000000' }).setOrigin(0.5)),
      BUTTON_WIDTH - 16,
    );
    bg.on('pointerover', () => bg.setFillStyle(0xfef3c7));
    bg.on('pointerout', () => bg.setFillStyle(0xffffff));
    bg.on('pointerdown', b.onPress);
  });

  return () => {
    for (const p of parts) p.destroy();
  };
}

/**
 * 勝敗が決まったときに画面全体に出す結果表示。
 * @param message 勝敗の下に出す一言（「◯◯が遊べるようになった！」など）。省略可
 * @param buttons 横に並べるボタン（左から順に）
 */
export function showResultOverlay(
  scene: Phaser.Scene,
  result: 'win' | 'lose',
  buttons: readonly ResultButton[],
  message?: string,
): void {
  showOverlay(scene, {
    title: result === 'win' ? '勝利！' : '敗北…',
    titleColor: result === 'win' ? '#ffd700' : '#9ca3af',
    message,
    buttons,
  });
}
