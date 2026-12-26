import {z} from 'zod';
import {currentActor,checkOrigin,failure,json,readBody} from '@/lib/http';
import {requireRole,rateLimit} from '@/lib/security';
import {db} from '@/lib/db';
import {addToCurrentPlan} from '@/lib/current-plan';
export async function GET(request:Request){try{const actor=await currentActor();requireRole(actor,['STUDENT']);const termId=z.string().min(1).max(100).parse(new URL(request.url).searchParams.get('termId'));return json({plan:await db.plan.findFirst({where:{userId:actor.id,termId,current:true},select:{id:true,name:true,version:true}})});}catch(e){return failure(e);}}
export async function POST(request:Request){try{checkOrigin(request);const actor=await currentActor();await rateLimit(`current-plan:${actor.id}`,60);const {courseId}=z.object({courseId:z.string().min(1).max(80)}).strict().parse(await readBody(request));return json({plan:await addToCurrentPlan(actor,courseId)});}catch(e){return failure(e);}}
