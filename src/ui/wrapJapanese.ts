import Phaser from 'phaser';

/** 行の頭に来てはいけない文字（句読点・閉じかっこ・小さい文字・伸ばし棒など） */
const NO_LINE_START = new Set([...'、。，．・：；？！ー～…‥」』）］｝〕〉》】ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ']);
/** 行の終わりに来てはいけない文字（開きかっこ） */
const NO_LINE_END = new Set([...'「『（［｛〔〈《【']);

/**
 * 日本語の文章を、決まりに沿って折り返す（禁則処理）。
 * 句読点・閉じかっこなどが行の頭に来るときは前の行に入れ（少しはみ出す）、
 * 開きかっこが行の終わりに来るときは次の行へ送る。
 * Phaser の Text の wordWrap.callback に渡す関数を作る。
 */
export function japaneseWrap(
  maxWidth: number,
): (text: string, textObject: Phaser.GameObjects.Text) => string[] {
  return (text, textObject) => {
    // Phaser は折り返しの前に、この context に文字の大きさ・書体を設定している
    const measure = (s: string) => textObject.context.measureText(s).width;
    return text.split('\n').flatMap((paragraph) => wrapLine([...paragraph], maxWidth, measure));
  };
}

function wrapLine(chars: string[], maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const ch of chars) {
    if (line === '' || measure(line + ch) <= maxWidth || NO_LINE_START.has(ch)) {
      line += ch;
      continue;
    }
    // 開きかっこで行が終わるなら、それも次の行へ送る
    let carry = '';
    while (line.length > 1 && NO_LINE_END.has(line[line.length - 1])) {
      carry = line[line.length - 1] + carry;
      line = line.slice(0, -1);
    }
    lines.push(line);
    line = carry + ch;
  }
  if (line !== '') lines.push(line);
  return lines;
}
