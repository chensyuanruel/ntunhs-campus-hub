# 實際模組登記

最後更新：2026-12-14，Asia/Taipei。來源：原始碼、GitHub同步與[本輪驗收](institution-verification-20261214.md)。所有負責人待小組確認，不生成完成百分比。

| 模組 | 來源／入口 | 目前範圍 |
|---|---|---|
| 校園入口 | app/page、workspace-nav | 校方提案六任務、手機全顯示，三尺寸PASS |
| 課程查詢 | lib/course-search、app/courses | 1274公開快照、容錯／空堂／版本回歸PASS；非即時名額 |
| 試排課表 | lib/current-plan、plans、plan-replacement | 唯一目前方案、一鍵加入、週次、ICS、原子替換PASS；歷史保留 |
| 課程管理 | lib/course-management、admin/catalog | 課程／系統管理員、本地匯入及CRUD PASS |
| 學習工作區 | lib/learning-actions、app/learning | 作業版本、本人清單、授課教師與教材權限PASS；非完整iClass |
| 請假 | lib/leave-actions、leave、review/leave | 真實時段、多教師審核、草稿與取消回歸PASS |
| 帳號權限 | lib/security、password-reset、admin/accounts | 已批准分權、啟停／調權、一次性重設PASS |
| 圖書查詢 | lib/library-catalog、app/library | 真實Atom站內查詢／分頁／詳情PASS；可借數及個人服務BLOCKED |
| 校園路線 | lib/campus-routing、app/map | 校本部已知教室、GPS與動畫PASS；實機／樓層／城區部未驗收 |
| 原生選課 | docs/proposals/native-registration | BLOCKED：三表待明確批准；外站轉介不是新目標完成 |
| 行事曆 | app/calendar、plans/export | 本站事件與ICS PASS；Google同步BLOCKED |
| 歷程／場地／回饋／通知 | service-actions、workspace-data | 本站CRUD、私人隔離、預約競爭、分頁及回覆回歸PASS |
| 考試／問卷／互評／教學評量 | 尚無完整驗收實作 | 待細化規格，不標完成 |
| APCC | 既有獨立私人Sites | 雲端本輪未復驗；本機同步／C2政策15測試PASS，無持續AI／自動合併 |

2026-12-14增量：smart-catalog／catalog-planning同頁試排與3課比較；progress頁與credit-progress依本人真實採認計算；walking-transfers／walking-check依相鄰課程與路網提醒。81功能／31 Chrome與正式重啟通過；詳見interactive-verification.json。公開通道與原示範身分轉密碼登入尚待批准，未執行。
