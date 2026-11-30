import { checkOrigin,currentActor,json,failure,readBody } from "@/lib/http";
import { readRules,saveRules } from "@/lib/plans";
import { rateLimit,requireRole } from "@/lib/security";
export async function GET(){try{requireRole(await currentActor(),["ADMIN"]);return json({rules:await readRules()});}catch(error){return failure(error);}}
export async function PUT(request:Request){try{checkOrigin(request);const actor=await currentActor();await rateLimit(`rules:${actor.id}`,20);return json({rules:await saveRules(actor,await readBody(request)),message:"本站模擬完成，未送交學校"});}catch(error){return failure(error);}}
