# NTUNHS Campus Hub：朋友連線部署準備方案

日期：2026-10-30，台北時間。

目前交付可供上線準備的原專案、部署設定與操作文件。你尚未選購網域或主機，本次沒有建立外部帳號、購買資源或公開網站，沒有可供朋友連線的正式網址。

## 1. 採用的架構

朋友的瀏覽器 → 自己的 HTTPS 網域 → Caddy → Next.js 網站 → 持久磁碟上的 SQLite。

使用一台支援 Docker Engine 與 Compose 的 Linux 主機，先維持單一網站實例。這可沿用目前資料庫與原有程式。若日後要多台網站同時執行，再另外規劃 PostgreSQL 遷移及負載驗證；本次沒有宣稱已完成 PostgreSQL 版本。

部署設定中的資料庫與備份使用 Docker named volumes，網站容器更新時保留資料。這符合 [Docker volumes 的持久化方式](https://docs.docker.com/engine/storage/volumes/)。HTTPS 由 Caddy 管理；網域 DNS 指向主機、80/443 可達及憑證目錄可持久寫入是其 [自動 HTTPS 的必要條件](https://caddyserver.com/docs/automatic-https)。

主機起始資源可先評估 2 vCPU、4 GB RAM 與至少40 GB持久磁碟；這是本專案的準備估算，尚未做遠端負載測試。費用、地區、續約與備份價格須在選定供應商後查核，本次不填未核實報價。

## 2. 你之後需要準備的資料

| 項目 | 用途 | 目前狀態 |
|---|---|---|
| 可用網域或子網域 | 朋友使用的固定 HTTPS 網址 | 尚未選定 |
| Linux 主機及固定公開 IP | 運行網站 | 尚未選定 |
| 主機存取方式 | 安裝及維護 Docker | 尚未建立 |
| 本站管理員名稱及新密碼 | 建立獨立本站身分 | 上線時透過隱藏輸入建立 |
| 備份另一份保存位置 | 主機故障時復原 | 尚未選定 |

不需要學校帳密、學校 Cookie、驗證碼或官方 SSO。

## 3. 已準備的檔案

| 檔案 | 作用 |
|---|---|
| `deploy/Dockerfile` | 在 Linux 容器中安裝鎖定依賴、產生 Prisma、正式建置，並用非 root 身分運行網站 |
| `deploy/compose.yaml` | 網站、Caddy、持久資料庫及備份 volumes；網站3000埠只在容器網路內開放 |
| `deploy/Caddyfile` | HTTPS 反向代理、保留串流、限制提交大小與基本回應標頭 |
| `deploy/private.env.example` | 網域與版本標記範本，沒有密碼 |
| `scripts/private-env.mjs` | 啟動前拒絕示範模式、錯誤網址、範例網域及錯誤持久資料庫路徑 |
| `scripts/init-private.ts` | 匯入真實公開課程與已核實服務入口，沒有示範帳號、作業、歷程或場地 |
| `scripts/bootstrap-admin.ts`、`deploy/admin-input.py` | 由標準輸入建立第一位獨立管理員，密碼不出現在命令列或輸出 |
| `scripts/backup-private.py` | 新備份驗證成功後才清理超過30天的自動備份 |
| `deploy/campus-backup.service`、`.timer` | 伺服器用的每日備份範本，目前未啟用 |
| `/api/health` | 只回報可用狀態，不回傳私人資料或資料庫路徑 |

網站採伺服器 Session、正式 Secure／HttpOnly／SameSite Cookie。正式模式不開放示範帳號切換。朋友使用獨立本站帳號，學生、教師與管理員權限仍由伺服器驗證。

## 4. 有主機後的部署步驟

以下命令供未來部署時使用，目前尚未對遠端執行。

先依 [Docker 官方安裝與正式環境文件](https://docs.docker.com/compose/how-tos/production/) 安裝 Docker Engine 與 Compose，將交付的原始碼放到 `/opt/ntunhs-campus-hub`。登入該主機，進入專案資料夾。

先準備設定檔：

```sh
cp deploy/private.env.example deploy/private.env
chmod 600 deploy/private.env
```

編輯 `deploy/private.env`：`SITE_HOST` 填入實際網域，`APP_VERSION` 填入本次版本標記。範例 `campus.example.com` 會被啟動檢查拒絕。將網域 A 紀錄指向主機；若設定 AAAA，也須確認它指向這台可用主機。開放網站80／443，主機管理入口依實際管理方式配置。

解析設定並建置映像：

```sh
docker compose --env-file deploy/private.env -f deploy/compose.yaml config --quiet
docker compose --env-file deploy/private.env -f deploy/compose.yaml build --pull app
```

在空的私人資料庫套用遷移及公開資料：

```sh
docker compose --env-file deploy/private.env -f deploy/compose.yaml run --rm --no-deps app npm run db:migrate
docker compose --env-file deploy/private.env -f deploy/compose.yaml run --rm --no-deps app npm run private:init
```

這裡使用 `private:init`。一般本機 `db:seed` 包含示範帳號與練習資料，正式初始化不會使用它。

由互動終端建立第一位獨立本站管理員：

```sh
python3 deploy/admin-input.py | docker compose --env-file deploy/private.env -f deploy/compose.yaml run --rm -T --no-deps app npm run private:admin
```

輸入本站帳號、顯示名稱及兩次新的本站密碼。密碼不會顯示；不會寫入命令列或設定檔。若已有有效的獨立管理員，初始化會拒絕覆寫。

驗證 Caddy 設定並啟動：

```sh
docker compose --env-file deploy/private.env -f deploy/compose.yaml run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker compose --env-file deploy/private.env -f deploy/compose.yaml up -d
docker compose --env-file deploy/private.env -f deploy/compose.yaml ps
```

以瀏覽器打開實際的 `https://你的網域`。進入「使用獨立本站帳號與密碼」登入。先檢查首頁、公開課程、健康狀態，再進行下列角色驗收。

## 5. 朋友帳號與測試教師

管理員在 `/admin` 建立獨立學生或教師帳號，帳號不需要學校學號或學校密碼。由持有人自行把本站登入資訊交給朋友；程式不會替你發訊息或寄信。朋友首次登入後可在個人偏好更新本站密碼。

教師須先被指派至公開課程，才有本站作業與審核權限。學生在課程詳情加入自己的本站學習清單；它與正式選課及規劃方案分開。教師停用前若有待審假單，管理員可先重新分配待審項目，保留時間軸。

公開課程是真實公開快照，所有本站作業、請假、採認、預約與回饋仍不送交學校。

## 6. 上線環境的實際驗收

上線前需在真正主機逐一確認：HTTPS 憑證可用、HTTP 導向 HTTPS、應用程式3000埠未直接對外、獨立密碼可登入、示範登入被拒絕、學生不能讀取別人私人紀錄、教師只能評閱所授課程、登出後 Session 失效、更新及重啟容器後資料保留。

也需從外部手機網路操作一次課程規劃、作業、逐課請假、預約及資料匯出，並完成該主機的備份還原演練。現在的本機測試不能代替這些實機驗收。

## 7. 備份與保留

手動建立並驗證備份：

```sh
docker compose --env-file deploy/private.env -f deploy/compose.yaml exec -T app python3 scripts/backup-private.py --directory /backups --keep-days 30
```

備份採 SQLite 一致性快照，檢查完整性、外鍵及逐表內容雜湊；新備份失敗時不清理舊檔。只清理符合本程式自動備份命名的過期檔案，保留其他檔案。備份檔權限600。

若主機採 systemd，可在確認專案路徑及 Docker 執行檔位置後，由持有人安裝 `deploy/campus-backup.service` 與 `.timer` 到系統服務目錄，啟用 timer。範本設定台北時間每日03:30後隨機延遲最多10分鐘，保留30天；本次沒有替你安裝或啟用任何排程。

資料與備份目前在同一台主機。持有人還應將已驗證備份另存一份到獨立位置並妥善保護；備份包含私人內容與密碼雜湊。帳號刪除不會改寫已存在的舊備份，依保留政策清理。

## 8. 復原與更新

需要復原時，先停止網站、保存當前資料庫，從指定備份建立新的還原檢查檔，通過腳本驗證後才替換正式檔，再啟動網站驗收。腳本拒絕覆寫已存在的目的檔案。不要覆寫執行中的資料庫。

更新程式前先做一次備份，為新版本設定新的 `APP_VERSION`、重建映像並更新容器。資料 volumes 必須保留；`down -v` 會刪除 volumes，不用於網站更新。若需要回退，應保留舊映像及相應備份；資料結構有更動時，須確認舊程式相容性，不能自動假定可逆遷移。

本套件不會自動把這台 Mac 的私人資料上傳。若要搬移現有資料，需另外核對備份、正式帳號對應及授權；本機資料仍保留原處。

## 9. 本次已驗證與未驗證

已在全新隔離資料庫驗證：migration、1,274門公開課程、0示範帳號／作業、第一位獨立管理員、拒絕重複初始化管理員、重跑初始化保留既有修改、備份與30天輪替、Compose設定解析，以及私人啟動條件檢查。

目前 Mac 上 Docker 引擎沒有運行，因此本次沒有執行 Linux 映像建置或容器內實機測試；Caddy憑證、DNS、遠端HTTPS、主機故障恢復及效能尚待有主機後驗證。這份文件是已備妥的部署方案，不是已部署成功的聲明。
