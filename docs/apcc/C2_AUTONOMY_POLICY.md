# C2 管理政策
最後查核：2026-12-04 Asia/Taipei。來源：擁有者本次明確指示、實際GitHub API與原始碼。

LOW僅為候選，不代表自動合併。必須綁定Head與Base、完整Diff、非Draft、mergeable=true、無change-request、必要Checks、必要測試、預覽與前穩定版本；Branch Protection不明即阻擋。HIGH包含登入授權、資料遷移、核心架構、workflow/Secrets/發布策略與高風險依賴。MEDIUM沒有額外預授權，本次不自動合併。

本次僅交付唯讀管理及拒絕門檻；沒有遠端merge API。新增CI/CD與正式部署策略需批准精確版本，未啟用。不能由前端切換C2限制。PR測試時更新Head或Base，舊證據作廢。

禁止force push、重寫歷史、刪遠端分支、覆寫未提交成果、暴露token、untrusted fork取得Secrets、刪測試湊通過。新批准不涵蓋後續新提交。
