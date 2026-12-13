# 專案目前狀態

最後更新：2026-12-14T00:13:06+08:00。來源：Git、GitHub完整同步、實際測試及需求書；驗收明細見 [需求對照](requirements-verification-20261214.md)。

本輪分支 `codex/course-requirements-20261213`。功能實作 `ac24dd8`，無障礙／驗收修正 `895ac65`。base main仍為 `6ec67951bfa7d8c9d3fa20fdc703af0932fe7c82`，未合併或部署。

- 已在本輪分支整合PR #1歷史及PR #3相容修正，未改動協作者Fork。
- 最新同步完整包含PR #1至#5。PR #1 Head `3100793a80c01d2a1c49b8d8552c9e96d55b4cdc`；新發現PR #5 Head `66335b501bae5b256fe984802df3fb7563855e8e`，7 commits／10 files，均Open未合併。
- 擁有者批准的安全修補已完成：Next.js／eslint-config-next 16.5.1，同主版本相容套件修補；npm audit 0。沒有解除安全檢查或降級框架。
- 已完成中文模糊搜尋、7×12／14空堂、統一目錄版本、全衝突原子替換、週次課表、本地CSV／JSON預覽發布與維護、第一階段正式選課轉介及課程資源。
- 73項TypeScript功能測試、15項APCC測試、Python解析、建置、正式模式重啟持久化及私人部署準備檢查已通過。最終Chrome整套25項全通過；測試程式版本c6c48bd，實際證據見course-verification.json。
- FR-05每學期一份與現有多方案不符；FR-10分權／重設需批准；NF-P1指定環境壓測未執行、NF-P2本機API實測通過但正式代理未配置。

完整SQLite網站沒有已驗證的遠端持久主機。既有Sites校園網址為舊唯讀展示，不能當本輪互動版本。APCC仍為既有獨立私人應用；本輪未重新驗證其雲端登入與版本，不宣稱已啟用CI、自動合併或持續AI。

學校PDF、PPT及評分原檔保留在忽略目錄，沒有提交。未修改原個人資料庫及.env，測試只操作隔離資料庫／臨時庫。機器狀態見 `docs/apcc/PROJECT_STATE.json`；GitHub即時資料須重新同步，不以文件代替API。

成果已推至 [Draft PR #6](https://github.com/chensyuanruel/ntunhs-campus-hub/pull/6)。本機隔離預覽 http://127.0.0.1:3101 （只供本機，不是公開網址）。

後續課程API快取及過載修正：e305eec、c6c48bd。最後程式及驗證版本見course-verification.json；完整驗收在該Commit完成後才記錄PASS。
