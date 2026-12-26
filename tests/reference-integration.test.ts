import {test} from 'node:test';
import assert from 'node:assert/strict';
import {walkingTransfers} from '../src/lib/walking-transfers';
import {creditProgress,type CreditRecord} from '../src/lib/credit-progress';
const meeting=(room:string,startMinute:number,endMinute:number,weeks=[1,3])=>({weekday:1,room,campus:'校本部',startMinute,endMinute,weeksJson:JSON.stringify(weeks)});
test('換教室比對實際共同週次、間隔及路網，未知教室與同建物不猜樓層',()=>{
 const a={id:'a',name:'第一門',meetings:[meeting('F601',490,540)]},b={id:'b',name:'第二門',meetings:[meeting('B210',540,590)]};
 const rows=walkingTransfers([a,b]);assert.equal(rows.length,1);assert.deepEqual(rows[0].weeks,[1,3]);assert.equal(rows[0].status,'TIGHT');assert.ok(rows[0].distance!>0);assert.equal(rows[0].gapMinutes,0);assert.deepEqual(walkingTransfers([a,b],2),[]);
 assert.equal(walkingTransfers([a,{...b,meetings:[meeting('X999',550,600)]}])[0].status,'UNKNOWN');
 assert.equal(walkingTransfers([a,{...b,meetings:[meeting('F602',550,600)]}])[0].status,'UNKNOWN');
 assert.equal(walkingTransfers([a,{...b,meetings:[meeting('B210',530,580)]}])[0].status,'OVERLAP');
 assert.deepEqual(walkingTransfers([a,{...b,meetings:[meeting('B210',550,600,[2])]}]),[]);
});
test('換教室不把學期假日的課程算成實際需要移動',()=>{
 const courses=[{id:'a',name:'甲',meetings:[meeting('F601',490,540,[1])]},{id:'b',name:'乙',meetings:[meeting('B210',550,600,[1])]}];
 const term={startAt:'2026-09-07T00:00:00+08:00',endAt:'2027-01-09T23:59:00+08:00',weekStartAt:'2026-09-06T00:00:00+08:00',excludedDatesJson:'["2026-09-07"]'};
 assert.deepEqual(walkingTransfers(courses,0,term),[]);assert.equal(walkingTransfers(courses,0,{...term,excludedDatesJson:'[]'}).length,1);
});
test('學分進度只計通過且採認，重修採最大、試排不灌入已取得且排除重複',()=>{
 const row=(courseId:string,credits:number,recognized=true,passed=true):CreditRecord=>({courseId,recognitionKey:'same-subject',recognized,passed,course:{name:'課程'+courseId,subjectCode:'subject-'+courseId,credits,required:true}});
 const records=[row('a',2),row('b',3),{...row('c',9,false),recognitionKey:'not-recognized'},{...row('d',9,true,false),recognitionKey:'not-passed'}];
 const planned=[{id:'a',...records[0].course},{id:'new',name:'尚未取得的課',subjectCode:'new',credits:2,required:false},{id:'new-again',name:'同一門',subjectCode:'new',credits:2,required:false}];
 const result=creditProgress(records,planned,10);assert.equal(result.earned,3);assert.equal(result.requiredEarned,3);assert.equal(result.remaining,7);assert.equal(result.plannedCredits,2);assert.equal(result.ifRecognizedRemaining,5);assert.equal(result.records.length,1);
 assert.equal(creditProgress([],[],128).earned,0);
});
