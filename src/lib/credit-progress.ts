export type CreditRecord={courseId:string;recognitionKey:string;passed:boolean;recognized:boolean;course:{name:string;subjectCode:string;credits:number;required:boolean}};
export function creditProgress(records:CreditRecord[],planned:(CreditRecord['course']&{id?:string})[]=[],target=128){
 const unique=new Map<string,CreditRecord>();
 for(const row of records){if(!row.passed||!row.recognized)continue;const key=row.recognitionKey||row.course.subjectCode||row.courseId;const previous=unique.get(key);if(!previous||row.course.credits>previous.course.credits)unique.set(key,row);}
 const earned=[...unique.values()].reduce((sum,r)=>sum+r.course.credits,0),seen=new Set([...unique.keys(),...records.filter(r=>r.passed&&r.recognized).flatMap(r=>[r.courseId,r.course.subjectCode].filter(Boolean))]);let plannedCredits=0;
 for(const c of planned){const key=c.subjectCode||c.id||c.name;if(!seen.has(key)&&(!c.id||!seen.has(c.id))){seen.add(key);plannedCredits+=c.credits;}}
 return {earned,target,remaining:Math.max(0,target-earned),plannedCredits,ifRecognizedRemaining:Math.max(0,target-earned-plannedCredits),requiredEarned:[...unique.values()].filter(r=>r.course.required).reduce((s,r)=>s+r.course.credits,0),electiveEarned:[...unique.values()].filter(r=>!r.course.required).reduce((s,r)=>s+r.course.credits,0),records:[...unique.values()]};
}
