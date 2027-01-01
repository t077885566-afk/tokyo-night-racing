# TOKYO NIGHT RACING — 東京夜競

原創 Three.js 3D 街機競速遊戲。6 輛車：1 位玩家、5 位 AI，3 圈競速。無伺服器、無登入與追蹤，音效以 Web Audio 合成。

| 賽道 | 圈長 | 內容 |
|---|---:|---|
| 東京灣環狀線 | 1.57 km | 虛構夜間都市，全部以程式生成 |
| 富士國際賽車場 | 4.563 km | 依公開場地布局的原創簡化改編 |
| 東京 C1 都心環狀線（V1.4.0） | 4.195 km | 以國土交通省 Project PLATEAU 東京都港區 3D 都市模型加工，加上遊戲化補建的競速道路 |

C1 並非首都高速道路的測繪重建：路線串接、部分高程、標線、屋頂附件與鐵塔底座為推估或遊戲設計。來源標記見 [data/c1/provenance](data/c1/provenance) 與 [素材授權](ATTRIBUTION.md)。

## 遊玩
需要支援 WebGL2 的現代桌面瀏覽器（建議 Chrome 或 Edge、啟用硬體加速），以及鍵盤。

| 按鍵 | 動作 |
|---|---|
| W / ↑ | 加速 |
| S / ↓ | 煞車；停住後續按約 0.3 秒倒車（上限 25 km/h） |
| A / ←、D / → | 向左、向右轉向 |
| Space + 轉向 | 甩尾 |
| Shift | 氮氣加速 |
| C | 切換四種視角（低追車、高追車、第一人稱座艙、引擎蓋） |
| Esc | 暫停、恢復 |
| R | 重新開始（C1：回到上一個檢查點重生） |
| N | C1 切換日夜 |
| O | C1 停車時開關車門 |

甩尾可較快恢復氮氣；撞車與護欄會減速。長直線使用氮氣，彎道放慢速度並適時轉向。撞擊、名次、時間、圈數、迷你地圖與氮氣量均即時更新。

## 東京 C1
- **競速**：三圈、每圈 12 個檢查點、五位 AI，非競速匝道全部封閉。
- **自由行駛**：單人、不計圈，只開放已銜接並驗證的一條支線（接近時靠左進入）。未銜接的匝道維持封閉。
- 選單可選日夜與低／中／高畫質。首次進入約下載 29 MB（手機較少），其他分區於行駛中載入。
- 使用獨立的 120 Hz 自行車模型物理與 9 m／11 m 路寬，其他兩條賽道的手感不變。

## 版本紀錄
完整紀錄見 [CHANGELOG.md](CHANGELOG.md)。
- V1.4.4：C1 改用 3D 座艙，後照鏡可調整。
- V1.4.5：C1 停車時可開啟剪刀門。
- V1.4.6：C1 沿線加入虛構的日式招牌與霓虹。
- V1.4.3：C1 對手改用三種原創跑車車體。
- V1.4.2：重做 AKARI 楔形超跑（原創設計）。
- V1.4.1：C1 建築立面、屋頂、街道與植栽，S 鍵倒車與逆向提示，四種視角。
- V1.4.0：新增東京 C1 都心環狀線、自由行駛、日夜切換、分區載入。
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
以 Chrome/Edge 直接開啟 dist/tokyo-night-racing.html；內含 Three.js、CSS 與兩條程式生成賽道，毋須 CDN 或網路連線。東京 C1 需串流約 26 MB 的城市檔案，單檔版不提供，選單會標示「僅線上版提供」。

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
- src/c1/：東京 C1 的物理、匝道、自由行駛、分區載入、外觀與生命週期，選擇 C1 時才載入。
- public/assets/c1/：最佳化 GLB、路線與 manifest（大小、SHA-256、分區範圍）。
- data/c1/：道路／車道圖等 NPC 導航資料與來源標記，不部署、執行期不下載。
- tools/c1：由本機資料重建資產（獨立 package，遊玩與建置不需要）。先執行 `node survey.mjs <工作資料夾> <各分區 bldg GML>` 取得用途、樓層與牆色，以 `node streets.mjs <工作資料夾> <udx 資料夾> <分區…>` 取得道路面、設施與植栽，再執行 `node build.mjs <Phase4A2a 資料夾> <工作資料夾>`。
- tools/browser/views.mjs：固定視角截圖，用於美術前後比較。
- tools/browser/：以 Edge／Chrome 執行的瀏覽器回歸與 1080p 三圈量測，見 [效能紀錄](docs/PERFORMANCE.md)。
- scripts/offline.mjs：自包含離線版打包。
- 第一版為單機街機物理（沿道路中心線及橫向位移），不是完整輪胎或車身動力學模擬；不含真人線上連線。
