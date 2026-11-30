import { checkOrigin,currentActor,failure,json,readBody } from "@/lib/http";
import { ownProfile,updateProfile,rateLimit } from "@/lib/security";
type Context={params:Promise<{id:string}>};
export async function GET(_request:Request,context:Context){try{const actor=await currentActor();return json({profile:await ownProfile(actor,(await context.params).id)});}catch(error){return failure(error);}}
export async function PATCH(request:Request,context:Context){try{checkOrigin(request);const actor=await currentActor();await rateLimit(`profile:${actor.id}`,30);const profile=await updateProfile(actor,(await context.params).id,await readBody(request));return json({profile,message:"本站模擬完成，未送交學校"});}catch(error){return failure(error);}}
