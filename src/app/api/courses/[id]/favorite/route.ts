import { z } from "zod";
import { db } from "@/lib/db";
import { checkOrigin,currentActor,json,failure,readBody } from "@/lib/http";
import { AppError,rateLimit } from "@/lib/security";
export async function PUT(request:Request,{params}:{params:Promise<{id:string}>}){try{checkOrigin(request);const actor=await currentActor();await rateLimit(`favorite:${actor.id}`,60);const {favorite}=z.object({favorite:z.boolean()}).strict().parse(await readBody(request));const courseId=(await params).id;if(!await db.course.findFirst({where:{id:courseId,active:true}}))throw new AppError(404,"NOT_FOUND","找不到此課程。");if(favorite)await db.courseFavorite.upsert({where:{userId_courseId:{userId:actor.id,courseId}},create:{userId:actor.id,courseId},update:{}});else await db.courseFavorite.deleteMany({where:{userId:actor.id,courseId}});return json({favorite,message:"本站模擬完成，未送交學校"});}catch(error){return failure(error);}}
