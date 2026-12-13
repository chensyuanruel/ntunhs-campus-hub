# 實際模組登記

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

| 模組 | 原始碼來源 | 驗收／相依 |
|---|---|---|
| 校園入口 | src/app/page.tsx | 正式展示可瀏覽，完整動態系統另計 |
| 公開課程 | src/app/courses、data/public-courses | 1274門來源快照；不提供即時名額 |
| 預選課與課表 | src/components/planner-client.tsx | PR1／PR3；方案API、課程時段；遠端E2E阻擋 |
| 學生／教師工作區 | src/app/dashboard | 角色、授課、作業及假單相依；PR1／PR3 |
| 請假 | src/lib/leave-actions.ts | 真實會議週次比對、審核；PR3保留舊假別 |
| 作業／教材 | src/components/feature-client.tsx、src/lib/learning-actions.ts | 本站資料；不是學校LMS |
| 帳號／權限 | src/lib/security.ts | 獨立本站身分；本輪未改 |
| 通知／稽核 | src/components/record-list.tsx | 權限及分頁；PR1更新 |
| 教學評量 | 尚無確認的完整實作與驗收 | 待確認，不標完成 |

所有模組負責人均待組員確認；提交者不等於正式負責人。完成度不生成百分比，測試證據見品質中心。相關登入網址在完整系統遠端部署前不可當公開預覽。


本輪更新：2026-12-14T00:16:12+08:00，來源為實際原始碼、GitHub同步與[需求驗收](requirements-verification-20261214.md)。

新增本地課程發布／維護、中文容錯與空堂查詢、原子衝堂替換與第一階段轉介；本機25項Chrome驗收通過。完整遠端預覽仍BLOCKED，不把本機網址當公開入口。
