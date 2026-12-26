# NTUNHS Campus Hub 北護智慧校園整合平台

[開啟 Google 互動展示版](https://ntunhs-campus-hub.ai.studio/) · [需求驗收與限制](docs/FINAL_REVIEW.md) · [原始碼檢測](docs/evidence/semgrep.json) · [套件弱點掃描](docs/evidence/npm-audit.json)

本專題從校方角度設計選課與校園服務。公開版可直接操作 1,274 門課程查詢、收藏、空堂、衝堂替換、試排、日曆匯出和課程維護演練。資料留在各自的瀏覽器，換裝置或清除網站資料就無法延續。請勿輸入學校帳密或私人資料。完整站的帳號、教學、請假與資料庫留在獨立環境。所有加選均為模擬。

## 系統架構圖

```mermaid
flowchart TD
  Public["Google AI Studio 免費展示"] --> Browser["瀏覽器內搜尋、試排與管理演練"]
  Snapshot["校方公開課程快照"] --> Browser
  Browser --> Local["本機瀏覽器儲存"]
  Browser --> ICS["ICS 日曆檔"]
  User["學生 / 教師 / 管理員"] --> Next["完整站 Next.js App Router"]
  Next --> API["Route Handlers 與服務端頁面"]
  API --> Auth["Session、角色、所有權與同源檢查"]
  Auth --> Service["課程目錄、試排、教學、帳號與稽核"]
  Service --> Prisma["Prisma 7"]
  Prisma --> DB[("單一主機持久化 SQLite")]
  Snapshot --> Service
  Service --> Library["圖書館公開書目"]
  Service --> ICS
  ICS -.使用者手動匯入.-> Google["Google 日曆"]
```

## 重建與部署公開展示

使用 Node.js 24 與鎖定檔，在乾淨的專案目錄執行。展示內容只從公開快照及共用課程規則建置。無需啟動私人資料庫。

```sh
npm ci
node showcase/interactive/build.mjs .apcc-state/public
cp showcase/interactive/server.mjs .apcc-state/public/
cd .apcc-state/public
printf '%s\n' '{"name":"ntunhs-public-demo","private":true,"version":"1.0.0","type":"module","scripts":{"dev":"node server.mjs","start":"node server.mjs","build":"node --check server.mjs"}}' > package.json
zip ../campus-demo.zip index.html server.mjs package.json
HOST=127.0.0.1 PORT=3000 node server.mjs
```

用瀏覽器開啟 http://127.0.0.1:3000 或直接開啟 index.html。由專案擁有者將該 ZIP 匯入 AI Studio 的獨立展示專案，保留展示說明，儲存並確認課程總數，再選免費網址發布。禁止上傳整個工作目錄、私鑰、環境檔、學生資料或任何資料庫。更新後須匿名開啟，核對 HTML 的 SHA-256 與試排、日曆下載。

## 本機啟動

完整站需 Node.js 24 和 Python 3。以下限全新隔離環境。從 `.env.example` 複製至尚不存在的 `.env`，確認資料庫指向全新的測試檔。現有私人資料庫禁止執行 db:setup 或 seed。

```sh
npm ci
npm run db:setup
npm run dev -- --hostname 127.0.0.1 --port 3000
```

開啟 http://localhost:3000 。APP_ORIGIN 必須與使用中的網址完全一致；若選 localhost，不要改用 127.0.0.1 瀏覽。設定範例見 `.env.example`。seed 可重跑、不覆寫個人資料，公開課程更新會把受影響方案改回草稿。

## 可操作功能

- `/courses/public`：1151 公開課程原始快照；`/courses`：公開快照及明確標示的本地課程規劃入口，含模糊搜尋與全時段空堂篩選。原42門虛構課程已移除，來源未公布容量就不推定有名額。
- `/planner`、`/timetable`：每學期唯一目前試排、一鍵加入、週次與衝堂替換、課表及ICS；其他原方案保留在 `/planner/history`。
- `/learning`：本站學習清單、測試作業、歷史繳交版本、授課測試教師評閱。公開教師姓名與本站測試角色分開。
- `/portfolio`：私人歷程新增、編輯、發布、搜尋、匯出及刪除。進度來自獨立本站採認資料，不把規劃或作業分數當已修學分。
- `/leave`、`/review/leave`：草稿、真實上課週次交集、提交、各教師逐課審核、時間軸、取消及退回另存草稿。
- `/announcements`、`/calendar`、`/map`、`/library`、`/reservations`、`/life`、`/feedback`：站內收藏、事件、預約與回饋。`/library`可直接查圖書館真實公開書目；`/map`提供校本部步道、定位授權與路線動畫，不提供樓層／即時封路。場地為本站測試。
- `/portal`、`/notifications`、`/sync`：官方離站連結、站內通知與伺服器本站待辦同步，重送去重、失敗可重試，沒有登入校方私人系統。
- `/profile`、`/preferences`：名稱、私人備註、偏好、通知、本站密碼、個人匯出及獨立帳號刪除。
- `/admin/catalog`：管理員CSV／JSON欄位對應、逐列預覽、確認原子發布、編輯／軟下架及回執；公開快照不可覆寫。
- `/admin`：角色啟停、帳號建立、資源發布下架、場地維護、回饋處理、課程顯示備註、測試教師指派、獨立採認資料、同步及稽核。最後一個有效管理員不可停用或降級。公開課程事實由來源快照維護，不提供編造校方課程的 CRUD。

首頁改為六項直接任務，其他服務直接列出；手機主導覽全部顯示。`/admin/accounts`提供課程／系統管理分權、帳號啟停及一次性密碼重設，既有帳號預設保留原權限。未串接官方公告、私人學籍、正式成績、借閱或場地即時庫存。資料沒有公開分享功能，歷程發布仍僅本人可見。本站先修規則與25學分上限是可調的測試規則，並非校方政策。

## 公開課程更新

```sh
npm run public:refresh -- --term=1151
```

只匿名查詢固定校方公開端點，不帶學校帳密／Cookie，不跟隨登入。來源：https://system10.ntunhs.edu.tw/AcadInfoSystem/Modules/QueryCourse/QueryCourse.aspx 。快照1,274門、1,391筆時段；非即時選課名額。115學年度行事曆來源：https://reg-acad.ntunhs.edu.tw/var/file/39/1039/img/1325/115-calendar.pdf 。ICS依週次與各節時間排課，排除已核實假日。

## 檢查

```sh
npm run lint
node_modules/.bin/next typegen
npm run typecheck
npm test
PLAYWRIGHT_CHANNEL=chrome npm run test:e2e
npm run test:production
```

測試只使用 `prisma/p1-test.db`，不得指向個人資料庫。正式模式測試會拒絕示範登入、檢查獨立密碼登入及 Secure Cookie。最新實際結果見 `docs/FINAL_REVIEW.md`，不能只以 build 成功當成整站驗收。

## 備份與還原

```sh
python3 scripts/sqlite-backup.py
python3 scripts/sqlite-backup.py --database .codex-backups/指定備份.db --output prisma/restore-check.db
python3 scripts/sqlite-backup.py --database prisma/restore-check.db --verify
```

腳本使用 SQLite 一致性備份，檢查外鍵、完整性及逐表內容雜湊；目的檔案已存在會拒絕覆寫。實際還原原資料前先關閉網站，另外備份目前資料，再由持有人核對已驗證的還原檔並替換；不可覆寫執行中的資料庫。備份含私人內容與雜湊密碼，檔案權限600；勿公開、勿放進版本控制。持有人應定期清除超過30天的備份，帳號刪除不會自動改寫舊備份。

## 私人對外部署狀態

本次只發布獨立的 Google 互動展示。Windows 私人站維持原狀，未在該主機更新程式、匯入資料或執行遷移，原 Mac 站維持停寫。

目前資料層採 SQLite，適用本機或有持久磁碟的單一 Node 主機；不可直接搬到無持久磁碟的函式主機。本次沒有交付 PostgreSQL adapter／遷移，不可宣稱已具備 PostgreSQL 正式部署。

若選擇有持久磁碟的單一主機：使用相同 Node 24與鎖定檔、HTTPS反向代理、APP_ENV=private、DEMO_AUTH=false、HTTPS APP_ORIGIN、持久資料庫絕對路徑，先 migrate，再以 `npm run account:create` 建立獨立本站管理員；勿在正式環境 seed 示範帳號。執行 build/start、正式模式驗證、備份還原、登入與權限檢查後才開放朋友存取。對外前需選定主機並完成平台實際驗收；目前未執行。若改用 PostgreSQL，需另做資料庫 adapter、migration、交易與部署測試。

Session使用隨機32bytes憑證，資料庫僅存雜湊；正式Cookie為Secure、HttpOnly、SameSite Strict。此專案不需要自行編造固定Session密鑰。所有私人資料請走身分驗證，robots noindex不代替權限。

## 2026-10-30 功能收尾與私人部署準備

已補齊場地可用空檔查詢、單筆資源／歷程／假單／課程工作區詳情、只匯出歷程、通知及稽核完整搜尋分頁、待審教師重新分配、學習清單移除、跨月及午夜結束事件處理、同步執行中及中斷恢復。另修正重送內容不一致、私人教材收藏及正式最後管理員判斷。

私人部署使用 `deploy/Dockerfile`、`deploy/compose.yaml` 與 Caddy，資料放在持久 volume。全新的私人環境使用 `npm run private:init`，不建立示範帳號或練習資料；第一位獨立管理員由 `npm run private:admin` 接收標準輸入建立。完整逐步文件在 [朋友連線部署方案](docs/private-deployment.md)。

`npm run test:deploy` 驗證新庫、私人初始化、管理員、備份輪替及 Compose 設定；需要 Docker Compose 用戶端，不必啟動引擎。**Docker 映像實際建置、遠端 HTTPS 及主機驗收尚未執行。** 此段為早期私人主機測試紀錄。

## AI Project Control Center 與 C2

私人控制中心：https://ntunhs-ai-project-control.lemonycloud1.chatgpt.site 。這是獨立管理應用，與校園使用者登入及資料庫隔離。

先讀 [目前狀態](docs/PROJECT_STATE.md)、[接續入口](docs/HANDOFF.md)、[C2政策](docs/C2_AUTONOMY_POLICY.md) 與 [阻礙](docs/BLOCKERS.md)。
`node scripts/apcc-sync.mjs` 可同步所有 GitHub PR（包含 Fork）與分支、提交、Issues、CI及部署；本機輸出位於被忽略的 `.apcc-state`，資料不完整會返回非零。
`node --test tests/apcc-policy.test.mjs tests/apcc-sync.test.mjs` 驗證管理門檻與同步失敗處理。
CI提案仍未啟用；沒有背景AI、自動合併或完整系統遠端Staging的啟用宣告。
