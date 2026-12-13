# 安全邊界

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

APCC維持owner-private，由Sites處理登入。一般匿名API存取已實測403；同Site支援的服務憑證可用，但不得寫檔、放前端或存入Git。跨Origin寫入已實測403。

APCC不讀取校園使用者資料、.env或正式DB。R2保存公開GitHub快照及同步事件。localhost adapter無auth，僅綁127.0.0.1，禁止穿透公開。

外部Fork程式只能在無Secrets隔離環境測試。CI提案使用contents:read、不保留checkout憑證，無pull_request_target執行PR程式。工作流程尚待批准。

目前Next安全警示阻擋dev/build；npm audit顯示12項，其中1 critical、3 high。禁止停用檢查。原始測試日誌及截圖只保留本機，不批量嵌入雲端APCC。
