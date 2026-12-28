import {calendarIcs} from '../../src/lib/calendar-export';
import {parseWeeks,meetingOverlaps,meetingOccurrences} from '../../src/lib/course-time';
import {parseCourseImport,CATALOG_PERIODS} from '../../src/lib/course-import';
import snapshot from '../dist/courses.json';

const $=id=>document.getElementById(id);
const days='日一二三四五六日';
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const normal=s=>s.normalize('NFKC').replace(/\s/g,'').toLowerCase();
const escapeText=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const spring=snapshot.term==='1152';
$('term'+snapshot.term).setAttribute('aria-current','page');
const activePlanTerm=$('plan'+snapshot.term);
activePlanTerm.setAttribute('aria-current','page');
activePlanTerm.removeAttribute('href');
$('planTerm').textContent=snapshot.termLabel;
const asOf=new Date(snapshot.verifiedAt).toLocaleDateString('zh-TW',{timeZone:'Asia/Taipei'});
$('asOf').textContent=snapshot.termLabel+' · '+asOf+' 公開快照 · '+snapshot.courseCount.toLocaleString('zh-TW')+' 門';
if(spring)$('q').placeholder='課名、老師或課號，例如 人工智慧';
// 115 學年度行事曆第 2 頁，第二學期第一週從 2/14（日）算起。
const semester=spring?{
 name:'115-2',startAt:'2027-02-15T00:00:00+08:00',endAt:'2027-06-19T23:59:59+08:00',
 weekStartAt:'2027-02-14T00:00:00+08:00',
 excludedDatesJson:JSON.stringify(['2027-02-28','2027-03-01','2027-04-04','2027-04-05','2027-04-06','2027-04-30','2027-05-01','2027-06-09'])
}:{name:'115-1',startAt:'2026-09-07T00:00:00+08:00',endAt:'2027-01-09T23:59:59+08:00',weekStartAt:'2026-09-06T00:00:00+08:00',excludedDatesJson:JSON.stringify(['2026-09-25','2026-09-28','2026-10-09','2026-10-10','2026-10-26','2026-12-25','2026-12-31','2027-01-01'])};
const storageKey=spring?'ntunhs.public.workshop.v1.1152':'ntunhs.public.workshop.v1';
function storageWarning(){$('storage').textContent='瀏覽器未允許儲存，重新整理後可能遺失試排。';}
let state={plan:[],stars:[],locals:[]};
try {
 const data=JSON.parse(localStorage.getItem(storageKey));
 if(data&&['plan','stars','locals'].every(k=>Array.isArray(data[k]))) state=data;
} catch{storageWarning();}
let limit=12,desired=new Set(),preview=[],timer;
function flash(s){$('flash').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('flash').textContent='',3200);}
function prepare(c) {
 const weeks=parseWeeks(c.weeksText)||[];
 const meetings=c.schedules.filter(m=>weeks.length&&m.periods.length).map((m,i)=>({
  ...m,id:'meeting'+i,campus:'北護',room:m.room||'待確認',weeksJson:JSON.stringify(weeks),periodsJson:JSON.stringify(m.periods),
  startMinute:m.periods[0].startMinute,endMinute:m.periods.at(-1).endMinute,
 }));
 return {...c,id:c.code,meetings,weeks,sourceTeachers:c.teachers,search:normal([c.name,c.code,c.subjectCode,c.teachers,c.department,c.className].join(' '))};
}
const original=snapshot.courses.map(prepare);
let courses,byId;
function rebuild(){
 courses=[...state.locals.map(prepare),...original];
 byId=new Map(courses.map(c=>[c.id,c]));
 const old=$('dept').value;
 $('dept').replaceChildren(new Option('所有系所',''));
 for(const name of new Set(courses.map(c=>c.department)))$('dept').add(new Option(name,name));
 $('dept').value=old;
 for(const key of ['grade','credits']){
  const select=$(key==='credits'?'filterCredits':key),previous=select.value;
  select.options.length=1;
  const values=courses.map(c=>c[key]).filter(v=>v!=null&&v!=='').map(String);
  for(const v of [...new Set(values)].sort((a,b)=>a-b))select.add(new Option(v+(key==='grade'?' 年級':' 學分'),v));
  select.value=previous;
  if(select.selectedIndex<0)select.selectedIndex=0;
 }
}
const chosen=()=>state.plan.map(k=>byId.get(k)).filter(Boolean);
const overlaps=(a,b)=>a.meetings.some(x=>b.meetings.some(y=>meetingOverlaps(x,y)));
const conflicts=c=>chosen().filter(b=>c.id!==b.id&&overlaps(c,b));
const isOn=id=>$(id).getAttribute('aria-pressed')==='true';
function times(c){return c.meetings.map(m=>'週'+days[m.weekday]+' '+m.periods.map(p=>p.period).join('、')+' 節 · '+m.room).join(' ／ ')||'時間或週次未定';}
function card(c,admin=false) {
 const added=state.plan.includes(c.id),fav=state.stars.includes(c.id);
 return '<article data-id="'+escapeText(c.id)+'"><div class="row"><span class="code">'+escapeText(c.code)+'</span><span class="pill">'+escapeText(c.credits)+' 學分</span></div><h3>'+escapeText(c.name)+'</h3><span class="meta">'+escapeText(c.teachers||'授課教師待確認')+'</span><strong>'+escapeText(times(c))+'</strong><details><summary>課程資訊</summary>'+escapeText([c.department,c.className,c.courseType,c.weeksText,c.notes].filter(Boolean).join(' · '))+'<br><button data-act="library">查館藏</button>'+c.meetings.map(m=>'<button data-act="map" data-room="'+escapeText(m.room)+'">'+escapeText(m.room)+' 導航</button>').join('')+'</details><div class="row">'+
 (admin?'<button data-act="edit">編輯</button><button class="danger" data-act="archive">下架</button>':
 '<button data-act="star" aria-pressed="'+fav+'">'+(fav?'★ 已收藏':'☆ 收藏')+'</button><button class="'+(added?'secondary':'main')+'" data-act="toggle">'+(added?'移除試排':'加入試排')+'</button>')+'</div></article>';
}
const criteria=[...document.querySelectorAll('.criteria select,.criteria input')];
for(let d=1;d<=7;d++)$('weekday').add(new Option('星期'+days[d],d));
function advancedFilter(){
 const {grade,weekday,filterCredits:credits,kind,seats}=Object.fromEntries(criteria.map(el=>[el.id,el.value]));
 const start=$('fromTime').valueAsNumber/60000,end=$('toTime').valueAsNumber/60000;
 const invalid=start>=end;
 const count=criteria.filter(el=>el.value).length;
 $('advancedCount').textContent=count?'· 已套用 '+count+' 項':'';
 const known=c=>Number.isFinite(c.capacity)&&Number.isFinite(c.selectedCount);
 const noSeats=seats==='open'&&!courses.some(known);
 $('filterHint').textContent=invalid?'時段終點須晚於起點。':noSeats?'公開資料未提供完整名額，無法確認剩餘名額。請改選「全部課程」。':'時段與任一堂課重疊即符合。公開課程未公布名額上限。';
 return c=>!invalid&&(!grade||String(c.grade)===grade)&&(!credits||String(c.credits)===credits)&&
  (!kind||c.courseType?.includes(kind))&&
  (!seats||(seats==='unknown'?!known(c):known(c)&&c.selectedCount<c.capacity))&&
  ((!weekday&&isNaN(start)&&isNaN(end))||c.meetings.some(m=>(!weekday||m.weekday===Number(weekday))&&
   m.periods.some(p=>(isNaN(start)||p.endMinute>start)&&(isNaN(end)||p.startMinute<end))));
}
function search(reset=true) {
 const accepts=advancedFilter();
 if(reset)limit=12;
 const q=normal($('q').value),dept=$('dept').value;
 const matches=courses.filter(c=>q&&c.search.includes(q));
 const fuzzy=q.length>=3&&!matches.length;
 $('suggest').replaceChildren(...[...new Set(matches.slice(0,12).map(c=>c.name))].map(n=>new Option(n,n)));
 const found=courses.filter(c=>(!q||c.search.includes(q)||(fuzzy&&similar(normal(c.name),q)))&&(!dept||dept===c.department)&&accepts(c)&&
 (!isOn('saved')||state.stars.includes(c.id))&&
 (!slot||c.meetings.some(m=>(!slot.week||meetingOccurrences(m,semester).some(o=>o.week===slot.week))&&m.periods.some(p=>m.weekday+'-'+p.period===slot.key)))&&
 (!desired.size||c.meetings.length&&c.meetings.every(m=>m.periods.every(p=>desired.has(m.weekday+'-'+p.period))))&&
 (!isOn('available')||c.meetings.length&&!state.plan.includes(c.id)&&!conflicts(c).length));
 $('total').textContent=(fuzzy?'近似搜尋 · ':'')+'找到 '+found.length.toLocaleString('zh-TW')+' 門課程';
 $('cards').innerHTML=found.slice(0,limit).map(c=>card(c)).join('')||'<p>沒有符合的課程，請減少條件或清除篩選。</p>';
 $('more').hidden=limit>=found.length;
}
function renderPlan(){
 const week=Number($('week').value),list=chosen();
 const total=list.reduce((n,c)=>n+c.credits,0);
 $('credits').textContent=list.length+' 門課 · '+total+' 學分';
 $('summary').textContent='試排 '+list.length+' 門 · '+total+' 學分 →';
 $('count').textContent=list.length;
 $('ics').disabled=$('simulate').disabled=!list.length;
 $('copy').value=list.map(c=>c.code+' '+c.name).join('\n');
 const rows=list.flatMap(c=>c.meetings.length?c.meetings.filter(m=>!week||meetingOccurrences(m,semester).some(o=>o.week===week)).map(m=>({c,m})):week?[]:[{c}]);
 rows.sort((a,b)=>(a.m?.weekday??9)-(b.m?.weekday??9)||(a.m?.startMinute??0)-(b.m?.startMinute??0));
 drawWeek(rows);
 $('planList').innerHTML=rows.map(({c,m})=>'<div class="paper row" data-id="'+escapeText(c.id)+'"><div><b>'+escapeText(c.name)+'</b><br>'+escapeText(m?'週'+days[m.weekday]+' '+m.periods.map(p=>clock(p.startMinute)+'–'+clock(p.endMinute)).join('、')+' · '+m.room:'時間未定')+'</div><button data-act="toggle">移除試排</button></div>').join('')||'<p>尚無課程，請回到找課程或切換週次。</p>';
}
function refresh(save=true){
 if(save)try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{storageWarning();}
 $('outcome').replaceChildren();
 $('locals').innerHTML=courses.slice(0,state.locals.length).map(c=>card(c,true)).join('')||'<p>尚未匯入示範課程。</p>';
 $('localFind').value='';search(false);renderPlan();
}
function applyCourse(c,remove=[]){$('reason').hidden=true;
 state.plan=state.plan.filter(k=>!remove.includes(k));
 if(!remove.includes(c.id))state.plan.push(c.id);
 refresh();flash(remove.includes(c.id)?'已移除試排':'已加入「'+c.name+'」');
}
function switchView(view){
 showDesk(view);
 for(const id of ['browse','plan','admin','guide'])$(id).hidden=id!==view;
 for(const btn of document.querySelectorAll('nav button'))btn.setAttribute('aria-pressed',String(btn.dataset.view===view));
 window.scrollTo(0,0);
}
const header='code,name,departmentId,credits,weekday,periods,weeks,room';
$('csv').value=header+'\nDEMO-01,健康資料分析,資訊管理系,2,3,3-4,1-18,F601';
document.addEventListener('click',e=>{
 const btn=e.target.closest('button');
 if(!btn)return;
 if(btn.dataset.view)return switchView(btn.dataset.view);
 const parent=btn.closest('[data-id]');
 if(!parent)return;
 const id=parent.dataset.id,c=byId.get(id);
 if(btn.dataset.act==='library'){switchView('books');$('bookQuery').value=c.name;$('bookQuery').oninput();return;}
 if(btn.dataset.act==='map'){switchView('guide');$('room').value=btn.dataset.room;locateRoom();return;}
 if(btn.dataset.act==='toggle'){
   if(state.plan.includes(id))return applyCourse(c,[id]);
   const hit=conflicts(c);
   if(!hit.length)return applyCourse(c);
   $('conflicts').textContent='加入「'+c.name+'」將移除 '+hit.map(x=>'「'+x.name+'」'+times(x)).join('、')+'。';
   $('replace').onclick=()=>{$('confirm').close();applyCourse(c,hit.map(x=>x.id));};
   $('confirm').showModal();
 }else if(btn.dataset.act==='star'){
   state.stars=state.stars.includes(id)?state.stars.filter(k=>k!==id):[...state.stars,id];refresh();
 }else if(btn.dataset.act==='edit'){
   $('csv').value=header+'\n'+c.csv;invalidate();$('csv').focus();
 }else if(btn.dataset.act==='archive'&&confirm('下架此示範課程並從本機試排移除？')){
   audit('下架 '+id);state.locals=state.locals.filter(x=>x.code!==id);state.plan=state.plan.filter(k=>k!==id);state.stars=state.stars.filter(k=>k!==id);
   rebuild();invalidate();refresh();
 }
});
$('keep').onclick=()=>$('confirm').close();
$('q').oninput=()=>search();
for(const el of criteria)el.oninput=()=>search();
$('more').onclick=()=>{limit+=12;search(false);};
for(const id of ['available','saved'])$(id).onclick=()=>{$(id).setAttribute('aria-pressed',String(!isOn(id)));search();};
$('week').onchange=renderPlan;
$('reset').onclick=()=>{
 for(const el of criteria)el.value='';
 $('q').value='';slot=null;desired.clear();$('when').textContent='依空堂找課';
 for(const id of ['available','saved'])$(id).setAttribute('aria-pressed','false');search();
};
$('when').onclick=()=>{
 $('slots').replaceChildren();
 for(const name of '一二三四五六日'){const b=document.createElement('b');b.textContent=name;$('slots').append(b);}
 for(let p=1;p<=14;p++)for(let d=1;d<=7;d++){
  const key=d+'-'+p,b=document.createElement('button');
  b.dataset.slot=key;b.textContent=p;b.setAttribute('aria-label','星期'+days[d]+'第'+p+'節');b.setAttribute('aria-pressed',String(desired.has(key)));
  b.onclick=()=>b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')==='false'));$('slots').append(b);
 }
 $('picker').showModal();
};
$('cancel').onclick=()=>$('picker').close();
$('apply').onclick=()=>{
 slot=null;desired=new Set(Array.from(document.querySelectorAll('#slots [aria-pressed=true]'),b=>b.dataset.slot));
 $('when').textContent=desired.size?'空堂 '+desired.size+' 格':'依空堂找課';$('picker').close();search();
};
$('simulate').onclick=()=>{
 const result=chosen().map(c=>c.name+' · '+(!c.meetings.length?'時段待確認':conflicts(c).length?'衝堂':'試排通過'));
 $('outcome').innerHTML='<div class="notice"><strong>模擬結果 · 未送交校方</strong><p>只檢查上課時間，名額與資格須另行核對。</p>'+result.map(s=>'<div>'+escapeText(s)+'</div>').join('')+'</div>';
};
$('ics').onclick=()=>{
 const content=calendarIcs({id:'public',name:'北護試排',status:'draft',term:semester,items:chosen().map(course=>({course}))});
 if(!content.includes('BEGIN:VEVENT'))return flash('請先加入有上課時間的課程。');
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}));link.download='北護試排-'+semester.name+'.ics';document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 $('outcome').innerHTML='<div class="notice">請用電腦開啟 <a href="https://calendar.google.com/calendar/r/settings/export" target="_blank" rel="noopener noreferrer">Google 日曆匯入頁面 ↗</a>，選擇北護試排-'+semester.name+'.ics 與目標日曆。匯入後不會自動同步，時段未定的課程會略過。</div>';
};
function invalidate(){preview=[];$('review').textContent='';$('publish').disabled=true;}
$('csv').oninput=invalidate;
$('preview').onclick=()=>{
 invalidate();
 try{
 const seen=new Set(original.map(c=>c.code));
 const rows=parseCourseImport($('csv').value,'csv');
 if(!rows.length||rows.length>50)throw Error('請提供 1 至 50 筆課程。');
 const parsed=rows.map((r,i)=>{
  const m=r.meetings?.[0];
  if(!m||!r.name||!r.departmentId||!/^DEMO-[A-Za-z0-9-]{1,24}$/.test(r.code)||seen.has(r.code)||!(r.credits>=0&&r.credits<=25)||!Number.isInteger(m.weekday)||m.weekday<1||m.weekday>7)
   throw Error('第 '+(i+1)+' 筆無效。請用不重複的 DEMO- 課號，確認課名、系所、學分和星期。');
  seen.add(r.code);
  const csv=[r.code,r.name,r.departmentId,r.credits,m.weekday,m.periods.join(';'),m.weeks.join(';'),m.room].map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',');
  return {csv,code:r.code,name:r.name,department:r.departmentId,credits:r.credits,teachers:'示範課程',weeksText:'第'+m.weeks.join(',')+'週',schedules:[{room:m.room,weekday:m.weekday,periods:m.periods.map(period=>({period,startMinute:CATALOG_PERIODS[period-1][0],endMinute:CATALOG_PERIODS[period-1][1]}))}]};
 });
 preview=parsed;$('review').textContent=parsed.map(c=>(byId.has(c.code)?'更新':'新增')+' '+c.code+' '+c.name+' · '+times(prepare(c))).join(' ／ ');$('publish').disabled=false;
 }catch(e){$('review').textContent=e.message;}
};
$('publish').onclick=()=>{
 if(!preview.length)return;
 const ids=new Set(preview.map(c=>c.code));
 const next=[...preview,...state.locals.filter(c=>!ids.has(c.code))];
 const plans=chosen().map(c=>ids.has(c.code)?prepare(next.find(n=>n.code===c.code)):c);
 if(plans.some((a,i)=>plans.slice(i+1).some(b=>overlaps(a,b)))){$('review').textContent='變更會造成現有試排衝堂，請先調整試排。';return;}
 audit('發布 '+[...ids].join('、'));state.locals=next;invalidate();rebuild();refresh();$('review').textContent='已發布至本機示範目錄。';
};
for(let i=1;i<=18;i++)$('week').add(new Option('第 '+i+' 週',String(i)));

import {campus,roomBuilding,campusRoute,positionStart} from '../../src/lib/campus-routing';
let slot=null,start=campus.starts[0].id;
function drawWeek(rows){
 const grid=$('grid');
 grid.innerHTML='<b>節</b>'+Array.from('一二三四五六日',d=>'<b>'+d+'</b>').join('');
 CATALOG_PERIODS.forEach(([time],i)=>{
  grid.insertAdjacentHTML('beforeend','<div>'+(i+1)+'<small>'+clock(time)+'</small></div>');
  for(let d=1;d<=7;d++){
   const cell=document.createElement('div');
   const hits=rows.filter(({m})=>m?.weekday===d&&m.periods.some(p=>+p.period===i+1));
   for(const hit of hits.length?hits:[null]){
    const b=document.createElement('button'),label='週'+days[d]+'第'+(i+1)+'節';
    b.style.width='100%';
    b.textContent=hit?hit.c.name+' '+hit.m.room:'＋';
    b.className=hit?'full':'free';
    b.setAttribute('aria-label',label+(hit?' 導航 '+b.textContent:' 查課'));
    b.onclick=()=>{
     if(hit){switchView('guide');$('room').value=hit.m.room;locateRoom();return;}
     $('reset').click();
     slot={key:d+'-'+(i+1),week:+$('week').value};
     $('when').textContent=label+(slot.week?' · 第'+slot.week+'週':'');
     switchView('browse');search();$('total').scrollIntoView({block:'center'});
    };
    cell.append(b);
   }
   grid.append(cell);
  }
 });
}
const xy=p=>[(p.lon-campus.bounds.west)*200000,(campus.bounds.north-p.lat)*220000].join(',');
function drawRoute(animate=false){
 $('drawing').replaceChildren();
 if(!$('building').value){$('route').textContent='請選擇建物。';return;}
 try{
  const r=campusRoute(start,$('building').value);
  $('route').textContent=(start===campus.starts[0].id?'北側入口':'定位附近步道')+' → '+r.building.name+' · 約 '+r.distance+' 公尺，步行 '+r.minutes+' 分鐘。'+r.steps.join(' → ');
  const path='M'+r.points.map(xy).join(' L');
  $('drawing').innerHTML='<svg viewBox="0 0 980 550" role="img" aria-label="校園步行路線">'+
   campus.roads.map(road=>'<path stroke="#b5c9c3" stroke-width="5" d="'+road.segments.map(([a,b])=>'M'+xy(campus.nodes[a])+' L'+xy(campus.nodes[b])).join(' ')+'"/>').join('')+
   campus.buildings.map(b=>'<polygon fill="'+(r.building.id===b.id?'#ffbc68':'#bdd5e1')+'" points="'+b.polygon.map(xy).join(' ')+'"/>').join('')+
   '<path d="'+path+'" fill="none" stroke="#08736d" stroke-width="9" stroke-linecap="round"/>'+
   campus.buildings.map(b=>'<text transform="translate('+xy(b.center)+')" text-anchor="middle" font-size="22" font-weight="bold">'+escapeText(b.name.replace('國立臺北護理健康大學',''))+'</text>').join('')+
   '<circle fill="#c53540" r="12" transform="translate('+xy(r.points.at(-1))+')"/><circle fill="#1462df" stroke="white" stroke-width="4" r="14">'+(animate?'<animateMotion dur="6s" fill="freeze" path="'+path+'"/>':'<set attributeName="transform" to="translate('+xy(r.points[0])+')"/>')+'</circle></svg>';
 }catch(e){$('route').textContent=e.message;}
}
function locateRoom(){
 const b=roomBuilding($('room').value);
 $('building').value=b?.id||'';
 $('hint').textContent=b?'教室位於'+b.name:'尚未確認此教室，請手動選擇目的地。';
 drawRoute();
}
for(const b of campus.buildings)$('building').add(new Option(b.name,b.id));
for(const code of campus.roomCodes)$('rooms').append(new Option(code,code));
$('room').oninput=locateRoom;
$('building').onchange=()=>{$('room').value=$('hint').textContent='';drawRoute();};
$('play').onclick=()=>drawRoute(true);
$('gate').onclick=()=>{start=campus.starts[0].id;$('hint').textContent='';drawRoute();};
$('gps').onclick=()=>{
 const fail=()=>{$('hint').textContent='無法定位，請允許定位或使用北側入口。';};
 if(!navigator.geolocation)return fail();
 $('hint').textContent='定位中…';
 navigator.geolocation.getCurrentPosition(({coords})=>{
  try{start=positionStart({lat:coords.latitude,lon:coords.longitude,accuracy:coords.accuracy}).id;$('hint').textContent='定位成功';drawRoute();}
  catch(e){$('hint').textContent=e.message;}
 },fail,{timeout:10000,enableHighAccuracy:true});
};

import {recommend} from './planner';
import {createDesk} from './workspace';
function similar(a,b){
 if(Math.abs(a.length-b.length)>1)return false;
 if(a.length<b.length)return similar(b,a);
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a.slice(i+1)===b.slice(i+Number(a.length===b.length));
 return true;
}
$('localFind').oninput=()=>{for(const item of $('locals').children)item.hidden=!normal(item.textContent).includes(normal($('localFind').value));};
const {showDesk,audit}=createDesk({term:semester.name,$,escapeText,chosen,times,switchView,flash});
drawRoute();rebuild();refresh(false);
if(new URLSearchParams(location.search).get('view')==='plan')switchView('plan');
for(const major of [...new Set(original.map(c=>c.department))].sort((a,b)=>a.localeCompare(b,'zh-TW')))$('major').add(new Option(major,major));
$('major').value='資訊管理系日間部四技';
$('major').onchange=()=>{
 $('year').replaceChildren();
 for(const grade of [...new Set(original.filter(c=>c.department===$('major').value).map(c=>c.grade))].sort())$('year').add(new Option(grade+' 年級',grade));
};
$('major').onchange();
$('auto').onclick=()=>{
 const cap=+$('cap').value;
 if(!Number.isInteger(cap)||cap<1||cap>35){$('why').textContent='請填入 1 至 35 的整數。';return;}
 const pool=original.filter(c=>c.department===$('major').value&&c.grade===$('year').value);
 const rec=recommend(pool,chosen(),cap,$('pref').value,overlaps,state.stars);
 if(!rec.length){$('why').textContent='沒有可再加入的課，請檢查學分上限、現有時段或選擇其他年級。';return;}
 const before=[...state.plan];
 state.plan.push(...rec.map(c=>c.id));$('week').value='0';refresh();switchView('plan');
 $('why').textContent='';$('reason').hidden=false;
 $('reason').textContent=$('major').value+' '+$('year').value+' 年級 · 新增 '+rec.length+' 門，其中必修 '+rec.filter(c=>/必修/.test(c.courseType)).length+' 門 · '+$('pref').selectedOptions[0].text+'。偏好非硬性限制，請核對早課、班別及資格。 ';
 const undo=document.createElement('button');undo.textContent='復原排課';
 undo.onclick=()=>{state.plan=before.filter(id=>byId.has(id));$('reason').hidden=true;refresh();};
 $('reason').append(undo);
};

import {startInsights} from './insights';
if(location.protocol!=='file:')startInsights($,original,normal);
