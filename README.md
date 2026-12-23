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
| C | 切換三種視角（追車、第一人稱座艙、高空） |
| Esc | 暫停、恢復 |
| R | 重新開始 |

甩尾可較快恢復氮氣；撞車與護欄會減速。長直線使用氮氣，彎道放慢速度並適時轉向。撞擊、名次、時間、圈數、迷你地圖與氮氣量均即時更新。

## 版本紀錄
- V1.3.0：新增富士國際賽車場（真實場地布局的原創簡化改編，遊戲圈長配置約 4.563 km）、獨立場景及首頁賽道地圖卡。非 GPS 測繪重建。
  - 參考：富士國際賽車場 [官方賽道指南](https://www.fsw.tv/driving/file/licence_text.pdf) 第 2 頁。
- V1.2.0：首頁新增左駕／右駕選擇，預設右駕，視角、儀表及方向盤同步切換，瀏覽器允許時記住設定。
- V1.1.1：調低第一人稱駕駛視點，縮減擋風玻璃下緣可見車頭至窄幅，調整儀表台、出風口及側後照鏡配置。
- V1.1.0：第一人稱座艙，方向盤與真實鍵盤轉向連動、可見引擎蓋、車內數位儀表及三個即時後方視角後照鏡。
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
dist/ 為靜態網站輸出，使用相對路徑。可以將 dist/ 放在經授權的靜態主機上，或使用單檔離線版。

## GitHub Pages（由專案所有者選擇公開）
1. 所有者檢查原始碼及 Git 歷史，確認可公開後，於 Settings → General → Danger Zone → Change repository visibility 選擇 Public。
2. Settings → Pages → Build and deployment → Source 選擇 GitHub Actions。
3. Actions → Deploy game to GitHub Pages → Run workflow，選擇 main。
4. 等待部署成功，由 Pages 設定頁取得網址。之後 main 的更新會自動測試、建置與部署。

工作流程在 Repository 私人狀態下跳過部署；不會改動 Repository 可見性。Pages 僅提供靜態遊戲，跨裝置多人對戰仍需要獨立的連線服務。

## 測試與架構
- src/race.js：獨立競速邏輯、車輛狀態、AI、撞擊、名次、三圈完賽。
- src/main.js：Three.js 場景、鍵盤、視角、選單、HUD、合成引擎聲。
- tests/race.test.js：Node 內建測試，涵蓋六車起跑、加速/煞車、氮氣、甩尾、護欄、碰撞、三圈與 AI 完賽。
- scripts/offline.mjs：自包含離線版打包。
- 第一版為單機街機物理（沿道路中心線及橫向位移），不是完整輪胎或車身動力學模擬；不含六名真人線上連線與行動觸控介面。
