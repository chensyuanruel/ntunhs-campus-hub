# 展示站私人統計

2026-12-28。僅供 Google 互動展示站。Windows 與示範角色不提供私人統計權限。使用 /owner 登入，帳號固定 owner。隨機密碼由擁有者離線保管。瀏覽器只在記憶體中保存 30 分鐘的隨機工作階段，重新整理即需再登入。驗證資料變更後舊工作階段無效。不得將產出的伺服器檔、密碼或驗證值提交 Git。

## 建置

在 showcase/interactive 執行 node build.mjs ../../.apcc-state/metrics，再執行 node build-server.mjs ../../.apcc-state/metrics。目錄須有私人 verifier 檔，格式為 24 隨機位元組的十六進位鹽值、冒號、以該字串及擁有者密碼執行 Node scrypt 的 32 位元組十六進位結果。勿重建既有驗證值。透過 AI Studio 發布兩個建置產物及 release-package.json（雲端名為 package.json）。SQL_HOST、SQL_USER、SQL_PASSWORD、SQL_DB_NAME 只由平台透過 Cloud SQL Auth Proxy 提供。發布前以平台遷移工具執行 hub.sql，網站帳號禁止建表，不修改校園系統。

## 驗證

在 ../../.apcc-state/metrics 安裝 @electric-sql/pglite@0.6.4 後執行 node insights-test.mjs。測試只用本機記憶體 PostgreSQL 與隨機測試密碼。線上 capacity-check.mjs 的參數是已發布的 HTML 檔，僅讀首頁，最多 20 個同時請求。任何結果都不等於 Google 免費容量保證。

## 資料範圍

同意後才發送隨機瀏覽器識別碼、粗略裝置類別、功能與完整命中公開課號。識別碼經雜湊保存，活躍窗口 60 秒，台北日界。退出後停止發送，清除識別碼。回饋獨立送出，不存識別碼。請定期檢查回饋。使用者自行輸入的內容可能含個資，請勿公開。未授權不得清除統計與回饋。限流僅於單一程序有效，匿名事件不適用考核或獎勵。後台需防止未授權共用 Google 專案編輯權限。若需回復，還原上次已驗證的首頁、伺服器與套件清單，保留雲端資料表。
