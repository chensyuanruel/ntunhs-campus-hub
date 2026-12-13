# 架構與邊界

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

校園系統：Next.js 16.5.1 App Router、TypeScript、React、Tailwind、Prisma／better-sqlite3。獨立本站帳號與角色；SQLite 尚未部署到遠端持久主機。

展示網站：`showcase/dist` 靜態唯讀版本；無學校私人系統介接。
APCC：獨立 Sites Git 來源的 Worker ESM，沿用既有架構；owner-only Sites 驗證，R2 持久快照／租約／稽核，伺服器讀取公開 GitHub API。沒有把 GitHub token 放進前端，也沒有串接校園資料庫。

本機補償同步：`node scripts/apcc-sync.mjs`，以 Git 忽略的 `.apcc-state` 保存結果與 audit。這個命令本身不是已排程服務。雲端 Webhook、CI bridge、自動合併均未啟用。

## 2026-12-14 課程流程

搜尋及詳情以公開快照雜湊與最近發布／顯示異動稽核ID組合為統一目錄版本。匯入預覽保存actor、明確term、目錄版本、逐列readVersions及輸入雜湊，確認時在SQLite交易重驗；發布產生新版本。原始公開快照不被本地維護覆寫。

衝堂依星期、逐節半開區間及週次交集；預覽token綁定方案／所有項目／候選課程版本，確認交易一次替換所有衝突。失敗回滾已有SQLite trigger注入測試。沒有新增migration或改核心角色。


本輪更新：2026-12-14T00:16:12+08:00，來源為實際原始碼、GitHub同步與[需求驗收](requirements-verification-20261214.md)。
