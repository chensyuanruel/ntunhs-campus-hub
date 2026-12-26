# 部署環境

最後查核：2026-12-03T19:43:33.674985+00:00（UTC；畫面使用 Asia/Taipei）。來源：本機 Git、GitHub API、實際命令及 Sites API。

| 環境 | 網址／狀態 |
|---|---|
| 校園正式展示 | https://ntunhs-campus-hub-demo.lemonycloud1.chatgpt.site |
| APCC（私人） | https://ntunhs-ai-project-control.lemonycloud1.chatgpt.site |
| 完整系統 Staging | 未建立；需要SQLite持久儲存／HTTPS主機與安全修補 |
| PR1／PR3公開預覽 | 未建立；不得用localhost或靜態說明冒充 |

APCC Site ID `appgprj_6b11b73fdea481919ab2c606c05c7da2`；展示 Site ID `appgprj_6b0e76ac09748191b0ef8e1717fcf05e`。維持原audience與部署服務。
APCC以Sites owner帳號登入（目前平台持有人不是由GitHub帳號推定）；沒有建立共享密碼。

正式展示未提供內建版本端點。本輪一般HTTP用戶端收到403，不能據此宣稱網站停機或版本已驗證；需瀏覽器查核／平台API證據。參考 [持久主機既有方案](private-deployment.md)。

## 2026-12-14 目前校方整合分支

新本機預覽 http://127.0.0.1:3211 使用原資料唯讀備份的隔離副本；舊3101保留。只有loopback，不是可傳給朋友手機的公開Staging。完成build與正式重啟／部署準備測試，不代表Docker映像、持久主機、遠端HTTPS或既有Sites雲端版本已更新。沒有更換正式服務或新增費用。本輪來源／狀態見institution-verification.json。

2026-12-14公開分享更新：既有Sites已發布[小組成果頁](https://ntunhs-campus-hub-demo.lemonycloud1.chatgpt.site/updates/20261214/)，含匿名真實截圖／摘要／程式碼與測試連結。版本2，部署成功並實際免登入瀏覽驗證；這是唯讀成果頁，完整Next.js互動版仍未遠端部署。見TEAM_UPDATE_20261214.md及public-share-20261214.json。

## 2026-12-14T20:42:09+08:00 已批准的完整互動測試環境

https://eden-netscape-rich-taylor.trycloudflare.com ，來源ecdd3eb10401a3450d91ed08af8de2456c568685。HTTPS、密碼登入、權限隔離、手機／桌面、資料儲存及同網址重啟均實測通過。原五ID及業務資料保留。詳見INTERACTIVE_DEPLOYMENT.md與interactive-deployment.json；原Sites維持展示用途，未作為此互動應用的運行主機。
