import {test} from "node:test";
import assert from "node:assert/strict";
import ICAL from "ical.js";
import {assessPlan,defaultRules,overlaps,type RuleCourse} from "../src/lib/planner-rules";
import {calendarIcs,backupJson,foldLine} from "../src/lib/calendar-export";
import {submissionState} from "../src/lib/learning-actions";
const meeting={weekday:1,startMinute:540,endMinute:660,campus:"A",room:"test"};
const fixture=(id:string,extra:Partial<RuleCourse>={}):RuleCourse=>({id,name:id,termId:"fall",credits:3,capacity:20,selectedCount:10,prerequisiteId:null,meetings:[meeting],...extra});
test("half-open interval: overlap denied, adjacent and different days allowed",()=>{assert.equal(overlaps(meeting,{...meeting,startMinute:600,endMinute:720}),true);assert.equal(overlaps(meeting,{...meeting,startMinute:660,endMinute:780}),false);assert.equal(overlaps(meeting,{...meeting,weekday:2}),false);});
test("multi-meeting collision identifies pair and overlapping minutes",()=>{const result=assessPlan([fixture("A",{meetings:[{...meeting,weekday:2},meeting]}),fixture("B",{meetings:[{...meeting,startMinute:600,endMinute:720}]})],"fall",defaultRules);assert.ok(result.errors.some(e=>e.includes("A")&&e.includes("B")&&e.includes("10:00–11:00")));});
test("credits, duplicate, term, full, prerequisites, untimed and campus warnings",()=>{
 const candidates=[fixture("A"),fixture("B",{meetings:[{...meeting,startMinute:660,endMinute:720,campus:"B"}],capacity:10,selectedCount:10,prerequisiteId:"P"}),fixture("C",{meetings:[]})];const result=assessPlan(candidates,"fall",defaultRules);assert.equal(result.errors.length,0);assert.equal(result.totalCredits,9);assert.ok(result.warnings.some(w=>w.includes("跨校區")));assert.ok(result.warnings.some(w=>w.includes("先修")));assert.ok(result.warnings.some(w=>w.includes("未排定")));assert.ok(result.warnings.some(w=>w.includes("名額已滿")));
 assert.ok(assessPlan(candidates,"fall",{...defaultRules,maxCredits:8}).errors.some(e=>e.includes("超過")));assert.ok(assessPlan([fixture("A"),fixture("A")],"fall",defaultRules).errors.some(e=>e.includes("重複")));assert.ok(assessPlan([fixture("A",{termId:"spring"})],"fall",defaultRules).errors.some(e=>e.includes("學期")));
 assert.ok(assessPlan([candidates[1]],"fall",{...defaultRules,capacityMode:"block",prerequisiteMode:"block"}).errors.length===2);assert.equal(assessPlan([candidates[1]],"fall",defaultRules,new Set(["P"])).warnings.some(w=>w.includes("先修")),false);
});

test('ICS parses escaped text, exact periods, holidays, untimed courses and term boundaries',()=>{const term={name:'boundary',startAt:new Date('2026-10-26T00:00:00+08:00'),endAt:new Date('2026-11-06T23:59:59+08:00'),weekStartAt:new Date('2026-10-25T00:00:00+08:00'),excludedDatesJson:'["2026-10-30"]'};const plan={id:'test',name:'test,;\\\n',status:'draft',term,items:[{course:{id:'test-course',code:'unit',name:'很長的標題,;\\\n'.repeat(20),credits:3,sourceTeachers:'公開來源教師',teaching:[],meetings:[{id:'m1',...meeting,weekday:3,weeksJson:'[1,2]'},{id:'m2',...meeting,weekday:5,weeksJson:'[1,2]'}]}},{course:{id:'untimed',code:'unit-2',name:'未排定時間測試',credits:4,teaching:[],meetings:[]}}]};const text=calendarIcs(plan);assert.ok(text.split('\r\n').every(line=>Buffer.byteLength(line)<=75));const root=new ICAL.Component(ICAL.parse(text));ICAL.TimezoneService.register(new ICAL.Timezone(root.getFirstSubcomponent('vtimezone')!));const events=root.getAllSubcomponents('vevent').map(c=>new ICAL.Event(c));assert.equal(events.length,3);for(const event of events){assert.equal(event.startDate.zone.tzid,'Asia/Taipei');assert.ok(event.startDate.toJSDate()>=term.startAt);assert.ok(event.endDate.toJSDate()<=term.endAt);assert.ok(!event.startDate.toString().startsWith('2026-10-30'));}assert.ok(text.includes('X-CAMPUS-UNTIMED'));assert.equal(backupJson(plan).totalCredits,7);assert.equal(Buffer.byteLength(foldLine('中文字'.repeat(80)).split('\r\n')[0])<=75,true);});
test('server deadline states preserve boundary and reviewed/late distinctions',()=>{const due=new Date('2026-11-01T00:00:00Z');assert.equal(submissionState(due,undefined,due),'未交');assert.equal(submissionState(due,undefined,new Date(due.getTime()+1)),'逾期未交');assert.equal(submissionState(due,{submittedAt:new Date(due.getTime()+1),grade:null}),'逾期繳交');assert.equal(submissionState(due,{submittedAt:due,grade:{score:80}}),'已評閱');});

test('日曆合併同室連堂，保留不同教室、長空堂與隔週上課',()=>{
 const term={name:'測試',startAt:new Date('2026-09-06T00:00:00+08:00'),endAt:new Date('2026-10-06T00:00:00+08:00')};
 const slot=(id:string,startMinute:number,room='F601')=>({id,weekday:1,startMinute,endMinute:startMinute+50,room,campus:'本部',weeksJson:'[1,3]'});
 const course={id:'demo',code:'D',name:'課程',credits:3,teaching:[],meetings:[slot('a',490),slot('b',550),slot('c',610,'F602'),slot('d',820,'F602')]};
 const text=calendarIcs({id:'p',name:'週次',term,status:'draft',items:[{course}]});
 const events=new ICAL.Component(ICAL.parse(text)).getAllSubcomponents('vevent');
 assert.equal(events.length,6);
 assert.match(text,/DTEND;TZID=Asia\/Taipei:20260907T100000/);
 assert.doesNotMatch(text,/20260914T/);
 assert.match(text,/20260921T081000/);
});
