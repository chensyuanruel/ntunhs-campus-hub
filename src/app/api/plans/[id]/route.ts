import { checkOrigin,currentActor,json,failure,readBody } from "@/lib/http";
import { mutatePlan,ownedPlan,planAssessment } from "@/lib/plans";
import { rateLimit } from "@/lib/security";
type Context={params:Promise<{id:string}>};
export async function GET(_request:Request,{params}:Context){try{const plan=await ownedPlan(await currentActor(),(await params).id);return json({plan:{...plan,assessment:await planAssessment(plan)}});}catch(error){return failure(error);}}
export async function PATCH(request:Request,{params}:Context){try{checkOrigin(request);const actor=await currentActor();await rateLimit(`plans:${actor.id}`,60);return json({plan:await mutatePlan(actor,(await params).id,await readBody(request)),message:"本站模擬完成，未送交學校"});}catch(error){return failure(error);}}
