# 校方視角的課程查詢與預選課系統

2026-12-26，台北。依第七組原需求分析書第 2、5–6、33–37、42 頁、期中簡報、GitHub 合作紀錄及隔離環境測試核對。原課程檔案、評分與私人資料不納入公開版本庫。

[Google 互動展示](https://ntunhs-campus-hub.ai.studio/) 使用公開課程快照，操作結果只保留在瀏覽器。完整站沿用 Next.js、Prisma 與 SQLite，支援受權限保護的個人與管理流程。Windows 未由本次工作更新，舊 Mac 保持停寫。

## 協作整合

- #1 的一鍵加選與候補功能已在前版歷史中。現在可在目前試排頁直接模擬，按下後重新向伺服器核對本人方案及版本。保留歷史方案。
- #5 的管理工作台與建築示意圖已整合。保留現有匯入交易、軟下架與公開資料保護。系統管理員才能檢視全站私人回饋。建築示意圖不保證室內樓層正確。
- #12 的同課、同地點連堂合併及 Google 日曆匯入引導已整合。採用既有週次與假日邏輯，在 ICS 準備失敗時提供錯誤，絕不回報已完成 Google 同步。

## 需求與完整站驗證

| 項目 | 完整站狀態 | 驗證與限制 |
|---|---|---|
| FR-01、02 | 第一階段通過 | 登入登出、個人資料、密碼、舊登入撤銷、他人資料拒絕，見 security、production-smoke 測試 |
| FR-03、04 | 第一階段通過 | 模糊查詢、同一版本詳情、空堂全包含、跨週與晚節、舊回應拒絕，見 requirements、course-search 測試 |
| FR-05 | 第一階段通過 | 每學期一份目前試排，歷史方案保留。全衝突替換可取消、失敗整筆回滾。試排頁直接模擬，未送件 |
| FR-06 | ICS 通過，OAuth 待授權 | 連堂合併、教室變更分開、隔週、假日、時區、檔案及引導。由使用者在電腦匯入，沒有 Google 事件持續同步及重試對照 |
| FR-07 | 公開書目與校園路線通過 | 完整站查真實公開書目、定位授權或拒絕、播放路線。即時可借數、借閱、續借及預約未授權，室內樓層未核實。展示版提供館方入口 |
| FR-08、09 | 第一階段通過 | 本地 CSV／JSON 匯入、預覽、版本檢查、確認、維護與軟下架，見 catalog-admin 與 requirements 測試。展示版限 DEMO- 前綴的本機 CSV 演練 |
| FR-10 | 已實作核准分工 | /admin/students 僅供課程管理員新增或停用學生。新帳號一次性啟用碼限 15 分鐘，停用撤銷舊登入。系統管理員負責重設、角色與其他帳號。既有系統管理員另有初始密碼建立流程 |
| FR-11、12 | 無介面時的轉介可用，正式送件與查證未啟用 | 顯示未送件、可複製課程清單與校方核對入口。沒有正式申請紀錄、校方回執、斷線查證與重送機制。保留第二階段設計，不建立正式選課資料表 |

## 非功能需求

已測手機與桌面佈局、鍵盤操作、搜尋回應順序、匯入與替換回滾、跨帳號拒絕及工作階段撤銷。未完成 NF-P1 指定 2 vCPU、4 GB、兩萬班、50 併發十分鐘的基準測試。NF-P2 既有本機限流驗證不代表正式反向代理壓測。NF-S1 未涵蓋校方憑證或 Windows 實機全站複測。沒有宣稱速度或安全性提高固定倍數。

## 可重現證據

[版本與結果](evidence/final.json) · [Semgrep 原始紀錄](evidence/semgrep.json) · [npm audit 原始紀錄](evidence/npm-audit.json)

原始碼初檢回報固定的登入防護範例雜湊、備份及簽署參數。修正後改用執行時產生的防護值、共用 SQLite 備份函式與受限的簽署執行檔。套件初檢出現兩筆高風險、一筆中風險，已在同主版本內修補。工具為本機 Semgrep Community 及 npm audit。前者採用預設忽略規則，實際路徑見原始紀錄。後者限已知套件公告，未執行公開網站動態弱點掃描。結果僅涵蓋本次版本與上述範圍。

```sh
semgrep scan --metrics=off --disable-version-check --config p/owasp-top-ten --config p/secrets --config p/typescript --config p/react --json --output semgrep.json src scripts prisma deploy showcase/interactive tests next.config.ts
npm audit --json
python3 -B tests/release-safety.test.py
python3 -B tests/windows-update.test.py
python3 -B tests/windows-restart.test.py
```

後續先核對最新 GitHub 主分支和 Fork PR。任何接入真實校務、Google 或圖書館私人資料的作業需先取得對應授權並測試。
