# 下次工作接續

**2026-12-28** Google 展示版進階條件已在獨立分支通過隔離測試，見 advanced-filters-verification.json。待核准合併與發布，勿將本機結果當成線上驗收。

**2026-12-26 台北**　以[期末整合驗收](FINAL_REVIEW.md)為準。Google 展示版使用獨立瀏覽器資料。Windows 保留最新資料，Mac 不開站。課程管理員僅新增與停用學生，不可重設或調整角色。先查最新分支與外部 PR，勿將歷史通道當成現況。

## 先前紀錄

2026-12-23（台北）先讀 [Windows 遠端重啟](WINDOWS_RESTART.md) 與[測試紀錄](windows-restart-verification.json)。保留 Quick Tunnel，Mac 已備妥發送工具。GitHub 閒置狀態已讀回。Windows 實機尚待安裝及跨機驗收，未送正式重啟。以 Windows 最新資料為準，不得匯入舊快照。下方原始移機記錄僅供追溯。

Windows免費自動更新：程式／15項測試已完成，但主機一次性安裝及真實發布仍BLOCKED。先讀[WINDOWS_AUTO_UPDATE](WINDOWS_AUTO_UPDATE.md)，不要把完成檔案當成已啟用排程。Mac資料庫仍凍結，未重啟；使用者已批准本次免費自動更新設置。

**目前最高優先狀態：原Mac已依擁有者要求停寫、網站與通道停止，最後一致性備份已驗證並上傳私人雲端。禁止重啟Mac網站；Windows須以FINAL備份及新登入資訊驗證後成為唯一主機。六個既有ID／角色／資料均保留，密碼規則未放寬。下方仍在運行的敘述是歷史。證據：[final-cutover.json](final-cutover.json)。**

最後查核：2026-12-15，Asia/Taipei。實際運行程式 `ecdd3eb10401a3450d91ed08af8de2456c568685`。

## 跨電腦交接

已依使用者要求準備私人雲端主機交接；先讀[HOST_TRANSFER.md](HOST_TRANSFER.md)。現有網站仍由原Mac運行，另一台電腦尚未完成搬遷。交接備份不是即時同步；最終切換前必須停止舊機寫入並取得最後一致性備份，不能雙主各寫SQLite。

## 臨時通道重建

2026-12-15原eden通道被Cloudflare移除（Unauthorized: Tunnel not found），不是資料庫遺失。已重建為explorer-revisions-drama-forest，更新APP_ORIGIN後以原擁有者密碼驗證登入、Cookie、401／403與版本，共8項PASS。程式與資料路徑、帳號／密碼皆未更動。PRIVATE交接包已上傳Google Drive並驗證僅擁有者可存取，內含備份快照而非即時同步；雲端檔參照存原Mac忽略檔.local-deploy/host-transfer-latest.json。

## 現在可用

完整互動測試網站：https://explorer-revisions-drama-forest.trycloudflare.com/ 。使用者已明確批准Cloudflare臨時HTTPS、原五帳號一次性密碼啟用、獨立擁有者、Mac持續開啟及不新增費用。原五個ID、角色、偏好與業務資料保留；示範登入關閉。私人帳密／啟用碼僅本機權限600檔案，不讀出至聊天或提交Git。

分支 `codex/interactive-release-20261214`；worktree `/Users/arui/.codex/worktrees/institution-20261214/ntunhs-campus-hub`；[Draft PR #8](https://github.com/chensyuanruel/ntunhs-campus-hub/pull/8)，增量Base `f4da6abe0fdc150dce9106e2999883f6a4d0a513`。main未合併。運行版本之後的提交只更新文件，不能把文件Head冒稱為已測程式。

## 不可破壞的資料與程序

線上權威SQLite：原專案忽略目錄 `.local-deploy/interactive-ecdd3eb/state/campus.db`。原dev.db／institution-preview.db是先前副本，沒有雙向同步；**禁止舊庫覆蓋線上庫或重新seed**。原工作區.env與原庫未改。升級程式仍須沿用目前線上資料路徑。

網站127.0.0.1:3212與Cloudflare程序須保持運行，通道僅轉送網站，未公開APCC。caffeinate只綁定網站程序防閒置睡眠，未建立自動啟動。重建通道可能更換網址；需同步APP_ORIGIN再驗證跨站防護與版本。擁有者可在帳號管理產生15分鐘一次性重設碼；不可降低密碼／權限限制。

## 證據與接續

先讀本檔、PROJECT_STATE、BLOCKERS及git status；再 `node scripts/apcc-sync.mjs --gh` 查coverage，外部Fork PR不能漏查。最近完整同步2026-12-14 20:39 Asia/Taipei，9類來源皆PASS；PR #1與#5仍Open。PR1歷史及PR3相容修正已在工作分支中，並非已合併main。不要修改協作者Fork或重複套用。

[部署驗收](INTERACTIVE_DEPLOYMENT.md)與[來源紀錄](interactive-deployment.json)：8項公開邊界、28項遠端API／Chrome手機桌面、11項重啟持久化／自建驗收帳號清理，全部PASS。81功能／31 Chrome與build等先前驗收見[功能報告](interactive-verification-20261214.md)。iPhone實地GPS／Safari未測。兩個自建QA身分已停用匿名化，保留必要稽核；不得刪原五人或擁有者。

未完成項目見BLOCKERS。原生選課三表仍待明確批准；圖書個人服務／Google同步仍缺介接。APCC雲端本輪未復驗，CI、自動合併與持續AI未啟用。Mac通道可持續提供網站，不代表Codex關閉後有AI工作。

歷史報告保留於institution-verification-20261214.md、interactive-verification-20261214.md及TEAM_UPDATE_20261214.md。舊報告的「通道待批准／未部署」是批准前歷史，已由本次部署紀錄取代。

2026-12-27 台北｜Google 展示已恢復七天課表與導航。詳見 docs/evidence/week.txt。Windows 未改。

2026-12-27 台北｜展示工作區與排課見 [驗收](evidence/demo-20261227.md)。發布狀態另核對公開 HTML SHA256。
