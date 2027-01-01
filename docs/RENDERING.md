# 東京 C1 渲染規格與現況（V1.4.9）
「完成」只代表所列範圍可用，不代表照片級品質。手機可行性為評估，未在實機量測。程式路徑以 `src/c1/` 為準。

| # | 項目 | 狀態 | 程式與資產 | 限制 | 階段 | 電腦／手機 |
|---|---|---|---|---|---|---|
| 1 | PBR | 部分 | `deck.js`、`look.js`、`bayside.glb` | 全線柏油與護欄有完整貼圖組，其他為程式材質 | 4B.1 | 可／降貼圖 |
| 2 | Base Color | 部分 | 立面（依用途與樓層，牆色取自 PLATEAU）、`ground.js` 街道（柏油、鋪面、綠地、水面） | 立面與路面圖樣為程式繪製，不是實景 | 4B.1 | 可／可 |
| 3 | Normal | 部分 | 全線柏油與護欄（`deck.js`） | 低畫質的柏油與街道段護欄不使用；建築沒有 | 4B.1 | 可／選用 |
| 4 | Roughness | 部分 | 同上，其他為常數 | 無濕路面變化 | 4B.1 | 可／可 |
| 5 | Metallic | 部分 | 車漆、玻璃、鋼構 | 多為常數 | 4B.1 | 可／可 |
| 6 | HDRI Sky | 部分 | `look.js` 程式天空與浮點環境圖 | 不是實拍 HDRI | 4B.2 | 可／降解析度 |
| 7 | IBL | 完成 | `look.js` theme | 單一環境，無局部探針 | 4B.2 | 可／可 |
| 8 | AO | 部分 | `facade.js` 壓暗牆腳 | 沒有接觸遮蔽 | 4B.2 | 可／僅烘焙 |
| 9 | Soft Shadows | 部分 | 日間 PCFSoft 1024／2048／4096 跟隨玩家；夜間車影 `shade.js` | 建築不投影；夜間只有車輛有影子 | 4B.2 | 可／關閉或縮小 |
| 10 | Environment Reflection | 部分 | 玻璃與車漆讀取環境圖 | 靜態 | 4B.3 | 可／可 |
| 11 | Planar Reflection | 完成 | `wet.js` 雨天路面倒影 | 只在雨天；另繪一次場景；低畫質與手機預設關閉 | 4B.3 | 中、高畫質／不建議 |
| 12 | Volumetric Light | 未做 | — | 霧不算光束 | 4B.3 | 可／不建議 |
| 13 | Dynamic Tire Tracks | 完成 | `skid.js` | 只有玩家車輛 | 4C | 可／限量 |
| 14 | Particles | 部分 | `smoke.js` 輪胎煙 | 只有玩家車輛；沒有其他粒子 | 4C | 可／限量 |
| 15 | Motion Blur | 未做 | — | 必須可關閉 | 4C | 可／不建議 |
| 16 | Bloom | 完成 | `post.js` 光源遮罩與模糊金字塔 | 後照鏡內沒有；低畫質預設關閉 | 4B.3 | 可／低解析度 |
| 17 | Tone Mapping | 完成 | ACES，日 1.04／夜 1.12 | — | — | 可／可 |
| 18 | Color Grading | 完成 | `post.js`，日夜各一套 | 手機低畫質預設關閉 | 4B.3 | 可／可 |
| 19 | AA | 部分 | 瀏覽器 MSAA | 無時間性抗鋸齒，遠景會閃爍 | 4B.3 | 可／可 |
| 20 | Dynamic FOV | 完成 | `session.js` view，最多加 9° | — | — | 可／可 |
| 21 | Camera Dynamics | 部分 | 低追尾、高追尾平滑跟隨 | 無震動與 G 力 | 4C | 可／可 |
| 22 | Subsurface Scattering | 未做（選用） | — | 目前沒有適用材質 | 未定 | 選用／不建議 |

資源管理：`stream.js` 依距離載入與卸載分區，`session.js` 在切換賽道時釋放幾何、貼圖與材質。證據：`tests/c1.test.js`、`tools/browser/regress.mjs`、[效能紀錄](PERFORMANCE.md)。
