import Phaser from 'phaser';

/**
 * 文字の上下の余白（px）。フォントによっては日本語の上下の端が欠けるので、少し広めに描く
 */
export const TEXT_PADDING_Y = 3;

/**
 * 文字が maxWidth より広いときは、縦横同じ比率で縮めて収める。
 * 文字を変えたあと（setText のあと）にも呼ぶ。収まるときは元の大きさに戻す
 */
export function fitText(text: Phaser.GameObjects.Text, maxWidth: number): void {
  text.setPadding(0, TEXT_PADDING_Y);
  text.setScale(1);
  if (text.width > maxWidth) text.setScale(maxWidth / text.width);
}
