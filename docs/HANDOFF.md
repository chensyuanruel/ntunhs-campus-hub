# 下次工作接續

最後更新：2026-12-14T00:13:06+08:00，Asia/Taipei。

先讀本檔、PROJECT_STATE.md、BLOCKERS.md及 `git status --short`，再執行 `node scripts/apcc-sync.mjs --gh` 並檢查coverage，包含外部Fork PR。執行時重新確認遠端Head/Base，不沿用歷史批准或測試。

目前工作分支 `codex/course-requirements-20261213`；安全修補 `34bd415`、功能 `ac24dd8`、無障礙修正 `895ac65`、查詢快取與過載保護 `c6c48bd`。確切驗證來源、命令與證據以 `docs/course-verification.json` 為準。後續文件提交不代表不同程式版本已重新測試。

需求對照入口：`docs/requirements-verification-20261214.md`。私人來源 `.apcc-state/course-sources/requirements.pdf`／project.pptx；課程評分原檔含個人成績，禁止提交或批量公開。

核心檔：course-search.ts、catalog.ts、course-management.ts、plan-replacement.ts；頁面 `/courses`、`/admin/catalog`、`/timetable`。所有新寫入沿用伺服器角色、所有權、Origin、版本及交易。沒有新增Schema或改角色。預覽匯入使用SyncJob獨立scope，不能被一般通知同步重送覆寫。

下一步：先處理真正未完成的FR-10批准、單一目前試排相容規則、NF-P1/P2，以及有持久SQLite儲存的遠端Staging。未取得批准不得改核心權限／正式部署服務；不要整包合併PR #5。PR #5是 `hellow5418888:ly`，不能只查主倉庫分支。

本機測試紀錄在忽略目錄 `.apcc-state`；正式資料、學校憑證及付費API未接入。不要在原庫seed驗收資料。APCC舊來源的/tmp路徑不是永久依賴；需修改該應用時從既有Sites專案取回，勿建立第二個APCC或假裝有24小時AI。
