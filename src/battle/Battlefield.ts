import { GAME_WIDTH } from '../config';
import type { StageData } from '../data/types';

/** 地面の高さ（画面上端からの y 座標）。ユニットはこの線の上に立つ */
export const GROUND_Y = 500;
/** 城の大きさ */
export const CASTLE_WIDTH = 120;
export const CASTLE_HEIGHT = 200;
/** 城の外側の余白 */
const SIDE_MARGIN = 80;

/**
 * バトルの舞台の位置関係。
 * 左に敵の城、右に自分の城。味方は左へ、敵は右へ進む。
 *
 *   |余白| 敵の城 |←─── stage.length ───→| 自分の城 |余白|
 *                ↑ enemyCastleFront         ↑ playerCastleFront
 */
export class Battlefield {
  /** ステージ全体の横幅（px） */
  readonly worldWidth: number;
  /** 敵の城の前面（右端）の x 座標。味方はここまで攻めていく */
  readonly enemyCastleFront: number;
  /** 自分の城の前面（左端）の x 座標。味方はここから出撃する */
  readonly playerCastleFront: number;

  constructor(stage: StageData) {
    this.enemyCastleFront = SIDE_MARGIN + CASTLE_WIDTH;
    this.playerCastleFront = this.enemyCastleFront + stage.length;
    const contentWidth = this.playerCastleFront + CASTLE_WIDTH + SIDE_MARGIN;

    // ステージが画面より短いときは、画面の中央に寄せる
    const extra = Math.max(0, GAME_WIDTH - contentWidth);
    this.enemyCastleFront += extra / 2;
    this.playerCastleFront += extra / 2;
    this.worldWidth = Math.max(GAME_WIDTH, contentWidth);
  }

  /** 敵の城の中心の x 座標 */
  get enemyCastleCenter(): number {
    return this.enemyCastleFront - CASTLE_WIDTH / 2;
  }

  /** 自分の城の中心の x 座標 */
  get playerCastleCenter(): number {
    return this.playerCastleFront + CASTLE_WIDTH / 2;
  }
}
