# APCC 驗收與交付

查核日期：2026-12-04，Asia/Taipei。這是可追溯的本輪報告，不是永久即時狀態。

## 版本及來源

- 校園 main：`6ec67951bfa7d8c9d3fa20fdc703af0932fe7c82`，本輪未合併、未改正式展示。
- 原 PR #1：`3100793a80c01d2a1c49b8d8552c9e96d55b4cdc`，Open、外部 Fork、5 commits／5 files。
- 修正版 PR #3：`7fc890d8bf6d265f0aaae19fe821c7978805b241`，Draft；保留朋友全部歷史，未寫入其 Fork。
- APCC 修正來源：`7a5d293c5be2489b4821c6db18e3fc5d8577f48a`，私人獨立 Sites source repository。
- 品質結果不是 GitHub Required Checks：現有 repo 無已啟用的 Actions workflows，main 無 Branch Protection／rulesets。

## 真實驗收表

| 項目 | 結果 | 證據／限制 |
|---|---|---|
| 真實 GitHub 資料 | PASS | `.apcc-state/evidence/live-sync-summary.json`；gh 授權同步完整 |
| 外部 Fork PR 偵測 | PASS | PR1來源 hellow5418888、Chan-li-yang；非只查branches |
| 實際組員更新 | PASS | 5筆完整commit及5檔Diff；3100793最新訊息已核對 |
| 真實PR狀態 | PASS | API列出PR1、PR2、PR3；來源／時間與SHA分開 |
| 最新Commit識別 | PASS | PR1 3100793、PR3 7fc890d；不混為main |
| AI／自動化實際紀錄 | PASS | APCC持久sync_started／sync_finished及本機測試log；明示無Codex即時遙測 |
| 真實測試結果 | PASS | 原PR45/48；修正版49/49；APCC16；管理腳本15；未將blocked算通過 |
| 失敗與阻礙 | PASS | 原PR lint與test失敗、Next安全警示、API403均保留 |
| 正式網站可開啟 | PASS | Sites public設定；支援的服務存取14檔HTTP200；本輪亦以瀏覽器開啟首頁成功 |
| 可操作PR／Staging預覽 | BLOCKED | 無遠端持久主機；Next dev安全警示中止；localhost不算公開網址 |
| 校園更新前後真實截圖 | BLOCKED | 實際瀏覽器嘗試ECONNREFUSED；未生成假圖。APCC桌機／手機截圖已取得 |
| 正式網站實際版本 | BLOCKED | 3個非HTML資產hash吻合；HTML經平台處理，無版本標記，不能宣稱全站SHA已證實 |
| 待批准決策 | PASS | CI PR2確切22637b2、隔離安全升級及Staging方案列於決策中心 |
| 自動管理低風險更新 | BLOCKED | 候選政策可執行，但自動merge／deploy尚未配置及批准 |
| 拒絕不合規合併 | PASS | 11個政策案例與APCC門檻測試；空Checks／新SHA／無預覽一律阻擋 |
| 完整稽核保存 | PASS | 本輪Git提交、命令log、同步NDJSON與R2事件；僅涵蓋已執行操作，未聲稱所有未配置事件已存在 |
| 外部Fork安全處理 | PASS | 隔離worktree、無正式Secrets、只測試DB、未改fork |
| 手機正常操作 | PASS | APCC 390／1440寬度20頁面場景；修復footer hash溢位 |
| 阻擋未授權管理者 | PASS | 私人Site匿名API403；跨Origin POST403。完整持有人瀏覽器登入仍待人工 |
| Codex關閉後確定性自動化 | BLOCKED | Site仍可服務、R2仍保存；定時GitHub bridge／CI未啟用，不宣稱持續同步 |
| 無AI Runtime正確等待 | PASS | UI明示未配置、Queued、無24小時AI；沒有付費API呼叫 |
| 可靠回滾 | BLOCKED | 有穩定舊版本與不改歷史的方案；未進行遠端回滾演練、完整系統未有穩定遠端版本 |
| 新Session接續 | PASS | AGENTS、HANDOFF、狀態JSON、來源ID、分支與阻礙皆保存 |
| 不影響原校園功能 | PASS | main／原展示未更動，修正另建Draft PR3；APCC獨立資料及登入邊界 |
| 無未批准付費服務 | PASS | 無購買、訂閱或付費AI API；沿用Sites。無法由目前工具核對帳單或保證未來額度 |

## 截圖與原始證據

本機（被Git忽略）`.apcc-state/evidence/apcc-desktop.png`、`apcc-mobile.png`、`ui-tests.json`。原始命令輸出與cloud-verification.json也保存在同一目錄；不能公開或批量上傳。控制中心僅部署整理過的品質摘要。

## 需要擁有者處理

1. 批准PR2的唯讀CI具體提案才啟用；新版本需重新綁定批准。排程同步提案另在 `docs/proposals/apcc-sync.yml.txt`，尚未配置服務secret。
2. 批准獨立worktree安全修補；dev/build/E2E不能透過停用警示處理。
3. 在私人APCC使用Sites持有人ChatGPT帳號登入；不能由Github帳號推定相同身分。若要變更持有人／權限，需明確批准。
4. 完整Staging需要已有持久主機或經批准的免費部署方案；未購買資源。

## 使用成本與執行邊界

APCC沿用既有Sites／R2，查GitHub API；匿名呼叫有額度，已實作錯誤與過期提示。沒有新增付費訂閱、主機或AI API。使用平台帳號既有額度，工具未提供帳單資訊，因此不承諾永久完全免費。APCC服務不需此Mac常開；本機QA／SQLite預覽需Mac開啟。無人值守CI及排程未啟用，AI開發仍需已授權runtime。

## 自動審查紀錄

拒絕批量嵌入原始測試資產及新增資產端點，理由為可能持久暴露敏感測試資料；已改為本機保存。另一次封裝因舊SHA／過期憑證被阻擋，已先固定7a5d293並重新測試、更新同一Site的短期憑證，不繞過版本檢查。

## APCC 雲端最終驗證

- 發布識別碼：`appgprj_6b11b73fdea481919ab2c606c05c7da2~appgdep_70079741256c8191a44a732d1dbd31b9`。
- 來源7a5d293；實際回應版本 `source-sha256-7011442e76d6e1a45a86906c66af40cd78019231df37657ae8456c46b91b7168`，與本機同一來源／UI／整理後報告的雜湊吻合。
- `/api/health`：支援的服務存取200、storage=true；匿名403；跨Origin同步403。
- `/api/sync`：200；再次讀取 `/api/state` 保存完整四張PR（含Fork PR1、PR2、PR3、PR4），所有來源coverage PASS。GitHub同步時間2026-12-04 03:55:09 Asia/Taipei。
- 稽核事件與快照在新版本仍保留，證明使用既有持久儲存。瀏覽器一般持有人登入仍待人工，服務存取不冒充登入驗收。
- 平台送出時回報pending；以上是後續實際服務／版本驗證，沒有把送出狀態當成功。
