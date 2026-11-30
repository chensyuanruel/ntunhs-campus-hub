import { currentActor,failure,privateHeaders } from "@/lib/http";
import { ownedPlan } from "@/lib/plans";
import { backupJson,calendarIcs } from "@/lib/calendar-export";
import { AppError } from "@/lib/security";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{const actor=await currentActor();const plan=await ownedPlan(actor,(await params).id);const format=new URL(request.url).searchParams.get("format")??"ics";if(!["ics","json"].includes(format))throw new AppError(422,"INVALID_FORMAT","只支援 ICS 或 JSON 匯出。");return new Response(format==="ics"?calendarIcs(plan):JSON.stringify(backupJson(plan),null,2),{headers:{...privateHeaders,"Content-Type":format==="ics"?"text/calendar; charset=utf-8":"application/json; charset=utf-8","Content-Disposition":`attachment; filename="campus-plan-${plan.id}.${format}"`}});}catch(error){return failure(error);}}
