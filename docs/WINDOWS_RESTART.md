# Windows 組員站遠端重啟

2026-12-23（台北）依擁有者選擇保留 Cloudflare Quick Tunnel。Mac 發送工具與閒置通道已就緒。Windows 安裝及跨機驗收仍待實機操作。精確版本與驗收見 [windows-restart-verification.json](windows-restart-verification.json)。

## Windows 只設定一次

1. 在 Windows 查清目前唯一寫入中的資料庫、運行版本、帳號狀態、啟動排程、通道和備份。不要從 Mac 重新匯入。先以 SQLite 一致性備份驗證可讀性，保留最新資料與原設定。任何環境衝突、未提交變動或版本不明都先停在切換之前。
2. 從 GitHub 的 `codex/windows-campus-restart` 獨立取出本次受審查版本。核對下方紀錄的 sourceSha、baseSha、差異與公鑰 SHA-256。若現行網站另有更新，保留該版本並在獨立分支整合重啟功能，避免以舊程式覆蓋新成果。禁止遷移、seed、重設或直接改寫現有資料。只用隔離的測試庫和測試環境建置，執行兩套 Python 測試、npm ci、Next typegen、typecheck、lint、原有測試及 build。先核對 Schema 相容性及版本端點。版本端點須支援 X-Campus-Restart 才能從 Mac 驗收。
3. 若未安裝代理，依 [Windows 安裝步驟 3 至 6](WINDOWS_AUTO_UPDATE.md) 建立專用私人目錄和登入排程。在設定副本加上 `"restartOnly": true`，輪詢間隔 60 秒。本次只開通重啟。資料庫目錄應已具備適當的私人存取權。不要匯入金鑰、開防火牆連入埠或建立第二個寫入站。
4. 若已有 NTUNHS-Campus-AutoUpdate，記錄原排程並備份代理及設定。先核對公鑰一致和無待切換的 pending.json，再於維護時段停止本專案的既有排程及程序。只替換已驗證的 windows-update.py、release-envelope.mjs，加入 campus_restart.py。保留公鑰、所有稽核與防重放狀態、既有更新偏好及資料庫。確認已測試的新程式路徑與完整 SHA 同步反映在私人設定及既有 active.json（如有），再啟動原排程。不可強制覆寫其他部署或開兩個代理。
5. 透過私人 origin.json 確認新網址，核對 /api/health、/api/version、未登入拒絕、實際登入及資料。若失敗停止新程序，恢復原程式、設定、版本指標及原排程。保留最新資料和防重放紀錄。傳回目前 HTTPS、完整 SHA、排程狀態。不要傳密碼或私人檔案。
6. Windows 開機後需要原使用者登入，電腦保持連線且不休眠。代理啟動時會建立一條新的臨時通道。一般的網站重啟沿用該通道，電腦、代理或通道本身重開時網址可能改變。

## Mac 操作

確認 Windows 已啟用後，把已驗證的網址記在本機忽略檔 `.local-deploy/auto-update-publisher.json` 的 windowsOrigin，並將 windowsReady 記為 true。只有使用者要求重啟才發送一次。專案根目錄的私人工具已固定到驗證紀錄中的程式版本。

```sh
python3 -B .local-deploy/restart/request-restart.py --config .local-deploy/auto-update-publisher.json --restart
```

若回應逾時，先用原指令編號查詢，勿反覆重送。可加 `--origin` 指定更新後的 Quick Tunnel 網址。

```sh
python3 -B .local-deploy/restart/request-restart.py --config .local-deploy/auto-update-publisher.json --check REQUEST_ID
```

## 驗收與限制

- Mac 以原有本機私鑰簽署專用操作、隨機識別碼、發出時間。公開通道只保存這些資訊與簽章。不得提交私鑰、網址設定、資料庫或憑證。檢查 GitHub 推送結果和遠端讀回值。
- Windows 用固定公鑰驗證。兩端時鐘須同步。只讀最新一筆，有效期十分鐘，部署、網路延遲或 GitHub 快取可能延後讀取。發送成功僅代表已提交。超時或離線不保證執行。
- 代理在停站前保存防重複紀錄，重開原版本並檢查本機及公開 HTTPS。核對 audit.ndjson 的 RestartAccepted 和 RestartVerified、同一個請求 ID、相同 SHA、資料持久性及原 HTTPS。Mac 需實際讀到對應的回執標頭、正式模式、預期版本與健康結果才能回報完成。公開回執用於觀察，不能授權任何操作。
- 網站會短暫中斷，未送出的表單可能需要重試。主機斷電、睡眠、未登入、代理完全停止或網址變更時，可能需要在 Windows 本機處理。此工具無法開機或遠端控制桌面。沒有使用付費服務。
