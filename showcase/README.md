# NTUNHS Campus Hub 公開展示版

這是原專案的免登入、繁體中文、唯讀展示版本。靜態首頁沿用原專案版面與 CSS，八大模組提供功能導覽；公開課程支援關鍵字、系所、星期篩選與分頁。

- 不包含本站帳號、密碼、Session、私人資料庫或個人資料。
- 登入、課表儲存、作業繳交、請假與預約未在展示版開放。
- 公開課程為 `data/public-courses/1151.json` 的 2026-10-29 快照，不代表即時選課或剩餘名額。
- 原始完整 Next.js 專案仍位於儲存庫根目錄。

## 本機預覽

在本資料夾執行：

```sh
python3 -m http.server 3188 --bind 127.0.0.1 --directory dist
```

開啟 http://127.0.0.1:3188/。此展示版不需安裝套件或設定資料庫。

## 部署紀錄（2026-12-01）

Google AI Studio 發布回報 `Requested entity was not found`；自動修復遭遇每日使用額度限制，因此先改以 Sites 公開發布。

- Site project_id：`appgprj_6b0e76ac09748191b0ef8e1717fcf05e`
- 版本：1
- deployment_id：`appgdep_6b0e779139a8819194cc2e66c14818de`
- 部署來源 commit：`0885e66cfe4aea500516659a067a9a837f185455`（Sites 專用來源儲存庫）

後續更新時沿用 `.openai/hosting.json` 的 Site ID；不需建立第二個 Site。正式公開網址以部署工具成功結果為準。

部署已成功，並已實際開啟確認首頁可免登入瀏覽：
https://ntunhs-campus-hub-demo.lemonycloud1.chatgpt.site

本機瀏覽器另已驗證：1,274 門課程載入、搜尋「R語言」得到 2 筆結果、展開課程可查看教師／教室／星期與節次。

## 2026-12-14 公開成果頁更新

版本2沿用原Site與公開範圍，在 `/updates/20261214/` 提供匿名真實截圖、手機／桌面改版前後切換、修改摘要及正確合併狀態。原有展示頁保留，首頁新增成果連結。已驗證本機360px與桌面、JS／資源、實際公開網址與圖片；完整動態網站尚未遠端部署。詳見docs/TEAM_UPDATE_20261214.md及docs/public-share-20261214.json。
