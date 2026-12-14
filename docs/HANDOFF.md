# 下次工作接續

最後更新：2026-12-14，Asia/Taipei。先讀本檔、PROJECT_STATE、BLOCKERS及 `git status --short`；再 `node scripts/apcc-sync.mjs --gh`，檢查coverage及外部Fork PR，不用Branches推定組員沒有更新。

目前獨立worktree `/Users/arui/.codex/worktrees/institution-20261214/ntunhs-campus-hub`，分支 `codex/institution-portal-20261214`。Base `47a7329aec56dc98ea8591a01e21eaa9187be57e`／Draft PR #6；本輪沒有合併main。測試程式SHA `568bf067d4a9e1c540b52bb8d8138c0408b2ba6f`，之後只有文件與匿名截圖提交。以 [institution-verification.json](institution-verification.json) 的確切來源為準。

使用者最新指示：以校方角度設計整合服務、簡化直接入口；已批准管理分權與一次性密碼重設，保留所有帳號及資料。已完成分權／重設、六項任務首頁、唯一目前試排、真實館藏站內查詢及校本部定位路線動畫。詳細驗收：[本輪報告](institution-verification-20261214.md)。78功能、2 Python、15政策、29完整Chrome、build／正式重啟／私人部署準備及audit通過；不等於正式部署。

原工作區、原.env與dev.db未修改。`prisma/institution-preview.db` 是原dev.db唯讀一致性備份，僅副本套用兩個附加migration，35原業務表原欄位／筆數／雜湊全部保留，5帳號不變。新版3211使用此副本；單元及E2E只用p1-test.db。不可在私人庫seed驗收資料。

接續工作：

1. 等待[原生選課三表提案](proposals/native-registration.md)明確批准。自動審查已拒絕新增RegistrationOffering／CampusRegistration／RegistrationRequest，不能用其他表、JSON或其他儲存規避。批准後實作名額競爭、加退選、冪等回執及結果查證，重新綁定Head驗收。
2. 圖書可借數／位置／借閱／預約與Google同步仍缺授權及後端配置；不補假成功。地圖只校本部建物附近步道，樓層依使用者要求暫緩。
3. 實機iPhone／Safari GPS、指定規格壓測、遠端持久SQLite與HTTPS未驗收。正式主機／付費／CI權限與策略變更仍需批准。
4. iClass考試／問卷／互評等不是已驗收功能；先細化實際需求，不能將選單閱讀當完成。

GitHub每次重新同步。外部PR #1 Head3100793、#5 Head66335b5仍Open；本分支已有PR1歷史及PR3相容修正，不重複合併，不整包覆寫PR5。私人PDF／PPT／個人成績仍只在原工作區忽略目錄，禁止上傳。

新版 http://127.0.0.1:3211 限本機，舊3101保留。既有Sites展示與私人APCC本輪未重發／未復驗雲端登入；無遠端動態Staging、已啟用CI、自動合併或持續AI Runtime宣告。

本輪已推送 [Draft PR #7](https://github.com/chensyuanruel/ntunhs-campus-hub/pull/7)，增量目標為PR #6分支；不自動合併。

2026-12-14公開分享更新：既有Sites已發布[小組成果頁](https://ntunhs-campus-hub-demo.lemonycloud1.chatgpt.site/updates/20261214/)，含匿名真實截圖／摘要／程式碼與測試連結。版本2，部署成功並實際免登入瀏覽驗證；這是唯讀成果頁，完整Next.js互動版仍未遠端部署。見TEAM_UPDATE_20261214.md及public-share-20261214.json。

## 2026-12-14 完整互動部署與參考站整合接續

目前分支codex/interactive-release-20261214，測試來源ecdd3eb10401a3450d91ed08af8de2456c568685，Base f4da6abe0fdc150dce9106e2999883f6a4d0a513。最新驗收見interactive-verification-20261214.md及interactive-verification.json。新增同頁加入／移除目前試排、3門實際欄位比較、直接可見篩選、本人採認學分進度、同週／同日／假日感知的換教室路線檢查；未複製參考站的程式、個資、模擬名額或評價。81功能與31 Chrome全通過，正式build／版本／重啟及部署準備通過，隔離部署副本全部37表內容雜湊保留。圖書API建置時限流寫入已修正。

完整互動遠端網址仍BLOCKED：自動批准審查拒絕建立Cloudflare公開通道，要求明確的公開方式、私人資料範圍與存取控制批准；沒有通道啟動，也未用舊腳本繞過。使用者的非同步批准問題已提出，須等明確答覆，不以時間或預選值當同意。具體方案見proposals/interactive-public-preview.md，包括保留原五個帳號ID／資料、將無密碼示範身分改為一次性重設的密碼登入、另建擁有者、私人功能沿用權限，以及Mac須保持開啟。帳號轉換尚未執行。

本機部署包位置記錄在忽略檔.apcc-state/interactive-package.json；不要讀出或公開私人資料庫。原庫及.env未修改，未在原庫seed。批准後只發布對應已測SHA，先備份，再依批准範圍處理帳號、HTTPS／APP_ORIGIN及遠端驗收；不要把舊Sites成果頁當完整互動版。原生選課三表、Google同步、圖書個人服務等原阻礙仍有效。

本輪已推送[Draft PR #8](https://github.com/chensyuanruel/ntunhs-campus-hub/pull/8)，增量目標為PR #7分支；未合併main、未啟動公開通道。上方非同步部署批准問題仍須明確答覆，不能把預選或未回覆視為同意。
