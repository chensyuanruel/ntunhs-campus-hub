# 安全邊界

**2026-12-26 台北**　以[期末整合驗收](FINAL_REVIEW.md)為準。Google 展示版使用獨立瀏覽器資料。Windows 保留最新資料，Mac 不開站。課程管理員僅新增與停用學生，不可重設或調整角色。先查最新分支與外部 PR，勿將歷史通道當成現況。

## 先前紀錄

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

APCC維持owner-private，由Sites處理登入。一般匿名API存取已實測403；同Site支援的服務憑證可用，但不得寫檔、放前端或存入Git。跨Origin寫入已實測403。

APCC不讀取校園使用者資料、.env或正式DB。R2保存公開GitHub快照及同步事件。localhost adapter無auth，僅綁127.0.0.1，禁止穿透公開。

外部Fork程式只能在無Secrets隔離環境測試。CI提案使用contents:read、不保留checkout憑證，無pull_request_target執行PR程式。工作流程尚待批准。

目前Next安全警示阻擋dev/build；npm audit顯示12項，其中1 critical、3 high。禁止停用檢查。原始測試日誌及截圖只保留本機，不批量嵌入雲端APCC。

## 2026-12-14 管理分權／重設

SYSTEM管理帳號，COURSE僅課程；交易內重查系統管理權、最後可用管理員保護、權限變更撤銷Session。重設碼32 bytes隨機、SHA-256保存、15分鐘、只交付一次、舊Session與舊密碼立即停用；本人使用後原子失效並bcrypt12改密。測試只用隔離帳號，沒有重設現有人密碼。

公開館藏固定來源、大小／逾時／XML實體防護，無來源腳本執行；GPS不上傳／不儲存。測試碼不可當正式憑證，私人資料庫與學校教材不得提交。詳見本輪驗收及機器紀錄；npm audit 0不是不存在其他風險的保證。
