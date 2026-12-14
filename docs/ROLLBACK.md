# 安全回滾

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

回滾程式以已保存的Sites版本重新部署，禁止force push。保存version ID、source commit、deployment ID與實際health／版本證據。

本輪未改校園正式展示，因此既有版本仍保留。APCC舊穩定來源為 `a564d9347ea82e10f29efc83499a44236f0954b0`（Site版本1）；重部署不改R2 schema。仍需檢查資料格式相容，不假裝已執行遠端回滾演練。

完整SQLite系統遠端未部署，無可驗證的遠端資料回滾。既有本機備份還原步驟見 private-deployment.md；禁止覆寫執行中的DB。

## 2026-12-14 附加遷移相容性

本輪原庫未改，預覽使用原dev.db的一致性備份副本。停止3211並回到舊3101可檢視先前版本，不需要覆寫原資料。兩個migration為新增欄位／PasswordReset／current索引；不可為退版刪除欄位或重設紀錄。若未來已套用至正式庫，退版前須評估COURSE分權與passwordResetRequired：舊程式不認得此限制，不能直接當安全回滾。先停止寫入、備份、檢查資料及權限相容性，由擁有者批准安全修復／相容版本部署。沒有Force Push或破壞歷史方案。
