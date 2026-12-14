# 專案目前狀態

最後更新：2026-12-14，Asia/Taipei。最新[校方角度報告](institution-verification-20261214.md)與[機器證據](institution-verification.json)取代前輪的目前狀態；舊驗收保留歷史。

分支 `codex/institution-portal-20261214`，獨立worktree；增量Base `47a7329`／PR #6，測試程式 `568bf067d4a9e1c540b52bb8d8138c0408b2ba6f`。main仍為 `6ec67951bfa7d8c9d3fa20fdc703af0932fe7c82`，未合併或部署本輪。

- 完成且已測：六項直接任務首頁、手機六項導覽全顯示；一鍵加入唯一目前試排，歷史保留；SYSTEM／COURSE分權、建立／啟停／調權；一次性重設碼、舊Session與舊密碼撤銷；真實圖書公開目錄站內查詢；校本部GPS授權、已連通路線及真實移動動畫。
- 資料保留：原庫與.env未改；原dev.db備份副本套用兩個附加migration後，35原業務表原欄位／筆數／雜湊相同，5帳號保留。原資料庫未遷移。
- 驗收：78功能、2 Python、15政策、29完整Chrome通過；TypeScript／ESLint無錯誤警告；build、正式重啟持久化、私人部署準備通過；npm audit 0。Chrome合成GPS不代表iPhone實地驗收。
- 未完成：原生加退選及結果查證（三表待明確批准）、Google同步、即時可借數及個人圖書服務；樓層暫緩；完整iClass等價功能、正式規格壓測、遠端HTTPS／持久主機。
- GitHub：完整覆蓋Repository、全狀態PR、Issues、Branches、Forks、Commits、Actions、Deployments。外部PR #1 `hellow5418888:Chan-li-yang` Head3100793、PR #5 `hellow5418888:ly` Head66335b5仍Open。完整SHA與時間見機器紀錄；本頁不是即時API。

新版 http://127.0.0.1:3211 使用原資料隔離副本，伺服器保留；原3101為前輪。完整動態遠端Staging／Production未建立，舊Sites展示不是本輪版本。私人APCC本輪未重發／雲端復驗；無人值守CI、自動合併、持續AI未啟用。

沒有新增付費服務、付費API、學校憑證或修改協作者Fork。新增依賴僅固定fast-xml-parser 5.12.1。組員分工仍待確認，不以提交者推定負責人。

本輪已推送 [Draft PR #7](https://github.com/chensyuanruel/ntunhs-campus-hub/pull/7)，增量目標為PR #6分支；不自動合併。

2026-12-14公開分享更新：既有Sites已發布[小組成果頁](https://ntunhs-campus-hub-demo.lemonycloud1.chatgpt.site/updates/20261214/)，含匿名真實截圖／摘要／程式碼與測試連結。版本2，部署成功並實際免登入瀏覽驗證；這是唯讀成果頁，完整Next.js互動版仍未遠端部署。見TEAM_UPDATE_20261214.md及public-share-20261214.json。

## 2026-12-14 完整互動部署與參考站整合接續

目前分支codex/interactive-release-20261214，測試來源ecdd3eb10401a3450d91ed08af8de2456c568685，Base f4da6abe0fdc150dce9106e2999883f6a4d0a513。最新驗收見interactive-verification-20261214.md及interactive-verification.json。新增同頁加入／移除目前試排、3門實際欄位比較、直接可見篩選、本人採認學分進度、同週／同日／假日感知的換教室路線檢查；未複製參考站的程式、個資、模擬名額或評價。81功能與31 Chrome全通過，正式build／版本／重啟及部署準備通過，隔離部署副本全部37表內容雜湊保留。圖書API建置時限流寫入已修正。

完整互動遠端網址仍BLOCKED：自動批准審查拒絕建立Cloudflare公開通道，要求明確的公開方式、私人資料範圍與存取控制批准；沒有通道啟動，也未用舊腳本繞過。使用者的非同步批准問題已提出，須等明確答覆，不以時間或預選值當同意。具體方案見proposals/interactive-public-preview.md，包括保留原五個帳號ID／資料、將無密碼示範身分改為一次性重設的密碼登入、另建擁有者、私人功能沿用權限，以及Mac須保持開啟。帳號轉換尚未執行。

本機部署包位置記錄在忽略檔.apcc-state/interactive-package.json；不要讀出或公開私人資料庫。原庫及.env未修改，未在原庫seed。批准後只發布對應已測SHA，先備份，再依批准範圍處理帳號、HTTPS／APP_ORIGIN及遠端驗收；不要把舊Sites成果頁當完整互動版。原生選課三表、Google同步、圖書個人服務等原阻礙仍有效。

本輪已推送[Draft PR #8](https://github.com/chensyuanruel/ntunhs-campus-hub/pull/8)，增量目標為PR #7分支；未合併main、未啟動公開通道。上方非同步部署批准問題仍須明確答覆，不能把預選或未回覆視為同意。
