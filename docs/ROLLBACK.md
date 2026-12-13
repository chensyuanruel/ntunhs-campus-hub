# 安全回滾

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

回滾程式以已保存的Sites版本重新部署，禁止force push。保存version ID、source commit、deployment ID與實際health／版本證據。

本輪未改校園正式展示，因此既有版本仍保留。APCC舊穩定來源為 `a564d9347ea82e10f29efc83499a44236f0954b0`（Site版本1）；重部署不改R2 schema。仍需檢查資料格式相容，不假裝已執行遠端回滾演練。

完整SQLite系統遠端未部署，無可驗證的遠端資料回滾。既有本機備份還原步驟見 private-deployment.md；禁止覆寫執行中的DB。
