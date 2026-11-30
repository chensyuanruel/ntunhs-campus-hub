import { checkOrigin,currentActor,json,failure,readBody } from "@/lib/http";
import { createPlan,listPlans } from "@/lib/plans";
import { rateLimit } from "@/lib/security";
export async function GET(){try{return json({plans:await listPlans(await currentActor())});}catch(error){return failure(error);}}
export async function POST(request:Request){try{checkOrigin(request);const actor=await currentActor();await rateLimit(`plans:${actor.id}`,60);return json({plan:await createPlan(actor,await readBody(request)),message:"本站模擬完成，未送交學校"},201);}catch(error){return failure(error);}}
