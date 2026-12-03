# 恆春板島｜HENGCHUN SKATE ISLAND

> 2026 恆春共創營成果發表互動網站 — 「整個恆春，都是我的滑板場。」

## 快速啟動

本專案為零建置、純原生 **HTML + CSS + Vanilla JS** 靜態網站，直接雙擊開啟 `index.html` 或使用任意靜態伺服器（如 VS Code Live Server / `npx serve` / GitHub Pages / Netlify）即可運行。

## 檔案結構

- `index.html`：四階段完整網站結構（入口首頁 → 路線選擇 → 全螢幕模擬播放器 → 深度介紹與共創紀錄）
- `styles.css`：恆春日光編輯排版與類比 FM 104.8 廣播 HUD 視覺樣式
- `app.js`：全螢幕路線切換、互動式滑板視角模擬器（支援重心傾壓與落山風特效）、FM 104.8 電台點播機與平衡底座互動示意
- `config.js`：**團隊專用設定檔**（替換實拍影片、電台音檔、組員姓名與社群連結）
- `assets/images/`：網站視覺攝影素材
- `assets/video/`：放入實拍路線影片（`.mp4`）
- `assets/audio/`：放入 FM 104.8 電台實錄音檔（`.mp3` / `.wav`）

## 如何換上實拍影片、電台音檔與組員姓名

全部集中在 `config.js` 即可修改，無須更動主程式：

1. **換上實拍路線影片**：
   - 將影片放進 `assets/video/`（例如 `route-a.mp4`、`route-b.mp4`）
   - 在 `config.js` 填入 `routes.A.videoSrc` 與 `routes.B.videoSrc`
   - 若留空 `""`，系統會自動啟用內建的 60fps 互動式滑板視角模擬引擎（支援滑鼠 / 觸控 / 鍵盤 `←` `→` 控制重心傾壓）
2. **換上 FM 104.8 實錄音軌**：
   - 將音檔放進 `assets/audio/`
   - 在 `config.js` 的 `radioTracks` 填入各首 `audioSrc`
   - 若留空 `""`，系統會自動播放內建的 Web Audio 聲景合成示範
3. **更新團隊名單與連結**：
   - 編輯 `config.js` 內的 `credits` 陣列（替換 `[組員姓名]`）以及 `links.googleMaps` / `links.instagram`
