# P1 本機使用與權限基礎

本階段：資料庫、角色、登入、個人資料儲存與資料隔離。選課、作業、請假與其餘服務尚未完成。未部署遠端，不能直接公開此本機示範。

## 開始使用

在專案目錄執行：

```sh
npm ci
# 若還沒有 .env，複製 .env.example 為 .env；不要覆寫已有環境設定。
npm run db:setup
npm run dev
```

打開 http://localhost:3000/login。`.env` 預設為 `APP_ENV=local`、`DEMO_AUTH=true`。只在 development + local/test + loopback 網址同時符合時，才開放學生 A/B、教師 A/B、管理員。切換身分先登出。

頁面：首頁、/login、/dashboard、/profile、/admin、/review/leave。管理員及教師頁面僅是 P1 範圍的概覽，不代表 P3/P5 已完成。

私人資料儲存在 `prisma/dev.db`，不是 localStorage。`db:seed` 只新增缺少的固定示範紀錄，重跑不會恢復或覆寫修改過的名稱、備註、角色或狀態。已停用帳號不會被 seed 重新啟用。

`DATABASE_URL` 為相對專案根目錄的 SQLite URL；CLI 與執行程式共用 `file:./prisma/dev.db`。產生 client 後才執行 TypeScript 檢查。migration 使用版本化 SQL，不用 db push 取代。

若在 3000 以外的連接埠或不同主機名稱開啟，必須將 APP_ORIGIN 改成完全一致的網址並重新啟動，否則寫入會被跨站防護拒絕。不要為了測試移除 Origin 檢查。

## 獨立本站帳密

沒有公開註冊。管理員在可信本機終端以環境變數提供 NEW_USERNAME、NEW_PASSWORD、NEW_ROLE，執行 `npm run account:create` 建立邀請帳號。角色值為 STUDENT、TEACHER、ADMIN；此命令只能由具有伺服器終端存取權的人執行，不是公開 API。請用終端的隱藏輸入方式取得密碼，避免把秘密寫入 shell 歷史、文件或 .env.example，建立後清除該環境變數。

密碼至少 12 字元且最多 72 UTF-8 bytes，以 bcrypt 12 rounds 雜湊儲存；不提供學校帳密登入。登入表單不會轉送到外部系統。示範帳號不能使用密碼登入。P1 不含密碼重設、自助改密碼或邀請郵件。

正式 Node 環境即使 DEMO_AUTH=true 也拒絕示範登入與既有示範 Session；獨立本站帳號使用伺服器 Session、HttpOnly / SameSite=Strict Cookie，production 設 Secure。正式測試必須使用 HTTPS。noindex 只減少索引，不取代驗證。

## 驗證命令

```sh
npm run lint
npm run typecheck
npm run build
npm test
npm run test:production
# 第一次需要瀏覽器：npx playwright install chromium
npm run test:e2e
# 本機已有 Chrome 時可略過下載，以全新隔離測試設定執行：
PLAYWRIGHT_CHANNEL=chrome npm run test:e2e
```

測試 DB 固定為 `prisma/p1-test.db`，與開發 DB 分離。測試準備命令只允許該檔名，且不提供重設開發資料的一鍵入口。不要同時執行單元與端對端測試，它們共用測試 DB；測試會修改測試 DB 裡的私人備註。

API 端對端檢查包含未登入、跨使用者 ID、Role 欄位注入、版本衝突、教師授課範圍、管理員角色、Cookie、登出、Origin；瀏覽器測試包含儲存與重整、身分隔離、360/768/1440px、404。

## 權限與資料保護

- User 的伺服器角色及 active 狀態每次請求重新查詢；不相信 role 參數。
- 每個 API 自行驗證；頁面導覽、隱藏按鈕與版型不當作授權。
- Profile 只允許 ownerId = actor.id，連管理員概覽也不傳私人備註。
- 教師只讀取 TeachingAssignment 指向自己的課程；不向所有教師公開學生私人資料。
- Session 隨機 32 bytes，資料庫只儲存 SHA-256 token 雜湊，8 小時失效；新登入撤銷目前瀏覽器舊 Session；登出從 DB 刪除。
- 個人資料更新採 version 條件更新與交易，衝突回傳 409，畫面保留輸入。
- API 回應 private/no-store；私人內容不進共享快取，動態 Session 元件放在 Suspense 內。
- 寫入要求明確 APP_ORIGIN、同源 JSON、schema 驗證、大小限制與持久限流。P1 的登入限流是單站共享的保守限制；對外部署前需加入經可信代理驗證的細分限流。
- 稽核只記行為、actorId/targetId，不記備註正文、帳密或 Cookie。

## 備份與還原（本機）

既有來源已備份到 `.codex-backups/p1-20261028-143658/`，附雜湊清單。資料庫建立之後的備份：先停止所有會寫入的本機服務，再把 `prisma/dev.db` 複製到受保護的備份位置；若存在 `-wal`/`-shm`，改用 SQLite 備份介面，不能只複製開啟中的主檔。還原前保留現有資料，停止服務，再以備份替換測試副本先驗證，成功後才替換正式使用的本機檔。P6 才做完整自動備份還原演練與保留期限。

## 尚未交付

P2–P6、40 筆完整課程資料、正式 PostgreSQL 與其 migration、遠端部署、帳號啟停/角色編輯、密碼更新、使用者資料刪除、完整管理後台。P1 僅以 2 門虛構課程驗證教師與學生關聯。首頁原八大 details 入口暫保留，P4 完成時須轉成實際功能頁，不能用開發中取代最終驗收。

## 參考

Prisma Node.js 24 系統需求：https://www.prisma.io/docs/orm/v7/reference/system-requirements

Prisma SQLite adapter：https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/sqlite

bcrypt.js：https://github.com/dcodeIO/bcrypt.js

Next.js 路由、Cookie 與 Cache Components 授權實作依本專案 node_modules/next/dist/docs/ 指南。
