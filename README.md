# TOKYO NIGHT RACING — 東京夜競

原創 Three.js 3D 街機競速遊戲。第一關「東京灣夜間環狀線」為虛構賽道，並非實際首都高速道路的精確模型。6 輛車：1 位玩家、5 位 AI，3 圈競速。所有車型、建築、道路、紋理均以程式生成，音效以 Web Audio 合成。無伺服器、無外部素材、無登入與追蹤。

## 遊玩
需要支援 WebGL2 的現代桌面瀏覽器（建議 Chrome 或 Edge、啟用硬體加速），以及鍵盤。

| 按鍵 | 動作 |
|---|---|
| W / ↑ | 加速 |
| S / ↓ | 煞車 |
| A / ←、D / → | 向左、向右轉向 |
| Space + 轉向 | 甩尾 |
| Shift | 氮氣加速 |
| C | 切換三種視角（追車、車頭、高空） |
| Esc | 暫停、恢復 |
| R | 重新開始 |

甩尾可較快恢復氮氣；撞車與護欄會減速。長直線使用氮氣，彎道放慢速度並適時轉向。撞擊、名次、時間、圈數、迷你地圖與氮氣量均即時更新。

## 版本紀錄
- V1.0.1：修正 A / D 與左右方向鍵轉向相反，加入相機投影方向回歸測試。

## 開發與本地遊玩
以 Node.js 20.19+ 或 22.12+（建議 LTS）執行：
```bash
npm ci
npm test
npm run dev
```
在瀏覽器開啟終端顯示的 localhost 網址。

## 免架設單檔版
```bash
npm run offline
```
以 Chrome/Edge 直接開啟 dist/tokyo-night-racing.html；內含 Three.js、CSS 與所有場景程式，毋須 CDN 或網路連線。

## 建置
```bash
npm run build
npm run preview
```
dist/ 為靜態網站輸出，使用相對路徑。若要部署至 GitHub Pages，須先確認帳號方案支援私人 Repository 與所需的網站存取限制；不將 Repository 改為公開。可以將 dist/ 放在其他經授權的靜態主機上，或使用單檔離線版。

## 測試與架構
- src/race.js：獨立競速邏輯、車輛狀態、AI、撞擊、名次、三圈完賽。
- src/main.js：Three.js 場景、鍵盤、視角、選單、HUD、合成引擎聲。
- tests/race.test.js：Node 內建測試，涵蓋六車起跑、加速/煞車、氮氣、甩尾、護欄、碰撞、三圈與 AI 完賽。
- scripts/offline.mjs：自包含離線版打包。
- 第一版為單機街機物理（沿道路中心線及橫向位移），不是完整輪胎或車身動力學模擬；不含六名真人線上連線與行動觸控介面。
