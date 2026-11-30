# NTUNHS Campus Hub — P1 驗收紀錄

日期：2026-10-28（Asia/Taipei）。原專案：/Users/arui/Desktop/ntunhs-campus-hub。

## 已完成

- 保留首頁視覺與八大服務卡，新增「本站登入」。全站共用固定聲明：非官方私人測試平台｜模擬資料｜未串接校方系統；加入 noindex（不取代驗證）。
- SQLite + Prisma 7.10.1，兩份版本化 migration；User、Session、Department、Term、Course、CourseMeeting、TeachingAssignment、Enrollment、AuditLog、RateLimitBucket 基礎資料。外鍵、唯一索引、角色與時段/學期/學分範圍約束。
- 可重跑且不覆寫已有資料的 seed：五個虛構帳號、兩門虛構課程，建立教師授課及學生修課關聯。
- 本機 DEMO_AUTH 登入、獨立本站帳密登入、可信伺服器終端建立帳號命令；bcrypt 12 rounds；沒有公開註冊，也不接受學校帳密。
- 伺服器 Session，隨機 token 只存 SHA-256 雜湊，HttpOnly/SameSite=Strict；production 設 Secure；8 小時期限、輪替及登出撤銷。
- 每個 API 驗證身分、最新有效角色與資料擁有者，私人資料回應 no-store。JSON/schema、大小限制、同源 Host/Origin 及持久限流。
- 個人資料可修改顯示名稱與私人測試備註，資料真正儲存在 SQLite；version 防止覆寫，儲存後才顯示「本站模擬完成，未送交學校」。
- 登入頁、個人儀表板、個人中心、教師授課概覽、管理員帳號概覽、錯誤復原及 404。教師/管理員頁面無權限時顯示明確訊息，相關資料 API 回傳 403。
- 私人 Session 元件使用 Suspense 與 connection() 的動態邊界，避免 Cache Components 預先渲染時間檢查；不共享快取私人紀錄。
- 原始碼快照：.codex-backups/p1-20261028-143658，複製後校驗一致。沒有初始化 Git、重建專案或更改 Next.js/React 版本。

## 實際驗證結果

| 命令／檢查 | 結果 |
| --- | --- |
| npm run lint | 通過，結束碼 0 |
| npm run typecheck | 通過，結束碼 0 |
| npm test | 13/13 通過，結束碼 0 |
| PLAYWRIGHT_CHANNEL=chrome npm run test:e2e | 6/6 通過，結束碼 0；使用已安裝 Chrome 的隔離測試環境 |
| npm run build | 通過，結束碼 0 |
| DATABASE_URL=file:./prisma/p1-test.db tsx tests/production-smoke.ts | 通過，結束碼 0；真正啟動 production HTTP 服務驗證後關閉 |
| 全新 p1-fresh-test.db migration | 兩份 migration 全數套用成功 |
| 360 / 768 / 1440px | 導覽可操作，無整頁水平溢出；已保存三種尺寸截圖，人工查看 360px 截圖 |
| 鍵盤表單 | Tab 可由名稱欄移至備註欄；儲存成功、重新整理後仍保留 |

13 項伺服器／資料庫測試：DEMO_AUTH 模式閘門、五身分、缺漏/偽造/逾期 Session、token 雜湊與輪替/登出、學生跨帳號讀寫拒絕、資料保存與版本衝突/角色注入、教師授課範圍、角色/停用即時生效、停用示範模式、bcrypt 密碼驗證、唯一及外鍵約束、限流、production 拒絕示範 Session。

6 項端對端測試：未登入與跨站/角色注入拒絕、五帳號及 Cookie/no-store、跨帳號/版本/教師範圍、瀏覽器登入/保存/重整/登出/隔離、三尺寸導覽、未知路由 404。

正式模式 HTTP 檢查：即使 DEMO_AUTH=true，仍拒絕示範登入；獨立本站帳號密碼登入可用；Cookie 包含 Secure、HttpOnly、SameSite=Strict；學生管理員越權拒絕；登出後舊 token 回傳 401。使用測試資料庫與暫時虛構帳號，結束後刪除該帳號，不對外部署。

## 已修正問題

- 套件下載曾逾時，重試完成；額外 Chromium 下載取消，改用本機 Chrome 隔離驗收。
- 新 SQLite 檔案初始化曾失敗；現在先以不截斷方式建立本機檔，再套用 migration，另以全新測試 DB 驗證。
- 同源檢查改以實際 Host 與指定 APP_ORIGIN 核對，避免 Next.js 內部 URL 正規化差異；Origin 防護仍保留。
- Session 到期檢查需要顯式 connection() 動態邊界，已修正並重跑瀏覽器、型別、測試及 build。
- 測試帳號切換原先未等待登入完成，已補上等待並重跑；不將失敗測試列為通過。

## 可操作流程

本機網址：http://localhost:3000/login。選學生 A → 個人中心 → 修改虛構私人備註 → 儲存 → 重整確認；登出並登入學生 B 可確認資料分離。教師 A/B 只看到各自一門示範課程，管理員可檢視五個帳號的基礎資料，不包含私人備註。

## 範圍限制與下一階段

P1 基礎退出條件已完成。P2–P6、T01–T12 的完整流程尚未完成，不宣稱全站通過驗收。

目前只有 2 門供授權驗證的課程，40 筆完整課程及選課/課表/匯出將在 P2 製作；作業、請假、學習歷程與通知在 P3。首頁八張 details 入口仍需在 P4 轉成實際服務頁，不能作為最終服務完成標準。管理員/教師頁面僅為基礎概覽。

正式 PostgreSQL、正式部署、HTTPS、邀請管理介面、密碼更新、資料刪除、自動備份還原演練尚未交付。目前登入節流為單站共享限流，對外部署前需加入可信代理下的細分限流。正式環境禁止使用此示範身分切換。

單元測試會重新開資料庫連線驗證落盤保存；瀏覽器驗證重整與切換身分。尚未宣稱完整 T11 的所有學務資料跨服務重啟驗收，因學務功能未建置。

更多本機設定、建庫、測試與備份說明在專案 docs/P1-setup.md。

## 套件相容資料來源

核對日期：2026-10-28。Prisma 7 的 Node.js 24 支援依官方系統需求：https://www.prisma.io/docs/orm/v7/reference/system-requirements 。SQLite adapter 設定：https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/sqlite 。密碼套件：https://github.com/dcodeIO/bcrypt.js 。實際已在本機 Node v24.22.1 完成 migration、seed、測試與 build。
