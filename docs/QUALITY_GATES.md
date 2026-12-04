# 品質門檻

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

必查：TypeScript、Lint、功能／權限回歸、正式build、dependency audit、必要E2E、手機及基本a11y、secret scan。所有結果綁定SHA及時間。NOT RUN、BLOCKED均不算PASS。

原PR1：typecheck PASS、lint FAIL、45/48 tests、build BLOCKED。PR3：typecheck／lint PASS，49 tests PASS；build與dev持續被Next安全警示中止，E2E／校園前後截圖BLOCKED。不能因程式已編譯部分路由而稱建置成功。

APCC本輪16個後端／同步／門檻測試PASS；手機版QA曾發現頁尾版本hash溢位，修正後20個手機／桌面場景已重新驗證通過。雲端同步原先不支援redirect:error，本輪修成manual且拒絕跟隨轉址。
