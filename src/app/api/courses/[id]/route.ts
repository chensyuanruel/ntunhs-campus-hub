import { connection } from "next/server";
import { db } from "@/lib/db";
import { courseInclude } from "@/lib/catalog";
import { json,failure } from "@/lib/http";
import { AppError } from "@/lib/security";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){try{await connection();const course=await db.course.findFirst({where:{id:(await params).id,active:true},include:courseInclude});if(!course)throw new AppError(404,"NOT_FOUND","找不到此模擬課程。");return json({course});}catch(error){return failure(error);}}
