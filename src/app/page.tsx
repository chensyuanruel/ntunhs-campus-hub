import Link from "next/link";
import {Suspense} from "react";
import {HomeSummary} from "@/components/home-summary";

const modules = [
  { title: "課程學習", en: "Learning", icon: "01", text: "課表、學習進度與課程資訊，一目了然。", scope: "課程查詢、選課模擬與週課表已開放；學習工作區、作業、歷程與請假將逐步加入。" },
  { title: "校園公告", en: "Announcements", icon: "02", text: "掌握校園消息，不錯過每個重要通知。", scope: "預計提供公告分類與關鍵字搜尋。" },
  { title: "校園行事曆", en: "Calendar", icon: "03", text: "整合活動與重要日程，安排你的校園生活。", scope: "預計提供活動列表與日期篩選。" },
  { title: "校園地圖", en: "Campus map", icon: "04", text: "探索校園空間，找到下一個目的地。", scope: "預計提供校區、教室及服務據點資訊。" },
  { title: "圖書資源", en: "Library", icon: "05", text: "探索閱讀與研究資源，讓學習持續發生。", scope: "預計整理圖書館服務與資源導覽。" },
  { title: "場地預約", en: "Reservations", icon: "06", text: "認識可用空間，讓討論與活動更有效率。", scope: "預計提供模擬場地與預約流程，不會送出實際預約。" },
  { title: "生活服務", en: "Campus life", icon: "07", text: "交通、餐飲與生活資訊，陪伴校園每一天。", scope: "預計整理校園生活常用資訊。" },
  { title: "意見回饋", en: "Feedback", icon: "08", text: "讓想法被看見，一起打造更好的校園體驗。", scope: "預計提供模擬回饋表單，不會傳送至校方。" },
];

export default function Home() {
  return (
    <>
      <header className="site-header wrap">
        <a className="brand" href="#"><span className="brand-mark" aria-hidden="true">N<span>↗</span></span><span>NTUNHS <strong>Campus Hub</strong><small>北護智慧校園整合平台</small></span></a>
        <nav aria-label="主要導覽"><a href="#modules">探索服務</a><a href="#news">校園動態</a><a href="#about">關於平台</a><Link href="/login">本站登入</Link></nav>
      </header>
      <main id="main">
        <section className="hero wrap" aria-labelledby="hero-title">
          <div className="hero-copy"><p className="eyebrow">YOUR CAMPUS, CONNECTED.</p><h1 id="hero-title">校園大小事，<br /><span>從這裡開始。</span></h1><p className="intro">歡迎來到 NTUNHS Campus Hub。<br />把學習、資訊與生活連在一起，探索屬於你的北護日常。</p><a className="button" href="#modules">探索八大服務 <span aria-hidden="true">↗</span></a><p className="hero-note">非官方私人測試平台 · 公開課程與本站測試操作分開標示</p></div>
          <div className="hero-art" aria-label="校園生活概念插畫"><div className="art-orbit" /><div className="art-sun" /><div className="art-label">A BETTER CAMPUS DAY</div><div className="building"><span /><span /><span /><span /><span /><span /><span /><span /><span /></div><div className="art-ground" /><div className="art-card"><span aria-hidden="true">✦</span><div>讓每一天，都更有方向<small>LEARN · CONNECT · GROW</small></div></div><span className="art-caption">NTUNHS / CAMPUS HUB</span></div>
        </section>
        <Suspense fallback={<p className="wrap hint">正在載入今日摘要…</p>}><HomeSummary/></Suspense>
        <section className="services wrap" id="modules" aria-labelledby="modules-title"><div className="section-heading"><div><p className="eyebrow">EXPLORE THE HUB</p><h2 id="modules-title">你的校園服務入口</h2></div><p>八大模組，串起校園每一刻。<br />點擊卡片進入服務。</p></div><p className="module-note">八大服務可從下方進入；校方公開資料與本站模擬內容分別標示。</p><div className="module-grid">{modules.map((module,index) => <Link className="module-card" href={["/learning","/announcements","/calendar","/map","/library","/reservations","/life","/feedback"][index]} key={module.icon}><div className="card-top"><span className="module-number">{module.icon}</span><span className="card-arrow" aria-hidden="true">↗</span></div><span className="module-en">{module.en}</span><h3>{module.title}</h3><p>{module.text}</p><span className="status">進入服務 →</span></Link>)}</div></section>
        <section className="news wrap" id="news" aria-labelledby="news-title"><div className="section-heading"><div><p className="eyebrow">CAMPUS JOURNAL</p><h2 id="news-title">校園生活提案</h2></div><span className="sample-label">模擬內容</span></div><div className="news-grid"><article><span className="news-tag">學習靈感</span><h3>為新的一週，留一點學習空間</h3><p>從整理課表開始，規劃適合自己的學習節奏。</p></article><article><span className="news-tag">探索校園</span><h3>發現日常路線之外的風景</h3><p>認識校園空間與服務，讓每次出發更有方向。</p></article><article><span className="news-tag">平台筆記</span><h3>一個入口，更多校園可能</h3><p>本平台為專題概念展示，資料僅儲存於本站，不送交校方。</p></article></div></section>
        <section className="about wrap" id="about"><span className="eyebrow">MADE FOR CAMPUS LIFE</span><h2>讓資訊更靠近，讓生活更從容。</h2><p>NTUNHS Campus Hub 北護智慧校園整合平台為非官方專題展示，<br />校方公開課程以附日期的快照呈現；選課與學務操作僅為本站模擬。實際校務資訊請以校方公告為準。</p><a href="#modules">回到服務入口 ↑</a></section>
      </main>
      <footer className="wrap"><span>NTUNHS Campus Hub</span><p>非官方專題展示 · 模擬資料 · 無校方系統串接</p></footer>
    </>
  );
}
