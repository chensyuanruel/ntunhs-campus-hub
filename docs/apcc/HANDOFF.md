# APCC 接續入口
先同步GitHub（必查base repo的pulls，含fork）、檢查工作樹及PR當前Head/Base。避免把本文件歷史快照當live結果。

本分支只加入審查、政策與workflow提案，不修改校園業務、登入、schema或正式部署。CI文件放在docs/proposals，未啟用。C2 HIGH須擁有者批准。11個拒絕門檻測試以node --test tests/apcc-policy.test.mjs執行。

控制中心原始碼在獨立Sites Git來源與本機/Users/arui/Documents/Codex/apcc；Site ID見PROJECT_STATE.json。private owner-only，不對一般校園使用者開放。localhost adapter無auth、禁止公開。

PR1未合併，理由詳PR1_REVIEW。下一步：核對APCC雲端storage與登入、審批CI提案及安全升級計畫、取得完整系統Staging所需持久主機，再處理PR1相容與假成功訊息。不得假裝已24小時AI執行。
