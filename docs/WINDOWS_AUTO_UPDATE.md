# Windows 免費自動更新（待一次性主機啟用）

2026-12-15。擁有者已要求「Mac測試並推送後，Windows自動更新，保留帳號及資料、不新增費用」。本次沿用PR #9啟動器的Windows Job Object與健康檢查。**程式與15項測試完成；未取得Windows遠端執行權，排程／真實升級尚未啟用或驗收。** Mac最終資料庫維持凍結，不能重啟舊主機。

## 工作方式

Mac在獨立開發分支完成變更 → 對確切SHA進行C2審查 → publish-release.py重新執行typecheck／lint／unit／E2E／build → 確認來源已推上GitHub → Ed25519簽署版本與門檻 → 推送codex/deployment-channel。Windows每60秒檢查已簽署清單，自行在全新目錄重做測試及建置，停舊程式後一致性備份SQLite，切換、檢查本機及真正HTTPS的SHA。成功保存版本；失敗僅回退程式，絕不用舊資料庫覆蓋新資料。

這不是每次git push就執行任意程式。普通PR、Fork、未簽名、錯SHA、過期、漏測試、高風險及敏感路徑均被拒絕。更新代理與公鑰固定安裝在程式checkout之外；私鑰只留Mac的私人忽略目錄，不能傳Windows、放Git或前端。外部Fork不取得部署憑證，也未設公開倉庫self-hosted runner。

一般更新期間保持同一Cloudflare程序及origin。重開代理／Windows／失效通道仍可能換網址；Quick Tunnel不保證可用性。每次更新短暫停止網站以備份／切換，不宣稱零停機。

## Windows只做一次

請Windows上的Codex實際完成以下動作，不必每次改版重貼：

1. git fetch，取本PR的確切Head，在獨立checkout審查。保留現有資料庫與所有帳號，禁止seed／db:setup／reset。先備份目前Windows庫；不要重新匯入舊Mac快照。
2. 用本checkout在隔離資料執行既有測試、build；部署初始基準也須為這個確切Git SHA。建置使用測試庫與私密資料隔離。先確認新版本對現有Schema相容，不能自動migration。
3. 根據真正運行環境填deploy/windows-update.example.json的副本，放私人目錄：持久庫絕對路徑、node.exe、npm-cli.js、cloudflared.exe、scriptShell（Git附帶的bash.exe）、已建置checkout與完整SHA、stateDirectory。database、runtime state、固定agent都要在程式checkout之外；database也要在stateDirectory之外。runtimeEnv只放必要伺服器環境，不放GitHub高權限Token。
4. 比對release-public.pem與此受審查版本，固定公鑰。先停既有Windows監督程序及原排程（只停確切本專案程序，保留資料），避免兩個監督程序爭3212。不可重啟Mac。
5. 執行：
   powershell -File deploy/install-windows-update.ps1 -ConfigPath <私人設定JSON> -AgentDirectory <獨立私人agent目錄> -Python <python.exe完整路徑>
   此腳本以目前使用者建立AtLogOn排程、限制私人目錄ACL、啟動代理，沒有購買服務或以管理員權限常駐網站。設定檔含Secrets時只能留私人目錄。若已有同名排程或固定agent檔，會停止，先查核後再更換。
6. 查看私人stateDirectory/origin.json、audit.ndjson及build日誌，實測HTTPS、登入、學生隔離、401/403、重啟與資料持久化。受管程序被殺後應由Task Scheduler重啟；Windows使用者須登入，未配置「無人登入仍開機自啟」。電源／睡眠另沿用目前主機設定，不假稱已修改。
7. 用一筆真實LOW CSS變更驗證整個Mac發布→Windows部署→版本SHA→原資料保留；再做隔離故障演練確認只回退程式。未完成這項與Windows排程驗收前，狀態都是BLOCKED，不能宣稱已啟用。
8. 回傳初始完整部署SHA、新HTTPS origin、代理版本、排程執行結果；Mac保存首次previousSha，此後正常更新可從已簽署channel讀上一個SHA。若更新失敗，後續版本不得假定它已部署；需對照實際/api/version後重新簽署。

排程停用：Stop-ScheduledTask與Disable-ScheduledTask，名稱NTUNHS-Campus-AutoUpdate。代理有OS檔案鎖防重入；中途崩潰以最後穩定active.json恢復，不從備份自動還原資料。

## Mac發布入口（Codex每次實際操作，不需使用者搬提示詞）

簽名工具deploy/release-envelope.mjs；發布入口deploy/publish-release.py。先推送完成測試／審查的候選分支，準備私人review JSON：
{"sha":"完整候選SHA","baseSha":"目前真正運行SHA","risk":"LOW","status":"PASS","evidence":"實際審查證據"}
不是僅憑標題判LOW，必須閱讀Diff與現有C2規則，禁止虛構此檔。

以git clone --branch codex/deployment-channel建立專用feed checkout（僅資料，不執行其程式）。執行：
python3 deploy/publish-release.py --candidate <候選checkout> --previous-sha <真正已部署SHA> --review <私人review.json> --key <Mac私人Ed25519私鑰> --feed-checkout <channel專用checkout> --node <node完整路徑> --npm-cli <npm-cli.js完整路徑>

此命令會重新執行全部門檻（可能需數分鐘），綁定相同Head／Base；來源或已追蹤檔變動就停止，不自動推來源、不自動合併main，也不Force Push。GitHub登入沿用gh／git現有授權。channel未有可部署簽章時是idle。

## 邊界及證據

自動策略目前只允許LOW。Schema／migration、登入／權限、Secrets、package依賴、Next設定、CI／部署腳本等敏感路徑必須獨立審批，代理不會因清單聲稱LOW而接受。涉及Schema的變更不能盲目套用舊碼回滾。

已執行：15項Python/SQLite/Node測試（簽章竄改、錯SHA／Base、缺門檻、過期、高風險、敏感Diff、鎖、備份不覆寫、建置失敗保留舊服務、切換失敗保留新資料並退回舊碼、成功版本指標）；Python編譯、Node語法與新增MJS lint。未執行：Windows Task Scheduler、ACL、Job Object新增代理整合、真正HTTPS發布及程序重啟的端到端驗收。既有校園功能未改，未重新宣稱全站驗收通過。

成本：Python、Node、Git、公用GitHub資料通道、既有Cloudflare通道；未購買服務、未配置付費API或GitHub計費runner。Windows須持續運作；Codex關閉後這個確定性代理可工作，並不會有AI持續寫程式。

Windows相容性：現有npm測試腳本使用POSIX環境變數語法，代理透過npm_config_script_shell指定Git Bash；請先驗證該bash.exe及其PATH中的node／python3可用，再執行完整門檻，不能略過失敗的Windows測試。
