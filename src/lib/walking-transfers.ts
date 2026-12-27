import {campusRoute,nearestNode,roomBuilding} from './campus-routing';
import {meetingOccurrences,periodsOf,weeksOf,type TimeMeeting,type TimeTerm} from './course-time';

export type TransferCourse={id:string;name:string;scheduleVerified?:boolean;meetings:TimeMeeting[]};
export type WalkingTransfer={key:string;weekday:number;weeks:number[];from:string;to:string;fromRoom:string;toRoom:string;gapMinutes:number;walkMinutes:number|null;distance:number|null;status:'OK'|'TIGHT'|'UNKNOWN'|'OVERLAP';reason:string};

export function walkingTransfers(courses:TransferCourse[],selectedWeek=0,term?:TimeTerm){
 const results=new Map<string,WalkingTransfer>();
 const schedules=courses.filter(c=>c.scheduleVerified!==false).flatMap(course=>course.meetings.flatMap(meeting=>{try{if(!meeting.weeksJson)return [];const weeks=weeksOf(meeting);if(!Array.isArray(weeks)||!weeks.length||weeks.some(w=>!Number.isInteger(w)||w<1||w>18))return [];return [{course,meeting,weeks:new Set(term?meetingOccurrences(meeting,term).map(o=>o.week):weeks)}];}catch{return [];}}));
 for(const week of selectedWeek?[selectedWeek]:Array.from({length:18},(_,i)=>i+1))for(let day=1;day<=7;day++){
  const slots=schedules.filter(s=>s.meeting.weekday===day&&s.weeks.has(week)).flatMap(s=>periodsOf(s.meeting).map(period=>({...s,...period}))).sort((a,b)=>a.startMinute-b.startMinute||a.endMinute-b.endMinute);
  for(let i=1;i<slots.length;i++){
   const before=slots[i-1],after=slots[i];if(before.course.id===after.course.id)continue;
   const key=[before.course.id,after.course.id,day,before.endMinute,after.startMinute,before.meeting.room,after.meeting.room].join(':');
   const prior=results.get(key);if(prior){prior.weeks.push(week);continue;}
   const gapMinutes=after.startMinute-before.endMinute;
   let status:WalkingTransfer['status']='UNKNOWN',reason='教室或校區未收錄，無法推算步行時間。',walkMinutes:number|null=null,distance:number|null=null;
   const from=roomBuilding(before.meeting.room),to=roomBuilding(after.meeting.room);
   if(gapMinutes<0){status='OVERLAP';reason='兩門課的授課時段重疊，請先處理衝堂。';}
   else if(from&&to&&!/城區|城中|校外/.test(before.meeting.campus+after.meeting.campus)){
    if(from.id===to.id){walkMinutes=0;distance=0;status='UNKNOWN';reason='同一建物；樓層與教室間移動尚未核實。';}
    else try{const route=campusRoute(nearestNode(from.center).id,to.id);distance=route.distance;walkMinutes=route.minutes;status=gapMinutes<walkMinutes+2?'TIGHT':'OK';reason=status==='TIGHT'?'間隔短於步道估計時間加2分鐘緩衝，可能趕不及。':'未發現步道時間不足；仍需預留進出建物與樓層時間。';}catch{reason='兩棟建物間缺少可靠連通路段，請依現場確認。';}
   }
   results.set(key,{key,weekday:day,weeks:[week],from:before.course.name,to:after.course.name,fromRoom:before.meeting.room,toRoom:after.meeting.room,gapMinutes,walkMinutes,distance,status,reason});
  }
 }
 return [...results.values()];
}
