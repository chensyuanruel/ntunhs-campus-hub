import {meetingOccurrences,type TimeTerm} from "./course-time";
import { NOTICE } from "./constants";
import type { Meeting } from "./planner-rules";
export type ExportPlan={id:string;name:string;status:string;term:TimeTerm&{name:string};items:{course:{id:string;code:string;name:string;credits:number;sourceTeachers?:string;meetings:(Meeting&{id:string})[];teaching:{teacher:{displayName:string}}[]}}[]};
const offset=8*3600*1000;
export function escapeIcs(value:string){return value.replace(/\\/g,"\\\\").replace(/\r\n|\r|\n/g,"\\n").replace(/;/g,"\\;").replace(/,/g,"\\,");}
export function foldLine(value:string){let current="",out="";for(const char of value){if(Buffer.byteLength(current+char)>75){out+=current+"\r\n";current=" ";}current+=char;}return out+current;}
const stamp=(date:Date)=>date.toISOString().replace(/[-:]/g,"").slice(0,15);
export function calendarIcs(plan:ExportPlan,now=new Date()){
 const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//NTUNHS Campus Hub//Private Simulation//ZH","CALSCALE:GREGORIAN","METHOD:PUBLISH",`X-WR-CALNAME:${escapeIcs(plan.name+"（本站模擬）")}`,"X-WR-TIMEZONE:Asia/Taipei","BEGIN:VTIMEZONE","TZID:Asia/Taipei","BEGIN:STANDARD","DTSTART:19700101T000000","TZOFFSETFROM:+0800","TZOFFSETTO:+0800","TZNAME:CST","END:STANDARD","END:VTIMEZONE"];
 for(const item of plan.items)for(const m of item.course.meetings)for(const occurrence of meetingOccurrences(m,plan.term)){
 const begin=occurrence.start.getTime(),finish=occurrence.end.getTime();
 lines.push("BEGIN:VEVENT",`UID:${item.course.id}-${m.id}-${stamp(new Date(begin))}@campus-hub.local`,`DTSTAMP:${stamp(now)}Z`,`DTSTART;TZID=Asia/Taipei:${stamp(new Date(begin+offset))}`,`DTEND;TZID=Asia/Taipei:${stamp(new Date(finish+offset))}`,`SUMMARY:${escapeIcs(item.course.name+"（本站規劃）")}`,`LOCATION:${escapeIcs(m.campus+"／"+m.room)}`,`DESCRIPTION:${escapeIcs(NOTICE+"\n"+(item.course.sourceTeachers??"來源未列"))}`,"END:VEVENT");
 }
 const untimed=plan.items.filter(i=>!i.course.meetings.length).map(i=>i.course.name);
 if(untimed.length)lines.push(`X-CAMPUS-UNTIMED:${escapeIcs(untimed.join("、"))}`);
 lines.push("END:VCALENDAR");return lines.map(foldLine).join("\r\n")+"\r\n";
}
export function backupJson(plan:ExportPlan){return {format:"campus-hub-plan-v1",notice:NOTICE,timezone:"Asia/Taipei",plan:{id:plan.id,name:plan.name,status:plan.status,term:plan.term,courses:plan.items.map(i=>({id:i.course.id,code:i.course.code,name:i.course.name,credits:i.course.credits,sourceTeachers:i.course.sourceTeachers,meetings:i.course.meetings,teaching:i.course.teaching}))},totalCredits:plan.items.reduce((sum,i)=>sum+i.course.credits,0)};}
