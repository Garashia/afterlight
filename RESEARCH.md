# Three.js で卓上の物体を写真らしく見せるには

英語の講演資料・論文・実装者の解説をもとにした設計ノート。以下の数値例は検証の出発点で、デモの設定値や実装済み機能の一覧ではない。

**レイマーチングは、光線に沿って少しずつ進みながら値を調べる計算方法。** 木の溝なら「最初にぶつかる場所」を探し、空気中の光なら「手前から奥までの寄与」を足す。この違いを押さえると、似たループをどこで使い分けるかが分かる。

## 木目を斜めから見る ── 視差オクルージョンマッピング（POM）

法線マップは光の反射方向を変える。さらに POM を使うと、視点の移動に合わせて溝の底が手前の縁に隠れる。

1. 接空間で表面からカメラへ向かう単位ベクトルを `V` とする。白が最高点の高さマップなら、深さは `D = 1 - height`。
2. 表面からの深さを 0 → 1 として N 分割し、各段で `uv -= (V.xy / max(V.z, ε)) * scaleUV / N` と進む。`scaleUV` は最大深さを UV 各軸の物理的な幅で割った値。幅 0.5 m の正方形に 1 mm の段差なら 0.002 が目安。
3. 探索深さが初めて `D(uv)` に達した前後で、両者の差がゼロになる UV を線形補間する。色、法線、粗さ、AO はその同じ UV から読む。視線が面に平行に近づくほどサンプル数を増やし、極端な角度では効果を弱める。
4. 自己影を求める場合は、交点から光源へ戻る別の探索を行う。途中に高い部分があれば、その光源の直接光を減らす。始点には小さなバイアスを設ける。自己影用の探索は光源ごとにコストが増える。

**確認方法**　低い視点で横に動く。溝が浮くなら高さの白黒や接線の向きを確認。通常の UV 補正だけでは板の外形や他物体への影は変わらない。輪郭に出る欠けはメッシュに持たせる。

- [Natalya Tatarchuk, Practical Parallax Occlusion Mapping, SIGGRAPH 2006（PDF）](https://www.realtimerendering.com/advances/s2006/Tatarchuk-POM.pdf) — 交点の補間、視角に応じたサンプル数、自己影の可視性フィルター。
- [bentoBAUX, Parallax Mapping with Self Shadowing](https://bentobaux.github.io/posts/parallax-mapping-with-self-shadowing/) — HLSL の実装例。GLSL に移すときは照明ベクトルの符号、接空間の向き、深さの定義を揃える。

## 空気に光が差す ── ボリュームレイマーチング

カメラから不透明面までを歩き、各位置の媒体に当たった光のうち、カメラ側へ散乱する成分を積算する。深度バッファから逆射影して終点を復元すれば、壁の向こうにある光が壁の手前まで漏れる現象を抑えられる。各点から見て光源が隠れているかは、さらにシャドウマップなどで判定する。

区間内で消散係数 `σt` と単位距離あたりの散乱光 `S` が一定と仮定した積分の例。初期透過率 `T = 1`、積算光 `L = 0`。

```text
a = exp(-σt * Δs)
L += T * S * (1 - a) / σt     # σt → 0 の極限では T * S * Δs
T *= a
最終色 = L + T * 不透明面の色
```

**確認方法**　同じ距離でステップ数を倍にして、霧の明るさが倍にならないかを見る。均一な空気なら透過率は総距離で決まる。軽量化には低解像度での積算、透過率が十分小さくなった時点での終了、開始点のジッターが使える。ジッターは縞をノイズに変えるため、静止画では時間平均も検討する。

- [Maxime Heckel, On Shaping Light](https://blog.maximeheckel.com/posts/shaping-light-volumetric-lighting-with-post-processing-and-raymarching/) — ブラウザで深度から三次元位置を復元し、光の形と遮蔽を計算する実装例。
- [Sébastien Hillaire, Towards Unified and Physically-Based Volumetric Lighting in Frostbite, SIGGRAPH 2015](https://www.realtimerendering.com/advances/s2015/index.html) — 消散係数を空間に格納し、複数の媒体と光源を統合する規模の大きな設計。
- [Pharr, Jakob & Humphreys, Physically Based Rendering, 4th ed., §11.2](https://pbr-book.org/4ed/Volume_Scattering/Transmittance) — 透過率と距離の関係、区間ごとの透過率を掛けられる理由。

## 物の材質を見分ける ── PBR、環境光、面光源

**CEDEC の英語版から読むなら**　[tri-Ace の講演資料一覧](https://research.tri-ace.com/)にある CEDEC 2011 の [Basic Theory（英語 PPTX、48–58 枚目）](https://research.tri-ace.com/Data/cedec2011_RealtimePBR_BasicTheory_e.pptx) と [Implementation（英語 PPTX、7–18、38–42 枚目）](https://research.tri-ace.com/Data/cedec2011_RealtimePBR_Implementation_e.pptx) がつながっている。前者は環境の各方向から来る光をどう格納するか、後者は拡散反射と鏡面反射の計算をどう分け、光沢度ごとに環境マップを用意するかを扱う。当時の光沢度の値をそのまま Three.js の粗さに入力することはできない。

- **色管理**　通常の sRGB のベースカラー画像は `SRGBColorSpace`、法線・粗さ・金属度・高さ・AO は `NoColorSpace`。照明と合成はリニア空間で行い、最後にトーンマッピングと表示用の色変換を行う。ポスト処理を足した後に白っぽくなったら、二重の sRGB 変換を確認する。[Three.js, Color Management](https://threejs.org/manual/pages/color-management.html)
- **環境反射**　GGX は微小な面の向きの分布を表す。金属表面の反射には周囲の窓や天井が写る。粗さに応じて事前にフィルターした環境マップを使えば、毎画素で大量の方向を調べる必要が減る。表面近くの物体の反射や、視線が面に沿うときの反射の伸びには近似誤差が出る。[Brian Karis, SIGGRAPH 2013（PDF）](https://blog.selfshadow.com/publications/s2013-shading-course/karis/s2013_pbs_epic_slides.pdf) ／ [Bruno Opsenica の実装と比較](https://bruop.github.io/ibl/) ／ [Three.js, PMREMGenerator](https://threejs.org/docs/pages/PMREMGenerator.html)
- **光源の形**　長方形の光源を回し、金属の曲面に出る白い帯がどう動くかを見る。LTC は面光源が覆う方向範囲での反射の積分を高速に近似する。Three.js の標準 WebGL 描画で `RectAreaLight` を使うには `RectAreaLightUniformsLib.init()` が必要。この光源単体には標準の影生成機能がない。[Heitz ほか, SIGGRAPH 2016](https://eheitzresearch.wordpress.com/415-2/) ／ [Three.js, RectAreaLight](https://threejs.org/docs/pages/RectAreaLight.html)

## 何度も反射する光とピント ── パストレーシング

パストレーシングはレイトレーシングを使って光の経路を確率的にサンプルし、その寄与を平均する。光源へ向かう方向と材質が光を強く反射する方向の両方からサンプルを取って重み付けする MIS は、直接光の分散を抑える。カメラの開口上からピント面の一点に向けて複数の光線を飛ばせば、前後の物体にボケが生じる。

**ブラウザでの注意**　`three-gpu-pathtracer` 0.0.24 の WebGL 版では、基本は `setScene(scene, camera)` 後に `renderSample()` を繰り返す。カメラを動かしたら `updateCamera()`、照明を変更したら `updateLights()`。形状やマテリアルの割り当てを変えたら再度 `setScene()`。小さなタイルに分けると操作に応答しやすくなる。点光源、平行光源、スポットライトには MIS が必要。

ラスタライズ側で `onBeforeCompile` に追加した POM は、別のシェーダーで交差判定するパストレーサーには自動で移植されない。両モードで同じ凹凸の影が必要なら、実際に頂点を変位させるか、交差処理にも高さ場を組み込む。比較時にはカメラ、光源、露出、トーンマッピングを揃え、サンプル数と解像度を記録する。

- [Physically Based Rendering, §13.2](https://www.pbr-book.org/4ed/Light_Transport_I_Surface_Reflection/Path_Tracing) ／ [§13.4](https://pbr-book.org/4ed/Light_Transport_I_Surface_Reflection/A_Better_Path_Tracer) ／ [§5.2](https://pbr-book.org/4ed/Cameras_and_Film/Projective_Camera_Models) — 経路の積分、MIS、薄レンズによる被写界深度。
- [Garrett Johnson, three-gpu-pathtracer 0.0.24 の README](https://cdn.jsdelivr.net/npm/three-gpu-pathtracer@0.0.24/README.md) — WebGL 版の API と制約。依存パッケージの `node_modules/three-gpu-pathtracer/README.md` でも参照できる。

## レンズの色とパストレースの粒状ノイズ

- [Belcour & Barla, A Practical Extension to Microfacet Theory for the Modeling of Varying Iridescence, SIGGRAPH 2017](https://belcour.github.io/blog/research/publication/2017/05/01/brdf-thin-film.html) — 薄膜の厚さと角度で反射のスペクトルが変わる。色の積分には波長方向のサンプリングも影響する。論文の分光応答の事前積分と比較すると、3 波長だけの評価は安価で、膜が厚い場合に異なる色を出しやすい。
- [Dammertz et al., Edge-Avoiding À-Trous Wavelet Transform for Fast Global Illumination Filtering, HPG 2010](https://jo.dreggn.org/home/2010_atrous.pdf) — 周辺画素と色や形状の違いを調べながら、間隔を広げたフィルターを繰り返す。被写界深度や透明物体では、画面上の形状境界と、実際に光線が運んだ色の境界が一致しない場合がある。原論文の手法をそのまま移植したものと、色と深度だけで近似した簡易フィルターは区別する必要がある。
