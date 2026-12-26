# 本輪變更

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

- 完整查核GitHub：含Fork PR1、既有PR2、Branches、Issues、Forks、CI、部署與保護規則。
- APCC修復Cloudflare redirect模式、補完整workflows／checks來源與PR細節失敗標記、分頁稽核。
- 新增可重跑的無相依GitHub同步CLI，具分頁、有界重試、限流停止、鎖、原子快照與append-only本機audit。
- PR3保留協作者歷史，修正假別相容性、候補API吞錯、假校方成功訊息、依帳號隔離本機狀態及effect問題；49 tests PASS。
- 未合併main、未改部署服務、未啟用高權限CI／自動合併、未使用付費API。


2026-12-14：PR #6完成中文容錯搜尋、全時段空堂篩選、統一目錄版本、原子衝堂替換、週次課表、本地CSV／JSON預覽發布及第一階段官方轉介；73功能、15C2、25Chrome測試及正式模式驗證通過。Next.js安全修補至16.5.1。未合併main或部署完整動態網站；未完成需求詳見requirements-verification-20261214.md。

## 2026-12-14 校方整合版（工作分支，未正式部署）

新增簡化六任務首頁、手機全顯示主導覽、唯一目前試排與歷史保留、SYSTEM／COURSE分權、帳號權限調整／一次性重設、真實公開館藏查詢及校本部GPS路線動畫。78功能／29Chrome／15政策／2解析、build／正式重啟／私人部署準備通過，audit0。原dev.db副本35表原內容保留，原庫不改。原生選課三表、Google同步、圖書個人服務與完整遠端部署未完成。詳見本輪驗收，不以本紀錄代替來源SHA與證據。
