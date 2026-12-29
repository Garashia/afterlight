# Afterlight | Three.js 光と質感の実験室

[**▶ ブラウザでデモを開く**](https://garashia.github.io/afterlight/) · [GLSL](src/glsl) · [技術資料](RESEARCH.md)

![レンダリングしたカメラとフィルム](public/assets/cover.jpg)

CC0 のフィルムカメラを改造した、静的ホスティング用の 3D ビューア。WebGL 2 と浮動小数点カラーバッファを使い、サーバーでのレンダリングや API キーは不要です。3D 表示では毎回メッシュから描きます。3D の初期化に失敗した場合は「静止画プレビュー」と明示し、同じ構図で描画した 4 枚を切り替えます。

## 同じ構図で画風を切り替える

[フォトリアル](https://garashia.github.io/afterlight/#photo) · [トゥーン](https://garashia.github.io/afterlight/#toon) · [ローポリ](https://garashia.github.io/afterlight/#lowpoly) · [ミックス](https://garashia.github.io/afterlight/#hybrid)

画面下のボタンで視点と照明を維持したまま切り替えます。共有 URL の末尾には画風だけを保存します。左から 2 枚目のサムネイルでレンズに寄ると、円形と 12 角形の違いがよく見えます。

- トゥーンは「調整 → 描画技法」で陰影を 2〜6 段に、輪郭線の太さを 0〜3 に変更できます。深度の変化から描く線は画面の解像度に依存します。
- ローポリは鏡筒やフィルム缶を 12 角形にし、三角形ごとに法線と色の変化を持たせます。机と遮光板を除くモデル群は 50,483 三角形から 20,391 三角形になります。三角形の数は描画速度を保証するものではありません。
- ミックスはその簡略化したモデルにトゥーンの陰影と輪郭線を重ねます。新しい 3 スタイルはリアルタイム専用です。パストレースを選ぶと元の形状と物理ベースの材質に戻ります。

[![ミックスでレンダリングしたカメラとフィルム](public/assets/hybrid.jpg)](https://garashia.github.io/afterlight/#hybrid)

## 試す

Node.js 22.12 以降の 22 系、または 24 系を推奨します。最初のインストールにはインターネット接続が必要です。

```sh
npm ci
npm run dev
```

表示されたローカル URL を開きます。配布用の HTML が必要なら次のコマンドを実行します。

```sh
npm run offline
npm test
```

これで静的公開用の `dist/` と、素材をすべて埋め込んだ `Afterlight.html` ができます。後者はダブルクリックで開けます。元の `index.html` は開発用で、Vite が必要です。スマホのファイルプレビューでは JavaScript や WebGL が無効な場合があります。そのときは Pages 版をブラウザで開いてください。

## 公開構成

このリポジトリの `main` は開発用ソースです。[公開デモ](https://garashia.github.io/afterlight/) は `gh-pages` ブランチのルートから配信します。更新時は `npm ci` → `npm run build` → `npm test` の順に実行し、`dist/` の中身と空の `.nojekyll` を `gh-pages` にコミットしてください。ビルドには相対パス `--base=./` を指定しています。main への push だけでは再公開されません。

## 最初に試す三つの比較

- **左から 2 枚目のレンズ接写** → 調整 → 描画技法 → コーティングの膜厚。反射する窓の色が変わります。表面の向きによって色の変化量は異なります。
- **左から 4 枚目の木目** → 調整 → カメラで被写界深度をオフ → 描画技法で木目の視差と自己影をオン・オフ。カメラを低くして少し回すと、色や法線を読む位置が視線に沿って動きます。
- **全景** → 調整 → 解析 → 直射光の遮蔽、空気の散乱光。光源方向の深度を使って、空気中の各点に光が届くかを調べます。解析の散乱光だけは見やすく6倍で表示します。完成画像を選ぶと戻ります。

ドラッグで回転、ホイールまたはピンチでズーム。角度を戻すにはサムネイルを選び直します。ロゴからヘルプが開きます。分割比較の左は同じレンダーの現像前、右は現像後です。露出と sRGB 変換は左右共通です。フォトリアルでは両側に ACES を適用します。トゥーンとミックスでは右側だけに輪郭線が加わります。左でも材質、POM、接地影、パストレーサーのカメラやノイズ除去は適用済みです。PNG 保存は操作パネルを除く描画キャンバスが対象です。

## 実装を読む

| ファイル | 担当 |
| --- | --- |
| [src/styles.js](src/styles.js) と [src/facets.js](src/facets.js) | 材質と形状の切り替え、円筒の再構築、UV の継ぎ目を考慮した頂点の集約 |
| [stylized.vert.glsl](src/glsl/stylized.vert.glsl) と [stylized.frag.glsl](src/glsl/stylized.frag.glsl) | 段階的な陰影、面ごとの色、レンズのハイライト |
| [ink.glsl](src/glsl/ink.glsl) | 画面上の深度の二階差分を使った輪郭線 |
| [src/studio.js](src/studio.js) | glTF / HDR 読み込み、材質、窓の遮光板、平行光と矩形光、3 種の照明 |
| [src/engine.js](src/engine.js) | カメラと操作、プレビュー、BVH 構築、積算とリセット |
| [src/wood.js](src/wood.js) | 物体底面の深度アトラス、POM の挿入、追跡用の変位メッシュ |
| [src/optics.js](src/optics.js) | HDR、深度、半解像度散乱光、フィルター、最終合成の各パス |
| [src/glsl/height-field.glsl](src/glsl/height-field.glsl) | 視差の最初の交点を補間し、光源へ逆に歩いて自己影を計算。底面深度を使う接地影もここ |
| [src/glsl/volume.glsl](src/glsl/volume.glsl) | 逆射影、最大 36 ステップの単一散乱、指数減衰、シャドウマップ照合 |
| [src/glsl/coating.glsl](src/glsl/coating.glsl) と [optical-glass.glsl](src/glsl/optical-glass.glsl) | 薄膜の s / p 偏光の反射率を平均し、ガラスの反射に適用 |
| [src/glsl/develop.glsl](src/glsl/develop.glsl) | 近傍深度による AO 近似、錯乱円を使ったボケ、周辺減光、粒子、出力変換 |
| [src/glsl/halation.glsl](src/glsl/halation.glsl) | HDR の複数のミップレベルを使うハイライトのにじみ |
| [src/glsl/inspect.glsl](src/glsl/inspect.glsl) | 深度、法線、光の遮蔽、散乱光、AO、ピントの可視化 |
| [src/glsl/denoise.glsl](src/glsl/denoise.glsl) | 色と深度を参照する 2 段の空間フィルター。積算値から表示先への一方向のみ |
| [src/glsl/fullscreen.vert.glsl](src/glsl/fullscreen.vert.glsl) | 画面空間の各パスで共用する頂点シェーダー |
| [src/film.js](src/film.js) と [props.js](src/props.js) | フィルム缶の旋盤形状とラベル、絞り、背景の本 |
| [tools/filter.py](tools/filter.py) | Blender 4.3.2 で実寸を確認し、真鍮製 UV フィルターの枠、刻印、ローレットを生成 |

実装の背景と英語の論文・スライド・個人サイトへのリンクは [RESEARCH.md](RESEARCH.md) に収録。Blender は再生やビルドには不要です。フィルターを作り直す場合のみプロジェクト直下で `blender -b -t 4 -P tools/filter.py` を実行します。元の glTF を保持し、改造部品を別の GLB にして 1 単位 = 1 m の同一座標で組み合わせています。

## レンダリング方式と限界

- **リアルタイムのフォトリアル** は標準の物理ベース材質を拡張したラスタライズ。POM は木目の見かけを変え、板の輪郭や深度バッファそのものは変えません。接地影は固定された被写体用。ボケと AO は画面外の情報を持たず、輪郭ににじみが出る場合があります。空気は均質な単一散乱の近似です。薄膜は 630 / 532 / 458 nm の 3 波長近似で、分光測定や実機レンズの再現ではありません。
- **パストレース** は three-gpu-pathtracer 0.0.24 と three-mesh-bvh 0.9.2 を使用。自作 GLSL とライブラリの交差判定・散乱計算を区別しています。反射・屈折、間接光、MIS、開口サンプリングを使用。木は 240 × 240 分割の実変位に切り替えます。高さの倍率も異なり、方式間は厳密な同条件比較ではありません。独自の薄膜処理、空気、画面 AO と接地影は重ねません。矩形光の遮蔽やガラス越しの見え方も異なります。
- 128 spp で停止します。既定は 4 バウンス、透過用に追加 5 バウンスを設定。移動時は軽量表示に戻り、停止後に再積算。ノイズ除去は表示用で、反射や透明面の輪郭に誤差が出ます。128 spp で完全に収束する保証はありません。
- 解像度 100% は上限を考慮した基準値です。描画上限は約 230 万画素、幅 740 px 未満では約 105 万画素。追跡時はそれぞれ約 110 万、55 万画素。PT のテクスチャも 1024 または 512 に縮小します。初回の GLSL コンパイルと BVH 構築に時間がかかります。GPU とメモリに余裕がない場合、先に調整 → カメラで 50% にしてください。

## 検証と素材

`npm run build` 後に `npm test` で静的な参照を検査します。Chromium 系ブラウザがあれば、`CHROME_PATH=/path/to/chrome node tools/smoke.mjs` でサブパス配信を模擬し、各画風と主要効果のピクセル差分、元の描画への復帰、比較操作、PNG 出力を検証できます。環境変数 `TRACE_TEST=1` でパストレースの先頭フレームの読み戻しも加えられます。

Poly Haven の CC0 素材は [Camera 01](public/assets/hero/SOURCE.txt)、[Wood Table Worn と Studio Country Hall](public/assets/studio/CREDITS.txt)。CC0 の対象は素材の著作権等です。写り込んだ商標の使用許可やブランドによる推薦を意味しません。ソフトウェアの第三者ライセンスは [NOTICES.txt](public/NOTICES.txt) を参照してください。
