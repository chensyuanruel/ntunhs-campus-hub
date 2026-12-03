# 架構與邊界

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

校園系統：Next.js 16.4.3 App Router、TypeScript、React、Tailwind、Prisma／better-sqlite3。獨立本站帳號與角色；SQLite 尚未部署到遠端持久主機。

展示網站：`showcase/dist` 靜態唯讀版本；無學校私人系統介接。
APCC：獨立 Sites Git 來源的 Worker ESM，沿用既有架構；owner-only Sites 驗證，R2 持久快照／租約／稽核，伺服器讀取公開 GitHub API。沒有把 GitHub token 放進前端，也沒有串接校園資料庫。

本機補償同步：`node scripts/apcc-sync.mjs`，以 Git 忽略的 `.apcc-state` 保存結果與 audit。這個命令本身不是已排程服務。雲端 Webhook、CI bridge、自動合併均未啟用。
