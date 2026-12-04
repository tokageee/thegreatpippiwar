# thegreatpippiwar
クマモトアキラが日本を征服する

ブラウザで遊べる、横一列のレーンで戦うタワーディフェンスゲームです。

**遊ぶ：https://tokageee.github.io/thegreatpippiwar/**

## 使っている技術
- [TypeScript](https://www.typescriptlang.org/)
- [Phaser 3](https://phaser.io/)（2Dゲームフレームワーク）
- [Vite](https://vite.dev/)（開発サーバーとビルド）

## 開発の始め方
[Node.js](https://nodejs.org/) 20.19 以上が必要です。

```sh
npm install     # 最初の1回だけ。必要なライブラリを入れる
npm run dev     # 開発サーバーを起動
```

表示された URL（通常は http://localhost:5173/ ）をブラウザで開くとゲーム画面が出ます。
ファイルを保存すると自動でブラウザに反映されます。

## その他のコマンド
```sh
npm run build   # 型チェックをして dist/ に公開用ファイルを作る
npm run preview # dist/ の中身をローカルで確認する
```

## フォルダ構成
```
index.html            ゲームを表示するページ
src/main.ts           ゲームの設定と起動
src/config.ts         画面サイズなどの共通設定
src/battle/           バトルの仕組み（舞台の位置関係など）
src/scenes/           画面（シーン）ごとのコード（タイトル・遊び方・ステージ選択・編成・強化・ガチャ・設定・バトル）
src/ui/               ボタンや結果表示など、画面の部品
src/meta/             バトルの外の進み具合（クリアしたステージ・編成・経験値とレベル・ガチャなど）と、そのブラウザへの保存
src/data/             ユニット・敵・ステージのデータ（JSON）と読み込み処理
docs/data.md          データの書き方
```

## 公開
`main` ブランチに push（PR をマージ）すると、GitHub Actions が自動でビルドして
GitHub Pages に公開します。数分で上の URL に反映されます。
進み具合はリポジトリの「Actions」タブで確認できます。
