# 完整互動測試版：已部署與驗證

最後查核：2026-12-14T20:42:09+08:00，Asia/Taipei。使用者已明確批准Cloudflare臨時HTTPS、原五帳號保留／密碼啟用、獨立擁有者、Mac持續開啟與不新增費用，先前公開通道的授權阻擋已解除。

## 真正可操作網址

https://explorer-revisions-drama-forest.trycloudflare.com/

登入：上述網址的 `/login`；原帳號第一次設定密碼：`/reset-password`。這是完整Next.js應用與持久SQLite的互動測試環境，與原Sites截圖成果頁分開。不是24小時雲端正式主機。

實際運行來源：`ecdd3eb10401a3450d91ed08af8de2456c568685`。公開[版本端點](https://explorer-revisions-drama-forest.trycloudflare.com/api/version)回報同SHA與production。應用程式僅綁定127.0.0.1:3212，Cloudflare轉送此單一服務；未公開APCC、本機檔案或資料庫。

## 帳號與資料

保留五個原User ID、username、顯示名稱、角色、管理範圍、個人欄位、偏好及業務紀錄。按批准修改isDemo／passwordResetRequired／版本，撤銷舊示範Session，經既有服務產生一次性重設碼；新擁有者可管理帳號。原五人的密碼須由本人透過一次性碼設定，沒有自動替本人設定固定密碼或開放免密碼切換。

持有人初始帳密及五個啟用碼只存於本機權限600的私密檔，未放Git／公開頁／網址／本報告。重設碼15分鐘一次有效；過期時由擁有者在帳號管理重新產生，不降低限制。擁有者帳密不能傳至小組群組；僅私下交付各人自己的啟用碼。

原始dev.db與.env未修改。**往後線上資料的權威來源**為原專案忽略目錄 `.local-deploy/interactive-ecdd3eb/state/campus.db`；原dev.db與本機institution-preview.db為保留的先前資料，沒有雙向同步。未來更新程式須繼續使用目前持久庫，不能重新seed、刪除該資料目錄或用舊庫覆蓋。

## 實際驗收

| 項目 | 結果 |
|---|---|
| 外部HTTPS健康、版本、私人401、示範403、私密路徑404 | PASS，8項 |
| HTTPS密碼登入、Secure／HttpOnly／SameSite、帳號隔離、拒絕升權／跨站寫入 | PASS |
| 真實公開目錄、目前試排持久化／重送去重、私人行事曆、真實館藏 | PASS |
| Chrome 360／1280、同頁試排、學分分離、實際路線動畫與停止 | PASS |
| 上列遠端API／瀏覽器操作 | PASS，共28項 |
| 保持同網址重啟網站、Session／試排／事件仍在、清理自建驗收帳號 | PASS，共11項 |
| 原五ID／原使用者欄位／偏好及全部業務表保留 | PASS，差異僅已批准的帳號安全狀態、重設及稽核 |
| iPhone實地GPS／Safari實機 | NOT RUN；Chrome手機版型不冒稱實機 |

兩個遠端驗收帳號均由本輪建立，驗收後透過既有本人刪除流程停用並匿名化，Session與測試課表／事件移除；原五人與擁有者未被該清理影響。原始證據與雜湊見interactive-deployment.json。原81功能／31 Chrome／正式build驗收仍綁定該確切來源，不冒稱其他Head的CI資格。

## 運行、備份及限制

網站、Cloudflare通道持續運行；暫時的caffeinate防閒置休眠綁定網站程序，不改永久電源設定，程序結束即解除。Mac關機、主動睡眠或通道停止會影響連線；重建通道可能換網址。未安裝自動啟動服務、無自動換址、無持續AI Runtime或自動合併。

部署前備份在同一私密state目錄的before-account-conversion.db。它保留轉換前狀態，不能直接覆蓋目前線上庫，否則會回復無密碼示範身分並失去新擁有者；復原前先停服務、另備份目前庫、核對身份及權限相容性並重新驗收。SQLite一致性備份工具仍沿用scripts/sqlite-backup.py；備份含私人內容與雜湊密碼，不提交Git。

沒有購買網域、主機、訂閱、付費API或更換原Sites展示；本輪增加的是已批准的免費小組互動測試通道。GitHub main未合併，GitHub Actions未參與本次部署。原生校方選課、Google同步、圖書借閱／續借／即時庫存等未完成介接仍保留在BLOCKERS，不因互動網址上線就標完成。

## 2026-12-15通道復原

原eden通道被供應商移除並失去DNS，已停止失效程序、重建免費explorer通道，APP_ORIGIN更新後沿用相同程式／持久庫重啟。新網址8項檢查PASS：health、精確sourceSha、私人401、示範403、跨站403、擁有者密碼登入及安全Cookie、me與logout。原47項完整互動驗收是首輪原origin的證據，不冒稱本次重新執行全部功能。新舊帳號及資料保留，無密碼輪替。此事件證明Quick Tunnel不能當固定網址或高可用正式主機。
