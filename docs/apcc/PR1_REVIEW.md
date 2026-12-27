# PR 1 真實審查
來源 https://github.com/chensyuanruel/ntunhs-campus-hub/pull/1
Head 3100793a80c01d2a1c49b8d8552c9e96d55b4cdc
Base 6ec67951bfa7d8c9d3fa20fdc703af0932fe7c82
2026-12-04查核：Open、非Draft、GitHub回報mergeable；外部fork hellow5418888/ntunhs-campus-hub，Chan-li-yang，5 commits，5 files，+4024/-89。無Actions執行紀錄不是檢查通過。

P1 planner-client.tsx:434起 runOneClickEnroll只用setTimeout/localStorage卻生成「校方系統核對、寫入正式課表」。沒有校方API呼叫。候補處理吞掉API錯誤後仍顯示verified_success。不得視為真實選課能力。
P1 planner-client.tsx:34固定localStorage鍵未按帳戶隔離；候補、設定與結果不能跨裝置同步，教師設定不能真同步所有學生。
P1 leave-actions.ts:6 enum替換原先測試假別，既有測試與資料合約不相容。

主分支typecheck（先typegen）與lint通過，48測試通過。PR typecheck通過，Lint 4 errors/1 warning，測試45 pass/3 fail。Build仍受安全及本機worktree解析限制，未視為通過。相依稽核12項（1 critical/3 high/8 moderate），未進行未批准的大幅依賴更換。

決策 HIGH / 不合併、不正式發布。保留組員原始內容供修正審查；未改fork，未刪成果。
