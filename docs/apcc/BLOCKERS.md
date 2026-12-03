# 阻礙與需要決策
1 HIGH：CI/CD、Secrets及正式發布策略需擁有者批准具體PR後啟用。未繞過。
2 HIGH：PR1虛假校方成功訊息、localStorage隔離與假別相容性未修；不得自動合併。
3 HIGH：dependency audit 1 critical/3 high；需另提安全升級及測試方案，不以關閉檢查發布。
4 完整系統需持久磁碟SQLite主機及HTTPS，未有遠端Staging／Production，不擅自購買或改DB。
5 尚無持續AI runtime；未使用付費API。無24小時AI。
6 Branch protection/API完整權限尚未核實，限制自動合併。
7 私人控制中心雲端R2/登入/同步需部署後實際驗收；本機通過不能代替雲端PASS。
