import { currentActor,failure,json } from "@/lib/http";
import { assignedCourse } from "@/lib/security";
export async function GET(_request:Request,context:{params:Promise<{id:string}>}){try{return json({course:await assignedCourse(await currentActor(),(await context.params).id)});}catch(error){return failure(error);}}
