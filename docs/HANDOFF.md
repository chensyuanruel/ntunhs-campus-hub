# 新Session快速接續

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

先讀 PROJECT_STATE.md、BLOCKERS.md及本機git status，然後從base repo pulls完整同步所有PR與Fork。不要以本文件或origin/main快照代替即時API。

工作分支 codex/apcc-control-foundation；PR3分支 codex/pr1-compatibility-fixes，Head 7fc890d。PR2的CI批准綁定22637b2與其提案內容；後續版本不能沿用模糊舊批准。

APCC獨立Sites來源已取回 /private/tmp/apcc-existing/.sites-checkout，專案ID見DEPLOYMENT.md。此/tmp路徑不是永久依賴：後續用Sites source helper重新開啟相同ID，不建立新Site。原始碼已由獨立來源Git保存。

本機證據 /private/tmp/apcc-run-evidence；不可批量上傳。APCC服務憑證只在工具記憶體，不存檔。若登入尚未完成，請擁有者在私人APCC頁使用自己的Sites持有人帳號登入。

優先：APCC雲端同步修復已驗證，需取得CI／安全升級批准、完成安全修補後重跑E2E及前後畫面、選擇已有持久主機提供真實Staging。不要直接合併PR1。
