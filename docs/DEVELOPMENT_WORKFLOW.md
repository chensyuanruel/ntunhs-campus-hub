# 開發與協作流程

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

1. `git status --short` 保護未提交變更；查 `gh api --paginate 'repos/chensyuanruel/ntunhs-campus-hub/pulls?state=all&per_page=100'`，包括 Fork PR。
2. `node scripts/apcc-sync.mjs` 保存真實查核資料；API失敗／限流會標示 BLOCKED 並返回非零，不代表無更新。
3. 以 codex/ 分支及隔離 worktree 開發，禁止 force push、改朋友Fork或刪遠端分支。
4. 依確切 Head／Base 執行 typegen、typecheck、lint、tests、build及需要的E2E。新SHA使舊證據失效。
5. 只有 C2 品質門檻全數可驗證才可討論低風險整合。CI工作流程、安全修補、正式部署策略等HIGH要批准。
6. 保存證據並更新 HANDOFF，不把localhost當可遠端預覽。
