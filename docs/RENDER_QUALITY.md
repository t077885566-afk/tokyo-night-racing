# 畫質規格（使用者需求，待實作）
記錄 2026-12-30 提出的長期目標。各項現況見 [RENDERING.md](RENDERING.md)，排程見 [ROADMAP.md](ROADMAP.md)。FPS 為目標值，須以實機量測確認。

## 三種模式
| 項目 | Low 效能（手機、入門電腦） | Medium 平衡（一般電腦、高效能手機） | High 電影（獨立顯示卡） |
|---|---|---|---|
| 目標 | 穩定 30 FPS，有餘裕時 60 | 適合的裝置維持 60 FPS | 符合需求的裝置維持 60 FPS，依測試調整 |
| PBR 與貼圖 | 基礎 PBR、簡化材質 | 標準 PBR、Normal、Roughness | 完整 PBR、高品質貼圖 |
| 天空與環境照明 | 低成本 | HDRI／IBL | 高品質 HDRI／IBL |
| AO | 關閉高成本即時 AO | 低成本 | 高品質 |
| 陰影 | 簡化 | 標準柔和陰影 | 高品質柔和陰影 |
| 環境反射 | 低成本 | 標準 | 高品質 |
| 平面反射 | 關閉 | 未指定 | 局部 |
| 體積光 | 關閉或簡化 | 簡化 | 開啟 |
| Bloom | 低強度 | 中等 | 開啟 |
| Motion Blur | 預設關閉 | 輕微 | 隨車速變化 |
| Tone Mapping／調色 | 未指定 | 未指定 | 皆開啟 |
| 粒子 | 低數量 | 中等 | 高品質 |
| 後照鏡 | 低解析度 | 標準 | 高品質 |
| 其他 | 動態解析度、較積極的 LOD | — | 較遠的細節距離 |

## 可獨立調整或開關
陰影、環境光遮蔽、環境反射、平面反射、體積光、Bloom、Motion Blur、攝影機晃動、粒子、抗鋸齒、渲染解析度、後照鏡品質、電影級調色。

## 22 項驗收清單
PBR、Base Color、Normal、Roughness、Metallic、HDRI Sky、IBL、AO、Soft Shadows、Environment Reflection、Planar Reflection、Volumetric Light、Dynamic Tire Tracks、Particles、Motion Blur、Bloom、Tone Mapping、Color Grading、Anti-Aliasing、Dynamic FOV、Camera Dynamics、Subsurface Scattering（選用、未來擴充）。

## 架構要求
- 模組化渲染管線；材質、照明、陰影、反射、粒子、攝影機、後製適當解耦，不集中在單一大型檔案。
- 畫質設定統一管理；切換攝影機後正確更新渲染設定。
- 管理後製 Pass 順序，避免深度、色彩空間與 Tone Mapping 重複處理；HUD 不受後製影響。
- 效果關閉後不再消耗 GPU 資源。
- 優先使用與現有 Three.js 相容且穩定的技術；高成本效果提出 WebGL／手機替代方案。未經確認不遷移 WebGPU 或其他引擎。
- 外部模型、材質、HDRI 與貼圖須確認授權並記錄來源。

## 同時提出的其他需求
- 路面顆粒感一致：完整路面貼圖目前只用在約 280 m 海岸段（`bayside.glb`），延伸到整圈。
- 車輛陰影（目前夜間無投影）、甩尾與煞車胎痕。
- 後續天氣功能：雨天、濕路面反射、第一人稱雨刷（與 3D 座艙一起規劃）。
