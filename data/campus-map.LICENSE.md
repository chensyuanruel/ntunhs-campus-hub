# 校本部步行地圖資料

最後查核：2026-12-14，Asia/Taipei。

`campus-map.json` 的校園邊界、建物及步道路網取自 © OpenStreetMap contributors，依 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 分享。本衍生資料庫以同一 ODbL 1.0 授權；來源與署名亦顯示在網站地圖下方。[OpenStreetMap 版權說明](https://www.openstreetmap.org/copyright)。本檔授權只涵蓋地圖資料，不改變網站其他程式或第三方內容的授權。

來源為公開唯讀 API：`https://api.openstreetmap.org/api/0.6/map?bbox=121.518,25.115,121.522,25.1205`；校園邊界 way 258892621。衍生資料只保存公開地理座標、物件 ID、建物名稱及已連通道路，不保存 OSM 貢獻者帳號、變更集或使用者定位。

處理方式：排除禁止通行／私人／禁止步行路段，取最大連通路網；沒有補畫不存在的連接線。路線為已收錄步道上的最短路徑，建物附近步道不是經校方核實的出入口，不提供樓層、即時封路或無障礙導航保證。

教室對照另參考[校方校園地圖](https://www.ntunhs.edu.tw/p/404-1000-341.php?Lang=zh-tw)、[資訊教室說明](https://cc.ntunhs.edu.tw/p/403-1001-58-1.php?Lang=zh-tw)與本倉庫公開課程快照。只接受來源實際列出的教室代碼，不推測其他代碼。
