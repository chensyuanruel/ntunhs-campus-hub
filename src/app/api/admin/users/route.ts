import { currentActor,failure,json } from "@/lib/http";
import { requireRole } from "@/lib/security";
import { db } from "@/lib/db";
export async function GET(){try{const actor=await currentActor();requireRole(actor,["ADMIN"]);return json({users:await db.user.findMany({select:{id:true,username:true,displayName:true,role:true,active:true,isDemo:true,version:true,adminScope:true},orderBy:{username:"asc"}})});}catch(error){return failure(error);}}
