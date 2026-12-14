# C2 自主政策

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

沿用 [原始門檻](apcc/C2_AUTONOMY_POLICY.md)。`scripts/apcc-policy.mjs` 及測試拒絕過期Head/Base、空或錯SHA檢查、未知保護狀態、未確認衝突、缺預覽／穩定版、不完整Diff及變更要求。

LOW須實際Diff與證據，不能由標題判定。MEDIUM無明確預授權時等待批准。HIGH包括auth、schema、安全依賴、CI權限、Secrets及發布策略。任何無法可靠分類的變更不自動發布。

目前只有決策評估與阻擋，**沒有啟用自動合併執行器**。main無Branch Protection／ruleset，不冒充已有保護，也不擅自變更設定。

## 2026-12-14 本輪授權邊界

擁有者已明確批准管理權限分拆與一次性密碼重設，並要求保留既有帳號／資料；本輪在獨立分支及資料副本實作與驗收。此批准不等於批准高風險正式部署、CI權限或其他重大Schema。原生選課三表遭自動批准審查拒絕，須另行明確批准[具體提案](proposals/native-registration.md)，不可用其他儲存規避。沒有自動合併或繞過保護。
