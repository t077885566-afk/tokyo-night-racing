# 素材來源與授權

## 東京 C1 城市資料
出典：国土交通省 [Project PLATEAU](https://www.mlit.go.jp/plateau/)「3D都市モデル（東京都港区 2025年度）」，以 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。

本作已**加工修改**：裁切、座標平移（EPSG:6677 區域座標）、簡化、LOD2 屋頂與牆面重組、道路貼合地形、量化壓縮。加工成果不代表國土交通省或東京都，也未經其認證，不得作為測量或導航用途。

| 類別 | 性質 | 紀錄 |
|---|---|---|
| 建築、地形、橋梁、道路面 | PLATEAU 加工 | `data/c1/provenance/sources.json` |
| 建築用途、樓層數、牆與屋頂平均色 | PLATEAU 屬性與外觀貼圖統計，未散布原始貼圖 | `data/c1/provenance/facades.json` |
| 招牌與霓虹（虛構店名、商品與位置） | 本專案程式產生；文字以 Noto Sans JP、游明朝、BIZ UDPゴシック 繪成圖片，未附字型檔 | `tools/signs`、`src/c1/signs.js` |
| 立面圖樣、屋頂設備、陽台 | 本專案程式產生，非實測 | `src/c1/facade.js`、`tools/c1/city.mjs` |
| 道路面、人行道、中央島、綠地、水面範圍，一條大道的街道設施與樹木 | PLATEAU tran／frn／veg／地形加工 | `data/c1/provenance/facades.json` 的 `ground_*` |
| 斑馬線與號誌位置、街燈、電線桿、護欄、販賣機、其餘樹木、路面圖樣 | 本專案程式推估，非實測 | `tools/c1/ground.mjs`、`src/c1/ground.js` |
| 缺地形處的道路高程（172 筆） | 推估 | `data/c1/provenance/Synthetic.csv` |
| 小型地形缺口 | 推估 | `data/c1/provenance/small-rings.json` |
| 競速路線、串接段、建築局部修剪、斑馬線位置 | 遊戲設計 | `course.json` 的 segments、`GameDesigned.json`、`synthetic.json` |
| 海岸高架段、護欄、標誌、鐵塔與底座、屋頂樣件 | 本專案以 Blender 原創製作 | `public/assets/c1/*.glb` |
| AKARI 跑車與車牌 | 原創虛構設計，無真實廠牌標誌 | `akari.glb` |

## 程式庫
Three.js（含 GLTFLoader、meshoptimizer 解碼器）採 MIT 授權，全文見 `public/licenses/THREE-LICENSE.txt`。資產工具使用 glTF Transform（MIT）、meshoptimizer（MIT）與 sharp（Apache-2.0），不隨遊戲散布。
