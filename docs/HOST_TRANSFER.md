# 主機交接與跨電腦協作

最後更新：2026-12-15，Asia/Taipei。現有網站仍由原Mac運行；準備交接不代表另一台電腦已部署。程式沿用Next.js 16.5.1／React 19／TypeScript／Tailwind／Prisma 7 SQLite；運行程式來源ecdd3eb10401a3450d91ed08af8de2456c568685，後續提交為文件。

原eden臨時通道已由供應商移除；2026-12-15重建網址為 https://explorer-revisions-drama-forest.trycloudflare.com ，更新APP_ORIGIN後8項遠端安全／登入／版本驗證PASS。搬機仍可能再換網址。

## 交接來源

原倉庫 https://github.com/chensyuanruel/ntunhs-campus-hub ，最新工作分支codex/interactive-release-20261214／Draft PR #8；main不是最新互動版本。私人雲端交接包另含Git bundle、SQLite一致性備份、五原身分與擁有者的私密啟用資訊、需求PDF／PPT，以及逐檔雜湊。不得公開、提交或把私人檔放進網站public目錄；rubric個人成績檔未打包。

原Mac目前唯一線上資料來源：`.local-deploy/interactive-ecdd3eb/state/campus.db`。備份是某一時間點快照，不會隨網站新寫入自動更新。原dev.db與institution-preview.db不是最新線上庫。

## 新電腦的執行順序

1. 用Codex桌面、CLI或IDE擴充套件登入ChatGPT帳號，授權本機專案；只有瀏覽器聊天不表示能改本機檔。GitHub與Google Drive須各自登入有權限的帳號。Plus有使用額度，不等於免費無限API或持續AI。
2. 私下下載並解壓交接包，先核對manifest.json每一檔SHA-256。`git clone -b codex/interactive-release-20261214 source.bundle ntunhs-campus-hub` 可還原完整已帶入的歷史，再將origin改為原GitHub URL，fetch後比較；不得覆蓋使用者未提交修改。或直接clone遠端同分支，核對交接Head。
3. 每台電腦各開codex/分支／worktree，以PR協作，不共用一個Git工作目錄、不Force Push、不操作同事Fork。不要用雲端同步軟體同步運行中的SQLite或node_modules。
4. 先在非公開環境確認OS、Node、npm、Git、Python、cloudflared。原MacNode24.22.1／npm11.19.1；此Next套件要求Node>=20.9.0。沿用package-lock與npm ci，依新OS重建原生依賴，不能複製Mac node_modules到Windows／Linux。寫Next程式前讀本版node_modules/next/dist/docs。
5. 把data/campus.db放新機專案外的私人持久資料夾，絕不覆寫已有資料。以Python sqlite3執行integrity_check／foreign_key_check並比對原五ID、角色及表雜湊。先於隔離副本測試、不得對線上庫seed／db:setup／reset。npm ci的postinstall只產生Prisma client；新功能migration須先備份、在副本驗證相容性並按C2批准範圍執行。
6. 正式程序必要環境：NODE_ENV=production、APP_ENV=private、DEMO_AUTH=false、DATABASE_URL=file:<新機實際絕對路徑>/campus.db、APP_VERSION=<部署程式完整SHA>、APP_ORIGIN=<實際HTTPS origin>。環境由服務安全注入，Next start不會自動讀任意private.env檔；不得忽略APP_ORIGIN、開放示範登入或把帳密放前端。先npm run build，再在127.0.0.1:3212運行npm run start -- --hostname 127.0.0.1 --port 3212。建置前後驗證持久庫未被寫入。
7. 使用已批准的免費Cloudflare Quick Tunnel，只轉送網站3212、不公開APCC或資料目錄。啟動通道取得新HTTPS origin後，更新APP_ORIGIN並重啟網站，保留通道程序。Quick Tunnel重建會換網址；不能承諾原eden-netscape-rich-taylor.trycloudflare.com可搬到新機。若已有自有網域，可另評估免費Named Tunnel；不得購買、付費或擅改DNS。
8. 先用獨立QA資料完成新機驗證，再協調原Mac短暫停止寫入，重新取得最後一份一致性備份並上傳私人雲端，核對SHA／表內容後只啟用新機為唯一線上主庫；舊機進入停止服務或唯讀維護。不可以較早快照覆蓋新資料，不可讓兩份獨立SQLite同時接受組員正式操作。這一步需要原Mac操作者配合，不能假稱已自動同步。
9. 驗收實際遠端手機／桌面、密碼登入、私密401、Demo403、跨站寫入403、重設一次性／到期、學生隔離／管理權限、課表與事件持久化、重啟恢復、/api/health及/api/version精確SHA。五帳號原ID與原業務資料、擁有者須保留。測試只用自建QA身分，清理時不得動原帳號。實機iPhone／Safari GPS仍待實測。
10. 驗證後才依OS配置免費開機自啟／程序重啟／不閒置睡眠與定期一致性備份；記錄程序、路徑、日誌、網站URL、來源SHA、前一穩定包與回滾方法。不要為了省事用管理員權限永久運行網站。

## 剩餘開發要求

先讀AGENTS、HANDOFF、PROJECT_STATE、BLOCKERS、C2_AUTONOMY_POLICY、需求對照及私人的requirements.pdf／project.pptx。以校方角度做簡單直接入口，功能須站內真實操作，不能只導回校網。

- 原生加退選：依docs/proposals/native-registration.md的最小附加三表提案取得重大Schema明確批准後實作，不改寫舊User／Course／Enrollment。包含權威名額設定、資格／先修／衝堂／學分規則、同時搶最後名額、交易原子性、請求冪等、退選恢復、歷史與回執查證；標示專題校務資料，不冒稱已改動現行學校系統。
- Google日曆：使用官方OAuth與Calendar API，最小scope、伺服器保存憑證、狀態驗證與撤權、重送去重、時區與更新刪除同步。缺OAuth設定時明確Blocked，不能把下載ICS當已完成雙向同步，不用學校帳密或付費API。OAuth／Secret安全配置按C2取得批准。
- 圖書：現有真實公開書目可查，但可借數／位置／借閱／續借／預約未介接。先取得圖書館正式授權API與測試帳號，保留角色及個資邊界。無權限時顯示未知或Blocked，不能捏造庫存、模擬成功或繞過登入／403。可先實作已授權範圍與可測試的介接層。
- iClass考試／問卷／互評、城區及無障礙路線、實機GPS與指定負載尚有缺口；依需求逐項驗收，不把外連、編譯成功或舊測試算完成。

同步GitHub須涵蓋外部Fork PR：node scripts/apcc-sync.mjs --gh，檢查coverage。所有測試／審查／部署綁定確切Head與Base。C2禁止付費、強推、重寫歷史、刪組員成果、提交Token、未批准重大Schema／核心權限／CI安全策略；不要把這份交接當高風險變更的全面批准。不要宣稱未配置的24小時AI。每次更新HANDOFF／BLOCKERS／精確來源證據，測試通過再更新唯一線上主機並提供實際網址。
