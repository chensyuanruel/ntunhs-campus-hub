import {meetingOverlaps,periodsOf,weeksOverlap,type TimeMeeting} from "./course-time";
export type Meeting=TimeMeeting;
export type RuleCourse={id:string;name:string;termId:string;credits:number;capacity:number|null;selectedCount:number|null;prerequisiteId:string|null;meetings:Meeting[]};
export type PlannerRules={maxCredits:number;conflictMode:"block"|"warn";capacityMode:"block"|"warn";prerequisiteMode:"block"|"warn"};
export const defaultRules:PlannerRules={maxCredits:25,conflictMode:"block",capacityMode:"warn",prerequisiteMode:"warn"};
export const clock=(minute:number)=>`${Math.floor(minute/60)}`.padStart(2,"0")+":"+`${minute%60}`.padStart(2,"0");
export const weekNames=["日","一","二","三","四","五","六"];
export function overlaps(a:Meeting,b:Meeting){return meetingOverlaps(a,b);}
export function assessPlan(courses:RuleCourse[],termId:string,rules:PlannerRules,passedIds:Set<string>=new Set()){
 const errors:string[]=[],warnings:string[]=[];const seen=new Set<string>();
 for(const c of courses){
  if(seen.has(c.id))errors.push(`「${c.name}」重複加入。`);seen.add(c.id);
  if(c.termId!==termId)errors.push(`「${c.name}」不屬於此方案的學期。`);
  if(c.capacity!==null&&c.selectedCount!==null&&c.selectedCount>=c.capacity)(rules.capacityMode==="block"?errors:warnings).push(`「${c.name}」來源名額已滿；不影響校方名額。`);
  if(c.prerequisiteId&&!passedIds.has(c.prerequisiteId))(rules.prerequisiteMode==="block"?errors:warnings).push(`「${c.name}」的模擬先修條件尚未滿足。`);
  if(!c.meetings.length)warnings.push(`「${c.name}」尚未排定時間，無法檢查衝堂。`);
 }
 const totalCredits=courses.reduce((sum,c)=>sum+c.credits,0);
 if(totalCredits>rules.maxCredits)errors.push(`共 ${totalCredits} 學分，超過本站模擬上限 ${rules.maxCredits} 學分（非校方規定）。`);
 for(let i=0;i<courses.length;i++)for(let j=i+1;j<courses.length;j++){
  for(const a of courses[i].meetings)for(const b of courses[j].meetings){
   const hit=periodsOf(a).flatMap(x=>periodsOf(b).map(y=>({start:Math.max(x.startMinute,y.startMinute),end:Math.min(x.endMinute,y.endMinute)}))).find(w=>w.start<w.end);
   if(overlaps(a,b))(rules.conflictMode==="block"?errors:warnings).push(`「${courses[i].name}」與「${courses[j].name}」衝堂：星期${weekNames[a.weekday%7]} ${clock(hit!.start)}–${clock(hit!.end)}。`);
   else if(weeksOverlap(a,b)&&a.weekday===b.weekday&&a.campus!==b.campus&&!a.campus.includes("未列")&&!b.campus.includes("未列")&&(a.endMinute===b.startMinute||b.endMinute===a.startMinute))warnings.push(`「${courses[i].name}」與「${courses[j].name}」跨校區緊接上課，請留意交通時間。`);
  }
 }
 return {errors:[...new Set(errors)],warnings:[...new Set(warnings)],totalCredits};
}
