# AI SCIENTIST LAB 日本語版

> This game is available **in Japanese only**. (画面、台詞、説明はすべて日本語です)

**ブラウザで遊ぶ: https://codenplayai.github.io/ai-scientist-lab/**

インストールは不要です。セーブデータは、遊んでいるブラウザの中だけに保存されます。3D表示に [Three.js](https://threejs.org/)(MITライセンス)を使っています。


ブラウザで動くAI研究者育成シミュレーション。外部API・通信は不要。

## 起動
- 遊ぶだけなら、上のURLを開く。
- ソースから: ダウンロードしたフォルダで `python3 -m http.server` を実行し、表示されたアドレスを開く。

## 構成
| 場所 | 役割 |
| --- | --- |
| `js/core/data.js` | 定数・文言・分野・特性・設備・実績。数値調整はまずここ |
| `js/core/sim.js` | ルール本体。DOMもThree.jsも使わず、Nodeで単体実行できる |
| `js/core/work.js` | 研究中の作業一つひとつの成否と、難しさの設定 |
| `js/world/outdoors.js`、`dress.js` | 季節の屋外、床材と室内の調度 |
| `js/core/bonds.js` | AI同士の関係と日記の文章 |
| `js/core/lineage.js` | 研究の系譜と28の融合領域 |
| `js/core/events.js` | 選択イベント。配列に1件足せば増える |
| `js/core/save.js` | 保存、書き出し、読み込み |
| `js/core/providers.js` | 拡張点(テーマ文の生成、会話、音声) |
| `js/world/` | 3D(建物、アバター、カメラと光、大発見の映像) |
| `js/ui/` | 画面、結果発表、常時表示の情報 |
| `js/audio.js` | 音楽と効果音の合成 |
| `test/balance.mjs` | 自動プレイによるバランス検証: `node test/balance.mjs 12 3` |

## LLMなどをつなぐとき
```js
ASL.providers.setProvider('topicText', ({ field, kind }) => ({ title: '…', blurb: '…' })); // 同期で返す
ASL.providers.setProvider('dialogue', async ({ researcher, activity }) => '…');           // 非同期可
ASL.providers.setProvider('speak', ({ text, researcher }) => { /* 音声合成 */ });
```
値を返さない、または失敗したときは内蔵の処理に戻る。

## 場面演出と絵

- `js/world/theater.js`: 結果発表、できごと、誕生などの3Dの舞台(立ち位置、カメラ、象徴物、来客)
- `js/world/thumbs.js`: 3DのAIと部屋を撮影して一覧用の画像を作る(1フレームに1枚)
- `js/ui/media.js`: 画像の置き場と、分野ごとの光の絵
- `js/ui/stage.js`: 舞台に重ねる字幕と選択肢

## おまかせ観賞モード

- `js/core/director.js`: 研究所長AI。研究、育成、投資、できごとや発表の判断をすべて行う(DOM非依存)
- `js/ui/saver.js`: 観賞中の時計と操作欄、画面の自動消灯の抑止
- `js/world/world.js` の `saverStep`: 観賞用のカメラ
- 長期運転の検証: `node test/director.mjs 年数 回数`
- 見学用の研究所: `js/demo.js`(`node test/make-demo.mjs` で作り直せる)
