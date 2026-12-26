# 專案目前狀態

**2026-12-26 台北**　以[期末整合驗收](FINAL_REVIEW.md)為準。Google 展示版使用獨立瀏覽器資料。Windows 保留最新資料，Mac 不開站。課程管理員僅新增與停用學生，不可重設或調整角色。先查最新分支與外部 PR，勿將歷史通道當成現況。

## 先前紀錄

Windows免費自動更新：程式／15項測試已完成，但主機一次性安裝及真實發布仍BLOCKED。先讀[WINDOWS_AUTO_UPDATE](WINDOWS_AUTO_UPDATE.md)，不要把完成檔案當成已啟用排程。Mac資料庫仍凍結，未重啟；使用者已批准本次免費自動更新設置。

**目前最高優先狀態：原Mac已依擁有者要求停寫、網站與通道停止，最後一致性備份已驗證並上傳私人雲端。禁止重啟Mac網站；Windows須以FINAL備份及新登入資訊驗證後成為唯一主機。六個既有ID／角色／資料均保留，密碼規則未放寬。下方仍在運行的敘述是歷史。證據：[final-cutover.json](final-cutover.json)。**

最後查核：2026-12-15，Asia/Taipei。實際運行程式 `ecdd3eb10401a3450d91ed08af8de2456c568685`。

完整互動測試版已部署：https://explorer-revisions-drama-forest.trycloudflare.com/ 。不是先前的唯讀Sites成果頁。密碼登入、原權限、原五帳號ID／資料保留，另建獨立擁有者；原五人由本人用一次性碼設定密碼。

- 已完成且已測：六項直接任務首頁、同頁目前試排／移除、最多3課比較、直接篩選、本人採認學分與試排分離、同週同日及假日感知的換教室檢查、SYSTEM／COURSE分權、一次性重設、私人行事曆、真實公開書目、校本部定位路線動畫。詳見[功能驗收](interactive-verification-20261214.md)。
- 遠端驗收：8項公開安全邊界、28項HTTPS／Chrome操作、11項重啟資料持久化與自建QA清理皆PASS；原五人資料比對PASS。詳細[部署驗收](INTERACTIVE_DEPLOYMENT.md)、[精確來源](interactive-deployment.json)。
- 工作分支codex/interactive-release-20261214／Draft PR #8；Base f4da6abe0fdc150dce9106e2999883f6a4d0a513。main未合併。程式運行來源與後續文件提交分開記錄。
- 權威資料庫：`.local-deploy/interactive-ecdd3eb/state/campus.db`。原dev.db／.env未改，沒有雙向同步；禁止舊庫覆蓋或seed。
- GitHub最近完整同步2026-12-14 20:39 Asia/Taipei：9類來源皆PASS，涵蓋外部Fork PR。PR #1 Head3100793、#5 Head66335b5仍Open；SHA歷史不可當持續最新資訊。
- 未完成：原生加退選與回執（三表待批准）、Google同步、即時圖書庫存／個人借閱、iClass考試問卷互評等完整等價實作。實機iPhone GPS／Safari與指定正式壓測未驗收。
- 部署限制：Mac、網站與通道須持續開啟，網址可能變更；不是24小時持久雲端主機。無新增費用、付費API或學校憑證。APCC未公開，此輪未復驗既有雲端管理登入；無人值守CI、自動合併、持續AI尚未啟用。

下一步先依[HANDOFF](HANDOFF.md)保護線上庫並同步GitHub，再處理[真正阻礙](BLOCKERS.md)。歷史報告的未部署敘述已由本頁與部署紀錄取代。

跨電腦主機交接已準備，尚未於新機驗收或切換；見[HOST_TRANSFER](HOST_TRANSFER.md)。線上主庫仍在原Mac，雲端備份是時間點快照。
